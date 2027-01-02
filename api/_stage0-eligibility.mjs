import {
  PLATFORM_VERSION,
  EXPECTED_CHAIN_ID,
  RPC_URL,
  DEPLOYED_4663, ALL_DEPLOYED_4663,
  EXTERNAL_ANCHORS_4663,
} from "./_contracts.mjs";
import syncHandler from "./capital-sync.mjs";

const ZERO_ADDR = "0x0000000000000000000000000000000000000000";
const BURN_ADDR = "0x000000000000000000000000000000000000dead";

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

const padAddr = (addr) => addr.slice(2).toLowerCase().padStart(64, "0");
const toBigInt = (hex) => (hex && hex !== "0x" ? BigInt(hex) : 0n);

async function getRevokedSet() {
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
  return set;
}

function decodeIsEligible(hex) {
  if (!hex || hex === "0x" || hex.length < 2 + 64 * 4) return { eligible: false, claimableUsdg6: "0", reason: "UNREADABLE" };
  try {
    const b = hex.slice(2);
    const eligible = BigInt("0x" + b.slice(0, 64)) !== 0n;
    const claimableUsdg6 = BigInt("0x" + b.slice(64, 128)).toString();
    const strLen = Number(BigInt("0x" + b.slice(192, 256)));
    const reason = strLen > 0 ? Buffer.from(b.slice(256, 256 + strLen * 2), "hex").toString("utf8") : "";
    return { eligible, claimableUsdg6, reason };
  } catch {
    return { eligible: false, claimableUsdg6: "0", reason: "DECODE_ERROR" };
  }
}

export function validateWorkerAddress(raw, revokedSet = new Set()) {
  const addr = String(raw || "").trim();
  if (!/^0x[0-9a-fA-F]{40}$/.test(addr)) return { ok: false, error: "INVALID_ADDRESS", reason: "worker must be a 0x-prefixed 40-hex EVM address" };
  const lower = addr.toLowerCase();
  if (lower === ZERO_ADDR) return { ok: false, error: "INVALID_ADDRESS", reason: "worker cannot be zero address" };
  if (lower === BURN_ADDR) return { ok: false, error: "INVALID_ADDRESS", reason: "worker cannot be burn address" };
  if (revokedSet.has(lower)) return { ok: false, error: "INVALID_ADDRESS", reason: "worker cannot be a revoked or superseded contract address" };
  return { ok: true, address: addr };
}

