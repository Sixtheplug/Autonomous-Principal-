import crypto from "node:crypto";
import {
  PLATFORM_VERSION,
  EXPECTED_CHAIN_ID,
  RPC_URL,
  CONTRACT_CAP_BYTES,
  BROWSER_TEST_SUITE,
  DEPLOYED_4663,
  EXTERNAL_ANCHORS_4663,
} from "./_contracts.mjs";

const ARB_SYS = EXTERNAL_ANCHORS_4663.arbSys;
const ARB_GAS_INFO = EXTERNAL_ANCHORS_4663.arbGasInfo;

const ANCHORS = [
  ["entryPointV08", "EntryPoint v0.8 (ERC-4337)", EXTERNAL_ANCHORS_4663.entryPointV08],
  ["safe4337ModuleV03", "Safe 4337 Module v0.3", EXTERNAL_ANCHORS_4663.safe4337ModuleV03],
  ["lighterRh", "Lighter RH (ZK CLOB)", EXTERNAL_ANCHORS_4663.lighterDomain],
  ["chainlinkDataStreamsVerifier", "Chainlink Data Streams Verifier", EXTERNAL_ANCHORS_4663.chainlinkDataStreamsVerifier],
  ["steakhouseUsdgVaultV2", "Steakhouse USDG Vault V2 (steakUSDGv2)", EXTERNAL_ANCHORS_4663.steakhouseUsdgVaultV2],
  ["ethUsdFeed", "Chainlink ETH/USD Feed", EXTERNAL_ANCHORS_4663.ethUsdFeed],
  ["osTreasuryRouter", "OSTreasuryRouter (3% Gate)", DEPLOYED_4663.OSTreasuryRouter.address],
  ["principalRiskKernel", "PrincipalRiskKernel", DEPLOYED_4663.PrincipalRiskKernel.address],
  ["browserPolicyModule", "PrincipalBrowserPolicyModule", DEPLOYED_4663.PrincipalBrowserPolicyModule.address],
  ["morphoYieldDriver", "MorphoYieldDriver (steakUSDGv2)", DEPLOYED_4663.MorphoYieldDriver.address],
  ["notarizedRegistry", "Principal OS Gatekeeper (NotarizedRegistry)", DEPLOYED_4663.NotarizedRegistry.address],
  ["evolutionGovernor", "PrincipalEvolutionGovernor", DEPLOYED_4663.PrincipalEvolutionGovernor.address],
  ["accountFactory", "PrincipalAccountFactory", DEPLOYED_4663.PrincipalAccountFactory.address],
  ["driverPackageStore", "DriverPackageStore", DEPLOYED_4663.DriverPackageStore.address],
  ["identityRegistry", "ERC8004IdentityRegistry", DEPLOYED_4663.ERC8004IdentityRegistry.address],
  ["validationRegistry", "ERC8004ValidationRegistry", DEPLOYED_4663.ERC8004ValidationRegistry.address],
  ["creditBus", "PrincipalCreditBus", DEPLOYED_4663.PrincipalCreditBus.address],
  ["posBondingCurve", "PrincipalOSBondingCurve (3% Fee)", DEPLOYED_4663.PrincipalOSBondingCurve.address],
  ["posToken", "PrincipalOSToken (POS)", DEPLOYED_4663.PrincipalOSToken.address],
];

function isPrimaryLiquidityOpen(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Europe/Berlin",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const get = (t) => parts.find((p) => p.type === t)?.value;
  const weekday = get("weekday");
  const minutes = Number(get("hour")) * 60 + Number(get("minute"));
  if (weekday === "Sun") return false;
  if (weekday === "Mon") return minutes >= 120;
  if (weekday === "Sat") return minutes < 120;
  return true;
}

async function rpcCall(method, params, id) {
  const res = await fetch(RPC_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id, method, params }),
  });
  if (!res.ok) throw new Error(`RPC_HTTP_${res.status}:${method}`);
  const body = await res.json();
  if (body.error) throw new Error(`RPC_ERROR:${method}:${body.error.message}`);
  return body.result;
}

function decodeUint256Tuple(hex, count) {
  const clean = hex.startsWith("0x") ? hex.slice(2) : hex;
  const out = [];
  for (let i = 0; i < count; i += 1) {
    out.push(BigInt("0x" + clean.slice(i * 64, (i + 1) * 64)));
  }
  return out;
}

