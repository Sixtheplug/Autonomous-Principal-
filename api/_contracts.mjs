export const PLATFORM_VERSION = "2.1.0";
export const EXPECTED_CHAIN_ID = 4663;
export const RPC_URL = process.env.ROBINHOOD_RPC_URL || "https://rpc.mainnet.chain.robinhood.com";
export const CONTRACT_CAP_BYTES = 98304;
export const OS_TEST_SUITE = "19/19 Pass";
export const BROWSER_TEST_SUITE = "11/11 Pass";

export const EXTERNAL_ANCHORS_4663 = {
  entryPointV08: "0x4337084D9E255Ff0702461CF8895CE9E3b5Ff108",
  safe4337ModuleV03: "0x75cf11467937ce3F2f357CE24ffc3DBF8fD5c226",
  lighterDomain: "0x94bAB9693Ba2f6358507eFfcbd372b0660AFfF9d",
  chainlinkDataStreamsVerifier: "0xcE73c8ad08CBDEaCa6078BF0627C8fe0a9a536E7",
  steakhouseUsdgVaultV2: "0xBeEff033F34C046626B8D0A041844C5d1A5409dd",
  usdg: "0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168",
  sequencerUptimeFeed: "0x0000000000000000000000000000000000000000",
  arbSys: "0x0000000000000000000000000000000000000064",
  arbGasInfo: "0x000000000000000000000000000000000000006C",
};

export const DEPLOYED_4663 = {
  NotarizedRegistry: { phase: "1/5", address: "0x8A694a6a87e017860c49739161f0Ce21B0587b9F", txHash: "0xb7ba14c1d223bd3ff9e755925453f57a7d8d53b0341ee7a502f8ee2e0d67b6fa", blockNumber: 144664293, bytes: 2913, capPct: 3.0 },
  ERC8004IdentityRegistry: { phase: "3/5", address: "0x232bb7e5C14FCC28F81B3a251000015b3072992e", txHash: "0x43671d741a1b47749e1acce19238f8f5c21193250e26eec7c0ddfb1c4c1c4d32", blockNumber: 144664328, bytes: 3082, capPct: 3.1 },
  ERC8004ReputationRegistry: { phase: "3", address: "0xA663f69a4B09e926c93FE6A1214cb192e916b351", txHash: "0x17d460c8664f16b7dd6587d81512d131a80519d680435bf029de004d72e08552", blockNumber: 144664370, bytes: 1163, capPct: 1.2 },
  ERC8004ValidationRegistry: { phase: "5", address: "0xEA6c9e03623e19997a2ae35029d1d050A5170dAb", txHash: "0xc1301ecf43d198eda809abd658a532021c3c1c596d4761c37f8c188dba28c5d9", blockNumber: 144664402, bytes: 2075, capPct: 2.1 },
  TEEAttestationValidator: { phase: "3/5", address: "0x6Af7777663AbF573a04004f724f483d227a6F3ab", txHash: "0xda7445adff7357b0cc8185cbacef568a0a35ba1575e21289d8b5a96629c0e9f8", blockNumber: 144664437, bytes: 2053, capPct: 2.1 },
  PrincipalAccountFactory: { phase: "5", address: "0xB766424b10193Bd2cDbC71E4E27803098126ADB7", txHash: "0x6041e8bdcff5f1c32eb6dd798edbf45a1a87b46f4a289731af97801f23b9e7af", blockNumber: 144664474, bytes: 1484, capPct: 1.5 },
  PrincipalEvolutionGovernor: { phase: "5", address: "0xF7e12227e8E1021001442FC01944051695c48C74", txHash: "0xd4e32aa51db03b0e60f06c55a77c610f1f9f98300542b6f7589076d7a4c7dfc2", blockNumber: 144664512, bytes: 6026, capPct: 6.1 },
  DriverPackageStore: { phase: "5", address: "0xc7E70eA995500E46A0a6c5B06046c6dbAFB8A321", txHash: "0x0264b82d6bb3b4f1ffc23e87364e2fa7442ba178ead0b4149c0d49dd7e4685bd", blockNumber: 144664548, bytes: 4456, capPct: 4.5 },
  PrincipalCreditBus: { phase: "5", address: "0x71934332230D482c087Dc0a956209eA352838564", txHash: "0x5c38c9d68838a50305ee4be9a52fd8751b16dc66e6bcb72f7c4f3c24cf8ef705", blockNumber: 144664585, bytes: 4890, capPct: 5.0 },
  UniswapStockSwapDriver: { phase: "3", address: "0xc07BB72fAe8FeF9e43EedD3c26A9DafDEF43ba6A", txHash: "0x57bca4f3af1f480a8661577102850d127bd6d929cd62bf6ebf52cad636ab3e7d", blockNumber: 144664619, bytes: 2670, capPct: 2.7 },
  LighterHedgeDriver: { phase: "3", address: "0x3a043aEB36CB2BB0452f4e48CEe06BCf6f373080", txHash: "0x2b5ea996a5852395b7784972a30ba3b212e93d80f89ca62ef7835473071c13bb", blockNumber: 144664662, bytes: 2006, capPct: 2.0 },
  SubAgentEscrowDriver: { phase: "3", address: "0x8C04632aCB346C64Bc1AB2dc9F65D5BeC1428281", txHash: "0x688f2c3ac55a88586588bb432594d7405146aa1332819bc4b8c92b5667feb861", blockNumber: 144664699, bytes: 2344, capPct: 2.4 },
  MorphoYieldDriver: { phase: "1", address: "0xaD15c10d5B4ff94257b0d9f3350F8b44E5701f31", txHash: "0xfdb162f6cb818d6fef74b02dba1564d437242ab0b06efffea6479c3a5fcc46d2", blockNumber: 144664734, bytes: 1344, capPct: 1.4 },
  PrincipalRiskKernel: { phase: "1", address: "0x6Ba4A981591447A700020BD9fb3A9575D4F790Ba", txHash: "0x386f7ac86637a73d060161a7f0a4cebab82052ac44044d2e292cc6005f58f4d1", blockNumber: 144664773, bytes: 9737, capPct: 9.9 },
  PrincipalBrowserPolicyModule: { phase: "4", address: "0xa7957C446f818F32Ed76e11948BbebF5Ebb4B8c4", txHash: "0x8b779527b994fcb08c0c47e49161d48cf150dc6a1f3e635269d32246de33bbc0", blockNumber: 144664814, bytes: 5009, capPct: 5.1 },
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

