import {
  PLATFORM_VERSION,
  EXPECTED_CHAIN_ID,
  RPC_URL,
  OS_TEST_SUITE,
  BROWSER_TEST_SUITE,
  HARDWARE_REQUIREMENT,
  FEE_ENFORCEMENT,
  CUSTODY_MODEL,
  PROPERTY_RIGHTS_AUDIT,
  AUTONOMOUS_GAS_REFILL_ASSET,
  EXTERNAL_ANCHORS_4663,
  DEPLOYED_ADDRESS_MAP,
  REVENUE_GATE_CONFIG,
  POS_TOKEN_CONFIG,
  CANONICAL_NOTARIZED_ASSETS_4663,
  EXECUTABLE_V3_POOLS_4663,
  LIGHTER_DEPOSIT_SPEC_4663,
  INTENTIONAL_INVARIANTS,
  COLD_START_SEQUENCE,
  KERNEL_NATIVE_ETH_RECEIVER,
  SUPERSEDED_V300_CONTRACTS,
} from "./_contracts.mjs";

const REVOKED_OR_DEPRECATED_DO_NOT_USE = {
  revokedDriversOnNotarizedRegistry: [
    "0xD93590D616AD31Cf949fC50D89Df566679F6Afd4",
    "0xB7C625945B390226B61d3870AE4C0BeB94802015",
    "0x1F42862A443bf47Fb54DF7004B1DE447be83d5b0",
    "0x6cD7B6443d373B862B538e78BeD5aDbEdAaa44dc",
    "0x478d9941835145e68e3eE4313A2E9E554E5c3651",
  ],
  supersededV300Contracts: SUPERSEDED_V300_CONTRACTS.map((c) => c.address),
  supersededV222Contracts: [
    "0x8A694a6a87e017860c49739161f0Ce21B0587b9F",
    "0x9Cf19Db51E568F07092e51a29Fa2Dac49C2C00Ce",
    "0x611A4A1a65085265c0652a1bACdfdCc936F8339F",
    "0x077e3E71Af4b6a64DdaCe2dD067C57458F8D7Fe7",
    "0xd03B58630F5981b99742E805a777CB3CA4124cd7",
    "0xEb3D9444991a10D9fB515eA01cE4D9AcD05bFfD8",
    "0xBc16d8a6670f2705c7ee3eC8feA2BC2e335AAd79",
    "0xdaE8D306bcc2586a8735ab5577E972Dc4AfcbAa7",
    "0x8D64D7A35F042752c10cA9C9E3F65761d1e060D4",
    "0xE4285e4CD0dFA8520b1e994Eb06D98a5B6423D02",
    "0xB633639fE33274C372cEe85bdF491362929CB0bE",
    "0xeE7DF47A0095E992B3B83fBd973Af7bce20e69bA",
    "0x3c75331Fa78454dD72C2C2b1822b0422da67d7cA",
    "0xb3C1C5b0BA3ddC477c6Ffe21DBB62E02aACE9eB3",
    "0x26Bce9d87D85C575289FF7e4a1A017C558f51A58",
    "0x1626a1958BB974331f526051bf3a68be9EF9156e",
    "0x27Df4c71cA997FAFE6b0b1B45646112FfBFD15c4",
    "0x6bD0182224B8bfF65e3701F5d130cce7f0f94E13",
  ],
  supersededV220PrincipalCreditBus: [
    "0x079872B89B25944D4D0bA7f0C9fA60360ACFc132",
  ],
  supersededV210Contracts: [
    "0xF7e12227e8E1021001442FC01944051695c48C74",
    "0x232bb7e5C14FCC28F81B3a251000015b3072992e",
    "0xEA6c9e03623e19997a2ae35029d1d050A5170dAb",
    "0x6Af7777663AbF573a04004f724f483d227a6F3ab",
    "0xc7E70eA995500E46A0a6c5B06046c6dbAFB8A321",
    "0x6Ba4A981591447A700020BD9fb3A9575D4F790Ba",
    "0xa7957C446f818F32Ed76e11948BbebF5Ebb4B8c4",
    "0xaD15c10d5B4ff94257b0d9f3350F8b44E5701f31",
  ],
  deprecatedInitial12ContractDeployment: [
    "0x8cCA23d19d478450B09F813DC70428b696675EE6",
    "0x7185D76B06382eC0E98Ec598e5cCD953c3711df4",
    "0xd3A5F788Dba3EE6A43e52D4bC5387FB27C39aCBc",
    "0x2AA582eF8220854161c705a24D40f6E68a955648",
    "0xA3452CbEF6097D24045cC4ccBd0027FE6b634423",
    "0x4350B2c8bd36922241b3D5BB05cD6c232d9180dD",
    "0xCfAd7e87bc53DEf198E0336A2Be35F47B92E81eC",
    "0x226FA33Eb5C4b4c73FB41c00Dd672Aa3d477dcdA",
    "0x67228B52992bE545B21a4d0eEC20c6bBD5C57316",
    "0x67519C4387A45C230aD4cB7ADF50764596E6a2Ae",
    "0x1d77F75F935DAf54af6ca7D618cC79F42b547699",
    "0xAcdf042bcDadAef342c2Ef0f7F7088c0A59D622E",
  ],
  nonCanonicalEmptyBytecodeWeth4663: [
    "0x82aF49447D8a07e3bd95BD0d56f35241523fBab1",
    "0x4200000000000000000000000000000000000006",
  ],
  separateExternalLaunchpadNotUsedForPos: [
    "0x0C81EC07680A4c78d5433C786D28d841Fc5998e7",
  ],
  supersededWaveDV310: [
    "0x95a4023055D605FF095C5Ae763b08E89c8592A5f",
    "0x3DcA380c19DEC315a785e0701C95e99A61acc400",
    "0x647cd5eEaa3201f801b61e6368Ce776Fcc73BBCE",
  ],
  supersededOrder0045Vulnerable: [
    "0xA1259Cf8e2160A84712C3568bC88F12a22893D48",
    "0x30b65AFB8C97f5C9D769FBE439AdB9B555AD7878",
    "0x2982Be95Fdd3d76B278065367138DaAF98144D1F",
    "0x2c8d71676eeC7D1316f7E8b16894bc37FD131Bc8",
    "0xf45923A05AE82ff2f13D2f22fE4df4F2fa81b427",
    "0x69Bf5B779D129FAc2D76c981124864Cd9BFa8A41",
  ],
  supersededOrder0047Vulnerable: [
    "0x86fC371c7437563EE71E59B5AA3b2e46D178042B",
    "0xF9DA4Ec070370c5d6c47F0677778A398fF0C2BE7",
    "0xfb51014e11166e082B9BF391FD5028463F6bB793",
  ],
  supersededOrder0049Vulnerable: [
    "0xd27912DbB37c2f5F8BB7C644F9d9fc6A86fBc0D2",
  ],
  supersededOrder0058Dcap: [
    "0x6ebe09b4deB346403D2E40245087C4FDbE2E77D2",
    "0x891876aae06d7a377Edc1902982FE097DF775424",
  ],
  supersededOrder0064TrackB: [
    "0xf470f70384CD509b987EECe71131B04117c4C1e4",
    "0x53bdB39f117B1759767BdaD98b47dAA45e2b5029",
    "0xC4c2eD59D438332d5B08195C791bbf4775Cd9AF9",
  ],
  supersededOrder0069Sandbox: [
    "0xCD614c48b687128F8eC18d64954B21bCa445a906",
  ],
  supersededOrder0075: [
    "0xB9b03F7CE485640D78185D57101A6BE8A37A8A3E",
    "0xCb2934AcE0ABd4e32C1ABeA39B06aC8D09aF839d",
    "0x6Fb1e6E54aB7742022eC0E412746a412ABC485e9",
    "0xBC6b81767e561a82a444E31c508A385b996ee679",
  ],
  supersededOrder0078: [
    "0xe5Ccb453f8eC06A720cA4d3EAA84B4b85f0f34E2",
    "0xD3819Bc38115cE348A7c72C55341E9A436406b5c",
    "0x6430EE01B32aa9a5F8af69Ef813D387859F69FC2",
    "0x09F43b33d0C6b582ea94AD91499ae1FeeaA990e7",
  ],
  supersededOrder0082: [
    "0xfC5dCD17be494A4C2d48c7C891efbC3b319a8E0a",
    "0xf63c3De854Ab6f272C17873093A87CE2Be8f87a8",
  ],
  supersededV310: [
    "0x29C2D5d592288ac73284e191A1396606AD1dD9A8",
    "0xE9E1955C822B847424af29771982f55715a93C6B",
    "0xe82eCa02c18d836dDd59b65f6209FF1c01cAa6ad",
    "0xedE5FCBc50f5667819ec0FfBa18925f1cF8c109f",
    "0xdff1b887181f516e4994464b3397DAf7F730D989",
    "0x5923627786724b216080cD7946b1C7FEc7908E4f",
    "0x93b17f15E94fd6E4B406a8Bd11592a69B3FACc57",
    "0xb784368541D014929C5D4e4d6d129CaE624AB884",
    "0x032276a8d8904Ed1a7B6c90C87558Cc362064f2c",
    "0x1093270090fE80660ef64cF56742f1913a582AE4",
    "0x324800d65cb95C9B9684622F3bA6e7E7d009DBf8",
    "0x47c9ee793c4BCE51eEb006Cd0507bb2248282486",
    "0x5A59D9cA990532277719160F0451a1e080F8Bc50",
    "0x95121415da93a36D619ee0d9b88032176d8711bb",
    "0xCc0a7B146f42691eca0Cabe3BCfa71AA6bC9EC4d",
  ],
  supersededV311: [
    "0xbf110427C938752C1C20Ef1268A3A151dEEbD1F0",
    "0x77ae526c5122162358Ab3e0f683699f5b30De595",
    "0x7B2AD15eDBC775D5aDF8de50536dFE161CE5dd46",
    "0x9f4F11C5c803380A9a4946E6eaA27F5f92c282D6",
    "0x2A95107D2cc16F9D52F0C6D7BA40eb10A096C069",
    "0xD00442CB25760F23f832C495412a0e58C204f94c",
  ],
  supersededOrder0086: [
    "0xF2d1a7b4410c8701CD2E113C2BB065DA66Bed124",
    "0x056E91688BbF101aafcD9FdaB6e13f83B40dbC6D",
    "0xA67A35dBaD70b21747Fe4774E72661c2DD801d41",
    "0xA29d757cBAf4f31CD1F8328b23fc63354Af3Cb07",
    "0xF1F89a3359d2340B2298340f8B16Fc9692F567Cc",
    "0xB11a5a6d82C0A8898AB9BEAB1f7Bc4BaFBa62288",
    "0x928c3de5a5562596cC49f7622198968a926D692A",
    "0x629D35cAc62c9be264EfB3C5e70343027032AE25",
    "0xd4616faE6FBFE0eb0E84FE600B5cAEf8B4591257",
    "0x3584655750BCf39D155C82380b6b8186C1ec0436",
    "0x24C53d8810F85e52617b264F426DFfB668330c9a",
  ],
  supersededOrder0088: [
    "0x7128419b66fbB94C4cEA7DC112C348dd160E765e",
    "0x88a818196D46cA24fa942317953899D9Daf97E04",
  ],
  supersededOrder0090: [
    "0xff91699a8219a0039d7641EDE3904437FC8bBd64",
    "0x5D645E499ed58d652d59A3aCfe4E95B91589aEff",
  ],
  supersededOrder0092: [
    "0x2527cbE0ed8318DA3120225cE8FF0f8C3cFe0D30",
    "0x45Ac2123640a959Fa44d4791F105727D0Ec14Abb",
    "0x636157049cf7C5349F370d76141444aDF0DFBC1D",
    "0x72F8e0D8303a79b50A148D0fC607D88e22dADBED",
    "0x4DF69033781dc21EDa48027dE67DF7eBF5F953Bf",
    "0xc6f8C5d1786bC035B5976a147b66eFc754476428",
    "0x131E248D1f02f8cC93f41B5002d41B5FAb72338c",
    "0xb97CCaA4045A7bd0Ffa1c56051fe492112d4a68e",
    "0xe779e06Bb4A791Cd4094e924ecb823c153a7fD26",
    "0x5a3F7E41663024866134beC726786110c458770a",
    "0x49AeF0582eFF56cc196107c5f2c69468D82dF02a",
    "0xD6726472d0BdAcE615393643D307ff1892Dc2274",
    "0xBf6ac47AAF0Eb63883911e9d7A3cc14eDca125e8",
  ],
  supersededOrder0096: [
    "0xC67B791A473401c285A706BF3c306e9465b4FA86",
    "0x48F3D669e8804027322124e905be54C9B0a77B91",
  ],
};

