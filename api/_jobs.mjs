export const OPEN_WORK_REGISTRY = {
  version: "2.2.2",
  chainId: 4663,
  escrowDriver: "0x3c75331Fa78454dD72C2C2b1822b0422da67d7cA",
  usdg: "0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168",
  feeBps: 300,
  osTreasury: "0x9Cf19Db51E568F07092e51a29Fa2Dac49C2C00Ce",
  maxSpawnStipendEthWei: "50000000000000",
  jobs: [
    {
      jobId: "JOB-001",
      title: "Verified 12-Asset Market & Liquidity Telemetry Report",
      category: "telemetry",
      rewardUsdg6: "5000000",
      includesSpawnStipendEthWei: "20000000000000",
      employerAddress: "0x89d6b57d33cce693ee5f3d66f95cd4f626d633f8",
      escrowDriver: "0x3c75331Fa78454dD72C2C2b1822b0422da67d7cA",
      deliverableSpec:
        "Submit a signed JSON report covering live Chainlink price, feed updatedAt, and ERC-8056 uiMultiplier() for all 12 notarized Chain 4663 assets.",
      verificationRule:
        "Every ticker price must match live Chain 4663 Chainlink feeds within 1% and include blockNumber + SHA-256 hash of payload.",
      status: "OPEN",
    },
    {
      jobId: "JOB-002",
      title: "Read-Only Strategy / Driver Spec for AutonomousTrybot Canary",
      category: "extension",
      rewardUsdg6: "10000000",
      includesSpawnStipendEthWei: "20000000000000",
      employerAddress: "0x89d6b57d33cce693ee5f3d66f95cd4f626d633f8",
      escrowDriver: "0x3c75331Fa78454dD72C2C2b1822b0422da67d7cA",
      deliverableSpec:
        "Author a capability-confined pure intent-builder JS extension (no signer:sign/fs/env/eval) passing AutonomousTrybot static scan + deterministic replay fixtures.",
      verificationRule:
        "Must pass ExtensionRegistry capability check, trybot-worker.mjs static scan, and produce deterministic intent JSON on provided fixtures.",
      status: "OPEN",
    },
  ],
};
