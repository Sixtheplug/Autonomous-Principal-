import {
  PLATFORM_VERSION,
  EXPECTED_CHAIN_ID,
  RPC_URL,
  DEPLOYED_4663, ALL_DEPLOYED_4663,
} from "./_contracts.mjs";

const ZERO_ADDR = "0x0000000000000000000000000000000000000000";

async function rpcCall(method, params, id = 1) {
  const res = await fetch(RPC_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id, method, params }),
  });
  const json = await res.json();
  if (json.error) throw new Error(json.error.message || JSON.stringify(json.error));
  return json.result;
}

const padUint = (n) => BigInt(n).toString(16).padStart(64, "0");
const toBigInt = (hex) => (hex && hex !== "0x" ? BigInt(hex) : 0n);
const decodeAddr = (hex) => (hex && hex !== "0x" && hex.length >= 66 ? "0x" + hex.slice(-40).toLowerCase() : ZERO_ADDR);

export function decodeIdentityPrincipal(hex) {
  if (!hex || hex === "0x" || hex.length < 2 + 64 * 4) {
    return { sovereignAccount: ZERO_ADDR, agentUri: "", active: false };
  }
  try {
    const b = hex.startsWith("0x") ? hex.slice(2) : hex;
    const word = (i) => b.slice(i * 64, (i + 1) * 64);
    const sovereignAccount = "0x" + word(0).slice(24, 64).toLowerCase();
    const uriOffsetBytes = Number(BigInt("0x" + word(1)));
    const active = BigInt("0x" + word(3)) !== 0n;
    let agentUri = "";
    const lenStart = uriOffsetBytes * 2;
    if (lenStart > 0 && lenStart + 64 <= b.length) {
      const len = Number(BigInt("0x" + b.slice(lenStart, lenStart + 64)));
      const dataStart = lenStart + 64;
      const dataEnd = dataStart + len * 2;
      if (len > 0 && len <= 4096 && dataEnd <= b.length) {
        agentUri = Buffer.from(b.slice(dataStart, dataEnd), "hex").toString("utf8");
      }
    }
    return { sovereignAccount, agentUri, active };
  } catch {
    return { sovereignAccount: ZERO_ADDR, agentUri: "", active: false };
  }
}

function decodeServiceRecord(hex) {
  const empty = { mcpUrl: "", agentCardUri: "", x402SchemaUri: "", capabilitiesHash: "0x" + "0".repeat(64), updatedAt: 0n, active: false };
  if (!hex || hex === "0x" || hex.length < 2 + 64 * 7) return empty;
  try {
    const raw = hex.slice(2);
    const word = (offBytes) => BigInt("0x" + raw.slice(offBytes * 2, offBytes * 2 + 64));
    const base = Number(word(0));
    if (base < 32 || (base + 192) * 2 > raw.length) return empty;
    const readStr = (relOff) => {
      const strOff = base + Number(relOff);
      if ((strOff + 32) * 2 > raw.length) return "";
      const len = Number(word(strOff));
      const start = (strOff + 32) * 2;
      if (len === 0 || start + len * 2 > raw.length) return "";
      return Buffer.from(raw.slice(start, start + len * 2), "hex").toString("utf8");
    };
    return {
      mcpUrl: readStr(word(base)),
      agentCardUri: readStr(word(base + 32)),
      x402SchemaUri: readStr(word(base + 64)),
      capabilitiesHash: "0x" + raw.slice((base + 96) * 2, (base + 128) * 2),
      updatedAt: word(base + 128),
      active: word(base + 160) !== 0n,
    };
  } catch {
    return empty;
  }
}

function decodeStateEpoch(hex) {
  if (!hex || hex === "0x" || hex.length < 2 + 64 * 7) return { epoch: "0", anchoredAt: "0" };
  try {
    const raw = hex.slice(2);
    const word = (offBytes) => BigInt("0x" + raw.slice(offBytes * 2, offBytes * 2 + 64));
    const base = Number(word(0));
    if (base < 32 || (base + 192) * 2 > raw.length) return { epoch: "0", anchoredAt: "0" };
    return {
      epoch: word(base + 128).toString(),
      anchoredAt: word(base + 160).toString(),
    };
  } catch {
    return { epoch: "0", anchoredAt: "0" };
  }
}

export function validateAgentId(raw) {
  const str = String(raw ?? "").trim();
  if (!/^[1-9][0-9]*$/.test(str)) {
    return { ok: false, error: "INVALID_AGENT_ID", reason: "agentId must be a positive integer >= 1" };
  }
  return { ok: true, agentId: Number(str) };
}

