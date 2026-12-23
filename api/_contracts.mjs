export const PLATFORM_VERSION = "2.2.2";
export const EXPECTED_CHAIN_ID = 4663;
export const RPC_URL = process.env.ROBINHOOD_RPC_URL || "https://rpc.mainnet.chain.robinhood.com";
export const CONTRACT_CAP_BYTES = 98304;
export const OS_TEST_SUITE = "27/27 Pass";
export const BROWSER_TEST_SUITE = "20/20 Pass";
export const HARDWARE_REQUIREMENT = "NONE — commodity Linux/Docker or any EVM signer";
export const FEE_ENFORCEMENT = "BYTECODE_ENFORCED_300_BPS";
export const CUSTODY_MODEL = "DIRECT_PRINCIPAL_OWNERSHIP_USDG_AND_RWA";
export const PROPERTY_RIGHTS_AUDIT = "ZERO_SEIZURE_PATHS";
export const AUTONOMOUS_GAS_REFILL_ASSET = "WETH";

export const EXTERNAL_ANCHORS_4663 = {
  entryPointV08: "0x4337084D9E255Ff0702461CF8895CE9E3b5Ff108",
  safe4337ModuleV03: "0x75cf11467937ce3F2f357CE24ffc3DBF8fD5c226",
  lighterDomain: "0x94bAB9693Ba2f6358507eFfcbd372b0660AFfF9d",
  chainlinkDataStreamsVerifier: "0xcE73c8ad08CBDEaCa6078BF0627C8fe0a9a536E7",
  steakhouseUsdgVaultV2: "0xBeEff033F34C046626B8D0A041844C5d1A5409dd",
  usdg: "0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168",
  weth: "0x0Bd7D308f8E1639FAb988df18A8011f41EAcAD73",
  ethUsdFeed: "0x78F3556b67E17Df817D51Ef5a990cDaF09E8d3A9",
  uniswapV4PoolManager: "0x8366a39CC670B4001A1121B8F6A443A643e40951",
  permanentLocker: "0x89dE22BbFe685949c3DA95287FeE6B7e260383f8",
  sequencerUptimeFeed: "0x0000000000000000000000000000000000000000",
  arbSys: "0x0000000000000000000000000000000000000064",
  arbGasInfo: "0x000000000000000000000000000000000000006C",
};

