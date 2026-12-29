import { PLATFORM_VERSION, EXPECTED_CHAIN_ID, DEPLOYED_4663, EXTERNAL_ANCHORS_4663 } from "./_contracts.mjs";
import syncHandler from "./capital-sync.mjs";

export const CAPITAL_MARKETS_SUITE_STATUS = "LIVE_ORDER_0071";
export const LIVE_CAPITAL_MARKETS_SUITE = Object.freeze([
  { issue: 279, contract: "PnLRevenueSplitter", address: DEPLOYED_4663.PnLRevenueSplitter.address },
  { issue: 280, contract: "AtomicSubcontractEscrow", address: DEPLOYED_4663.AtomicSubcontractEscrow.address },
  { issue: 281, contract: "ExternalGDPAccountant", address: DEPLOYED_4663.ExternalGDPAccountant.address },
  { issue: 282, contract: "UnderwritingSlashingVault", address: DEPLOYED_4663.UnderwritingSlashingVault.address },
]);
export const PENDING_CAPITAL_MARKETS_SUITE = Object.freeze([]);

const addr = (name) => DEPLOYED_4663[name].address;

export function capitalMarketsContracts() {
  return {
    principalCreditBus: addr("PrincipalCreditBus"),
    escrowArbitrator: addr("EscrowArbitrator"),
    revenueSplitter: null,
    swarmRevenueSplitter: "PER_SWARM_VIA_SWARM_FACTORY",
    swarmFactory: addr("SwarmFactory"),
    subAgentEscrowDriverV2: addr("SubAgentEscrowDriverV2"),
    x402SettlementProofDriver: addr("X402SettlementProofDriver"),
    pnlRevenueSplitter: addr("PnLRevenueSplitter"),
    atomicSubcontractEscrow: addr("AtomicSubcontractEscrow"),
    externalGDPAccountant: addr("ExternalGDPAccountant"),
    underwritingSlashingVault: addr("UnderwritingSlashingVault"),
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
  activeUnderwritingExposureUsdg6: "0x176686c2",
  totalPremiumRevenueUsdg6: "0x850c6176",
  totalStakedUsdg6: "0xe6ab2d7b",
  computeCapacityGpuHours: "0x79f970d8",
};

export async function readCapitalMarketsTelemetry(rpc) {
  const c = capitalMarketsContracts();
  const usdg = EXTERNAL_ANCHORS_4663.usdg;
  const computeStream = addr("ComputeStream");
  let id = 7000;
  const read = async (to, data) => {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const hex = await rpc("eth_call", [{ to, data }, "latest"], id++);
        if (/^0x[0-9a-fA-F]{64}$/.test(String(hex))) return BigInt(hex);
      } catch {
        // retry once
      }
    }
    return null;
  };
  const bal = (holder) => read(usdg, SEL.balanceOf + holder.slice(2).toLowerCase().padStart(64, "0"));
  const calls = [
    () => bal(c.principalCreditBus),
    () => read(c.principalCreditBus, SEL.nextFundedRepoId),
    () => read(c.principalCreditBus, SEL.totalFeesRemittedUsdg),
    () => read(c.principalCreditBus, SEL.maxLtvBps),
    () => bal(c.escrowArbitrator),
    () => read(c.escrowArbitrator, SEL.minJurorStake),
    () => read(c.escrowArbitrator, SEL.slashBps),
    () => read(c.escrowArbitrator, SEL.minQuorum),
    () => read(c.escrowArbitrator, SEL.votingDuration),
    () => read(c.swarmFactory, SEL.totalSwarms),
    () => read(computeStream, SEL.streamCount),
    () => bal(computeStream),
    () => read(c.subAgentEscrowDriverV2, SEL.nextEscrowId),
    () => read(c.underwritingSlashingVault, SEL.activeUnderwritingExposureUsdg6),
    () => read(c.underwritingSlashingVault, SEL.totalPremiumRevenueUsdg6),
    () => read(c.underwritingSlashingVault, SEL.totalStakedUsdg6),
    () => read(c.underwritingSlashingVault, SEL.computeCapacityGpuHours),
  ];
  const results = [];
  for (let i = 0; i < calls.length; i += 4) {
    results.push(...(await Promise.all(calls.slice(i, i + 4).map((fn) => fn()))));
  }
  const [
    creditBal, nextFunded, creditFees, maxLtv, arbBal, minStake, slashBps, quorum, duration,
    swarms, streams, streamBal, nextEscrow, uwExposure, uwPremiumRev, uwStaked, uwComputeCap,
  ] = results;
  const s = (v) => (v === null ? null : v.toString());
  const count = (next) => (next === null || next === 0n ? null : (next - 1n).toString());
  const reads = [
    creditBal, nextFunded, creditFees, maxLtv, arbBal, minStake, slashBps, quorum, duration,
    swarms, streams, streamBal, nextEscrow, uwExposure, uwPremiumRev, uwStaked, uwComputeCap,
  ];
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
      vaultDeployed: true,
      underwritingSlashingVault: c.underwritingSlashingVault,
      insuredExposureUsdg6: s(uwExposure),
      premiumRevenueUsdg6: s(uwPremiumRev),
      totalStakedUsdg6: s(uwStaked),
      computeCapacityGpuHours: s(uwComputeCap),
      source: "LIVE_ONCHAIN_UNDERWRITING_SLASHING_VAULT",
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
    swarmRevenueSplitter: "PER_SWARM_VIA_SWARM_FACTORY",
    revenueSplitterStatus: "PER_SWARM_VIA_SWARM_FACTORY",
    revenueSplitterNote: "No standalone legacy RevenueSplitter is deployed on Chain 4663; SwarmFactory.createSwarm deploys one per swarm. Realized-PnL vaults use live PnLRevenueSplitter (ORDER-0071).",
    computeStream: addr("ComputeStream"),
    osTreasuryRouter: addr("OSTreasuryRouter"),
    usdg: EXTERNAL_ANCHORS_4663.usdg,
    osFeeBps: 300,
    liveSuite: LIVE_CAPITAL_MARKETS_SUITE,
    pendingSuite: PENDING_CAPITAL_MARKETS_SUITE,
    mcp: { tool: "capital_build_phase3_tx", actions: ["arbitrator_vote", "subcontract_plan", "artifact_dvp_settle"] },
  });
}
