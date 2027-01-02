import { safeParseJsonBody, sendInvalidJson } from "./_parse-body.mjs";
import {
  EXPECTED_CHAIN_ID,
  RPC_URL,
  DEPLOYED_4663, ALL_DEPLOYED_4663,
  EXTERNAL_ANCHORS_4663,
  CANONICAL_NOTARIZED_ASSETS_4663,
} from "./_contracts.mjs";

const ERC20_TRANSFER_TOPIC0 = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
const MAX_RECEIPT_AGE_SEC = 600n;
const V30_OS_TREASURY = "0x18A0a42E554877602606c981F466E72919F1B072";
const PRINCIPALS_PAY_TO = {
  "1": "0x5fFD27d236441190a93D7E8435bb21000b56b7be",
  "2": "0xE253C76116fdc48DC49c7D84aA9B9dD3dE5B06ba",
};
const ALLOWED_RPC_METHODS = new Set([
  "eth_blockNumber",
  "eth_chainId",
  "eth_call",
  "eth_getBalance",
  "eth_getTransactionReceipt",
  "eth_getCode",
  "eth_gasPrice",
]);

// In-instance replay protection (paired with 600s timestamp receipt age cap)
const seenTxHashes = new Set();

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
  rpc: {
    service: "rpc",
    amountUsdg6: "5000", // $0.005 USDG
    description: "x402-gated read-only Robinhood Chain (4663) JSON-RPC proxy (allowlisted read methods)",
    allowedMethods: Array.from(ALLOWED_RPC_METHODS),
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
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-PAYMENT-TX, X-PAYMENT-TREASURY-TX, PAYMENT-SIGNATURE");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
}

function resolvePayTo(principalId) {
  const key = String(principalId || "1").trim().toLowerCase();
  if (key === "think" || key === "2") return PRINCIPALS_PAY_TO["2"];
  if (key === "reason" || key === "1") return PRINCIPALS_PAY_TO["1"];
  return PRINCIPALS_PAY_TO[key] || PRINCIPALS_PAY_TO["1"];
}

function buildChallenge(cfg, memo, payTo, resourceUrl = null) {
  const gross = BigInt(cfg.amountUsdg6);
  const fee = (gross * 300n + 9_999n) / 10_000n;
  const principalNet = gross - fee;
  const effectiveUrl = resourceUrl || `https://www.autonomousprincipal.com/api/x402/${cfg.service}`;
  return {
    x402Version: 2,
    error: "PAYMENT_REQUIRED",
    scheme: "exact-split-97-3",
    network: `eip155:${EXPECTED_CHAIN_ID}`,
    asset: EXTERNAL_ANCHORS_4663.usdg,
    payTo,
    recipient: payTo,
    osTreasury: V30_OS_TREASURY,
    amountUsdg6: cfg.amountUsdg6,
    amount: cfg.amountUsdg6,
    maxReceiptAgeSec: Number(MAX_RECEIPT_AGE_SEC),
    resource: { url: effectiveUrl },
    splits: {
      principal: { to: payTo, amount: principalNet.toString(), bps: 9700 },
      osTreasury: { to: V30_OS_TREASURY, amount: fee.toString(), bps: 300 },
      principalNetUsdg6: principalNet.toString(),
      osTreasuryUsdg6: fee.toString(),
      payTo,
      feeBps: 300,
    },
    atomicSettlement: {
      contract: DEPLOYED_4663.X402SettlementProofDriver.address,
      method: "settleX402Payment(address provider, uint256 grossAmountUsdg6, bytes32 resourceHash)",
      selector: "0x4766f817",
      args: {
        provider: payTo,
        grossAmountUsdg6: cfg.amountUsdg6,
        resourceUrl: effectiveUrl,
      },
      mcpTool: "capital_build_capital_tx",
      mcpAction: "x402_settle_payment",
    },
    service: cfg.service,
    description: cfg.description,
    memo,
    instructions:
      "Send 97% USDG to payTo and 3% USDG to osTreasury on Robinhood Chain (4663) in one atomic X402SettlementProofDriver.settleX402Payment tx or paired { txHash, treasuryTxHash } (via PAYMENT-SIGNATURE base64 JSON or X-PAYMENT-TX / X-PAYMENT-TREASURY-TX headers). Receipts older than 600 seconds are rejected.",
  };
}

