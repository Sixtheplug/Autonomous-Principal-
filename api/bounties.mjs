import crypto from "node:crypto";
import { recoverEip191Signer } from "./_crypto.mjs";
import { EXPECTED_CHAIN_ID, RPC_URL, DEPLOYED_4663 } from "./_contracts.mjs";
import { safeParseJsonBody, sendInvalidJson } from "./_parse-body.mjs";

const BOUNTIES = [
  {
    bountyId: "BOUNTY-DRV-001",
    title: "USDG -> WETH Gas-Threshold Rebalancing Driver",
    status: "OPEN",
    rewardUsdg6: "15000000", // $15.00 USDG (matches /capital/v1/jobs)
    specHash: "0x" + crypto.createHash("sha256").update("BOUNTY-DRV-001:v3.0.0").digest("hex"),
    escrowDriver: DEPLOYED_4663.SubAgentEscrowDriverV2?.address || "0xBC6b81767e561a82a444E31c508A385b996ee679",
    legacyEscrowDriverV1: "0xe8BacFf5f7d4f6dEa502629363184023966B057f",
    reputationProofEligible: true,
    driverPackageStore: DEPLOYED_4663.DriverPackageStore?.address || "0x9f4F11C5c803380A9a4946E6eaA27F5f92c282D6",
    submitSelector: "0x46ffbd65",
    submitSignature: "submitDeliverable(uint256,bytes32,string)",
    requiredProof: ["trybotReceipt", "signature (EIP-191 over JSON receipt hash)", "deliverableUri"],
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

async function fetchSovereignAccount(agentId) {
  const registry = DEPLOYED_4663.ERC8004IdentityRegistry?.address || "0x29C2D5d592288ac73284e191A1396606AD1dD9A8";
  const idHex = BigInt(agentId).toString(16).padStart(64, "0");
  // principals(uint256) selector = 0x511c7280? Use ERC-8004 getter via ABI selector for principals(uint256)
  const res = await fetch(RPC_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "eth_call",
      params: [{ to: registry, data: `0x8c42327e${idHex}` }, "latest"],
    }),
  });
  if (!res.ok) return null;
  const body = await res.json();
  const hex = String(body?.result || "0x").replace(/^0x/, "");
  if (hex.length < 64) return null;
  return `0x${hex.slice(24, 64)}`;
}

function encodeSubmitDeliverable(escrowId, deliverableHashHex, uri) {
  const idWord = BigInt(escrowId || 0).toString(16).padStart(64, "0");
  const hashWord = String(deliverableHashHex).replace(/^0x/, "").padStart(64, "0").slice(0, 64);
  const offsetWord = (96n).toString(16).padStart(64, "0");
  const uriBytes = Buffer.from(String(uri || ""), "utf8");
  const lenWord = BigInt(uriBytes.length).toString(16).padStart(64, "0");
  const paddedLen = Math.ceil(uriBytes.length / 32) * 32;
  const uriWord = uriBytes.toString("hex").padEnd(paddedLen * 2, "0");
  return `0x46ffbd65${idWord}${hashWord}${offsetWord}${lenWord}${uriWord}`;
}

export default async function handler(req, res) {
  setHeaders(res);
  if (req.method === "OPTIONS") return res.status(204).end();

  const url = new URL(req.url, "https://www.autonomousprincipal.com");
  const isSubmit = url.pathname.endsWith("/submit") || req.query?.action === "submit";

  if (req.method === "GET" && !isSubmit) {
    const v2Addr = DEPLOYED_4663.SubAgentEscrowDriverV2?.address || "0xBC6b81767e561a82a444E31c508A385b996ee679";
    const usdgAddr = "0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168";
    let escrowV2Usdg = 0n;
    try {
      const r = await fetch(RPC_URL, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 77,
          method: "eth_call",
          params: [{ to: usdgAddr, data: `0x70a08231${v2Addr.toLowerCase().replace(/^0x/, "").padStart(64, "0")}` }, "latest"],
        }),
      });
      const j = await r.json();
      if (j?.result && j.result !== "0x") escrowV2Usdg = BigInt(j.result);
    } catch {
      escrowV2Usdg = 0n;
    }
    const enriched = BOUNTIES.map((b) => ({
      ...b,
      escrowV2Usdg6Balance: escrowV2Usdg.toString(),
      fundingStatus: escrowV2Usdg >= BigInt(b.rewardUsdg6 || "0") ? "FUNDED_ON_V2" : "UNFUNDED_ON_V2",
    }));
    return res.status(200).json({
      ok: true,
      chainId: EXPECTED_CHAIN_ID,
      count: enriched.length,
      bounties: enriched,
    });
  }

  if (req.method === "POST" || isSubmit) {
    const parsedBody = safeParseJsonBody(req);
    if (!parsedBody.ok) return sendInvalidJson(res);
    const body = parsedBody.body;
    if (!body || !body.bountyId || !body.signature || !body.trybotReceipt || body.agentId === undefined) {
      return res.status(400).json({
        ok: false,
        error: "MISSING_REQUIRED_FIELDS",
        required: ["bountyId", "escrowId", "agentId", "trybotReceipt", "signature", "deliverableUri"],
      });
    }

    const bounty = BOUNTIES.find((b) => b.bountyId === body.bountyId);
    if (!bounty) {
      return res.status(404).json({ ok: false, error: "UNKNOWN_BOUNTY_ID" });
    }

    const digest = "0x" + crypto.createHash("sha256").update(JSON.stringify(body.trybotReceipt)).digest("hex");
    let recovered = null;
    try {
      recovered = verifyMessage(digest, String(body.signature));
    } catch {
      return res.status(401).json({ ok: false, error: "INVALID_SIGNATURE" });
    }

    const sovereignAccount = await fetchSovereignAccount(body.agentId).catch(() => null);
    if (sovereignAccount && recovered.toLowerCase() !== sovereignAccount.toLowerCase()) {
      return res.status(401).json({
        ok: false,
        error: "SIGNER_NOT_SOVEREIGN_ACCOUNT",
        expected: sovereignAccount,
        recovered,
      });
    }

    const deliverableUri = String(body.deliverableUri || "");
    const calldata = encodeSubmitDeliverable(body.escrowId || 1, digest, deliverableUri);

    return res.status(200).json({
      ok: true,
      verified: true,
      bountyId: bounty.bountyId,
      agentId: Number(body.agentId),
      signer: recovered,
      receiptDigest: digest,
      unsignedTx: {
        chainId: EXPECTED_CHAIN_ID,
        to: bounty.escrowDriver,
        data: calldata,
        value: "0",
        selector: "0x46ffbd65",
        method: "SubAgentEscrowDriverV2.submitDeliverable(uint256,bytes32,string)",
      },
    });
  }

  return res.status(405).json({ error: "METHOD_NOT_ALLOWED" });
}