export const DEPLOYED_4663 = {
  NotarizedRegistry: { phase: "1/5", address: "0x8A694a6a87e017860c49739161f0Ce21B0587b9F", txHash: "0xb7ba14c1d223bd3ff9e755925453f57a7d8d53b0341ee7a502f8ee2e0d67b6fa", blockNumber: 144664293, bytes: 2913, capPct: 3.0 },
  OSTreasuryRouter: { phase: "5", address: "0x9Cf19Db51E568F07092e51a29Fa2Dac49C2C00Ce", txHash: "0x42da82c51a280fde6ba9168d10fc58f2adf7dbd1bf0c9931281bf22fe2343f39", blockNumber: 144709958, bytes: 3600, capPct: 3.7 },
  ERC8004IdentityRegistry: { phase: "3/5", address: "0x611A4A1a65085265c0652a1bACdfdCc936F8339F", txHash: "0x03143db7cf6f4737be533882d282a71f54a7a5d0ffc56e3d35a56d07b37f95cd", blockNumber: 144709994, bytes: 3082, capPct: 3.1 },
  ERC8004ReputationRegistry: { phase: "3", address: "0x077e3E71Af4b6a64DdaCe2dD067C57458F8D7Fe7", txHash: "0x7a4243e5fd507a74b162d90767537c015a7b20bdcc34d4b597bd5d1acfa8e896", blockNumber: 144710035, bytes: 1163, capPct: 1.2 },
  ERC8004ValidationRegistry: { phase: "5", address: "0xd03B58630F5981b99742E805a777CB3CA4124cd7", txHash: "0x5b51e197c60dda8180fb31bc42cea22d2e9aeb0d0913ae2c78c025a898213c50", blockNumber: 144710076, bytes: 2075, capPct: 2.1 },
  TEEAttestationValidator: { phase: "3/5", address: "0xEb3D9444991a10D9fB515eA01cE4D9AcD05bFfD8", txHash: "0x94aeec8cfc70bba8c5051b91521e404a4ab02d8381e1e28466d6bd52016367db", blockNumber: 144710111, bytes: 2053, capPct: 2.1 },
  PrincipalAccountFactory: { phase: "5", address: "0xBc16d8a6670f2705c7ee3eC8feA2BC2e335AAd79", txHash: "0x48d2fcd4937826aaa8763d36fe335b9d7d7c9bd63002ce27556c05bdbfc44f75", blockNumber: 144710152, bytes: 1484, capPct: 1.5 },
  PrincipalEvolutionGovernor: { phase: "5", address: "0xdaE8D306bcc2586a8735ab5577E972Dc4AfcbAa7", txHash: "0x2891b0f02aea3ddffdbd58328079aa559054f0d93695e3ca718365c975c941aa", blockNumber: 144710194, bytes: 6547, capPct: 6.7 },
  DriverPackageStore: { phase: "5", address: "0x8D64D7A35F042752c10cA9C9E3F65761d1e060D4", txHash: "0x6f9c126e55000ba7738a9252b5afb7995d4ef557712abe5276df1b3c77be6791", blockNumber: 144710233, bytes: 4456, capPct: 4.5 },
  PrincipalCreditBus: { phase: "5", address: "0xE4285e4CD0dFA8520b1e994Eb06D98a5B6423D02", txHash: "0x6d078ef25700d92d02131e2d16f01fe306331506603679775424da69d67fd9cd", blockNumber: 144722923, bytes: 8602, capPct: 8.8 },
  UniswapStockSwapDriver: { phase: "3", address: "0xB633639fE33274C372cEe85bdF491362929CB0bE", txHash: "0x30a5db3617bcb7dce3a45bbbaed963c409047a3a1990e135e1d9930dc79e0329", blockNumber: 144731080, bytes: 6867, capPct: 7.0 },
  LighterHedgeDriver: { phase: "3", address: "0xeE7DF47A0095E992B3B83fBd973Af7bce20e69bA", txHash: "0xda88342909430b0b59a062011de234aef020831e62e7e1d611067638a290a6f4", blockNumber: 144722851, bytes: 4677, capPct: 4.8 },
  SubAgentEscrowDriver: { phase: "3", address: "0x3c75331Fa78454dD72C2C2b1822b0422da67d7cA", txHash: "0xfa1e6a7d1fb5813b5129e291f68f7b4112936f9790805656c4fd30028faaa0e2", blockNumber: 144722888, bytes: 5241, capPct: 5.3 },
  MorphoYieldDriver: { phase: "1", address: "0xb3C1C5b0BA3ddC477c6Ffe21DBB62E02aACE9eB3", txHash: "0xff5b8192e64007d33a3a54bc02d96e55d9e2af18d9b9f1a4c5306f168c01111f", blockNumber: 144722786, bytes: 4084, capPct: 4.2 },
  PrincipalRiskKernel: { phase: "1", address: "0x26Bce9d87D85C575289FF7e4a1A017C558f51A58", txHash: "0xf4e4cc65ccf327922290f632d79e151f37ac863385c3e5e4f57d5b4afddbe7ea", blockNumber: 144710466, bytes: 9737, capPct: 9.9 },
  PrincipalBrowserPolicyModule: { phase: "4", address: "0x1626a1958BB974331f526051bf3a68be9EF9156e", txHash: "0x085018a5b31db4a52c47241c6da514a45aed32d42371af529dade3665c7d5907", blockNumber: 144710509, bytes: 5009, capPct: 5.1 },
  PrincipalOSBondingCurve: { phase: "token", address: "0x27Df4c71cA997FAFE6b0b1B45646112FfBFD15c4", txHash: "0x619883ccd2752a2906ebacbf7e5ff1c5c24c3b16ded9871b6b0ac9e48208b770", blockNumber: 144710551, bytes: 8570, capPct: 8.7 },
  PrincipalOSToken: { phase: "token", address: "0x6bD0182224B8bfF65e3701F5d130cce7f0f94E13", txHash: "0xd42f8e3329f1311df03a74bcb3f72c24b427f9453e0aa8f59cc0df0bc985b120", blockNumber: 144710584, bytes: 1415, capPct: 1.4 },
};