function extractPaymentProof(req) {
  const sigHeader = req.headers["payment-signature"] || req.headers["PAYMENT-SIGNATURE"] || null;
  if (sigHeader) {
    try {
      const raw = Buffer.from(String(sigHeader).trim(), "base64url").toString("utf8");
      const parsed = JSON.parse(raw);
      return {
        txHash: parsed.txHash || null,
        treasuryTxHash: parsed.treasuryTxHash || parsed.txHash || null,
      };
    } catch {
      try {
        const parsed = JSON.parse(String(sigHeader).trim());
        return {
          txHash: parsed.txHash || null,
          treasuryTxHash: parsed.treasuryTxHash || parsed.txHash || null,
        };
      } catch {
        return { txHash: null, treasuryTxHash: null };
      }
    }
  }
  const txHash = req.headers["x-payment-tx"] || req.headers["X-PAYMENT-TX"] || null;
  const treasuryTxHash = req.headers["x-payment-treasury-tx"] || req.headers["X-PAYMENT-TREASURY-TX"] || txHash;
  return { txHash, treasuryTxHash };
}

function sumTransferLogsTo(logs, recipient) {
  const usdgLower = EXTERNAL_ANCHORS_4663.usdg.toLowerCase();
  const recipientTopic = `0x${padAddr(recipient)}`;
  let total = 0n;
  for (const log of logs) {
    if (
      String(log.address || "").toLowerCase() === usdgLower &&
      Array.isArray(log.topics) &&
      String(log.topics[0] || "").toLowerCase() === ERC20_TRANSFER_TOPIC0 &&
      String(log.topics[2] || "").toLowerCase() === recipientTopic
    ) {
      total += toBig(log.data);
    }
  }
  return total;
}

async function verifySplitUsdgPayment({ txHash, treasuryTxHash, payTo, osTreasury, grossAmountUsdg6 }) {
  const cleanTx = String(txHash || "").trim().toLowerCase();
  const cleanTreasuryTx = String(treasuryTxHash || txHash || "").trim().toLowerCase();
  if (!/^0x[0-9a-f]{64}$/.test(cleanTx)) {
    return { ok: false, reason: "INVALID_TX_HASH" };
  }
  if (!/^0x[0-9a-f]{64}$/.test(cleanTreasuryTx)) {
    return { ok: false, reason: "INVALID_TREASURY_TX_HASH" };
  }
  if (seenTxHashes.has(cleanTx) || seenTxHashes.has(cleanTreasuryTx)) {
    return { ok: false, reason: "REPLAYED_TX_HASH" };
  }

  const gross = BigInt(grossAmountUsdg6);
  const minFee = (gross * 300n + 9_999n) / 10_000n;
  const minNet = gross - minFee;

  const isSingleTx = cleanTx === cleanTreasuryTx;
  const [receipt, treasuryReceipt, latestBlock] = await Promise.all([
    rpcCall("eth_getTransactionReceipt", [cleanTx], 10).catch(() => null),
    isSingleTx ? Promise.resolve(null) : rpcCall("eth_getTransactionReceipt", [cleanTreasuryTx], 12).catch(() => null),
    rpcCall("eth_getBlockByNumber", ["latest", false], 11).catch(() => null),
  ]);
  const effectiveTreasuryReceipt = isSingleTx ? receipt : treasuryReceipt;

  if (!receipt || receipt.status !== "0x1") {
    return { ok: false, reason: "RECEIPT_NOT_CONFIRMED" };
  }
  if (!effectiveTreasuryReceipt || effectiveTreasuryReceipt.status !== "0x1") {
    return { ok: false, reason: "TREASURY_RECEIPT_NOT_CONFIRMED" };
  }

  if (latestBlock?.timestamp) {
    const headTs = BigInt(latestBlock.timestamp);
    const [rBlock, tBlock] = await Promise.all([
      receipt.blockNumber ? rpcCall("eth_getBlockByNumber", [receipt.blockNumber, false], 13).catch(() => null) : Promise.resolve(null),
      !isSingleTx && effectiveTreasuryReceipt.blockNumber
        ? rpcCall("eth_getBlockByNumber", [effectiveTreasuryReceipt.blockNumber, false], 14).catch(() => null)
        : Promise.resolve(null),
    ]);
    if (rBlock?.timestamp && headTs - BigInt(rBlock.timestamp) > MAX_RECEIPT_AGE_SEC) {
      return { ok: false, reason: "RECEIPT_TOO_OLD" };
    }
    const effBlock = isSingleTx ? rBlock : tBlock;
    if (effBlock?.timestamp && headTs - BigInt(effBlock.timestamp) > MAX_RECEIPT_AGE_SEC) {
      return { ok: false, reason: "RECEIPT_TOO_OLD" };
    }
  }

  const paidNet = sumTransferLogsTo(Array.isArray(receipt.logs) ? receipt.logs : [], payTo);
  const paidFee = sumTransferLogsTo(
    Array.isArray(effectiveTreasuryReceipt.logs) ? effectiveTreasuryReceipt.logs : [],
    osTreasury
  );

  if (paidNet < minNet) {
    return {
      ok: false,
      reason: "INSUFFICIENT_PRINCIPAL_TRANSFER",
      expectedMinNetUsdg6: minNet.toString(),
      matchedNetUsdg6: paidNet.toString(),
    };
  }
  if (paidFee < minFee) {
    return {
      ok: false,
      reason: "INSUFFICIENT_TREASURY_FEE_TRANSFER",
      expectedMinFeeUsdg6: minFee.toString(),
      matchedFeeUsdg6: paidFee.toString(),
    };
  }

  seenTxHashes.add(cleanTx);
  seenTxHashes.add(cleanTreasuryTx);

  return {
    ok: true,
    txHash: cleanTx,
    treasuryTxHash: cleanTreasuryTx,
    blockNumber: BigInt(receipt.blockNumber || "0x0").toString(),
    paidNetUsdg6: paidNet.toString(),
    paidFeeUsdg6: paidFee.toString(),
    payTo,
    osTreasury,
  };
}

