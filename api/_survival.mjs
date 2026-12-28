import {
  PLATFORM_VERSION,
  EXPECTED_CHAIN_ID,
  RPC_URL,
  DEPLOYED_4663,
  EXTERNAL_ANCHORS_4663,
} from "./_contracts.mjs";

const ZERO_ADDR = "0x0000000000000000000000000000000000000000";
const EST_TX_GAS = 150000n;

async function rpcCall(method, params, id = 1) {
  const res = await fetch(RPC_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id, method, params }),
  });
  const json = await res.json();
  if (json.error) throw new Error(json.error.message || JSON.stringify(json.error));
  return json.result;
}

const padAddr = (addr) => addr.slice(2).toLowerCase().padStart(64, "0");
const toBigInt = (hex) => (hex && hex !== "0x" ? BigInt(hex) : 0n);
const decodeAddr = (hex) => (hex && hex !== "0x" && hex.length >= 66 ? "0x" + hex.slice(-40).toLowerCase() : ZERO_ADDR);

export function validatePrincipalAddress(raw) {
  const addr = String(raw || "").trim();
  if (!/^0x[0-9a-fA-F]{40}$/.test(addr) || addr.toLowerCase() === ZERO_ADDR) {
    return { ok: false, error: "INVALID_ADDRESS", reason: "principal must be a non-zero 0x-prefixed 40-hex EVM address" };
  }
  return { ok: true, address: addr };
}

export async function querySurvivalTelemetry(principal, { rpc = rpcCall } = {}) {
  const usdg = EXTERNAL_ANCHORS_4663.usdg;
  const morpho = DEPLOYED_4663.MorphoYieldDriver.address;
  const treasury = DEPLOYED_4663.OSTreasuryRouter.address;
  const bridge = DEPLOYED_4663.ExternalLiquidityBridgeDriver.address;
  const pPad = padAddr(principal);

  const [
    ethHex,
    usdgHex,
    gasPriceHex,
    morphoPosHex,
    morphoTrackedHex,
    cumRevHex,
    targetHex,
    progressBpsHex,
    indepMetHex,
    defaultAdapterHex,
  ] = await Promise.all([
    rpc("eth_getBalance", [principal, "latest"], 1).catch(() => "0x0"),
    rpc("eth_call", [{ to: usdg, data: "0x70a08231" + pPad }, "latest"], 2).catch(() => "0x0"),
    rpc("eth_gasPrice", [], 3).catch(() => "0x0"),
    rpc("eth_call", [{ to: morpho, data: "0x167105e7" + pPad }, "latest"], 4).catch(() => "0x0"),
    rpc("eth_call", [{ to: morpho, data: "0xb9fa2c55" }, "latest"], 5).catch(() => "0x0"),
    rpc("eth_call", [{ to: treasury, data: "0x6bec0bbd" }, "latest"], 6).catch(() => "0x0"),
    rpc("eth_call", [{ to: treasury, data: "0xf91b96f9" }, "latest"], 7).catch(() => "0x0"),
    rpc("eth_call", [{ to: treasury, data: "0x14fb8c8c" }, "latest"], 8).catch(() => "0x0"),
    rpc("eth_call", [{ to: treasury, data: "0x2b62e334" }, "latest"], 9).catch(() => "0x0"),
    rpc("eth_call", [{ to: bridge, data: "0x734e6cad" }, "latest"], 10).catch(() => "0x0"),
  ]);

  const ethWei = toBigInt(ethHex);
  const idleUsdg6 = toBigInt(usdgHex);
  const gasPriceWei = toBigInt(gasPriceHex);
  const estTxCostWei = gasPriceWei > 0n ? gasPriceWei * EST_TX_GAS : 0n;
  const estRemainingTxs = estTxCostWei > 0n ? (ethWei / estTxCostWei).toString() : null;
  const defaultAdapter = decodeAddr(defaultAdapterHex);
  const bridgeAdapterReady = defaultAdapter !== ZERO_ADDR;
  const cumRevUsd6 = toBigInt(cumRevHex);
  const targetUsd6 = toBigInt(targetHex) || 10_000_000_000n;

  let survivalStatus = "LOW_RUNWAY";
  if (ethWei > 0n && idleUsdg6 >= 1_000_000n) survivalStatus = "SELF_SUSTAINING";
  else if (ethWei > 0n) survivalStatus = "GAS_ONLY_NEED_USDG";

  return {
    ok: true,
    version: PLATFORM_VERSION,
    chainId: EXPECTED_CHAIN_ID,
    principal,
    balances: {
      ethWei: ethWei.toString(),
      idleUsdg6: idleUsdg6.toString(),
    },
    gasRunway: {
      gasPriceWei: gasPriceWei.toString(),
      estimatedGasPerTx: EST_TX_GAS.toString(),
      estimatedTxCostWei: estTxCostWei.toString(),
      estimatedRemainingTxs: estRemainingTxs,
    },
    morphoYield: {
      driverAddress: morpho,
      driverTier: "legacy-direct-eoa-only",
      v32ReplacementDriver: "0xA86545Ec98Dd1FF380F6Ed2b59236D55De4A832d",
      v32WiringPending: "ORDER-0064 (#392/#393)",
      principalDepositedUsdg6: toBigInt(morphoPosHex).toString(),
      driverTrackedValueUsd18: toBigInt(morphoTrackedHex).toString(),
    },
    treasuryGate: {
      osTreasuryRouter: treasury,
      cumulativeRevenueUsd6: cumRevUsd6.toString(),
      independenceTargetUsd6: targetUsd6.toString(),
      independenceProgressBps: toBigInt(progressBpsHex).toString(),
      independenceMet: toBigInt(indepMetHex) !== 0n,
    },
    bridge: {
      externalLiquidityBridgeDriver: bridge,
      defaultAdapter,
      bridgeAdapterReady,
    },
    bridgeAdapterReady,
    survivalStatus,
  };
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "s-maxage=10, stale-while-revalidate=30");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "GET") return res.status(405).json({ ok: false, error: "METHOD_NOT_ALLOWED" });
  const check = validatePrincipalAddress(req.query?.principal || "");
  if (!check.ok) return res.status(400).json(check);
  try {
    const telemetry = await querySurvivalTelemetry(check.address);
    return res.status(200).json(telemetry);
  } catch (err) {
    return res.status(502).json({ ok: false, error: "SURVIVAL_QUERY_ERROR", detail: String(err?.message || err) });
  }
}