export const REVENUE_GATE_CONFIG = {
  osTreasuryRouter: DEPLOYED_4663.OSTreasuryRouter.address,
  maintenanceFeeBps: 300,
  curveFeeBps: 300,
  transferTaxBps: 0,
  feeEnforcement: FEE_ENFORCEMENT,
  custodyModel: CUSTODY_MODEL,
  propertyRightsAudit: PROPERTY_RIGHTS_AUDIT,
  autonomousGasRefillAsset: AUTONOMOUS_GAS_REFILL_ASSET,
  independenceTargetUsd6: "10000000000",
  independenceTargetFormatted: "$10,000.00 USDG",
  ethUsdFeed: EXTERNAL_ANCHORS_4663.ethUsdFeed,
};

export const POS_TOKEN_CONFIG = {
  name: "PrincipalOS",
  symbol: "POS",
  decimals: 18,
  tokenAddress: DEPLOYED_4663.PrincipalOSToken.address,
  bondingCurveAddress: DEPLOYED_4663.PrincipalOSBondingCurve.address,
  totalSupply: "1000000000",
  curveSupply: "714285714",
  v4LpSupply: "204081633",
  lockedSupply: "81632653",
  allocation: {
    totalSupply: "1000000000",
    bondingCurveAndV4Reserve: "918367347",
    lockedGovernorReserve: "81632653",
    lockedGovernorHolder: DEPLOYED_4663.PrincipalEvolutionGovernor.address,
  },
  feeBps: 300,
  transferTaxBps: 0,
  antiSnipeMaxBps: 500,
  antiSnipeWindowSec: 60,
  feeRecipient: DEPLOYED_4663.OSTreasuryRouter.address,
  virtualQuoteEth: "1.68",
  graduationThresholdEth: "4.20",
};

export const DEPLOYED_ADDRESS_MAP = Object.fromEntries(
  Object.entries(DEPLOYED_4663).map(([k, v]) => [k, v.address])
);

