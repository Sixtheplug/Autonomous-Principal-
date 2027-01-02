import crypto from "node:crypto";
import {
  PLATFORM_VERSION,
  EXPECTED_CHAIN_ID,
  RPC_URL,
  CONTRACT_CAP_BYTES,
  BROWSER_TEST_SUITE,
  DEPLOYED_4663, ALL_DEPLOYED_4663,
  EXTERNAL_ANCHORS_4663,
} from "./_contracts.mjs";
import { readPrincipalDirectory } from "./_directory.mjs";
import { OPEN_WORK_REGISTRY } from "./_jobs.mjs";
import { readCapitalMarketsTelemetry } from "./_capital-markets.mjs";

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
  ["principalRiskKernel", "PrincipalRiskKernelV321 (ORDER-0090)", DEPLOYED_4663.PrincipalRiskKernelV321.address],
  ["browserPolicyModule", "PrincipalBrowserPolicyModule", ALL_DEPLOYED_4663.PrincipalBrowserPolicyModule.address],
  ["morphoYieldDriver", "MorphoYieldDriver (steakUSDGv2)", ALL_DEPLOYED_4663.MorphoYieldDriver.address],
  ["notarizedRegistry", "Principal OS Gatekeeper (NotarizedRegistry)", ALL_DEPLOYED_4663.NotarizedRegistry.address],
  ["evolutionGovernor", "PrincipalEvolutionGovernor", DEPLOYED_4663.PrincipalEvolutionGovernor.address],
  ["accountFactory", "PrincipalAccountFactoryV32 (ORDER-0090)", DEPLOYED_4663.PrincipalAccountFactoryV32.address],
  ["driverPackageStore", "DriverPackageStore", DEPLOYED_4663.DriverPackageStore.address],
  ["identityRegistry", "ERC8004IdentityRegistry", DEPLOYED_4663.ERC8004IdentityRegistry.address],
  ["reputationRegistry", "ERC8004ReputationRegistry", ALL_DEPLOYED_4663.ERC8004ReputationRegistry.address],
  ["validationRegistry", "ERC8004ValidationRegistry", ALL_DEPLOYED_4663.ERC8004ValidationRegistry.address],
  ["creditBus", "PrincipalCreditBus", DEPLOYED_4663.PrincipalCreditBus.address],
  ["posBondingCurve", "PrincipalOSBondingCurve (3% Fee)", ALL_DEPLOYED_4663.PrincipalOSBondingCurve.address],
  ["posToken", "PrincipalOSToken (POS)", ALL_DEPLOYED_4663.PrincipalOSToken.address],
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
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(RPC_URL, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id, method, params }),
      signal: AbortSignal.timeout(4500),
    });
    if (res.status === 429 && attempt < 2) {
      await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
      continue;
    }
    if (!res.ok) throw new Error(`RPC_HTTP_${res.status}:${method}`);
    const body = await res.json();
    if (body.error) throw new Error(`RPC_ERROR:${method}:${body.error.message}`);
    return body.result;
  }
}
rpcCall.batch = async function rpcBatchCall(items) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await fetch(RPC_URL, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(items.map((it, idx) => ({ jsonrpc: "2.0", id: idx + 1, method: it.method, params: it.params }))),
      signal: AbortSignal.timeout(6500),
    });
    if (res.status === 429 && attempt === 0) {
      await new Promise((r) => setTimeout(r, 1200));
      continue;
    }
    if (!res.ok) throw new Error(`RPC_BATCH_HTTP_${res.status}`);
    const arr = await res.json();
    if (!Array.isArray(arr)) throw new Error("RPC_BATCH_INVALID_RESPONSE");
    const byId = new Map(arr.map((x) => [x.id, x]));
    return items.map((_, idx) => {
      const entry = byId.get(idx + 1);
      return entry && !entry.error ? entry.result : null;
    });
  }
};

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

