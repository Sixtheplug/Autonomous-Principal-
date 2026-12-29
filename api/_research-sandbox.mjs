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
    onchainRegistryStatus: "LIVE_ORDER_0069",
    caps: RESEARCH_SANDBOX_CAPS,
    maxCallUsdg6: RESEARCH_SANDBOX_CAPS.maxCallUsdg6,
    maxDailyUsdg6: RESEARCH_SANDBOX_CAPS.maxDailyUsdg6,
    maxExperimentsPerDay: RESEARCH_SANDBOX_CAPS.maxExperimentsPerDay,
    solvencyFloorUsdg6: RESEARCH_SANDBOX_CAPS.solvencyFloorUsdg6,
    minOosSessions: RESEARCH_SANDBOX_CAPS.minOosSessions,
    maxPromotionsPerWeek: RESEARCH_SANDBOX_CAPS.maxPromotionsPerWeek,
    minMarginBps: RESEARCH_SANDBOX_CAPS.minMarginBps,
    researchSandboxRegistry: DEPLOYED_4663.ResearchSandboxRegistry.address,
    strategySealRegistry: DEPLOYED_4663.StrategySealRegistry.address,
    stateAnchor: DEPLOYED_4663.StateAnchor.address,
    depositSandboxUnsafe: true,
    depositWarning: "ResearchSandboxRegistry (0xB9b03F7CE485640D78185D57101A6BE8A37A8A3E) currently has no withdrawal/refund path. Do NOT call depositSandbox (0xa06f5174) until ORDER-0075 replaces the contract and strips the selector from signer-worker.mjs.",
    riskBounds: {
      maxDailyDrawdownBps: 300,
      maxSingleAssetBps: 2000,
    },
  });
}
