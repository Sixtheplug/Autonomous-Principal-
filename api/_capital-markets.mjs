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
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const read = async (to, data) => {
    try {
      const hex = await rpc("eth_call", [{ to, data }, "latest"], id++);
      if (/^0x[0-9a-fA-F]{64}$/.test(String(hex))) return BigInt(hex);
    } catch {
      // fail fast
    }
    return null;
  };
  const requests = [
    [usdg, SEL.balanceOf + c.principalCreditBus.slice(2).toLowerCase().padStart(64, "0")],
    [c.principalCreditBus, SEL.nextFundedRepoId],
    [c.principalCreditBus, SEL.totalFeesRemittedUsdg],
    [c.principalCreditBus, SEL.maxLtvBps],
    [usdg, SEL.balanceOf + c.escrowArbitrator.slice(2).toLowerCase().padStart(64, "0")],
    [c.escrowArbitrator, SEL.minJurorStake],
    [c.escrowArbitrator, SEL.slashBps],
    [c.escrowArbitrator, SEL.minQuorum],
    [c.escrowArbitrator, SEL.votingDuration],
    [c.swarmFactory, SEL.totalSwarms],
    [computeStream, SEL.streamCount],
    [usdg, SEL.balanceOf + computeStream.slice(2).toLowerCase().padStart(64, "0")],
    [c.subAgentEscrowDriverV2, SEL.nextEscrowId],
    [c.underwritingSlashingVault, SEL.activeUnderwritingExposureUsdg6],
    [c.underwritingSlashingVault, SEL.totalPremiumRevenueUsdg6],
    [c.underwritingSlashingVault, SEL.totalStakedUsdg6],
    [c.underwritingSlashingVault, SEL.computeCapacityGpuHours],
  ];
  let results = null;
  if (typeof rpc?.batch === "function") {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const raw = await rpc.batch(requests.map(([to, data]) => ({ method: "eth_call", params: [{ to, data }, "latest"] })));
        const parsed = raw.map((hex) => (/^0x[0-9a-fA-F]{64}$/.test(String(hex)) ? BigInt(hex) : null));
        if (!results) results = parsed;
        else results = results.map((prev, idx) => (prev !== null ? prev : parsed[idx]));
        if (results.every((v) => v !== null)) break;
      } catch {
        // backoff and retry
      }
      if (attempt === 0) await sleep(150);
    }
  }
  if (!results || results.some((v) => v === null)) {
    const base = results || new Array(requests.length).fill(null);
    await Promise.all(
      base.map(async (val, i) => {
        if (val === null) base[i] = await read(requests[i][0], requests[i][1]);
      })
    );
    results = base;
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

export const ORDER_0086_SECURITY_ADVISORY = Object.freeze({
  status: "TRACK_A_B_C_TEMPLATES_DEPLOYED_CLONE_MIGRATION_OPEN",
  oversightBatch: "ORDER-0098",
  liveStateExposure: "TRACK_C_CLONE_MIGRATION_PENDING",
  liveStateNote:
    "Track A & Track B hardened contracts are live via ORDER-0086/0096, and Track C PrincipalRiskKernelV321 (0x80976c5F662559CB4FeB76bBb726e0C3f9A95070) + PrincipalAccountFactoryV32 (0x95c73Bb4eC7962DE03B480B434D7b409ba5d862a) are live via ORDER-0090 (#528 and #390 resolved). Pending ORDER-0098: #696 (ExternalGDPAccountant 0x8A39...B47A & UnderwritingSlashingVault 0x6014...2C7E point identityRegistry() at staged v3.3 0xe095...3F86 until Principals #1-#10 migrate), #666 (EscrowArbitrator single-juror quorum), #669/#667 (DriverPackageStore constructor payment config & contested canary slash lock), #668 (SwarmTreasury active-member quorum), #670 (Stage0StipendVault currently holds 0 ETH), and #563/#398 (immutable Clones #1-#3 migration).",
  revokedPointerCutovers: [],
  pendingSecurityIssues: [563, 398, 696, 666, 669, 667, 668, 670],
});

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
    securityAdvisory: ORDER_0086_SECURITY_ADVISORY,
    mcp: { tool: "capital_build_phase3_tx", actions: ["arbitrator_vote", "subcontract_plan", "artifact_dvp_settle"] },
  });
}
