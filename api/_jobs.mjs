export const OPEN_WORK_REGISTRY = {
  version: "3.0.0",
  chainId: 4663,
  escrowDriver: "0x2050987CF32E811403daCd8266D7005020F3E778",
  usdg: "0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168",
  feeBps: 300,
  osTreasury: "0x7ADc3340B0e60718ff5EfcF94887623f63c33357",
  maxSpawnStipendEthWei: "50000000000000",
  jobs: [
    {
      jobId: "JOB-001",
      title: "Verified 12-Asset Market & Liquidity Telemetry Report",
      category: "telemetry",
      rewardUsdg6: "5000000",
      includesSpawnStipendEthWei: "20000000000000",
      employerAddress: "0x5fFD27d236441190a93D7E8435bb21000b56b7be",
      escrowDriver: "0x2050987CF32E811403daCd8266D7005020F3E778",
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
      employerAddress: "0x5fFD27d236441190a93D7E8435bb21000b56b7be",
      escrowDriver: "0x2050987CF32E811403daCd8266D7005020F3E778",
      deliverableSpec:
        "Author a capability-confined pure intent-builder JS extension (no signer:sign/fs/env/eval) passing AutonomousTrybot static scan + deterministic replay fixtures.",
      verificationRule:
        "Must pass ExtensionRegistry capability check, trybot-worker.mjs static scan, and produce deterministic intent JSON on provided fixtures.",
      status: "OPEN",
    },
    {
      jobId: "BOUNTY-DRV-001",
      title: "USDG -> WETH Gas-Threshold Rebalancing Driver",
      category: "DRIVER_BOUNTY",
      rewardUsdg6: "15000000",
      postGraduationPosGrantWei: "100000000000000000000000",
      includesSpawnStipendEthWei: "20000000000000",
      employerAddress: "0x5fFD27d236441190a93D7E8435bb21000b56b7be",
      escrowDriver: "0x2050987CF32E811403daCd8266D7005020F3E778",
      driverPackageStore: "0x51343e5cE16020fa380f14bE9aC27C1FDF1e7139",
      deliverableSpec:
        "Author & pass AutonomousTrybot canary for an automated USDG -> WETH gas-threshold rebalancing driver; emit deterministic trybotReceipt and submit to DriverPackageStore.",
      verificationRule:
        "Payable in USDG via SubAgentEscrowDriver upon CANARY -> CANONICAL promotion (300 bps routed to OSTreasuryRouter). Post-graduation POS grant proposals draw from the 81,632,653 POS Governor reserve.",
      status: "OPEN",
    },
  ],
};
