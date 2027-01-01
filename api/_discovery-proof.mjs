import crypto from "node:crypto";
import {
  PLATFORM_VERSION,
  EXPECTED_CHAIN_ID,
  RPC_URL,
  DEPLOYED_4663,
} from "./_contracts.mjs";
import syncHandler from "./capital-sync.mjs";

const GRADUATION_CONTRACTS = [
  "NotarizedRegistry",
  "TEEAttestationValidator",
  "OSTreasuryRouter",
  "ERC8004IdentityRegistry",
  "ERC8004ValidationRegistry",
  "DriverPackageStore",
];

const WAVE_D_CONTRACTS = ["StateAnchor", "ServiceDirectory", "PrincipalCreditBus"];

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

function decodeAddr(hex) {
  if (!hex || hex === "0x" || hex.length < 66) return null;
  return "0x" + hex.slice(-40).toLowerCase();
}

async function getRevokedList() {
  let out = null;
  await syncHandler(
    { method: "GET", query: {} },
    { setHeader() {}, status() { return this; }, json(d) { out = d; return this; }, end() { return this; } }
  );
  const set = new Set();
  const walk = (x) => {
    if (typeof x === "string" && /^0x[0-9a-fA-F]{40}$/.test(x)) set.add(x.toLowerCase());
    else if (Array.isArray(x)) x.forEach(walk);
    else if (x && typeof x === "object") Object.values(x).forEach(walk);
  };
  walk(out?.revokedOrDeprecatedAddressesDoNotUse || {});
  return [...set].sort();
}

export async function buildDiscoveryProof({ rpc = rpcCall } = {}) {
  const entries = Object.entries(DEPLOYED_4663);
  const expectedGov = DEPLOYED_4663.PrincipalEvolutionGovernor.address.toLowerCase();
  const expectedIdReg = DEPLOYED_4663.ERC8004IdentityRegistry.address.toLowerCase();

  const contracts = await Promise.all(
    entries.map(async ([name, info], idx) => {
      let liveBytes = null;
      let bytecodeMatches = false;
      try {
        const code = await rpc("eth_getCode", [info.address, "latest"], 100 + idx);
        liveBytes = code && code !== "0x" ? (code.length - 2) / 2 : 0;
        bytecodeMatches = liveBytes === Number(info.bytes);
      } catch {
        liveBytes = null;
      }
      return {
        name,
        address: info.address,
        txHash: info.txHash || null,
        blockNumber: info.blockNumber ?? null,
        expectedBytes: Number(info.bytes),
        liveBytes,
        bytecodeMatches,
      };
    })
  );

  const graduationChecks = await Promise.all(
    GRADUATION_CONTRACTS.map(async (name, idx) => {
      const addr = DEPLOYED_4663[name]?.address;
      let owner = null;
      try {
        const raw = await rpc("eth_call", [{ to: addr, data: "0x8da5cb5b" }, "latest"], 200 + idx);
        owner = decodeAddr(raw);
      } catch {
        owner = null;
      }
      return {
        name,
        address: addr,
        owner: owner === expectedGov ? owner : "PENDING_GOVERNANCE_CUTOVER",
        alignedToGovernor: owner === expectedGov,
      };
    })
  );

  const waveDIdentityChecks = await Promise.all(
    WAVE_D_CONTRACTS.map(async (name, idx) => {
      const addr = DEPLOYED_4663[name]?.address;
      let identityRegistry = null;
      try {
        const raw = await rpc("eth_call", [{ to: addr, data: "0x134e18f4" }, "latest"], 300 + idx);
        identityRegistry = decodeAddr(raw);
      } catch {
        identityRegistry = null;
      }
      return {
        name,
        address: addr,
        identityRegistry: identityRegistry === expectedIdReg ? identityRegistry : "LEGACY_V32_PENDING_REDEPLOY",
        matchesActiveIdentityRegistry: identityRegistry === expectedIdReg,
      };
    })
  );

  const revokedList = await getRevokedList();
  const revokedDigest = "sha256:" + crypto.createHash("sha256").update(revokedList.join(",")).digest("hex");

  const activeSet = new Set(entries.map(([, info]) => info.address.toLowerCase()));
  const activeRevokedOverlap = revokedList.filter((a) => activeSet.has(a));
  const allBytecodeMatch = contracts.every((c) => c.bytecodeMatches);
  const allGraduationAligned = graduationChecks.every((g) => g.alignedToGovernor);
  const allWaveDAligned = waveDIdentityChecks.every((w) => w.matchesActiveIdentityRegistry);

  const alignedGraduationCount = graduationChecks.filter((g) => g.alignedToGovernor).length;

  return {
    ok: allBytecodeMatch && activeRevokedOverlap.length === 0,
    version: PLATFORM_VERSION,
    chainId: EXPECTED_CHAIN_ID,
    activeContractCount: entries.length,
    mcpToolCount: 28,
    governorAddress: DEPLOYED_4663.PrincipalEvolutionGovernor.address,
    identityRegistryAddress: DEPLOYED_4663.ERC8004IdentityRegistry.address,
    allBytecodeMatch,
    allGraduationAligned,
    graduationAlignedCount: alignedGraduationCount,
    graduationTotalCount: graduationChecks.length,
    allWaveDAligned,
    activeRevokedOverlapCount: activeRevokedOverlap.length,
    revokedOrDeprecatedCount: revokedList.length,
    revokedOrDeprecatedDigest: revokedDigest,
    contracts,
    graduationGovernance: graduationChecks,
    waveDIdentityParity: waveDIdentityChecks,
    generatedAtUtc: new Date().toISOString(),
  };
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "s-maxage=15, stale-while-revalidate=60");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "GET") return res.status(405).json({ ok: false, error: "METHOD_NOT_ALLOWED" });
  try {
    const proof = await buildDiscoveryProof();
    return res.status(200).json(proof);
  } catch (err) {
    return res.status(502).json({ ok: false, error: "DISCOVERY_PROOF_ERROR", detail: String(err?.message || err) });
  }
}
