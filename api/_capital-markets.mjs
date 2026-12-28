import { PLATFORM_VERSION, EXPECTED_CHAIN_ID, DEPLOYED_4663, EXTERNAL_ANCHORS_4663 } from "./_contracts.mjs";
import syncHandler from "./capital-sync.mjs";

export const CAPITAL_MARKETS_SUITE_STATUS = "PENDING_ORDER_0071_OVERSIGHT";
export const PENDING_CAPITAL_MARKETS_SUITE = Object.freeze([
  { issue: 279, contract: "PnLRevenueSplitter" },
  { issue: 280, contract: "AtomicSubcontractEscrow" },
  { issue: 281, contract: "ExternalGDPAccountant" },
  { issue: 282, contract: "UnderwritingSlashingVault" },
]);

const addr = (name) => DEPLOYED_4663[name].address;

export function capitalMarketsContracts() {
  return {
    principalCreditBus: addr("PrincipalCreditBus"),
    escrowArbitrator: addr("EscrowArbitrator"),
    revenueSplitter: null,
    swarmFactory: addr("SwarmFactory"),
    subAgentEscrowDriverV2: addr("SubAgentEscrowDriverV2"),
    x402SettlementProofDriver: addr("X402SettlementProofDriver"),
  };
}

let revokedCache = null;
export async function loadRevokedSet() {
  if (revokedCache) return revokedCache;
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
  if (set.size < 105) throw new Error(`DENYLIST_INCOMPLETE:${set.size}`);
  revokedCache = set;
  return set;
}

const SEL = {
  balanceOf: "0x70a08231",
  nextFundedRepoId: "0x8c611717",
  totalFeesRemittedUsdg: "0x8cf190cc",
  maxLtvBps: "0x1bfaae1d",
  minJurorStake: "0x276ae811",
  slashBps: "0x0681e651",
  minQuorum: "0xb5a127e5",
  votingDuration: "0x132002fc",
  totalSwarms: "0xab11cf99",
  streamCount: "0x89d0e119",
  nextEscrowId: "0x89cb29dd",
};

export async function readCapitalMarketsTelemetry(rpc) {
  const c = capitalMarketsContracts();
  const usdg = EXTERNAL_ANCHORS_4663.usdg;
  const computeStream = addr("ComputeStream");
  let id = 7000;
  const read = async (to, data) => {
    try {
      const hex = await rpc("eth_call", [{ to, data }, "latest"], id++);
      return /^0x[0-9a-fA-F]{64}$/.test(String(hex)) ? BigInt(hex) : null;
    } catch {
      return null;
    }
  };
  const bal = (holder) => read(usdg, SEL.balanceOf + holder.slice(2).toLowerCase().padStart(64, "0"));
  const [creditBal, nextFunded, creditFees, maxLtv, arbBal, minStake, slashBps, quorum, duration, swarms, streams, streamBal, nextEscrow] =
    await Promise.all([
      bal(c.principalCreditBus),
      read(c.principalCreditBus, SEL.nextFundedRepoId),
      read(c.principalCreditBus, SEL.totalFeesRemittedUsdg),
      read(c.principalCreditBus, SEL.maxLtvBps),
      bal(c.escrowArbitrator),
      read(c.escrowArbitrator, SEL.minJurorStake),
      read(c.escrowArbitrator, SEL.slashBps),
      read(c.escrowArbitrator, SEL.minQuorum),
      read(c.escrowArbitrator, SEL.votingDuration),
      read(c.swarmFactory, SEL.totalSwarms),
      read(computeStream, SEL.streamCount),
      bal(computeStream),
      read(c.subAgentEscrowDriverV2, SEL.nextEscrowId),
    ]);
  const s = (v) => (v === null ? null : v.toString());
  const count = (next) => (next === null || next === 0n ? null : (next - 1n).toString());
  const reads = [creditBal, nextFunded, creditFees, maxLtv, arbBal, minStake, slashBps, quorum, duration, swarms, streams, streamBal, nextEscrow];
  return {
    fabricated: false,
    readOnly: true,
    liveReadsAvailable: reads.every((v) => v !== null),
    onchainCapitalMarketsSuiteStatus: CAPITAL_MARKETS_SUITE_STATUS,
    contracts: c,
    credit: {
      principalCreditBus: c.principalCreditBus,
      usdgBalance: s(creditBal),
      fundedReposOpened: count(nextFunded),
      totalFeesRemittedUsdg6: s(creditFees),
      maxLtvBps: s(maxLtv),
    },
    arbitration: {
      escrowArbitrator: c.escrowArbitrator,
      jurorStakeUsdg6Balance: s(arbBal),
      minJurorStakeUsdg6: s(minStake),
      slashBps: s(slashBps),
      minQuorum: s(quorum),
      votingDurationSec: s(duration),
    },
    swarms: { swarmFactory: c.swarmFactory, totalSwarms: s(swarms) },
    compute: { computeStream, streamCount: s(streams), usdgBalance: s(streamBal) },
    escrow: { subAgentEscrowDriverV2: c.subAgentEscrowDriverV2, escrowsCreated: count(nextEscrow) },
    underwriting: {
      vaultDeployed: false,
      underwritingSlashingVault: null,
      insuredExposureUsdg6: null,
      premiumRevenueUsdg6: null,
      source: "NO_ONCHAIN_UNDERWRITING_VAULT",
    },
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
  const contracts = capitalMarketsContracts();
  return res.status(200).json({
    ok: true,
    version: PLATFORM_VERSION,
    chainId: EXPECTED_CHAIN_ID,
    readOnly: true,
    unsignedOnly: true,
    onchainCapitalMarketsSuiteStatus: CAPITAL_MARKETS_SUITE_STATUS,
    ...contracts,
    contracts,
    revenueSplitterStatus: "PER_SWARM_VIA_SWARM_FACTORY",
    revenueSplitterNote: "No standalone RevenueSplitter is deployed on Chain 4663; SwarmFactory.createSwarm deploys one per swarm.",
    computeStream: addr("ComputeStream"),
    osTreasuryRouter: addr("OSTreasuryRouter"),
    usdg: EXTERNAL_ANCHORS_4663.usdg,
    osFeeBps: 300,
    pendingSuite: PENDING_CAPITAL_MARKETS_SUITE,
    mcp: { tool: "capital_build_phase3_tx", actions: ["arbitrator_vote", "subcontract_plan", "artifact_dvp_settle"] },
  });
}