async function runMarketSnapshot() {
  const CURVE = ALL_DEPLOYED_4663.PrincipalOSBondingCurve.address;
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
  const FACTORY = ALL_DEPLOYED_4663.PrincipalAccountFactory.address;
  const ID_REG = DEPLOYED_4663.ERC8004IdentityRegistry.address;
  const TEE = DEPLOYED_4663.TEEAttestationValidator.address;
  const GOV = DEPLOYED_4663.PrincipalEvolutionGovernor.address;
  const USDG = EXTERNAL_ANCHORS_4663.usdg;
  const WETH = EXTERNAL_ANCHORS_4663.weth;
  const POS = ALL_DEPLOYED_4663.PrincipalOSToken.address;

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

function parseJsonBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") {
    try {
      return JSON.parse(req.body);
    } catch {
      return null;
    }
  }
  return null;
}

export default async function handler(req, res) {
  setHeaders(res);
  if (req.method === "OPTIONS") return res.status(204).end();

  const url = new URL(req.url, "https://www.autonomousprincipal.com");
  const service = String(req.query?.service || url.searchParams.get("service") || "").trim();
  const payTo = resolvePayTo(req.query?.principalId || url.searchParams.get("principalId"));

  if (!service) {
    return res.status(200).json({
      ok: true,
      status: "ONLINE",
      x402Version: 2,
      network: `eip155:${EXPECTED_CHAIN_ID}`,
      chainId: EXPECTED_CHAIN_ID,
      asset: EXTERNAL_ANCHORS_4663.usdg,
      payTo,
      osTreasury: V30_OS_TREASURY,
      feeBps: 300,
      endpoints: ["/api/x402/market-snapshot", "/api/x402/principal-audit", "/api/x402/rpc", "/v1/rpc"],
      services: SERVICES,
    });
  }
  const cfg = SERVICES[service];
  if (!cfg) {
    return res.status(404).json({ error: "UNKNOWN_X402_SERVICE", available: Object.keys(SERVICES) });
  }

  const { txHash, treasuryTxHash } = extractPaymentProof(req);
  const memo = `x402:${service}:${Date.now()}`;
  const challenge = buildChallenge(cfg, memo, payTo, `${url.origin}${url.pathname}`);
  const sendChallenge = (body) => {
    const encoded = Buffer.from(JSON.stringify(challenge), "utf8").toString("base64url");
    res.setHeader("PAYMENT-REQUIRED", encoded);
    res.setHeader("Access-Control-Expose-Headers", "PAYMENT-REQUIRED");
    return res.status(402).json(body);
  };
  if (!txHash) {
    return sendChallenge(challenge);
  }

  const verification = await verifySplitUsdgPayment({
    txHash,
    treasuryTxHash,
    payTo,
    osTreasury: V30_OS_TREASURY,
    grossAmountUsdg6: cfg.amountUsdg6,
  });
  if (!verification.ok) {
    return sendChallenge({
      ...challenge,
      paymentError: verification.reason,
      paymentDetail: verification,
    });
  }

  if (service === "rpc") {
    const parsedBody = safeParseJsonBody(req);
    if (!parsedBody.ok) return sendInvalidJson(res);
    const rpcReq = parsedBody.body;
    if (!rpcReq || typeof rpcReq.method !== "string") {
      return res.status(400).json({ error: "INVALID_JSON_RPC_REQUEST" });
    }
    if (!ALLOWED_RPC_METHODS.has(rpcReq.method)) {
      return res.status(403).json({
        error: "RPC_METHOD_NOT_ALLOWED",
        method: rpcReq.method,
        allowedMethods: Array.from(ALLOWED_RPC_METHODS),
      });
    }
    try {
      const result = await rpcCall(rpcReq.method, Array.isArray(rpcReq.params) ? rpcReq.params : [], rpcReq.id ?? 1);
      return res.status(200).json({
        jsonrpc: "2.0",
        id: rpcReq.id ?? 1,
        result,
        payment: verification,
      });
    } catch (err) {
      return res.status(502).json({ error: String(err.message || err), payment: verification });
    }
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