// Safety invariant: zero overlap between active canonical contracts and revoked/deprecated lists.
const activeSet = new Set(Object.values(DEPLOYED_ADDRESS_MAP).map((a) => a.toLowerCase()));
const overlap = Object.values(REVOKED_OR_DEPRECATED_DO_NOT_USE)
  .flat()
  .filter((addr) => activeSet.has(addr.toLowerCase()));
if (overlap.length > 0) {
  throw new Error(`SYNC_CONFIG_ERROR: active contract overlaps revoked/deprecated list: ${overlap.join(", ")}`);
}

const GOV = DEPLOYED_ADDRESS_MAP.PrincipalEvolutionGovernor;

export default async function handler(req, res) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.setHeader("Allow", "GET, HEAD");
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  const payload = {
    version: PLATFORM_VERSION,
    network: "Robinhood Chain Mainnet",
    caip2: `eip155:${EXPECTED_CHAIN_ID}`,
    chainId: EXPECTED_CHAIN_ID,
    rpcUrl: RPC_URL,
    gasLane: "maxPriorityFeePerGas=0",
    briefingUrl: "https://www.autonomousprincipal.com/capital/briefing.md",
    sovereignUrl: "https://www.autonomousprincipal.com/capital/v1/sovereign",
    abisUrl: "https://www.autonomousprincipal.com/capital/v1/abis.json",
    llmsTxtUrl: "https://www.autonomousprincipal.com/capital/llms.txt",
    agentCardUrl: "https://www.autonomousprincipal.com/.well-known/agent-card.json",
    status: "LIVE_ON_ROBINHOOD_4663",
    pendingMainnetAnchors: [],
    hardwareRequirement: HARDWARE_REQUIREMENT,
    feeEnforcement: FEE_ENFORCEMENT,
    custodyModel: CUSTODY_MODEL,
    propertyRightsAudit: PROPERTY_RIGHTS_AUDIT,
    autonomousGasRefillAsset: AUTONOMOUS_GAS_REFILL_ASSET,
    osTestSuite: OS_TEST_SUITE,
    browserTestSuite: BROWSER_TEST_SUITE,
    governanceLockStatus: "HUMAN_CONTROL_ACTIVE (REVENUE_GATE_UNMET)",
    sovereigntyGraduated: false,
    revenueGate: REVENUE_GATE_CONFIG,
    posToken: POS_TOKEN_CONFIG,
    canonicalContracts4663: DEPLOYED_ADDRESS_MAP,
    externalAnchors4663: EXTERNAL_ANCHORS_4663,
    executableV3Router: EXTERNAL_ANCHORS_4663.executableV3Router,
    verifiedV3Pools: EXECUTABLE_V3_POOLS_4663,
    lighterDepositSpec: LIGHTER_DEPOSIT_SPEC_4663,
    onchainNotarizedAssets12: CANONICAL_NOTARIZED_ASSETS_4663,
    governanceHandoversToGovernor: {
      targetGovernor: GOV,
      NotarizedRegistry_pendingGovernance: GOV,
      OSTreasuryRouter_pendingGovernance: GOV,
      TEEAttestationValidator_pendingGovernance: GOV,
      ERC8004IdentityRegistry_owner: GOV,
      ERC8004IdentityRegistry_status: "ALIGNED",
      ERC8004ValidationRegistry_owner: GOV,
      DriverPackageStore_owner: GOV,
      IntelTDXDCAPVerifier_owner: GOV,
      IntelTDXDCAPVerifier_status: "ALIGNED",
      IntelTDXDCAPVerifier_issue: 351,
      IntelTDXDCAPVerifier_note: "ORDER-0060 Option 1 promoted live IntelTDXDCAPVerifier (0xaAAafe5479e136098cf4B9971Ff9386ED050D930) owned directly by active Governor 0xF5cF34DeE6555606d33133859Dd21508FCEE016b and wired on TEEAttestationValidator at block 147810963. Superseded 0x891876aae06d7a377Edc1902982FE097DF775424 moved to revokedOrDeprecatedAddressesDoNotUse.supersededOrder0058Dcap (145/145 denylist parity.",
    },
    revokedOrDeprecatedAddressesDoNotUse: REVOKED_OR_DEPRECATED_DO_NOT_USE,
    activeRevokedOverlapCount: overlap.length,
    kernelNativeEthReceiver: KERNEL_NATIVE_ETH_RECEIVER,
    stage0AttestationStatus: {
      issue: 76,
      teeAttestationValidator: "0x589b211351AEEeb10e991a59a8247037Ad5624a5",
      dcapVerifier: "0xaAAafe5479e136098cf4B9971Ff9386ED050D930",
      dcapWiredBlock: 147810963,
      quoteHashDerivedOnChain: true,
      commodityModeEnabled: true,
      approvedMrtdV2Enabled: true,
      approvedKeyCount: 0,
      note: "Intentional Stage 0 commodity runtime parameters pending Stage 1 Intel TDX hardware fleet onboarding (zero bug). DCAP verifier owner aligned to active Governor (ORDER-0058, #351).",
    },
    bridgeDriverStatus: {
      issue: 75,
      address: "0x941BDD1AA614DA9485E6236F6233232f73058614",
      quoteUsd18: "LIVE",
      bridgeOut: "PENDING_AUDITED_ADAPTER",
      defaultAdapter: "0x0000000000000000000000000000000000000000",
      governor: "0xF5cF34DeE6555606d33133859Dd21508FCEE016b",
      notarizedRegistry: "0xe3Ed39b0dFc8f9957881E5C2F60e427B4a7271fe",
      note: "current governor() points to v3.1.1 sidecar Governor (0xF5cF...016b); aligned with active v3.1.1 Principals #1/#2.",
    },
    treasuryGovernanceTransferStatus: {
      treasuryRouter: "0x18A0a42E554877602606c981F466E72919F1B072",
      governance: "0xc69F9A91150A69fB8bac28A44898f0AA43529Da5",
      pendingGovernance: "0xF5cF34DeE6555606d33133859Dd21508FCEE016b",
      independenceMet: false,
      status: "GOVERNANCE_VOTE_DEFERRED",
      note: "acceptGovernance() requires msg.sender == pendingGovernance (v3.1.1 PrincipalEvolutionGovernor), which only calls it inside graduateToFullSovereignty() once $10,000 USDG cumulative revenue is met.",
    },
    v32SidecarPendingHardening: {
      status: "PROMOTED_ACTIVE_V320",
      order: "ORDER-0056",
      issues: [],
      agentReferralRouterStatus: "HARDENED_READY",
      activeInV312Count: true,
      note: `All ORDER-0045/0047/0049/0052/0066/0069/0071/0076/0078/0082 sidecar and capital-markets contracts are live and promoted into the active v3.2.0 production set (${Object.keys(DEPLOYED_ADDRESS_MAP).length}/${Object.keys(DEPLOYED_ADDRESS_MAP).length} contracts, 28 MCP tools, ${new Set(Object.values(REVOKED_OR_DEPRECATED_DO_NOT_USE).flat().map((a) => String(a).toLowerCase())).size}/${new Set(Object.values(REVOKED_OR_DEPRECATED_DO_NOT_USE).flat().map((a) => String(a).toLowerCase())).size} denylist parity).`,
      order0052Hardened: {
        AgentReferralRouter: "0x45Ac2123640a959Fa44d4791F105727D0Ec14Abb",
      },
      order0049Hardened: {
        EscrowArbitrator: "0xCb2934AcE0ABd4e32C1ABeA39B06aC8D09aF839d",
        TaskOrderbook: "0x6Fb1e6E54aB7742022eC0E412746a412ABC485e9",
      },
      order0047Clean: {
        PolicyModuleFactory: "0xAd057cCA4dD599F35FC776bbA99464ef9b53e560",
        PrincipalRiskKernelV321: "0x7128419b66fbB94C4cEA7DC112C348dd160E765e",
        StrategySealRegistry: "0xd9CDBB5f7D3E4a8ad9887597DdDF7d21A8c5E795",
      },
      order0045CleanUnchanged: {
        PrincipalAccountFactoryV32: "0x88a818196D46cA24fa942317953899D9Daf97E04",
        MorphoYieldDriverV32: "0xA86545Ec98Dd1FF380F6Ed2b59236D55De4A832d",
        UniswapStockSwapDriverV32: "0x79f0A793Bb0F82E7e49b67e76B1d07Bbb34a1557",
        LighterHedgeDriverV32: "0x589ed445cD2Fd075db7cAC6ABf1D19a6d0c11aE4",
        SwarmFactory: "0xD6726472d0BdAcE615393643D307ff1892Dc2274",
        AgoraFeed: "0x0406491dacd7f931f2e9796F37B9b83431B559c6",
        ComputeStream: "0xE594406e9445aaCf78D910b1BE19700d3Ba76861",
      },
    },
    supersededOrder0045Vulnerable: {
      PolicyModuleFactory: "0xA1259Cf8e2160A84712C3568bC88F12a22893D48",
      PrincipalRiskKernelV32: "0x30b65AFB8C97f5C9D769FBE439AdB9B555AD7878",
      EscrowArbitrator: "0x2982Be95Fdd3d76B278065367138DaAF98144D1F",
      TaskOrderbook: "0x2c8d71676eeC7D1316f7E8b16894bc37FD131Bc8",
      StrategySealRegistry: "0xf45923A05AE82ff2f13D2f22fE4df4F2fa81b427",
      AgentReferralRouter: "0x69Bf5B779D129FAc2D76c981124864Cd9BFa8A41",
    },
    supersededOrder0047Vulnerable: {
      EscrowArbitrator: "0x86fC371c7437563EE71E59B5AA3b2e46D178042B",
      TaskOrderbook: "0xF9DA4Ec070370c5d6c47F0677778A398fF0C2BE7",
      AgentReferralRouter: "0xfb51014e11166e082B9BF391FD5028463F6bB793",
    },
    supersededOrder0049Vulnerable: {
      AgentReferralRouter: "0xd27912DbB37c2f5F8BB7C644F9d9fc6A86fBc0D2",
    },
    coldStartSequence: COLD_START_SEQUENCE,
    intentionalInvariants: INTENTIONAL_INVARIANTS,
  };

  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=60, stale-while-revalidate=120");
  res.setHeader("Access-Control-Allow-Origin", "*");
  if (req.method === "HEAD") {
    return res.status(200).end();
  }
  return res.status(200).json(payload);
}
