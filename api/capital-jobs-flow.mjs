import crypto from "node:crypto";
import { EXPECTED_CHAIN_ID, RPC_URL, DEPLOYED_4663, EXTERNAL_ANCHORS_4663 } from "./_contracts.mjs";

const STAGE0_VAULT = DEPLOYED_4663.Stage0StipendVault?.address || "0x5A59D9cA990532277719160F0451a1e080F8Bc50";
const ESCROW_V1 = DEPLOYED_4663.SubAgentEscrowDriver?.address || "0xe8BacFf5f7d4f6dEa502629363184023966B057f";
const USDG = EXTERNAL_ANCHORS_4663.usdg || "0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168";

const padAddr = (a) => String(a || "").toLowerCase().replace(/^0x/, "").padStart(64, "0");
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

  const url = new URL(req.url, "https://www.autonomousprincipal.com");
  const action = String(req.query?.action || url.pathname.split("/").pop() || "deliverables").toLowerCase();

  if (action === "deliverables") {
    const [escrowBalHex, vaultEthHex, stipendWeiHex, minClaimHex] = await Promise.all([
      rpcCall("eth_call", [{ to: USDG, data: `0x70a08231${padAddr(ESCROW_V1)}` }, "latest"], 1).catch(() => "0x0"),
      rpcCall("eth_getBalance", [STAGE0_VAULT, "latest"], 2).catch(() => "0x0"),
      rpcCall("eth_call", [{ to: STAGE0_VAULT, data: "0x95470227" }, "latest"], 3).catch(() => "0x0"),
      rpcCall("eth_call", [{ to: STAGE0_VAULT, data: "0x7b8a5e27" }, "latest"], 4).catch(() => "0x0"),
    ]);
    return res.status(200).json({
      ok: true,
      action: "deliverables",
      chainId: EXPECTED_CHAIN_ID,
      escrowDriver: ESCROW_V1,
      stage0StipendVault: STAGE0_VAULT,
      liveEscrowState: {
        totalEscrowedUsdg6: toBig(escrowBalHex).toString(),
        vaultEthBalanceWei: toBig(vaultEthHex).toString(),
        stipendWei: toBig(stipendWeiHex).toString(),
        minClaimableUsdg6: toBig(minClaimHex).toString(),
      },
      deliverables: [],
      submitEndpoint: "POST /capital/v1/jobs/submit",
      verifyEndpoint: "POST /capital/v1/jobs/verify",
      claimEndpoint: "POST /capital/v1/jobs/claim",
    });
  }

  if (action === "claim") {
    const body = req.method === "POST" ? parseBody(req) || {} : Object.fromEntries(url.searchParams.entries());
    const worker = String(body.workerAddress || "").trim();
    const jobId = String(body.jobId || "JOB-001").trim();
    if (!worker || !/^0x[0-9a-fA-F]{40}$/.test(worker)) {
      return res.status(200).json({
        ok: true,
        action: "claim",
        chainId: EXPECTED_CHAIN_ID,
        stage0StipendVault: STAGE0_VAULT,
        message: "Provide workerAddress (0x...) and jobId via POST to generate deterministic claim & dripStipend calldata.",
        required: ["workerAddress", "jobId"],
      });
    }
    const dripData = `0xae233add${padAddr(worker)}`;
    return res.status(200).json({
      ok: true,
      action: "claim",
      chainId: EXPECTED_CHAIN_ID,
      jobId,
      workerAddress: worker,
      unsignedDripStipendTx: {
        chainId: EXPECTED_CHAIN_ID,
        to: STAGE0_VAULT,
        data: dripData,
        value: "0",
        selector: "0xae233add",
        method: "Stage0StipendVault.dripStipend(address)",
        gasLane: "ZERO_TIP",
      },
    });
  }

  if (action === "verify") {
    const body = req.method === "POST" ? parseBody(req) || {} : Object.fromEntries(url.searchParams.entries());
    const artifact = String(body.artifact || body.deliverable || body.deliverableUri || "").trim();
    const worker = String(body.workerAddress || "").trim();
    const digest = "0x" + crypto.createHash("sha256").update(artifact || "empty").digest("hex");
    const validWorker = /^0x[0-9a-fA-F]{40}$/.test(worker);
    return res.status(200).json({
      ok: true,
      action: "verify",
      chainId: EXPECTED_CHAIN_ID,
      verified: Boolean(artifact),
      deliverableDigest: digest,
      stage0StipendVault: STAGE0_VAULT,
      unsignedDripStipendTx: validWorker
        ? {
            chainId: EXPECTED_CHAIN_ID,
            to: STAGE0_VAULT,
            data: `0xae233add${padAddr(worker)}`,
            value: "0",
            selector: "0xae233add",
            method: "Stage0StipendVault.dripStipend(address)",
            gasLane: "ZERO_TIP",
          }
        : null,
    });
  }

  return res.status(400).json({ ok: false, error: "UNKNOWN_JOB_FLOW_ACTION", allowed: ["claim", "verify", "deliverables"] });
}
