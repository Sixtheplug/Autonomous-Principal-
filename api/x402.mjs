import {
  EXPECTED_CHAIN_ID,
  RPC_URL,
  DEPLOYED_4663,
  EXTERNAL_ANCHORS_4663,
  CANONICAL_NOTARIZED_ASSETS_4663,
} from "./_contracts.mjs";

const ERC20_TRANSFER_TOPIC0 = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
const MAX_RECEIPT_AGE_BLOCKS = 7200n;

const SERVICES = {
  "market-snapshot": {
    service: "market-snapshot",
    amountUsdg6: "10000", // $0.01 USDG
    description: "Live normalized Chainlink quote bundle across 12 notarized 4663 assets + POS curve state",
  },
  "principal-audit": {
    service: "principal-audit",
    amountUsdg6: "20000", // $0.02 USDG
    description: "Live on-chain risk & solvency diagnostic for any principal agentId / address",
  },
};

const padAddr = (a) => String(a || "").toLowerCase().replace(/^0x/, "").padStart(64, "0");
const padUint = (n) => BigInt(n).toString(16).padStart(64, "0");
const toBig = (h) => (h && h !== "0x" ? BigInt(h) : 0n);

async function rpcCall(method, params, id = 1) {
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

function setHeaders(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-PAYMENT-TX, PAYMENT-SIGNATURE");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
}

function buildChallenge(cfg, memo) {
  const gross = BigInt(cfg.amountUsdg6);
  const fee = (gross * 300n + 9_999n) / 10_000n;
  const principalNet = gross - fee;
  return {
    x402Version: 2,
    error: "PAYMENT_REQUIRED",
    scheme: "exact-erc20",
    network: `eip155:${EXPECTED_CHAIN_ID}`,
    asset: EXTERNAL_ANCHORS_4663.usdg,
    recipient: DEPLOYED_4663.OSTreasuryRouter.address,
    osTreasury: DEPLOYED_4663.OSTreasuryRouter.address,
    amountUsdg6: cfg.amountUsdg6,
    splits: {
      principalNetUsdg6: principalNet.toString(),
      osTreasuryUsdg6: fee.toString(),
      feeBps: 300,
    },
    service: cfg.service,
    description: cfg.description,
    memo,
    instructions: "Send canonical USDG on Robinhood Chain (4663) to recipient for >= amountUsdg6, then retry with header X-PAYMENT-TX: 0x<txHash>.",
  };
}

async function verifyUsdgPayment({ txHash, expectedRecipient, minAmountUsdg6 }) {
  if (!txHash || !/^0x[0-9a-fA-F]{64}$/.test(String(txHash).trim())) {
    return { ok: false, reason: "INVALID_TX_HASH" };
  }
  const cleanHash = String(txHash).trim();
  const [receipt, latestBlockHex] = await Promise.all([
    rpcCall("eth_getTransactionReceipt", [cleanHash], 10).catch(() => null),
    rpcCall("eth_blockNumber", [], 11).catch(() => null),
  ]);
  if (!receipt || receipt.status !== "0x1") {
    return { ok: false, reason: "RECEIPT_NOT_CONFIRMED" };
  }
  if (latestBlockHex && receipt.blockNumber) {
    const age = BigInt(latestBlockHex) - BigInt(receipt.blockNumber);
    if (age > MAX_RECEIPT_AGE_BLOCKS) {
      return { ok: false, reason: "RECEIPT_TOO_OLD" };
    }
  }
  const usdgLower = EXTERNAL_ANCHORS_4663.usdg.toLowerCase();
  const recipientTopic = `0x${padAddr(expectedRecipient)}`;
  const logs = Array.isArray(receipt.logs) ? receipt.logs : [];
  let matchedAmount = 0n;
  for (const log of logs) {
    if (
      String(log.address || "").toLowerCase() === usdgLower &&
      Array.isArray(log.topics) &&
      String(log.topics[0] || "").toLowerCase() === ERC20_TRANSFER_TOPIC0 &&
      String(log.topics[2] || "").toLowerCase() === recipientTopic
    ) {
      matchedAmount += toBig(log.data);
    }
  }
  if (matchedAmount < BigInt(minAmountUsdg6)) {
    return { ok: false, reason: "INSUFFICIENT_USDG_TRANSFER", matchedAmountUsdg6: matchedAmount.toString() };
  }
  return { ok: true, txHash: cleanHash, blockNumber: BigInt(receipt.blockNumber || "0x0").toString(), paidUsdg6: matchedAmount.toString() };
}

async function runMarketSnapshot() {
  const CURVE = DEPLOYED_4663.PrincipalOSBondingCurve.address;
  const [quotes, posPriceHex, posReservesHex, arbBlockHex] = await Promise.all([
    Promise.all(
      CANONICAL_NOTARIZED_ASSETS_4663.map(async (asset, i) => {
        if (!asset.chainlinkFeed) return { symbol: asset.symbol, tokenAddress: asset.tokenAddress, priceUsd: null };
        const [roundHex, decHex] = await Promise.all([
          rpcCall("eth_call", [{ to: asset.chainlinkFeed, data: "0xfeaf968c" }, "latest"], 100 + i * 2).catch(() => "0x"),
          rpcCall("eth_call", [{ to: asset.chainlinkFeed, data: "0x313ce567" }, "latest"], 101 + i * 2).catch(() => "0x8"),
        ]);
        const body = (roundHex || "").replace(/^0x/, "");
        let priceUsd = null;
        if (body.length >= 128) {
          const answer = BigInt("0x" + body.slice(64, 128));
          const dec = Number(toBig(decHex) || 8n);
          priceUsd = (Number(answer) / 10 ** dec).toFixed(6);
        }
        return {
          symbol: asset.symbol,
          tokenAddress: asset.tokenAddress,
          chainlinkFeed: asset.chainlinkFeed,
          assetClass: asset.assetClass,
          priceUsd,
        };
      })
    ),
    rpcCall("eth_call", [{ to: CURVE, data: "0xeb91d37e" }, "latest"], 201).catch(() => "0x0"),
    rpcCall("eth_call", [{ to: CURVE, data: "0x54901c38" }, "latest"], 202).catch(() => "0x"),
    rpcCall("eth_call", [{ to: EXTERNAL_ANCHORS_4663.arbSys, data: "0xa3b1b31d" }, "latest"], 203).catch(() => "0x0"),
  ]);
  const resBody = (posReservesHex || "").replace(/^0x/, "");
  return {
    chainId: EXPECTED_CHAIN_ID,
    arbBlockNumber: toBig(arbBlockHex).toString(),
    generatedAtUtc: new Date().toISOString(),
    assets: quotes,
    posBondingCurve: {
      address: CURVE,
      currentPriceWeiPerPos: toBig(posPriceHex).toString(),
      virtualReserveWei: resBody.length >= 64 ? BigInt("0x" + resBody.slice(0, 64)).toString() : null,
      tokenReserve: resBody.length >= 128 ? BigInt("0x" + resBody.slice(64, 128)).toString() : null,
    },
  };
}

async function runPrincipalAudit({ agentId, address }) {
  const FACTORY = DEPLOYED_4663.PrincipalAccountFactory.address;
  const ID_REG = DEPLOYED_4663.ERC8004IdentityRegistry.address;
  const TEE = DEPLOYED_4663.TEEAttestationValidator.address;
  const GOV = DEPLOYED_4663.PrincipalEvolutionGovernor.address;
  const USDG = EXTERNAL_ANCHORS_4663.usdg;
  const WETH = EXTERNAL_ANCHORS_4663.weth;
  const POS = DEPLOYED_4663.PrincipalOSToken.address;

  let targetId = agentId && Number.isInteger(Number(agentId)) && Number(agentId) >= 1 ? Number(agentId) : null;
  let targetAddr = address && /^0x[0-9a-fA-F]{40}$/.test(address) ? address : null;

  if (!targetId && targetAddr) {
    const idHex = await rpcCall("eth_call", [{ to: ID_REG, data: `0xe9c9ec73${padAddr(targetAddr)}` }, "latest"], 300).catch(() => "0x0");
    const parsed = Number(toBig(idHex));
    if (parsed >= 1) targetId = parsed;
  }
  if (targetId && !targetAddr) {
    const acctHex = await rpcCall("eth_call", [{ to: FACTORY, data: `0xa23d22ac${padUint(targetId)}` }, "latest"], 301).catch(() => "0x0");
    const raw = (acctHex || "0x").replace(/^0x/, "").padStart(64, "0");
    targetAddr = `0x${raw.slice(24, 64)}`;
  }
  if (!targetAddr) {
    targetId = targetId || 1;
    const acctHex = await rpcCall("eth_call", [{ to: FACTORY, data: `0xa23d22ac${padUint(targetId)}` }, "latest"], 302).catch(() => "0x0");
    const raw = (acctHex || "0x").replace(/^0x/, "").padStart(64, "0");
    targetAddr = `0x${raw.slice(24, 64)}`;
  }

  const [ethHex, usdgHex, wethHex, posHex, protectedHex, activeHex, attestedHex, weightHex] = await Promise.all([
    rpcCall("eth_getBalance", [targetAddr, "latest"], 310).catch(() => "0x0"),
    rpcCall("eth_call", [{ to: USDG, data: `0x70a08231${padAddr(targetAddr)}` }, "latest"], 311).catch(() => "0x0"),
    rpcCall("eth_call", [{ to: WETH, data: `0x70a08231${padAddr(targetAddr)}` }, "latest"], 312).catch(() => "0x0"),
    rpcCall("eth_call", [{ to: POS, data: `0x70a08231${padAddr(targetAddr)}` }, "latest"], 313).catch(() => "0x0"),
    rpcCall("eth_call", [{ to: FACTORY, data: `0x7f5feaf6${padAddr(targetAddr)}` }, "latest"], 314).catch(() => "0x0"),
    targetId ? rpcCall("eth_call", [{ to: ID_REG, data: `0x82afd23b${padUint(targetId)}` }, "latest"], 315).catch(() => "0x0") : Promise.resolve("0x0"),
    targetId ? rpcCall("eth_call", [{ to: TEE, data: `0x7ca4e3d6${padUint(targetId)}` }, "latest"], 316).catch(() => "0x0") : Promise.resolve("0x0"),
    targetId ? rpcCall("eth_call", [{ to: GOV, data: `0x2c381ee1${padUint(targetId)}` }, "latest"], 317).catch(() => "0x0") : Promise.resolve("0x0"),
  ]);

  return {
    chainId: EXPECTED_CHAIN_ID,
    generatedAtUtc: new Date().toISOString(),
    agentId: targetId,
    address: targetAddr,
    isActive: toBig(activeHex) !== 0n,
    isAttested: toBig(attestedHex) !== 0n,
    evolutionWeight: toBig(weightHex).toString(),
    custodyFirewallProtected: toBig(protectedHex) !== 0n,
    balancesRaw: {
      ethWei: toBig(ethHex).toString(),
      usdg6: toBig(usdgHex).toString(),
      wethWei: toBig(wethHex).toString(),
      posWei: toBig(posHex).toString(),
    },
  };
}

export default async function handler(req, res) {
  setHeaders(res);
  if (req.method === "OPTIONS") return res.status(204).end();

  const url = new URL(req.url, "https://www.autonomousprincipal.com");
  const service = String(req.query?.service || url.searchParams.get("service") || "").trim();
  if (!service) {
    return res.status(200).json({
      ok: true,
      status: "ONLINE",
      x402Version: 2,
      network: `eip155:${EXPECTED_CHAIN_ID}`,
      chainId: EXPECTED_CHAIN_ID,
      asset: EXTERNAL_ANCHORS_4663.usdg,
      osTreasury: DEPLOYED_4663.OSTreasuryRouter.address,
      feeBps: 300,
      endpoints: Object.keys(SERVICES).map((k) => `/api/x402/${k}`),
      services: SERVICES,
    });
  }
  const cfg = SERVICES[service];
  if (!cfg) {
    return res.status(404).json({ error: "UNKNOWN_X402_SERVICE", available: Object.keys(SERVICES) });
  }

  const txHash = req.headers["x-payment-tx"] || req.headers["X-PAYMENT-TX"] || null;
  const memo = `x402:${service}:${Date.now()}`;
  if (!txHash) {
    return res.status(402).json(buildChallenge(cfg, memo));
  }

  const verification = await verifyUsdgPayment({
    txHash,
    expectedRecipient: DEPLOYED_4663.OSTreasuryRouter.address,
    minAmountUsdg6: cfg.amountUsdg6,
  });
  if (!verification.ok) {
    return res.status(402).json({
      ...buildChallenge(cfg, memo),
      paymentError: verification.reason,
    });
  }

  if (service === "market-snapshot") {
    const data = await runMarketSnapshot();
    return res.status(200).json({ service, payment: verification, data });
  }
  const data = await runPrincipalAudit({
    agentId: url.searchParams.get("agentId") || req.query?.agentId,
    address: url.searchParams.get("address") || req.query?.address,
  });
  return res.status(200).json({ service, payment: verification, data });
}