export async function queryStage0Eligibility(worker, { rpc = rpcCall } = {}) {
  const usdg = EXTERNAL_ANCHORS_4663.usdg;
  const v2 = DEPLOYED_4663.SubAgentEscrowDriverV2.address;
  const v1 = ALL_DEPLOYED_4663.SubAgentEscrowDriver.address;
  const vault = ALL_DEPLOYED_4663.Stage0StipendVault.address;
  const wPad = padAddr(worker);

  const [
    v2UsdgHex,
    nextEscrowIdHex,
    v1UsdgHex,
    v1WorkerClaimableHex,
    vaultEthHex,
    vaultClaimableHex,
    isEligHex,
    stipendPaidHex,
    stipendWeiHex,
    minClaimableHex,
    workerEthHex,
    workerUsdgHex,
  ] = await Promise.all([
    rpc("eth_call", [{ to: usdg, data: "0x70a08231" + padAddr(v2) }, "latest"], 1).catch(() => "0x0"),
    rpc("eth_call", [{ to: v2, data: "0x89cb29dd" }, "latest"], 2).catch(() => "0x0"),
    rpc("eth_call", [{ to: usdg, data: "0x70a08231" + padAddr(v1) }, "latest"], 3).catch(() => "0x0"),
    rpc("eth_call", [{ to: v1, data: "0x0ae49215" + wPad }, "latest"], 4).catch(() => "0x0"),
    rpc("eth_getBalance", [vault, "latest"], 5).catch(() => "0x0"),
    rpc("eth_call", [{ to: vault, data: "0xa8c93c17" + wPad }, "latest"], 6).catch(() => "0x0"),
    rpc("eth_call", [{ to: vault, data: "0x66e305fd" + wPad }, "latest"], 7).catch(() => "0x"),
    rpc("eth_call", [{ to: vault, data: "0x4a144710" + wPad }, "latest"], 8).catch(() => "0x0"),
    rpc("eth_call", [{ to: vault, data: "0x95470227" }, "latest"], 9).catch(() => "0x0"),
    rpc("eth_call", [{ to: vault, data: "0x7b8a5e27" }, "latest"], 10).catch(() => "0x0"),
    rpc("eth_getBalance", [worker, "latest"], 11).catch(() => "0x0"),
    rpc("eth_call", [{ to: usdg, data: "0x70a08231" + wPad }, "latest"], 12).catch(() => "0x0"),
  ]);

  const eligibility = decodeIsEligible(isEligHex);
  const stipendPaid = toBigInt(stipendPaidHex) !== 0n;
  const workerEthWei = toBigInt(workerEthHex);
  const stipendWei = toBigInt(stipendWeiHex);
  const minClaimableUsdg6 = toBigInt(minClaimableHex);
  const vaultClaimableUsdg6 = toBigInt(vaultClaimableHex);
  const v1Bal = toBigInt(v1UsdgHex);
  const v1WorkerBal = toBigInt(v1WorkerClaimableHex);

  let nextAction;
  if (stipendPaid) {
    nextAction = "Stipend already claimed. Complete work on SubAgentEscrowDriverV2 and call settleEscrow(escrowId) or USDG->WETH->ETH self-refill.";
  } else if (eligibility.eligible) {
    nextAction = `Eligible for permissionless Stage0StipendVault.dripStipend("${worker}") (${stipendWei.toString()} wei).`;
  } else if (workerEthWei >= stipendWei && stipendWei > 0n) {
    nextAction = "Worker already has enough ETH for bootstrap gas; create/complete a V2 escrow job via SubAgentEscrowDriverV2.createEscrowStage0.";
  } else {
    nextAction = `Employer must approve USDG and call SubAgentEscrowDriverV2.createEscrowStage0 (0x89e14078) on ${v2} with at least ${minClaimableUsdg6.toString()} USDG6 (legacy V1 funds do NOT qualify for V2 reputation proofs).`;
  }

  return {
    ok: true,
    version: PLATFORM_VERSION,
    chainId: EXPECTED_CHAIN_ID,
    worker,
    escrowV2: {
      address: v2,
      usdg6Balance: toBigInt(v2UsdgHex).toString(),
      nextEscrowId: toBigInt(nextEscrowIdHex).toString(),
      activeEscrowCount: toBigInt(nextEscrowIdHex) > 0n ? (toBigInt(nextEscrowIdHex) - 1n).toString() : "0",
      reputationProofEligible: true,
    },
    stipendVault: {
      address: vault,
      ethBalanceWei: toBigInt(vaultEthHex).toString(),
      stipendWei: stipendWei.toString(),
      minClaimableUsdg6: minClaimableUsdg6.toString(),
      claimableUsdgOfWorker: vaultClaimableUsdg6.toString(),
      stipendPaid,
      canDripStipend: eligibility.eligible && !stipendPaid,
      eligibilityReason: eligibility.reason,
    },
    legacyV1: {
      address: v1,
      legacyV1NonClaimableForStage0Usdg6: v1Bal.toString(),
      workerV1ClaimableUsdg6: v1WorkerBal.toString(),
      reputationProofEligible: false,
      note: "Legacy SubAgentEscrowDriver V1 funds are NOT eligible for V2 reputation proofs or V2 Stage 0 settlement.",
    },
    workerBalances: {
      ethWei: workerEthWei.toString(),
      usdg6: toBigInt(workerUsdgHex).toString(),
    },
    nextAction,
  };
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "s-maxage=10, stale-while-revalidate=30");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "GET") return res.status(405).json({ ok: false, error: "METHOD_NOT_ALLOWED" });
  const rawWorker = req.query?.worker || "";
  const revokedSet = await getRevokedSet();
  const check = validateWorkerAddress(rawWorker, revokedSet);
  if (!check.ok) return res.status(400).json(check);
  try {
    const result = await queryStage0Eligibility(check.address);
    return res.status(200).json(result);
  } catch (err) {
    return res.status(502).json({ ok: false, error: "STAGE0_QUERY_ERROR", detail: String(err?.message || err) });
  }
}