export async function queryReputationProfile(agentId, { rpc = rpcCall } = {}) {
  const idAddr = DEPLOYED_4663.ERC8004IdentityRegistry.address;
  const factoryAddr = ALL_DEPLOYED_4663.PrincipalAccountFactory.address;
  const teeAddr = DEPLOYED_4663.TEEAttestationValidator.address;
  const repAddr = ALL_DEPLOYED_4663.ERC8004ReputationRegistry.address;
  const dirAddr = DEPLOYED_4663.ServiceDirectory.address;
  const anchorAddr = DEPLOYED_4663.StateAnchor.address;
  const idHex = padUint(agentId);

  const [
    principalHex,
    kernelHex,
    attestedHex,
    scoreHex,
    fbCountHex,
    svcHex,
    aliveHex,
    latestStateHex,
  ] = await Promise.all([
    rpc("eth_call", [{ to: idAddr, data: "0x8c42327e" + idHex }, "latest"], 1).catch(() => "0x"),
    rpc("eth_call", [{ to: factoryAddr, data: "0xd5a71b4c" + idHex }, "latest"], 2).catch(() => "0x0"),
    rpc("eth_call", [{ to: teeAddr, data: "0x7ca4e3d6" + idHex }, "latest"], 3).catch(() => "0x0"),
    rpc("eth_call", [{ to: repAddr, data: "0x6dd16391" + idHex }, "latest"], 4).catch(() => "0x0"),
    rpc("eth_call", [{ to: repAddr, data: "0x1e7924f8" + idHex }, "latest"], 5).catch(() => "0x0"),
    rpc("eth_call", [{ to: dirAddr, data: "0xef0e239b" + idHex }, "latest"], 6).catch(() => "0x"),
    rpc("eth_call", [{ to: anchorAddr, data: "0xd84b2361" + idHex }, "latest"], 7).catch(() => "0x0"),
    rpc("eth_call", [{ to: anchorAddr, data: "0xd5de8695" + idHex }, "latest"], 8).catch(() => "0x"),
  ]);

  const identity = decodeIdentityPrincipal(principalHex);
  const kernelAddress = decodeAddr(kernelHex);
  const isAttested = toBigInt(attestedHex) !== 0n;
  const cumulativeScoreRaw = toBigInt(scoreHex);
  const cumulativeScore = cumulativeScoreRaw >= (1n << 255n)
    ? (cumulativeScoreRaw - (1n << 256n)).toString()
    : cumulativeScoreRaw.toString();
  const feedbackCount = toBigInt(fbCountHex).toString();
  const svc = decodeServiceRecord(svcHex);
  const hasActiveService = svc.active === true && svc.updatedAt > 0n && (svc.mcpUrl.length > 0 || svc.agentCardUri.length > 0);
  const isAlive = toBigInt(aliveHex) !== 0n;
  const stateInfo = decodeStateEpoch(latestStateHex);

  const registered = identity.active && identity.sovereignAccount !== ZERO_ADDR;
  const readyForAllocation = registered && isAttested && kernelAddress !== ZERO_ADDR;

  return {
    ok: true,
    version: PLATFORM_VERSION,
    chainId: EXPECTED_CHAIN_ID,
    agentId,
    identity: {
      registry: idAddr,
      registered,
      sovereignAccount: identity.sovereignAccount,
      agentUri: identity.agentUri,
    },
    kernel: {
      factory: factoryAddr,
      kernelAddress,
      hasKernelClone: kernelAddress !== ZERO_ADDR,
    },
    attestation: {
      validator: teeAddr,
      isAttested,
    },
    reputation: {
      registry: repAddr,
      cumulativeScore,
      feedbackCount,
    },
    serviceDirectory: {
      address: dirAddr,
      hasServiceRecord: hasActiveService,
      active: svc.active,
      mcpUrl: svc.active ? svc.mcpUrl : "",
      agentCardUri: svc.active ? svc.agentCardUri : "",
      updatedAt: svc.updatedAt.toString(),
    },
    stateAnchor: {
      address: anchorAddr,
      isAlive,
      latestEpoch: stateInfo.epoch,
      anchoredAt: stateInfo.anchoredAt,
    },
    allocationReadiness: {
      readyForAllocation,
      tier: !registered ? "UNREGISTERED" : !isAttested ? "UNATTESTED" : !hasActiveService ? "ATTESTED_NO_SERVICE" : "VERIFIED_ACTIVE",
    },
  };
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "s-maxage=10, stale-while-revalidate=30");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "GET") return res.status(405).json({ ok: false, error: "METHOD_NOT_ALLOWED" });
  const rawAgentId = req.query?.agentId ?? req.params?.agentId ?? "";
  const check = validateAgentId(rawAgentId);
  if (!check.ok) return res.status(400).json(check);
  try {
    const profile = await queryReputationProfile(check.agentId);
    return res.status(200).json(profile);
  } catch (err) {
    return res.status(502).json({ ok: false, error: "REPUTATION_QUERY_ERROR", detail: String(err?.message || err) });
  }
}
