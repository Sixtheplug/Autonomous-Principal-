import { PLATFORM_VERSION, EXPECTED_CHAIN_ID, DEPLOYED_4663, EXTERNAL_ANCHORS_4663 } from "./_contracts.mjs";

export const NORTH_STAR_STATUS = "PENDING_ORDER_0073_OVERSIGHT";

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
    mandate: "MANDATE-00",
    doctrinePath: "docs/MACHINE_CIVILIZATION_NORTH_STAR.md",
    activeContracts: Object.keys(DEPLOYED_4663).length,
    onchainVericodingAndCloudLabStatus: NORTH_STAR_STATUS,
    stack: {
      matterLayer: {
        collateralAndFeeds: DEPLOYED_4663.NotarizedRegistry.address,
        swapDriverV32: DEPLOYED_4663.UniswapStockSwapDriverV32.address,
        yieldDriverV32: DEPLOYED_4663.MorphoYieldDriverV32.address,
        hedgeDriverV32: DEPLOYED_4663.LighterHedgeDriverV32.address,
        computeStream: DEPLOYED_4663.ComputeStream.address,
        usdg: EXTERNAL_ANCHORS_4663.usdg,
      },
      agencyLayer: {
        identityRegistry: DEPLOYED_4663.ERC8004IdentityRegistry.address,
        reputationRegistry: DEPLOYED_4663.ERC8004ReputationRegistry.address,
        validationRegistry: DEPLOYED_4663.ERC8004ValidationRegistry.address,
        teeValidator: DEPLOYED_4663.TEEAttestationValidator.address,
        stateAnchor: DEPLOYED_4663.StateAnchor.address,
        governor: DEPLOYED_4663.PrincipalEvolutionGovernor.address,
        osTreasuryRouter: DEPLOYED_4663.OSTreasuryRouter.address,
      },
      instrumentalFloor: {
        stage0StipendVault: DEPLOYED_4663.Stage0StipendVault.address,
        x402SettlementProofDriver: DEPLOYED_4663.X402SettlementProofDriver.address,
        subAgentEscrowDriverV2: DEPLOYED_4663.SubAgentEscrowDriverV2.address,
        strategySealRegistry: DEPLOYED_4663.StrategySealRegistry.address,
        researchSandboxRegistry: DEPLOYED_4663.ResearchSandboxRegistry.address,
        osFeeBps: 300,
      },
      terminalApex: {
        pnlRevenueSplitter: DEPLOYED_4663.PnLRevenueSplitter.address,
        atomicSubcontractEscrow: DEPLOYED_4663.AtomicSubcontractEscrow.address,
        externalGDPAccountant: DEPLOYED_4663.ExternalGDPAccountant.address,
        underwritingSlashingVault: DEPLOYED_4663.UnderwritingSlashingVault.address,
        pendingOrder0073Contracts: [
          "ProofCarryingArtifactRegistry",
          "AdversarialReplicationMarket",
          "CloudLabMilestoneEscrow",
          "EvolutionaryArchiveRegistry",
          "SovereignIPRoyaltyVault",
        ],
      },
    },
    mcp: {
      tool: "capital_build_phase3_tx",
      northStarActions: ["proof_bundle_anchor", "cloudlab_milestone_settle"],
    },
  });
}