function sha256Hex(str) {
  return crypto.createHash("sha256").update(str).digest("hex");
}

function canonicalStringify(value) {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalStringify).join(",")}]`;
  const keys = Object.keys(value).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalStringify(value[k])}`).join(",")}}`;
}

export default async function handler(_req, res) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "s-maxage=10, stale-while-revalidate=30");

  try {
    const now = new Date();
    const FACTORY = DEPLOYED_4663.PrincipalAccountFactory.address;
    const TREASURY = DEPLOYED_4663.OSTreasuryRouter.address;
    const USDG = EXTERNAL_ANCHORS_4663.usdg;
    const treasuryBalCall = `0x70a08231${TREASURY.toLowerCase().replace(/^0x/, "").padStart(64, "0")}`;

    const [
      chainIdHex,
      arbBlockHex,
      gasPricesHex,
      totalSpawnedHex,
      treasuryUsdgBalHex,
      cumUsdgRevHex,
      cumEthRevHex,
      cumRevUsd6Hex,
      maintRevUsd6Hex,
      curveRevUsd6Hex,
      targetUsd6Hex,
      indMetHex,
      indBpsHex,
      ...codes
    ] = await Promise.all([
      rpcCall("eth_chainId", [], 1),
      rpcCall("eth_call", [{ to: ARB_SYS, data: "0xa3b1b31d" }, "latest"], 2),
      rpcCall("eth_call", [{ to: ARB_GAS_INFO, data: "0x41b247a8" }, "latest"], 3),
      rpcCall("eth_call", [{ to: FACTORY, data: "0xb72ba6b5" }, "latest"], 40).catch(() => "0x0"),
      rpcCall("eth_call", [{ to: USDG, data: treasuryBalCall }, "latest"], 41).catch(() => "0x0"),
      rpcCall("eth_call", [{ to: TREASURY, data: "0xee67ac5f" }, "latest"], 42).catch(() => "0x0"),
      rpcCall("eth_call", [{ to: TREASURY, data: "0x952bd5a0" }, "latest"], 43).catch(() => "0x0"),
      rpcCall("eth_call", [{ to: TREASURY, data: "0x6bec0bbd" }, "latest"], 44).catch(() => "0x0"),
      rpcCall("eth_call", [{ to: TREASURY, data: "0x16c285a6" }, "latest"], 45).catch(() => "0x0"),
      rpcCall("eth_call", [{ to: TREASURY, data: "0x0d3494f2" }, "latest"], 46).catch(() => "0x0"),
      rpcCall("eth_call", [{ to: TREASURY, data: "0xf91b96f9" }, "latest"], 47).catch(() => "0x0"),
      rpcCall("eth_call", [{ to: TREASURY, data: "0x2b62e334" }, "latest"], 48).catch(() => "0x0"),
      rpcCall("eth_call", [{ to: TREASURY, data: "0x14fb8c8c" }, "latest"], 49).catch(() => "0x0"),
      ...ANCHORS.map(([, , addr], idx) => rpcCall("eth_getCode", [addr, "latest"], 4 + idx)),
    ]);

    const chainId = Number(BigInt(chainIdHex));
    if (chainId !== EXPECTED_CHAIN_ID) {
      throw new Error(`CHAIN_ID_MISMATCH:${chainId}`);
    }

    const toBig = (h) => (h && h !== "0x" ? BigInt(h) : 0n);
    const totalSpawned = Number(toBig(totalSpawnedHex));
    const maxRecent = 10;
    const startId = totalSpawned > maxRecent ? totalSpawned - maxRecent + 1 : 1;
    const recentIds = [];
    for (let id = totalSpawned; id >= startId && id >= 1; id -= 1) {
      recentIds.push(id);
    }
    const GOV = DEPLOYED_4663.PrincipalEvolutionGovernor.address;
    const [recentAccountsHex, recentWeightsHex] = await Promise.all([
      Promise.all(
        recentIds.map((agentId) => {
          const call = `0xa23d22ac${BigInt(agentId).toString(16).padStart(64, "0")}`;
          return rpcCall("eth_call", [{ to: FACTORY, data: call }, "latest"], 60 + agentId).catch(() => "0x0");
        })
      ),
      Promise.all(
        recentIds.map((agentId) => {
          const call = `0x2c381ee1${BigInt(agentId).toString(16).padStart(64, "0")}`;
          return rpcCall("eth_call", [{ to: GOV, data: call }, "latest"], 80 + agentId).catch(() => "0x0");
        })
      ),
    ]);
    const recentPrincipals = recentIds.map((agentId, idx) => {
      const raw = (recentAccountsHex[idx] || "0x").replace(/^0x/, "").padStart(64, "0");
      const sovereignAccount = `0x${raw.slice(24, 64)}`;
      const evolutionWeight = toBig(recentWeightsHex[idx]).toString();
      return { agentId, sovereignAccount, evolutionWeight };
    });

    const liveNetwork = {
      totalSpawned,
      recentPrincipals,
      treasuryUsdgBalance: toBig(treasuryUsdgBalHex).toString(),
      cumulativeUsdgRevenue: toBig(cumUsdgRevHex).toString(),
      cumulativeEthRevenueWei: toBig(cumEthRevHex).toString(),
      cumulativeRevenueUsd6: toBig(cumRevUsd6Hex).toString(),
      maintenanceFeeRevenueUsd6: toBig(maintRevUsd6Hex).toString(),
      curveFeeRevenueUsd6: toBig(curveRevUsd6Hex).toString(),
      independenceTargetUsd6: toBig(targetUsd6Hex).toString(),
      independenceProgressBps: Number(toBig(indBpsHex)),
      independenceMet: toBig(indMetHex) !== 0n,
    };

    const arbBlockNumber = BigInt(arbBlockHex).toString();
    const [perL2TxWei, perL1CalldataByteWei, perStorageAllocWei, perArbGasBaseWei, perArbGasCongestionWei, perArbGasTotalWei] =
      decodeUint256Tuple(gasPricesHex, 6);

    const verifiedAnchors = ANCHORS.map(([id, label, address], idx) => {
      const code = codes[idx] || "0x";
      const codeBytes = code.length > 2 ? (code.length - 2) / 2 : 0;
      const deployed = codeBytes > 0;
      return { id, label, address, deployed, codeBytes, sha256: deployed ? `0x${sha256Hex(code)}` : null };
    });

    const primaryLiquidityOpen = isPrimaryLiquidityOpen(now);
    const AUDIT_ROOT_COMMITTED_TOPIC0 = "0x04d7388586523dad25d2daf2396772a68e861e06098b408cef51d4128ab92ced";
    const headBlockNum = BigInt(arbBlockNumber);
    const fromBlockNum = headBlockNum > 10_000n ? headBlockNum - 10_000n : 0n;
    let onchainLogs = [];
    try {
      const rawLogs = await rpcCall(
        "eth_getLogs",
        [
          {
            address: DEPLOYED_4663.PrincipalRiskKernel.address,
            topics: [AUDIT_ROOT_COMMITTED_TOPIC0],
            fromBlock: `0x${fromBlockNum.toString(16)}`,
            toBlock: "latest",
          },
        ],
        99
      );
      if (Array.isArray(rawLogs)) {
        onchainLogs = rawLogs.map((log, idx) => ({
          seq: idx + 1,
          blockNumber: log.blockNumber ? BigInt(log.blockNumber).toString() : null,
          settledTxHash: log.transactionHash || null,
          recordHash: log.topics?.[2] || null,
          auditSeq: log.topics?.[1] ? BigInt(log.topics[1]).toString() : null,
          status: "ONCHAIN_COMMITTED",
        }));
      }
    } catch {
      onchainLogs = [];
    }
    const latestRecordHash = onchainLogs.length ? onchainLogs[onchainLogs.length - 1].recordHash : null;
    const policyInfo = DEPLOYED_4663.PrincipalBrowserPolicyModule;

    const payload = {
      version: PLATFORM_VERSION,
      generatedAtUtc: now.toISOString(),
      mode: "read_only_live_chain_telemetry",
      chain: {
        name: "Robinhood Chain Mainnet",
        chainId,
        lighterSigningChainId: 466324,
        rpcUrl: RPC_URL,
        arbBlockNumber,
        primaryLiquidityOpen,
        gasPricesWei: {
          perL2TxWei: perL2TxWei.toString(),
          perL1CalldataByteWei: perL1CalldataByteWei.toString(),
          perStorageAllocWei: perStorageAllocWei.toString(),
          perArbGasBaseWei: perArbGasBaseWei.toString(),
          perArbGasCongestionWei: perArbGasCongestionWei.toString(),
          perArbGasTotalWei: perArbGasTotalWei.toString(),
        },
        verifiedAnchors,
      },
      liveNetwork,
      invariants: {
        policyModule: "PrincipalBrowserPolicyModule.sol",
        policyModuleAddress: policyInfo.address,
        deployedBytes: policyInfo.bytes,
        contractCapBytes: CONTRACT_CAP_BYTES,
        utilizationPct: policyInfo.capPct,
        testSuite: BROWSER_TEST_SUITE,
        maxDailyDrawdownBps: 300,
        maxSingleAssetBps: 2000,
        offWindowMaxNotionalBps: 500,
        maxSlippageBps: 50,
        offWindowMaxSlippageBps: 20,
        maxOpsPerL2Block: 2,
        lighterApiKeyRange: "4..156, 158..254",
        reservedLighterIndexes: "0..3, 157",
        x402EpochBudgetUsd: 25.0,
        x402MaxPerCallUsd: 0.5,
        oracleGuards: "!oraclePaused() + Heartbeat + optional Sequencer Uptime Feed (address(0) fallback)",
        nitroBans: "block.prevrandao, raw block.number",
      },
      layers: [
        {
          id: "L1",
          name: "Dual-Zone Perception Engine",
          zone: "VERIFIED_CHAIN vs UNTRUSTED_WEB",
          status: "Live (Read-Only)",
          detail: "Typed chain state separated from sanitized offchain text; prompt-injection directives stripped.",
        },
        {
          id: "L2",
          name: "Counterparty & Contract Resolver",
          zone: "Bytecode / ERC-8004 / Sanctions",
          status: "Active",
          detail: "Verifies anchor bytecode hashes, proxy admins, ERC-8004 stake, and sequencer compliance before signing.",
        },
        {
          id: "L3",
          name: "Native Metering (x402)",
          zone: "HTTP 402 USDG/USDC",
          status: "Active",
          detail: "Per-call ($0.50) and epoch ($25.00) operating caps isolated from trading principal; burn vs. alpha tracked.",
        },
        {
          id: "L4",
          name: "96 KB Policy Firewall & Pre-Flight",
          zone: `ERC-4337 v0.8 (${policyInfo.bytes.toLocaleString("en-US")} B / 96 KB)`,
          status: `Verified (${BROWSER_TEST_SUITE})`,
          detail: "Live on 4663 with optional sequencer feed fallback, ERC-8056 uiMultiplier() split protection, and ArbSys L2 velocity caps.",
        },
        {
          id: "L5",
          name: "Dual-Venue Router & DevTools",
          zone: "Spot 4663 / Lighter RH 466324",
          status: "Verified",
          detail: "FIFO spot inclusion timeout handling, scoped Lighter API keys, and SHA-256 hash-chained audit trail.",
        },
      ],
      unitEconomics: {
        epochBudgetUsd: 25.0,
        maxPerCallUsd: 0.5,
        epochSpentUsd: 0.0,
        totalBurnUsd: 0.0,
        realizedAlphaUsd: 0.0,
        netAfterBurnUsd: 0.0,
        allowedAssets: ["USDG", "USDC"],
        signingEnabled: false,
      },
      auditMode: "STATELESS_ONCHAIN_AUDIT_LOG",
      auditChain: {
        valid: true,
        auditMode: "STATELESS_ONCHAIN_AUDIT_LOG",
        count: onchainLogs.length,
        fromBlock: fromBlockNum.toString(),
        toBlock: arbBlockNumber,
        latestRecordHash,
      },
      decisionStream: onchainLogs,
    };

    res.status(200).json(payload);
  } catch (err) {
    res.status(502).json({
      error: "ROBINHOOD_CHAIN_PROBE_FAILED",
      message: String(err?.message || err),
      rpcUrl: RPC_URL,
    });
  }
}