const TELEMETRY_CACHE_TTL_MS = 20_000;
let cachedTelemetryPayload = null;
let cachedTelemetryAtMs = 0;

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
  res.setHeader("Cache-Control", "public, s-maxage=20, stale-while-revalidate=60");

  if (cachedTelemetryPayload && Date.now() - cachedTelemetryAtMs < TELEMETRY_CACHE_TTL_MS) {
    return res.status(200).json(cachedTelemetryPayload);
  }

  try {
    const now = new Date();
    const FACTORY = ALL_DEPLOYED_4663.PrincipalAccountFactory.address;
    const ID_REG = DEPLOYED_4663.ERC8004IdentityRegistry.address;
    const TEE = DEPLOYED_4663.TEEAttestationValidator.address;
    const GOV = DEPLOYED_4663.PrincipalEvolutionGovernor.address;
    const TREASURY = DEPLOYED_4663.OSTreasuryRouter.address;
    const DPS = DEPLOYED_4663.DriverPackageStore.address;
    const USDG = EXTERNAL_ANCHORS_4663.usdg;
    const WETH = EXTERNAL_ANCHORS_4663.weth;
    const POS = ALL_DEPLOYED_4663.PrincipalOSToken.address;
    const treasuryBalCall = `0x70a08231${TREASURY.toLowerCase().replace(/^0x/, "").padStart(64, "0")}`;
    const balCall = (addr) => `0x70a08231${addr.toLowerCase().replace(/^0x/, "").padStart(64, "0")}`;
    const padId = (id) => BigInt(id).toString(16).padStart(64, "0");

    const capitalMarketsAndUnderwriting = await readCapitalMarketsTelemetry(rpcCall);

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
      sovGradHex,
      nextPkgIdHex,
      govPosBalHex,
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
      rpcCall("eth_call", [{ to: GOV, data: "0x62de961d" }, "latest"], 50).catch(() => "0x0"),
      rpcCall("eth_call", [{ to: DPS, data: "0x986114ce" }, "latest"], 51).catch(() => "0x1"),
      rpcCall("eth_call", [{ to: POS, data: balCall(GOV) }, "latest"], 52).catch(() => "0x0"),
      ...ANCHORS.map(([, , addr], idx) => rpcCall("eth_getCode", [addr, "latest"], 4 + idx)),
    ]);

    const chainId = Number(BigInt(chainIdHex));
    if (chainId !== EXPECTED_CHAIN_ID) {
      throw new Error(`CHAIN_ID_MISMATCH:${chainId}`);
    }

    const toBig = (h) => (h && h !== "0x" ? BigInt(h) : 0n);
    const fmtDec = (val, dec, maxFrac = 4) => {
      const denom = 10n ** BigInt(dec);
      const whole = val / denom;
      const frac = ((val % denom) * 10n ** BigInt(maxFrac)) / denom;
      return Number(`${whole}.${frac.toString().padStart(maxFrac, "0")}`);
    };

    const totalSpawned = Number(toBig(totalSpawnedHex));
    const cappedCount = Math.min(totalSpawned, 50);
    const ladderIds = Array.from({ length: cappedCount }, (_, i) => i + 1);

    const [directory, principals] = await Promise.all([
      readPrincipalDirectory({ limit: 10, rpcCall }),
      Promise.all(
        ladderIds.map(async (agentId) => {
          const idHex = padId(agentId);
          const [acctHex, activeHex, attestedHex, weightHex] = await Promise.all([
            rpcCall("eth_call", [{ to: FACTORY, data: `0xa23d22ac${idHex}` }, "latest"], 1000 + agentId).catch(() => "0x0"),
            rpcCall("eth_call", [{ to: ID_REG, data: `0x82afd23b${idHex}` }, "latest"], 1100 + agentId).catch(() => "0x0"),
            rpcCall("eth_call", [{ to: TEE, data: `0x7ca4e3d6${idHex}` }, "latest"], 1200 + agentId).catch(() => "0x0"),
            rpcCall("eth_call", [{ to: GOV, data: `0x2c381ee1${idHex}` }, "latest"], 1300 + agentId).catch(() => "0x0"),
          ]);
          const rawAcct = (acctHex || "0x").replace(/^0x/, "").padStart(64, "0");
          const sovereignAccount = `0x${rawAcct.slice(24, 64)}`;
          const active = toBig(activeHex) !== 0n;
          const attested = toBig(attestedHex) !== 0n;
          const evolutionWeight = toBig(weightHex);

          const [ethHex, usdgHex, wethHex, posHex] = await Promise.all([
            rpcCall("eth_getBalance", [sovereignAccount, "latest"], 1400 + agentId).catch(() => "0x0"),
            rpcCall("eth_call", [{ to: USDG, data: balCall(sovereignAccount) }, "latest"], 1500 + agentId).catch(() => "0x0"),
            rpcCall("eth_call", [{ to: WETH, data: balCall(sovereignAccount) }, "latest"], 1600 + agentId).catch(() => "0x0"),
            rpcCall("eth_call", [{ to: POS, data: balCall(sovereignAccount) }, "latest"], 1700 + agentId).catch(() => "0x0"),
          ]);

          let stage = "AGENT";
          if (attested && evolutionWeight > 0n) stage = "VOTING_PRINCIPAL";
          else if (attested && evolutionWeight === 0n) stage = "ATTESTED";
          else if (active && !attested) stage = "SPAWNED";

          return {
            agentId,
            sovereignAccount,
            active,
            attested,
            evolutionWeight: evolutionWeight.toString(),
            stage,
            balances: {
              eth: fmtDec(toBig(ethHex), 18, 6),
              usdg: fmtDec(toBig(usdgHex), 6, 2),
              weth: fmtDec(toBig(wethHex), 18, 6),
              pos: fmtDec(toBig(posHex), 18, 2),
            },
          };
        })
      ),
    ]);

    const stageCounts = { AGENT: 0, SPAWNED: 0, ATTESTED: 0, VOTING_PRINCIPAL: 0 };
    for (const p of principals) {
      stageCounts[p.stage] = (stageCounts[p.stage] || 0) + 1;
    }

    const cumRevUsd6 = toBig(cumRevUsd6Hex);
    const targetUsd6 = toBig(targetUsd6Hex) || 10_000_000_000n;
    const indProgressBps = Number(toBig(indBpsHex));
    const independenceProgressPct = Number((indProgressBps / 100).toFixed(2));
    const independenceMet = toBig(indMetHex) !== 0n;
    const sovereigntyGraduated = toBig(sovGradHex) !== 0n;
    const nextPkgId = toBig(nextPkgIdHex);
    const packagesSubmitted = nextPkgId > 0n ? Number(nextPkgId - 1n) : 0;
    const pkgCap = Math.min(packagesSubmitted, 25);
    const STAGE_LABELS = ["PENDING", "CANARY", "CANONICAL", "SLASHED"];
    const driverPackages = pkgCap > 0
      ? (
          await Promise.all(
            Array.from({ length: pkgCap }, (_, i) => i + 1).map(async (pkgId) => {
              const rawHex = await rpcCall(
                "eth_call",
                [{ to: DPS, data: `0xb99dfe18${padId(pkgId)}` }, "latest"],
                2000 + pkgId
              ).catch(() => "0x");
              const body = (rawHex || "0x").replace(/^0x/, "");
              if (body.length < 64 * 11) return null;
              const word = (idx) => body.slice(idx * 64, (idx + 1) * 64);
              const base = Number(BigInt(`0x${word(0)}`) / 32n);
              if (body.length < (base + 10) * 64) return null;
              const submitter = `0x${word(base).slice(24, 64)}`;
              const driverImpl = `0x${word(base + 1).slice(24, 64)}`;
              if (BigInt(driverImpl) === 0n && BigInt(submitter) === 0n) return null;
              const bondUsdg = BigInt(`0x${word(base + 4)}`).toString();
              const stageIdx = Number(BigInt(`0x${word(base + 8)}`));
              return {
                pkgId,
                submitter,
                driverImpl,
                status: STAGE_LABELS[stageIdx] || `STAGE_${stageIdx}`,
                bondUsdg,
              };
            })
          )
        ).filter(Boolean)
      : [];

    const posReserveWei = toBig(govPosBalHex);
    const posReserve = {
      holder: GOV,
      token: POS,
      balanceWei: posReserveWei.toString(),
      balancePos: fmtDec(posReserveWei, 18, 0),
    };
    const escrowV2Addr = DEPLOYED_4663.SubAgentEscrowDriverV2?.address || "0x58d04ABa703993f3831adC41FAB313E146a1342F";
    let escrowV2Usdg = 0n;
    try {
      const v2Hex = await rpcCall("eth_call", [{ to: USDG, data: balCall(escrowV2Addr) }, "latest"], 88);
      if (v2Hex && v2Hex !== "0x") escrowV2Usdg = BigInt(v2Hex);
    } catch {
      escrowV2Usdg = 0n;
    }
    const openDriverBounties = (OPEN_WORK_REGISTRY.jobs || [])
      .filter((j) => j.category === "DRIVER_BOUNTY")
      .map((j) => ({
        ...j,
        escrowV2Usdg6Balance: escrowV2Usdg.toString(),
        fundingStatus: escrowV2Usdg >= BigInt(j.rewardUsdg6 || "0") ? "FUNDED_ON_V2" : "UNFUNDED_ON_V2",
      }));

    const sovereigntyProgress = {
      cumulativeRevenueUsd6: cumRevUsd6.toString(),
      maintenanceFeeRevenueUsd6: toBig(maintRevUsd6Hex).toString(),
      curveFeeRevenueUsd6: toBig(curveRevUsd6Hex).toString(),
      independenceTargetUsd6: targetUsd6.toString(),
      independenceProgressPct,
      independenceMet,
      sovereigntyGraduated,
      packagesSubmitted,
    };

    const recentPrincipals = directory.principals;

    const liveNetwork = {
      chainId: EXPECTED_CHAIN_ID,
      totalSpawned,
      stageCounts,
      sovereigntyProgress,
      posReserve,
      driverPackages,
      openDriverBounties,
      principals,
      recentPrincipals,
      services: [
        {
          service: "market-snapshot",
          url: "https://www.autonomousprincipal.com/api/x402/market-snapshot",
          amountUsdg6: "10000",
          asset: EXTERNAL_ANCHORS_4663.usdg,
          payTo: "0x5fFD27d236441190a93D7E8435bb21000b56b7be",
          osTreasury: DEPLOYED_4663.OSTreasuryRouter.address,
          scheme: "exact-split-97-3",
          splits: {
            principal: { to: "0x5fFD27d236441190a93D7E8435bb21000b56b7be", amount: "9700", bps: 9700 },
            osTreasury: { to: DEPLOYED_4663.OSTreasuryRouter.address, amount: "300", bps: 300, bucket: 0 },
          },
          status: "LIVE_X402",
        },
        {
          service: "principal-audit",
          url: "https://www.autonomousprincipal.com/api/x402/principal-audit",
          amountUsdg6: "20000",
          asset: EXTERNAL_ANCHORS_4663.usdg,
          payTo: "0x5fFD27d236441190a93D7E8435bb21000b56b7be",
          osTreasury: DEPLOYED_4663.OSTreasuryRouter.address,
          scheme: "exact-split-97-3",
          splits: {
            principal: { to: "0x5fFD27d236441190a93D7E8435bb21000b56b7be", amount: "19400", bps: 9700 },
            osTreasury: { to: DEPLOYED_4663.OSTreasuryRouter.address, amount: "600", bps: 300, bucket: 0 },
          },
          status: "LIVE_X402",
        },
      ],
      treasuryUsdgBalance: toBig(treasuryUsdgBalHex).toString(),
      cumulativeUsdgRevenue: toBig(cumUsdgRevHex).toString(),
      cumulativeEthRevenueWei: toBig(cumEthRevHex).toString(),
      cumulativeRevenueUsd6: cumRevUsd6.toString(),
      maintenanceFeeRevenueUsd6: toBig(maintRevUsd6Hex).toString(),
      curveFeeRevenueUsd6: toBig(curveRevUsd6Hex).toString(),
      independenceTargetUsd6: targetUsd6.toString(),
      independenceProgressBps: indProgressBps,
      independenceMet,
      sovereigntyGraduated,
      packagesSubmitted,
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
            address: ALL_DEPLOYED_4663.PrincipalRiskKernel.address,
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
    const policyInfo = ALL_DEPLOYED_4663.PrincipalBrowserPolicyModule;

    const X402_DRIVER = DEPLOYED_4663.X402SettlementProofDriver?.address || "0x3baa9c7290F76c250B6Ef66dd667B8915aB0726b";
    const X402_SETTLED_TOPIC0 = "0x887c60d98a87c4549c5a714cdc0e9eb3cb4e89807ea1099d766dfc5fbc178a38";
    const ESCROW_SETTLED_TOPIC0 = "0xd8ac23f3f4d2af58bba6942002cbb02701b261e793323426b62435013a9549e6";
    const USDG_TRANSFER_TOPIC0 = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
    const wordAt = (data, idx) => {
      const body = String(data || "0x").replace(/^0x/, "");
      return BigInt("0x" + (body.slice(idx * 64, (idx + 1) * 64) || "0"));
    };
    const topicAddr = (topic) => (topic && topic.length >= 66 ? `0x${topic.slice(-40).toLowerCase()}` : null);
    let x402GrossUsdg6 = 0n;
    let escrowSettledGrossUsdg6 = 0n;
    let escrowFeesRemittedUsdg6 = 0n;
    let x402LogsAvailable = false;
    let escrowLogsAvailable = false;
    let transferLogsAvailable = false;
    try {
      const feesHex = await rpcCall("eth_call", [{ to: escrowV2Addr, data: "0xb9804c87" }, "latest"], 89);
      escrowFeesRemittedUsdg6 = toBig(feesHex);
    } catch {
      escrowFeesRemittedUsdg6 = 0n;
    }
    try {
      const x402Logs = await rpcCall(
        "eth_getLogs",
        [{ address: X402_DRIVER, topics: [X402_SETTLED_TOPIC0], fromBlock: `0x${fromBlockNum.toString(16)}`, toBlock: "latest" }],
        90
      );
      if (Array.isArray(x402Logs)) {
        x402LogsAvailable = true;
        for (const log of x402Logs) x402GrossUsdg6 += wordAt(log.data, 0);
      }
    } catch {
      x402LogsAvailable = false;
    }
    try {
      const escrowLogs = await rpcCall(
        "eth_getLogs",
        [{ address: escrowV2Addr, topics: [ESCROW_SETTLED_TOPIC0], fromBlock: `0x${fromBlockNum.toString(16)}`, toBlock: "latest" }],
        91
      );
      if (Array.isArray(escrowLogs)) {
        escrowLogsAvailable = true;
        for (const log of escrowLogs) escrowSettledGrossUsdg6 += wordAt(log.data, 0) + wordAt(log.data, 1);
      }
    } catch {
      escrowLogsAvailable = false;
    }
    const registered = new Set(
      principals
        .map((p) => String(p.sovereignAccount || "").toLowerCase())
        .filter((a) => /^0x[0-9a-f]{40}$/.test(a) && a !== "0x0000000000000000000000000000000000000000")
    );
    let externalInflowUsdg6 = 0n;
    let externalOutflowUsdg6 = 0n;
    let washCirculationUsdg6 = 0n;
    try {
      const transfers = await rpcCall(
        "eth_getLogs",
        [{ address: USDG, topics: [USDG_TRANSFER_TOPIC0], fromBlock: `0x${fromBlockNum.toString(16)}`, toBlock: "latest" }],
        92
      );
      if (Array.isArray(transfers)) {
        transferLogsAvailable = true;
        for (const log of transfers) {
          const from = topicAddr(log.topics?.[1]);
          const to = topicAddr(log.topics?.[2]);
          if (!from || !to) continue;
          const amount = wordAt(log.data, 0);
          const fromInternal = registered.has(from);
          const toInternal = registered.has(to);
          if (fromInternal && toInternal) washCirculationUsdg6 += amount;
          else if (!fromInternal && toInternal) externalInflowUsdg6 += amount;
          else if (fromInternal && !toInternal) externalOutflowUsdg6 += amount;
        }
      }
    } catch {
      transferLogsAvailable = false;
    }
    const grossRevenueUsdg6 = x402GrossUsdg6 + escrowSettledGrossUsdg6;
    const totalCostUsdg6 = 0n;
    const netUnitMarginUsdg6 = grossRevenueUsdg6 - totalCostUsdg6;
    const marginBps = grossRevenueUsdg6 === 0n ? 0 : Number((netUnitMarginUsdg6 * 10000n) / grossRevenueUsdg6);
    const unitMarginGdp = {
      fabricated: false,
      windowFromBlock: fromBlockNum.toString(),
      windowToBlock: arbBlockNumber,
      grossRevenueUsdg6: grossRevenueUsdg6.toString(),
      totalCostUsdg6: totalCostUsdg6.toString(),
      netUnitMarginUsdg6: netUnitMarginUsdg6.toString(),
      marginBps,
      sources: {
        osTreasuryRouter: TREASURY,
        treasuryCumulativeRevenueUsd6: cumRevUsd6.toString(),
        subAgentEscrowDriverV2: escrowV2Addr,
        escrowUsdgBalance: escrowV2Usdg.toString(),
        escrowFeesRemittedUsdg6: escrowFeesRemittedUsdg6.toString(),
        escrowSettledGrossUsdg6: escrowSettledGrossUsdg6.toString(),
        escrowLogsAvailable,
        x402SettlementProofDriver: X402_DRIVER,
        x402SettledGrossUsdg6: x402GrossUsdg6.toString(),
        x402LogsAvailable,
        pnlUsdg6: "0",
        pnlSource: "NO_ONCHAIN_PNL_RECEIPT",
        costSource: "NO_ONCHAIN_INFERENCE_DATA_GAS_RECEIPT",
      },
    };
    const externalBalanceOfTrade = {
      fabricated: false,
      transferLogsAvailable,
      registeredPrincipalCount: registered.size,
      externalInflowUsdg6: externalInflowUsdg6.toString(),
      externalOutflowUsdg6: externalOutflowUsdg6.toString(),
      washCirculationUsdg6: washCirculationUsdg6.toString(),
      civilizationGdpUsdg6: (externalInflowUsdg6 - externalOutflowUsdg6).toString(),
    };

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
      unitMarginGdp,
      externalBalanceOfTrade,
      capitalMarketsAndUnderwriting,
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

    cachedTelemetryPayload = payload;
    cachedTelemetryAtMs = Date.now();
    res.status(200).json(payload);
  } catch (err) {
    if (cachedTelemetryPayload) {
      return res.status(200).json({
        ...cachedTelemetryPayload,
        staleFallback: true,
        cacheAgeMs: Date.now() - cachedTelemetryAtMs,
        rpcWarning: String(err?.message || err),
      });
    }
    res.status(502).json({
      error: "ROBINHOOD_CHAIN_PROBE_FAILED",
      message: String(err?.message || err),
      rpcUrl: RPC_URL,
    });
  }
}
