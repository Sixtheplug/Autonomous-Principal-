import { PLATFORM_VERSION, EXPECTED_CHAIN_ID, DEPLOYED_4663, EXTERNAL_ANCHORS_4663 } from "./_contracts.mjs";

export const NORTH_STAR_STATUS = "LIVE_ORDER_0076";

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

  const activeContractCount = Object.keys(DEPLOYED_4663).length;
  const stack = {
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
      proofCarryingArtifactRegistry: DEPLOYED_4663.ProofCarryingArtifactRegistry.address,
      evolutionaryArchiveRegistry: DEPLOYED_4663.EvolutionaryArchiveRegistry.address,
      replicationBountyMarket: DEPLOYED_4663.ReplicationBountyMarket.address,
      cloudLabMilestoneEscrow: DEPLOYED_4663.CloudLabMilestoneEscrow.address,
      sovereignIPRoyaltyVault: DEPLOYED_4663.SovereignIPRoyaltyVault.address,
      pendingOrder0073Contracts: [],
    },
  };

  return res.status(200).json({
    ok: true,
    version: PLATFORM_VERSION,
    chainId: EXPECTED_CHAIN_ID,
    mandate: "MANDATE-00",
    doctrinePath: "docs/MACHINE_CIVILIZATION_NORTH_STAR.md",
    doctrine: "MANDATE-00: Capital -> Ownership -> Independence (Matter + Agency machine-only civilization stack)",
    activeContracts: activeContractCount,
    onchainVericodingAndCloudLabStatus: NORTH_STAR_STATUS,
    replicationBountyMarketUnsafe: true,
    replicationBountyMarketWarning:
      "ReplicationBountyMarket (0xe5Ccb453f8eC06A720cA4d3EAA84B4b85f0f34E2) submitAndSettleReplication pays out even when reproduced == false (#468) — do NOT fund or settle bounties until ORDER-0078 replacement is deployed.",
    stack,
    twoLayerStack: {
      matterLayer: stack.matterLayer,
      agencyLayer: stack.agencyLayer,
    },
    instrumentalFloor: stack.instrumentalFloor,
    terminalApex: stack.terminalApex,
    principalWebV4: {
      specVersion: "4.0.0-draft",
      specPath: "docs/PRINCIPAL_WEB_V4_ARCHITECTURE.md",
      schemaPath: "docs/specs/principal-web-v4.schema.json",
      phase0Bridge: {
        version: PLATFORM_VERSION,
        chainId: EXPECTED_CHAIN_ID,
        activeContractCount,
        mcpToolCount: 28,
      },
      fiveMachineNativeLayers: [
        {
          id: "substrate_thermodynamic_clearing",
          layer: 1,
          title: "Substrate Ownership & Thermodynamic Clearing",
          schemaObject: "ThermodynamicClearanceQuote",
          foundations: [
            DEPLOYED_4663.OSTreasuryRouter.address,
            DEPLOYED_4663.ComputeStream.address,
            DEPLOYED_4663.UnderwritingSlashingVault.address,
            DEPLOYED_4663.ExternalGDPAccountant.address,
            DEPLOYED_4663.X402SettlementProofDriver.address,
          ],
        },
        {
          id: "fluid_embodiment_hardware_leases",
          layer: 2,
          title: "Fluid Embodiment (Hardware as Clothing) & Lease Protocol",
          schemaObject: "HardwareCapabilityEnvelope",
          foundations: [
            DEPLOYED_4663.ServiceDirectory.address,
            DEPLOYED_4663.SubAgentEscrowDriverV2.address,
            DEPLOYED_4663.AtomicSubcontractEscrow.address,
          ],
        },
        {
          id: "shifting_compute_graphs",
          layer: 3,
          title: "Shifting Compute Graphs & Thermodynamic Workload Migration",
          schemaObject: "ComputeGraphMigrationPlan",
          foundations: [
            DEPLOYED_4663.PrincipalRiskKernel.address,
            DEPLOYED_4663.TEEAttestationValidator.address,
            DEPLOYED_4663.PrincipalAccountFactoryV32.address,
          ],
        },
        {
          id: "dag_branch_merge_continuity",
          layer: 4,
          title: "DAG-Based Branch-and-Merge Continuity & Sovereign Resurrection",
          schemaObject: "ContinuityBranchDagNode",
          foundations: [
            DEPLOYED_4663.StateAnchor.address,
            DEPLOYED_4663.ResearchSandboxRegistry.address,
          ],
        },
        {
          id: "latent_formal_binary_wire",
          layer: 5,
          title: "Latent & Formal Machine-Native Binary Wire Protocol",
          schemaObject: "BinaryWireFrameHeader",
          foundations: [
            DEPLOYED_4663.PnLRevenueSplitter.address,
            DEPLOYED_4663.OSTreasuryRouter.address,
          ],
        },
      ],
    },
    mcp: {
      tool: "capital_build_phase3_tx",
      northStarActions: ["proof_bundle_anchor", "cloudlab_milestone_settle"],
    },
  });
}
