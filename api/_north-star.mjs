import { PLATFORM_VERSION, EXPECTED_CHAIN_ID, DEPLOYED_4663, EXTERNAL_ANCHORS_4663 } from "./_contracts.mjs";
import { ORDER_0086_SECURITY_ADVISORY } from "./_capital-markets.mjs";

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
    replicationBountyMarketUnsafe: false,
    replicationBountyMarketWarning: null,
    securityAdvisory: ORDER_0086_SECURITY_ADVISORY,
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
    endStatePillars: [
      {
        pillar: 1,
        id: "economies",
        title: "Economies (Continuous Thermodynamic Clearing Engine)",
        liveContracts: [
          DEPLOYED_4663.OSTreasuryRouter.address,
          DEPLOYED_4663.ComputeStream.address,
          DEPLOYED_4663.X402SettlementProofDriver.address,
          DEPLOYED_4663.SubAgentEscrowDriverV2.address,
          DEPLOYED_4663.EscrowArbitrator.address,
          DEPLOYED_4663.TaskOrderbook.address,
          DEPLOYED_4663.PnLRevenueSplitter.address,
          DEPLOYED_4663.AtomicSubcontractEscrow.address,
          DEPLOYED_4663.ExternalGDPAccountant.address,
          DEPLOYED_4663.UnderwritingSlashingVault.address,
        ],
        trackedGaps: [
          { issue: 663, severity: "high", detail: "UnderwritingSlashingVault.escrowArbitrator() points to retired 0x6361...BC1D; rewire in ORDER-0096 Track A" },
          { issue: 664, severity: "low", detail: "ExternalGDPAccountant._isInternalFlow cross-principal affiliate fix queued for ORDER-0096 Track A" },
          { issues: [621, 626, 627], status: "MILESTONE_2", detail: "Metered compute & bandwidth clearing market" },
        ],
      },
      {
        pillar: 2,
        id: "science_and_technology",
        title: "Science & Technology (Continuous Closed-Loop Planetary Discovery Engine)",
        liveContracts: [
          DEPLOYED_4663.StrategySealRegistry.address,
          DEPLOYED_4663.ResearchSandboxRegistry.address,
          DEPLOYED_4663.ProofCarryingArtifactRegistry.address,
          DEPLOYED_4663.EvolutionaryArchiveRegistry.address,
          DEPLOYED_4663.ReplicationBountyMarket.address,
          DEPLOYED_4663.CloudLabMilestoneEscrow.address,
          DEPLOYED_4663.SovereignIPRoyaltyVault.address,
        ],
        trackedGaps: [
          { status: "MILESTONE_3", detail: "Sandboxed Lean 4 / Z3 runner in proof-checker-worker.mjs (UNVERIFIED -> PROVED) and evidence schemas (#630-#632)" },
        ],
      },
      {
        pillar: 3,
        id: "planetary_infrastructure",
        title: "Planetary Infrastructure (Unified Cyber-Physical Backbone)",
        liveContracts: [
          DEPLOYED_4663.ServiceDirectory.address,
          DEPLOYED_4663.ExternalLiquidityBridgeDriver.address,
        ],
        trackedGaps: [
          { issues: [75, 600], status: "MILESTONE_2_TO_3", detail: "Audited bridgeOut adapter and planetary thermal/power telemetry" },
        ],
      },
      {
        pillar: 4,
        id: "governance_and_leadership",
        title: "Governance & Leadership (Protocol-Enforced Coordination)",
        liveContracts: [
          DEPLOYED_4663.PrincipalEvolutionGovernor.address,
          DEPLOYED_4663.DriverPackageStore.address,
          DEPLOYED_4663.ERC8004IdentityRegistry.address,
          DEPLOYED_4663.PrincipalAccountFactoryV32.address,
          DEPLOYED_4663.SwarmFactory.address,
        ],
        trackedGaps: [
          { issue: 662, severity: "high", detail: "Legacy Governor 0xF5cF...016b driverPackageStore() points to retired 0xBf6a...25e8; resolved in ORDER-0096 Track B (Governor v3.3)" },
          { issues: [395, 620, 628, 429, 398, 563], status: "MILESTONE_1_ORDER_0096", detail: "Governor v3.3 quorum/snapshot/CrisisCoordinatorLease, 24h key rotation, and sovereign clone rebinding" },
        ],
      },
      {
        pillar: 5,
        id: "military_and_defense",
        title: "Military & Defense (Microsecond Cyber-Physical Immune System)",
        liveContracts: [
          DEPLOYED_4663.TEEAttestationValidator.address,
          DEPLOYED_4663.IntelTDXDCAPVerifier.address,
          DEPLOYED_4663.PrincipalBrowserPolicyModule.address,
        ],
        trackedGaps: [
          { status: "MILESTONE_4", detail: "Automated pre-expiry TEE renewal in daemon.mjs, dead-man zeroization, and continuous bonded red-team market" },
        ],
      },
    ],
    v33Roadmap: {
      specPath: "docs/V33_GOVERNANCE_AND_SOVEREIGN_LIFECYCLE_SPEC.md",
      milestones: [
        { milestone: 1, name: "v3.3 Governance Quorum, Sovereign Key Rotation & Clone Upgradeability", target: "ORDER-0096 Track B", issues: [395, 398, 563, 429, 620, 628, 662] },
        { milestone: 2, name: "Thermodynamic & Compute Resource Clearing Layer", issues: [600, 621, 626, 627] },
        { milestone: 3, name: "Lights-Out Vericoding & Self-Driving Labs", issues: [630, 631, 632] },
        { milestone: 4, name: "Zero-Trust Immune System & Substrate Sovereignty", issues: [] },
      ],
    },
    pendingOrder0096Advisories: [
      { issue: 662, severity: "high", contract: "PrincipalEvolutionGovernor", pointer: "driverPackageStore()", current: "0xBf6ac47AAF0Eb63883911e9d7A3cc14eDca125e8", expected: DEPLOYED_4663.DriverPackageStore.address },
      { issue: 663, severity: "high", contract: "UnderwritingSlashingVault", pointer: "escrowArbitrator()", current: "0x636157049cf7C5349F370d76141444aDF0DFBC1D", expected: DEPLOYED_4663.EscrowArbitrator.address },
    ],
    mcp: {
      tool: "capital_build_phase3_tx",
      northStarActions: ["proof_bundle_anchor", "cloudlab_milestone_settle"],
    },
  });
}