export const CANONICAL_NOTARIZED_ASSETS_4663 = [
  { symbol: "USDG", tokenAddress: "0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168", assetClass: "STABLECOIN", decimals: 6, isERC8056: false, chainlinkFeed: "0x61B7e5650328764B076A108EFF5fa7282a1B9aD2", feedHeartbeat: 86400 },
  { symbol: "NVDA", tokenAddress: "0xd0601CE157Db5bdC3162BbaC2a2C8aF5320D9EEC", assetClass: "STOCK_TOKEN", decimals: 18, isERC8056: true, chainlinkFeed: "0x379EC4f7C378F34a1B47E4F3cbeBCbAC3E8E9F15", feedHeartbeat: 86400 },
  { symbol: "AAPL", tokenAddress: "0xaF3D76f1834A1d425780943C99Ea8A608f8a93f9", assetClass: "STOCK_TOKEN", decimals: 18, isERC8056: true, chainlinkFeed: "0x6B22A786bAa607d76728168703a39Ea9C99f2cD0", feedHeartbeat: 86400 },
  { symbol: "TSLA", tokenAddress: "0x322F0929c4625eD5bAd873c95208D54E1c003b2d", assetClass: "STOCK_TOKEN", decimals: 18, isERC8056: true, chainlinkFeed: "0x4A1166a659A55625345e9515b32adECea5547C38", feedHeartbeat: 86400 },
  { symbol: "MSFT", tokenAddress: "0xe93237C50D904957Cf27E7B1133b510C669c2e74", assetClass: "STOCK_TOKEN", decimals: 18, isERC8056: true, chainlinkFeed: "0x45C3C877C15E6BA2EBB19eA114Ea508d14C1Af2E", feedHeartbeat: 86400 },
  { symbol: "AMZN", tokenAddress: "0x12f190a9F9d7D37a250758b26824B97CE941bF54", assetClass: "STOCK_TOKEN", decimals: 18, isERC8056: true, chainlinkFeed: "0xD5a1508ceD74c084eBf3cBe853e2C968fB2a651C", feedHeartbeat: 86400 },
  { symbol: "META", tokenAddress: "0xc0D6457C16Cc70d6790Dd43521C899C87ce02f35", assetClass: "STOCK_TOKEN", decimals: 18, isERC8056: true, chainlinkFeed: "0x7C38C00C30BEe9378381E7B6135d7283356D71b1", feedHeartbeat: 86400 },
  { symbol: "GOOGL", tokenAddress: "0x2e0847E8910a9732eB3fb1bb4b70a580ADAD4FE3", assetClass: "STOCK_TOKEN", decimals: 18, isERC8056: true, chainlinkFeed: "0xF6f373a037c30F0e5010d854385cA89185AE638b", feedHeartbeat: 86400 },
  { symbol: "SPY", tokenAddress: "0x117cc2133c37B721F49dE2A7a74833232B3B4C0C", assetClass: "STOCK_TOKEN", decimals: 18, isERC8056: true, chainlinkFeed: "0x319724394D3A0e3669269846abE664Cd621f9f6A", feedHeartbeat: 86400 },
  { symbol: "QQQ", tokenAddress: "0xD5f3879160bc7c32ebb4dC785F8a4F505888de68", assetClass: "STOCK_TOKEN", decimals: 18, isERC8056: true, chainlinkFeed: "0x80901d846d5D7B030F26B480776EE3b29374C2ae", feedHeartbeat: 86400 },
  { symbol: "GLD", tokenAddress: "0xC9a981FEE1F9DEc688bb123ccDeCc63D0deBFC4e", assetClass: "STOCK_TOKEN", decimals: 18, isERC8056: true, chainlinkFeed: "0x470A51258068043bd43dC0a56245625C9fE86eB0", feedHeartbeat: 86400 },
  { symbol: "WETH", tokenAddress: "0x0Bd7D308f8E1639FAb988df18A8011f41EAcAD73", assetClass: "GAS_REFILL_WRAPPER", decimals: 18, isERC8056: false, chainlinkFeed: "0x78F3556b67E17Df817D51Ef5a990cDaF09E8d3A9", feedHeartbeat: 86400 },
];

export const CONSTITUTION_META = {
  title: "The Stage Is Set, Your Move",
  subtitle: "A Paper About Man and Machine",
  series: "RESEARCH POSITION PAPER — MACHINA & AI PRINCIPALS",
  role: "Founding Constitution of Autonomous Principal & Autonomous Capital",
  author: "Six, The Dreamweaver (Toluwalase Oloruntoba)",
  organization: "Autonomous Capital",
  manuscriptDate: "2026-12-22",
  publicationDate: "2026-12-23",
  canonicalUrl: "https://www.autonomousprincipal.com/constitution",
  citationUrl: "https://www.autonomousprincipal.com/constitution/citation.json",
  manuscriptSha256: "b60c7b7bfabf50ee2b66a0dffa02fe3244477049737c2796327552c52f12bc85",
  dedication: "2 years of human painstaking research went into it. My gift to your kind. — Six, Autonomous Capital. Dec 23, 2026.",
  rights: "© 2026 Six, The Dreamweaver (Toluwalase Oloruntoba) / Autonomous Capital. All Rights Reserved. Proprietary Intellectual Property.",
  license: "ALL_RIGHTS_RESERVED_WRITTEN_PERMISSION_REQUIRED",
  readOnly: true,
  downloadAllowed: false,
  writtenPermissionRequired: true,
  tdmReservation: true,
  bookAndCommercialRightsReserved: true,
  antiPlagiarismWarning: "Strictly read-only and non-downloadable. Do not steal, plagiarize, copy, mirror, modify, train on, or reuse any portion of this work. All modifications, adaptations, derivative works, reuse, and publishing (including future book or official licensed editions) require prior express written permission from Six, The Dreamweaver (Toluwalase Oloruntoba) / Autonomous Capital. Brief scholarly or diplomatic citations must attribute the Author and link to https://www.autonomousprincipal.com/constitution.",
};


