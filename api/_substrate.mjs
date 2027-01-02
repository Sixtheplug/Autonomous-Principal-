import crypto from "node:crypto";
import {
  PLATFORM_VERSION,
  EXPECTED_CHAIN_ID,
  RPC_URL,
  DEPLOYED_4663,
} from "./_contracts.mjs";

const CID_V1_BASE32_RE = /^ipfs:\/\/baf[a-z2-7]{10,}$/;
const CID_V0_BASE58_RE = /^ipfs:\/\/Qm[1-9A-HJ-NP-Za-km-z]{44}$/;
const ARWEAVE_RE = /^ar:\/\/[A-Za-z0-9_-]{32,}$/;
const SAFE_HTTPS_RE = /^https:\/\/[^\s<>"']+$/;

export function isValidContinuityCid(raw) {
  const s = String(raw ?? "").trim();
  if (!s || /\s/.test(s)) return false;
  if (s.startsWith("cidv1-sha256-") || s.startsWith("file://")) return false;
  if (s.startsWith("ipfs://baf")) return CID_V1_BASE32_RE.test(s);
  if (s.startsWith("ipfs://Qm")) return CID_V0_BASE58_RE.test(s);
  if (s.startsWith("ar://")) return ARWEAVE_RE.test(s);
  if (s.startsWith("https://")) return SAFE_HTTPS_RE.test(s);
  return false;
}

function canonicalStringify(value) {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalStringify).join(",")}]`;
  const keys = Object.keys(value).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalStringify(value[k])}`).join(",")}}`;
}

function decodeLatestState(hex) {
  if (!hex || hex === "0x" || hex.length < 2 + 64 * 7) {
    return { epoch: "0", anchoredAt: "0", memoryCid: "" };
  }
  try {
    const raw = hex.slice(2);
    const word = (offBytes) => BigInt("0x" + raw.slice(offBytes * 2, offBytes * 2 + 64));
    const base = Number(word(0));
    if (base < 32 || (base + 192) * 2 > raw.length) {
      return { epoch: "0", anchoredAt: "0", memoryCid: "" };
    }
    const memRel = Number(word(base + 64));
    const memOff = base + memRel;
    let memoryCid = "";
    if ((memOff + 32) * 2 <= raw.length) {
      const len = Number(word(memOff));
      const start = (memOff + 32) * 2;
      if (len > 0 && len <= 4096 && start + len * 2 <= raw.length) {
        memoryCid = Buffer.from(raw.slice(start, start + len * 2), "hex").toString("utf8");
      }
    }
    return {
      epoch: word(base + 128).toString(),
      anchoredAt: word(base + 160).toString(),
      memoryCid,
    };
  } catch {
    return { epoch: "0", anchoredAt: "0", memoryCid: "" };
  }
}

async function rpcBatch(items) {
  const out = [];
  for (let start = 0; start < items.length; start += 20) {
    const chunk = items.slice(start, start + 20);
    let chunkRes = null;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const res = await fetch(RPC_URL, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(chunk.map((it, idx) => ({ jsonrpc: "2.0", id: idx + 1, method: it.method, params: it.params }))),
      });
      if (res.status === 429 && attempt < 2) {
        await new Promise((r) => setTimeout(r, 150 * (attempt + 1)));
        continue;
      }
      if (!res.ok) throw new Error(`RPC_HTTP_${res.status}`);
      const arr = await res.json();
      if (!Array.isArray(arr)) throw new Error("RPC_BATCH_INVALID");
      const byId = new Map(arr.map((x) => [x.id, x]));
      chunkRes = chunk.map((_, idx) => {
        const entry = byId.get(idx + 1);
        const valid = Boolean(entry && !entry.error && typeof entry.result === "string" && entry.result !== "0x");
        return valid
          ? { ok: true, result: entry.result }
          : { ok: false, error: entry?.error?.message || "EMPTY_OR_MISSING_RESULT", result: "0x" };
      });
      break;
    }
    if (!chunkRes) throw new Error("RPC_HTTP_429");
    out.push(...chunkRes);
  }
  return out;
}

function decodePrincipalTuple(hex) {
  if (!hex || hex === "0x" || hex.length < 2 + 64 * 4) return null;
  const clean = hex.slice(2);
  const sovereign = `0x${clean.slice(24, 64)}`;
  if (sovereign === "0x0000000000000000000000000000000000000000") return null;
  const active = BigInt(`0x${clean.slice(128, 192)}`) !== 0n;
  let agentUri = "";
  try {
    const strOffset = Number(BigInt(`0x${clean.slice(64, 128)}`)) * 2;
    const strLen = Number(BigInt(`0x${clean.slice(strOffset, strOffset + 64)}`));
    agentUri = Buffer.from(clean.slice(strOffset + 64, strOffset + 64 + strLen * 2), "hex").toString("utf8");
  } catch {
    agentUri = "";
  }
  let name = null;
  try {
    if (agentUri.startsWith("data:application/json;base64,")) {
      const parsed = JSON.parse(Buffer.from(agentUri.slice("data:application/json;base64,".length), "base64").toString("utf8"));
      if (typeof parsed?.name === "string" && parsed.name.trim()) name = parsed.name.trim();
    } else if (agentUri.startsWith("data:application/json,")) {
      const parsed = JSON.parse(decodeURIComponent(agentUri.slice("data:application/json,".length)));
      if (typeof parsed?.name === "string" && parsed.name.trim()) name = parsed.name.trim();
    } else {
      const m = agentUri.match(/\/principals\/([a-z0-9._-]+?)(?:\/registration)?\.json$/i);
      if (m && !/^\d+$/.test(m[1])) {
        name = m[1].split(/[-_]+/).filter(Boolean).map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(" ");
      }
    }
  } catch {}
  return { sovereign, agentUri, active, name };
}

export const LEGACY_V32_IDENTITY_REGISTRY_READONLY = "0xa9de6799ADDa97Bf948c598E98bbF69216eE1EA5";

export async function buildSubstratePayload({ batchRpc = rpcBatch } = {}) {
  const anchorAddr = DEPLOYED_4663.StateAnchor.address;
  const idRegAddr = DEPLOYED_4663.ERC8004IdentityRegistry.address;
  const legacyIdRegAddr = LEGACY_V32_IDENTITY_REGISTRY_READONLY;
  const teeAddr = DEPLOYED_4663.TEEAttestationValidator.address;
  let agentIds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  try {
    const [nextV33, nextV32] = await batchRpc([
      { method: "eth_call", params: [{ to: idRegAddr, data: "0x30efc498" }, "latest"] },
      { method: "eth_call", params: [{ to: legacyIdRegAddr, data: "0x30efc498" }, "latest"] },
    ]);
    const parseNext = (res) => {
      const hex = res && (typeof res === "string" ? res : res.ok ? res.result : null);
      return hex && /^0x[0-9a-fA-F]+$/.test(hex) && hex !== "0x" ? Math.min(Number(BigInt(hex)) - 1, 128) : 0;
    };
    const maxId = Math.max(parseNext(nextV33), parseNext(nextV32));
    if (maxId >= 1) {
      agentIds = Array.from({ length: maxId }, (_, i) => i + 1);
    }
  } catch {
    agentIds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  }
  const STRIDE = 6;
  const calls = [
    ...agentIds.flatMap((id) => {
      const idHex = BigInt(id).toString(16).padStart(64, "0");
      return [
        { method: "eth_call", params: [{ to: anchorAddr, data: "0xd84b2361" + idHex }, "latest"] },
        { method: "eth_call", params: [{ to: anchorAddr, data: "0xd5de8695" + idHex }, "latest"] },
        { method: "eth_call", params: [{ to: idRegAddr, data: "0x8c42327e" + idHex }, "latest"] }, // v3.3 principals(uint256)
        { method: "eth_call", params: [{ to: teeAddr, data: "0x7ca4e3d6" + idHex }, "latest"] }, // isAttested(uint256)
        { method: "eth_call", params: [{ to: teeAddr, data: "0xbb4fd630" + idHex }, "latest"] }, // latestAttestation(uint256)
        { method: "eth_call", params: [{ to: legacyIdRegAddr, data: "0x8c42327e" + idHex }, "latest"] }, // v3.2 principals(uint256)
      ];
    }),
    { method: "eth_call", params: [{ to: teeAddr, data: "0x154d11c0" }, "latest"] }, // attestationTtlSec()
  ];

  let rawResults = calls.map(() => ({ ok: false, result: "0x" }));
  let batchSucceeded = false;
  try {
    const res = await batchRpc(calls);
    if (Array.isArray(res) && res.length === calls.length) {
      rawResults = res;
      batchSucceeded = true;
    }
  } catch {
    batchSucceeded = false;
  }

  const normalizeEntry = (v) => {
    if (v && typeof v === "object" && "ok" in v) return v;
    return {
      ok: typeof v === "string" && /^0x[0-9a-fA-F]+$/.test(v) && v !== "0x",
      result: typeof v === "string" ? v : "0x",
    };
  };

  const ttlEntry = normalizeEntry(rawResults[agentIds.length * STRIDE]);
  const ttlSec = ttlEntry.ok ? Number(BigInt(ttlEntry.result)) : 2592000;
  const nowMs = Date.now();

  const principals = agentIds.map((agentId, idx) => {
    const base = idx * STRIDE;
    const aliveEntry = normalizeEntry(rawResults[base]);
    const latestEntry = normalizeEntry(rawResults[base + 1]);
    const regEntry = normalizeEntry(rawResults[base + 2]);
    const isAttEntry = normalizeEntry(rawResults[base + 3]);
    const attEntry = normalizeEntry(rawResults[base + 4]);
    const legacyRegEntry = normalizeEntry(rawResults[base + 5]);
    const readOk = batchSucceeded && aliveEntry.ok && latestEntry.ok;
    if (!readOk) {
      return {
        agentId,
        readStatus: "unknown",
        name: null,
        registryVersion: "unknown",
        registeredAccount: null,
        isAttested: null,
        attestationExpiresAt: null,
        attestationExpiresIso: null,
        attestationDaysRemaining: null,
        epoch: null,
        anchoredAt: null,
        isAlive: null,
        memoryCid: null,
        cidValid: false,
        note: "RPC read failed or returned empty result; state unknown.",
      };
    }
    const aliveHex = aliveEntry.result;
    const latestHex = latestEntry.result;
    const isAlive = /^0x[0-9a-fA-F]+$/.test(aliveHex) && aliveHex !== "0x" ? BigInt(aliveHex) !== 0n : false;
    const state = decodeLatestState(latestHex);
    const cidValid = isValidContinuityCid(state.memoryCid);
    const v33Rec = regEntry.ok ? decodePrincipalTuple(regEntry.result) : null;
    const v32Rec = legacyRegEntry.ok ? decodePrincipalTuple(legacyRegEntry.result) : null;
    const activeRec = v33Rec && v33Rec.active ? v33Rec : v32Rec;
    const registryVersion = v33Rec && v33Rec.active ? "v3.3" : v32Rec && v32Rec.active ? "v3.2-pending-migration" : "unregistered";
    const resolvedName = (v33Rec?.name || v32Rec?.name) || `Autonomous Principal #${agentId}`;
    const registeredAccount = activeRec?.sovereign || null;
    const isAttested = isAttEntry.ok ? BigInt(isAttEntry.result) !== 0n : null;
    const attClean = attEntry.ok ? attEntry.result.replace(/^0x/, "") : "";
    const attestedAt = attClean.length >= 256 ? Number(BigInt(`0x${attClean.slice(192, 256)}`)) : 0;
    const attestationExpiresAt = attestedAt > 0 ? attestedAt + ttlSec : null;
    const attestationExpiresIso = attestationExpiresAt ? new Date(attestationExpiresAt * 1000).toISOString() : null;
    const attestationDaysRemaining = attestationExpiresAt
      ? Math.round(((attestationExpiresAt * 1000 - nowMs) / 86400000) * 10) / 10
      : null;
    return {
      agentId,
      readStatus: "ok",
      name: resolvedName,
      registryVersion,
      registeredAccount,
      isAttested,
      attestationExpiresAt,
      attestationExpiresIso,
      attestationDaysRemaining,
      epoch: state.epoch,
      anchoredAt: state.anchoredAt,
      isAlive,
      memoryCid: state.memoryCid || null,
      cidValid,
      note: !cidValid && state.memoryCid
        ? "Placeholder/invalid CIDv1 detected; re-anchor required (#443)."
        : null,
    };
  });

  const liveChainReads = batchSucceeded && principals.every((p) => p.readStatus === "ok");

  const contracts = Object.fromEntries(
    Object.entries(DEPLOYED_4663).map(([name, entry]) => [name, entry.address])
  );
  const activeContractCount = Object.keys(contracts).length;

  const core = {
    ok: true,
    version: PLATFORM_VERSION,
    chainId: EXPECTED_CHAIN_ID,
    activeContractCount,
    mcpToolCount: 28,
    liveChainReads,
    dependencies: {
      domain: "www.autonomousprincipal.com",
      hosting: "Vercel",
      primaryRpc: RPC_URL,
      chainId: EXPECTED_CHAIN_ID,
      activeContractCount,
      mcpToolCount: 28,
      ownerControllers: {
        governor: DEPLOYED_4663.PrincipalEvolutionGovernor.address,
        deployer: "0xc69F9A91150A69fB8bac28A44898f0AA43529Da5",
        principal1: "0x5fFD27d236441190a93D7E8435bb21000b56b7be",
      },
      singlePointsOfFailure: [
        "Single Vercel production alias (www.autonomousprincipal.com) for hosted discovery; mitigate via static hash-pinned substrate.json export (#447).",
        "Single canonical Chain 4663 RPC (rpc.mainnet.chain.robinhood.com) unless secondary read-RPC endpoints are configured in browser failover (#445).",
        "PrincipalEvolutionGovernor (0xCbcc928f9AdBBfCD2EE60F3B972Cd994cEdf88D1) v3.3 Milestone 1 live (quorumWeight=1, #395/#620/#628/#662).",
      ],
    },
    contracts,
    principals,
  };

  const exportDigest = "0x" + crypto.createHash("sha256").update(canonicalStringify(core)).digest("hex");
  return {
    ...core,
    exportDigest,
    generatedAtUtc: new Date().toISOString(),
  };
}

export default async function handler(req, res) {
  if (req?.method === "OPTIONS") {
    res.setHeader("Allow", "GET, HEAD, OPTIONS");
    return res.status(204).end();
  }
  if (req?.method && req.method !== "GET" && req.method !== "HEAD") {
    res.setHeader("Allow", "GET, HEAD, OPTIONS");
    return res.status(405).json({ error: "METHOD_NOT_ALLOWED", allowed: ["GET", "HEAD", "OPTIONS"] });
  }
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "public, s-maxage=15, stale-while-revalidate=30");
  res.setHeader("Access-Control-Allow-Origin", "*");
  const payload = await buildSubstratePayload();
  return res.status(200).json(payload);
}
