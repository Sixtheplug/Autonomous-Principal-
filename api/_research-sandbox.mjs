import {
  PLATFORM_VERSION,
  EXPECTED_CHAIN_ID,
  DEPLOYED_4663,
} from "./_contracts.mjs";

export const RESEARCH_SANDBOX_CAPS = {
  maxCallUsdg6: 500000,
  maxDailyUsdg6: 25000000,
  maxExperimentsPerDay: 12,
  solvencyFloorUsdg6: 5000000,
  minOosSessions: 15,
  maxPromotionsPerWeek: 2,
  minMarginBps: 25,
};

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
  return res.status(200).json({
    ok: true,
    version: PLATFORM_VERSION,
    chainId: EXPECTED_CHAIN_ID,
    spec: "Blood App Spec 6",
    issue: 400,
    readOnly: true,
    unsignedOnly: true,
    onchainRegistryStatus: "LIVE_ORDER_0104",
    caps: RESEARCH_SANDBOX_CAPS,
    maxCallUsdg6: RESEARCH_SANDBOX_CAPS.maxCallUsdg6,
    maxDailyUsdg6: RESEARCH_SANDBOX_CAPS.maxDailyUsdg6,
    maxExperimentsPerDay: RESEARCH_SANDBOX_CAPS.maxExperimentsPerDay,
    solvencyFloorUsdg6: RESEARCH_SANDBOX_CAPS.solvencyFloorUsdg6,
    minOosSessions: RESEARCH_SANDBOX_CAPS.minOosSessions,
    maxPromotionsPerWeek: RESEARCH_SANDBOX_CAPS.maxPromotionsPerWeek,
    minMarginBps: RESEARCH_SANDBOX_CAPS.minMarginBps,
    researchSandboxRegistry: DEPLOYED_4663.ResearchSandboxRegistry.address,
    strategySealRegistry: DEPLOYED_4663.StrategySealRegistry?.address || null,
    strategySealRegistryStatus: "RETIRED_COUNTER_PURPOSE_ORDER_0103",
    stateAnchor: DEPLOYED_4663.StateAnchor.address,
    scorerVersion: "1.0.0",
    scorerArtifactUri: "https://www.autonomousprincipal.com/capital/v1/research-scorer-v1.json",
    scorerArtifactKeccak256: "0x094df650cd634447a478176ae62b56fc91f11e29d79c7e983830f867d10623e9",
    scorerArtifactSha256: "0xa4f994dad33b6381417075a646d6e1437a10c56110eb35d6397da70cf3bb1fb9",
    onchainFrozenScorerHash: "0x094df650cd634447a478176ae62b56fc91f11e29d79c7e983830f867d10623e9",
    onchainFrozenScorerHashStatus: "COMMITTED_ORDER_0104",
    depositSandboxUnsafe: false,
    withdrawSandboxSupported: true,
    depositWarning: `ORDER-0104 ResearchSandboxRegistry (${DEPLOYED_4663.ResearchSandboxRegistry.address}) is live with committed frozenScorerHash() 0x094df650cd634447a478176ae62b56fc91f11e29d79c7e983830f867d10623e9 (research-scorer-v1.json), immutable OOS decisions, independent evaluator attestation, and withdrawSandbox(uint256) custody recovery.`,
    onchainDecisionSpecUri: "https://www.autonomousprincipal.com/capital/v1/research-scorer-onchain-decision-rule.json",
    onchainDecisionRule: {
      minMarginBps: 25,
      complexityPenaltyThresholdExclusiveBps: 50,
      formula: "if (crashed) CRASH; else if (candidateScore > baselineScore && (candidateScore - baselineScore) >= 25 && (complexityScore <= baselineComplexity || (candidateScore - baselineScore) > 50)) KEEP; else DISCARD",
    },
    riskBounds: {
      maxDailyDrawdownBps: 300,
      maxSingleAssetBps: 2000,
    },
  });
}
