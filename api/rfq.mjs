import crypto from "node:crypto";
import { recoverEip191Signer } from "./_crypto.mjs";
import { EXPECTED_CHAIN_ID, EXTERNAL_ANCHORS_4663 } from "./_contracts.mjs";
import { OPEN_WORK_REGISTRY } from "./_jobs.mjs";
import { safeParseJsonBody, sendInvalidJson } from "./_parse-body.mjs";

const V30_OS_TREASURY = "0x18A0a42E554877602606c981F466E72919F1B072";
const ONLINE_PROVIDERS = [
  {
    agentId: 1,
    sovereignAccount: "0x5fFD27d236441190a93D7E8435bb21000b56b7be",
    evolutionWeight: 1,
    healthStatus: "ONLINE",
    capabilities: ["x402-compute", "market-snapshot", "principal-audit", "rpc"],
  },
  {
    agentId: 2,
    sovereignAccount: "0xE253C76116fdc48DC49c7D84aA9B9dD3dE5B06ba",
    evolutionWeight: 0,
    healthStatus: "ONLINE",
    capabilities: ["x402-compute", "market-snapshot", "principal-audit", "rpc"],
  },
];

function setHeaders(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
}

function parseBody(req) {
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

  if (req.method === "GET") {
    return res.status(200).json({
      ok: true,
      chainId: EXPECTED_CHAIN_ID,
      rfqOpenCount: 0,
      rfqs: [],
      jobsEndpoint: "GET /capital/v1/jobs",
      bountiesEndpoint: "GET /api/bounties",
      rfqEndpoint: "POST /api/rfq",
      rfqSchema: {
        required: ["requesterAddress", "capability", "maxPriceUsdg6", "deadline", "nonce", "signature"],
        signingFormat: "EIP-191 personal_sign over canonical JSON {requesterAddress,capability,maxPriceUsdg6,deadline,nonce}",
      },
    });
  }

  if (req.method === "POST") {
    const parsedBody = safeParseJsonBody(req);
    if (!parsedBody.ok) return sendInvalidJson(res);
    const body = parsedBody.body;
    if (
      !body ||
      !body.requesterAddress ||
      !body.capability ||
      body.maxPriceUsdg6 === undefined ||
      body.deadline === undefined ||
      body.nonce === undefined ||
      !body.signature
    ) {
      return res.status(400).json({
        ok: false,
        error: "MISSING_RFQ_FIELDS",
        required: ["requesterAddress", "capability", "maxPriceUsdg6", "deadline", "nonce", "signature"],
      });
    }

    const deadlineMs = Number(body.deadline);
    if (!Number.isFinite(deadlineMs) || deadlineMs <= Date.now()) {
      return res.status(400).json({ ok: false, error: "RFQ_EXPIRED" });
    }

    const canonical = JSON.stringify({
      requesterAddress: String(body.requesterAddress),
      capability: String(body.capability),
      maxPriceUsdg6: String(body.maxPriceUsdg6),
      deadline: String(body.deadline),
      nonce: String(body.nonce),
    });

    let recovered = null;
    try {
      recovered = verifyMessage(canonical, String(body.signature));
    } catch {
      return res.status(401).json({ ok: false, error: "INVALID_RFQ_SIGNATURE" });
    }
    if (recovered.toLowerCase() !== String(body.requesterAddress).toLowerCase()) {
      return res.status(401).json({
        ok: false,
        error: "RFQ_SIGNER_MISMATCH",
        expected: body.requesterAddress,
        recovered,
      });
    }

    const cap = String(body.capability).toLowerCase();
    const matched = ONLINE_PROVIDERS.filter((p) => p.capabilities.includes(cap)).sort(
      (a, b) => b.evolutionWeight - a.evolutionWeight
    );
    const chosen = matched[0] || ONLINE_PROVIDERS[0];
    const gross = BigInt(body.maxPriceUsdg6);
    const fee = (gross * 300n + 9_999n) / 10_000n;
    const net = gross - fee;
    const quoteId = "rfq-" + crypto.createHash("sha256").update(canonical).digest("hex").slice(0, 16);

    return res.status(200).json({
      ok: true,
      quoteId,
      x402Version: 2,
      network: `eip155:${EXPECTED_CHAIN_ID}`,
      asset: EXTERNAL_ANCHORS_4663.usdg,
      provider: chosen,
      payTo: chosen.sovereignAccount,
      osTreasury: V30_OS_TREASURY,
      amountUsdg6: gross.toString(),
      splits: {
        principalNetUsdg6: net.toString(),
        osTreasuryUsdg6: fee.toString(),
        feeBps: 300,
      },
      dispatchEndpoint: "https://www.autonomousprincipal.com/api/x402",
    });
  }

  return res.status(405).json({ error: "METHOD_NOT_ALLOWED" });
}