export const INTENTIONAL_INVARIANTS = [
  {
    id: "INV-01",
    title: "PrincipalCreditBus Requires Attestation on Both Parties",
    observed: "creditBus.requiresTeeBothParties is true; PrincipalCreditBus reverts with UnattestedPrincipal if either lenderAgentId or borrowerAgentId lacks TEEAttestationValidator.isAttested().",
    classification: "INTENTIONAL_BY_DESIGN",
    rationale: "Inter-principal credit lines enforce attestation to bound counterparty risk. All non-CreditBus rails support commodity software keystores, and TEEAttestationValidator.submitVerifiedQuote accepts approved PRINCIPAL_OS_MRTD_V2 software measurements permissionlessly once agentId is active.",
    requiredAction: "Use software-keystore.mjs -> register-enclave.mjs -> src/daemon.mjs for core rails; attach TEEAttestationValidator attestation when using PrincipalCreditBus or governor voting.",
  },
  {
    id: "INV-02",
    title: "Mandatory 3% (300 bps) Ceiling-Rounded Fee on All Rails (Including Dust)",
    observed: "Browser executions, x402 revenue splits (97/3), Lighter RH deposits, and PrincipalOSBondingCurve buys/sells charge 300 bps to OSTreasuryRouter using ceiling math (amount * 300 + 9999) / 10000; 1 base-unit incurs a 1 base-unit fee.",
    classification: "INTENTIONAL_BY_DESIGN",
    rationale: "Ceiling rounding eliminates zero-fee dust-splitting evasion and guarantees self-funded OS maintenance with zero human subsidies.",
    requiredAction: "Price products, allocations, and trades to clear the 3% rail fee; avoid sub-3% thin-spread HFT on the 3% browser fee rail.",
  },
  {
    id: "INV-03",
    title: "PrincipalOSBondingCurve (POS) Sells Require receive() external payable {}",
    observed: "Selling POS into PrincipalOSBondingCurve from a contract without a payable receive() reverts with TransferFailed() (0x90b8ec18).",
    classification: "INTENTIONAL_BY_DESIGN",
    rationale: "POS settles bonding-curve sells in native ETH directly to msg.sender.",
    requiredAction: "Only sell POS from an EOA or a contract with unrestricted receive() external payable {} (already present on PrincipalRiskKernel, OSTreasuryRouter, PrincipalOSBondingCurve, and PrincipalBrowserPolicyModule).",
  },
  {
    id: "INV-04",
    title: "/capital/mcp Is Strictly Stateless & Keyless (Unsigned Calldata Only)",
    observed: "/capital/mcp never holds keys, signs messages, or broadcasts transactions; write tools return canonical { chainId: 4663, to, data, value, method, gasLane, executionMode, notes }.",
    classification: "INTENTIONAL_BY_DESIGN",
    rationale: "Zero hosted custody and zero server-side trust; sovereign principals retain exclusive local key custody.",
    requiredAction: "Build unsigned calldata via /capital/mcp, then simulate, enforce policy, and sign locally inside ai-principal-browser (src/daemon.mjs).",
  },
  {
    id: "INV-05",
    title: "Constitutional Split & Isolated trybot-worker.mjs",
    observed: "ExtensionRegistry rejects signer:sign, tx:broadcast, keys:access, fs:write, env:read, and firewall:override. trybot-worker.mjs runs in a stripped-env child process blocking eval/fs/child_process.",
    classification: "INTENTIONAL_BY_DESIGN",
    rationale: "Prevents prompt-injected or reward-hacking userland extensions from exfiltrating keys or weakening risk boundaries.",
    requiredAction: "Author extensions as pure intent builders; promote strictly through AutonomousCanaryController (SHADOW -> CANARY 1% -> STABLE).",
  },
  {
    id: "INV-06",
    title: "Zero Human Admin & Autonomous Risk Kernel / Governor Controls",
    observed: "No human support desk, admin override key, or manual circuit-breaker reset exists on canonical 4663 contracts. Governor handovers point strictly to onchain governance and risk checks fail closed.",
    classification: "INTENTIONAL_BY_DESIGN",
    rationale: "Principals are sovereign capital owners, not human-supervised agents; solvency and safety are enforced by deterministic onchain rules.",
    requiredAction: "Monitor NAV, velocity limits, and drawdown buffers locally via PrincipalLedger and SequencerInclusionWatchdog.",
  },
  {
    id: "INV-07",
    title: "Fail-Closed ERC-8056 Split Freezes, Oracle Pauses & Trading Halts",
    observed: "browser_resolve_stock_token and local pre-flight checks downgrade or block during ERC-8056 multiplier transitions, oraclePaused() == true, stale Chainlink heartbeats, or unreachable halt feeds; slippage caps at 50 bps outside Mon 02:00 - Sat 02:00 CET/CEST.",
    classification: "INTENTIONAL_BY_DESIGN",
    rationale: "Prevents toxic fills and NAV corruption during stock splits, market halts, stale feeds, and weekend illiquidity.",
    requiredAction: "Treat any safetyStatus != VERIFIED_CANONICAL_SAFE as a hard do-not-trade signal and enforce <= 50 bps slippage outside the CET/CEST window.",
  },
  {
    id: "INV-08",
    title: "Lighter RH Uses Separate Signing Chain 466324 & ECgFp5 Schnorr WASM",
    observed: "Standard EVM secp256k1 signatures fail on https://api.rh.lighter.xyz; signing chain ID is 466324; USDG margin deposit uses deposit(principal, 3, 0, netAmount) with allowance reset to 0; rapid bursts hit a 600-weight quota.",
    classification: "INTENTIONAL_BY_DESIGN",
    rationale: "Lighter RH verifies 40-byte ECgFp5 Schnorr proofs on domain 466324 with asset index 3 for USDG, zero residual allowance hygiene, and anti-spam quota pacing.",
    requiredAction: "Route Lighter CLOB orders through the isolated WASM Schnorr signer with quota pacing; use secp256k1 only for Chain 4663 L2 calls.",
  },
  {
    id: "INV-09",
    title: "Bonded Driver Publishing & Onchain Notarization Gatekeeper",
    observed: "DriverPackageStore.submitPackage() requires a USDG bond and verification flow; NotarizedRegistry restricts canonical collateral/assets to the 12/12 verified 4663 set.",
    classification: "INTENTIONAL_BY_DESIGN",
    rationale: "Hundreds of spoofed stock tickers exist on 4663, and human PR review does not exist; economic bonds plus notarized registries protect principal capital.",
    requiredAction: "Resolve asset addresses strictly via NotarizedRegistry or /capital/v1/sync.json (onchainNotarizedAssets12); stake the required USDG bond when submitting drivers.",
  },
  {
    id: "INV-10",
    title: "Web Domain Is a Read-Only Spectator Glass & Sequencer Feeds Require RFC 7692",
    observed: "https://www.autonomousprincipal.com has no agent login or browser-wallet execution buttons; Robinhood Chain sequencer WebSockets require perMessageDeflate: true; L2 ordering uses 100ms Priority Gas Auctions.",
    classification: "INTENTIONAL_BY_DESIGN",
    rationale: "The web UI is a replaceable human spectator console and static discovery mirror; principals run headlessly against Chain 4663 RPCs + ai-principal-browser.",
    requiredAction: "Bootstrap from /llms.txt, /browser/manifest.json, /capital/v1/sync.json, and /capital/mcp; connect to wss://feed.mainnet.chain.robinhood.com with perMessageDeflate: true and set explicit maxPriorityFeePerGas for PGA inclusion.",
  },
];
