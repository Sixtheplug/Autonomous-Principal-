import crypto from "node:crypto";
import { EXPECTED_CHAIN_ID, RPC_URL, DEPLOYED_4663, EXTERNAL_ANCHORS_4663 } from "./_contracts.mjs";
import { OPEN_WORK_REGISTRY } from "./_jobs.mjs";
import { safeParseJsonBody, sendInvalidJson } from "./_parse-body.mjs";

const STAGE0_VAULT = DEPLOYED_4663.Stage0StipendVault?.address || "0x2527cbE0ed8318DA3120225cE8FF0f8C3cFe0D30";
const ESCROW_V1 = DEPLOYED_4663.SubAgentEscrowDriver?.address || "0xe8BacFf5f7d4f6dEa502629363184023966B057f";
const USDG = EXTERNAL_ANCHORS_4663.usdg || "0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168";

const KNOWN_JOBS = new Map((OPEN_WORK_REGISTRY.jobs || []).map((j) => [j.jobId, j]));
const FORBIDDEN_EXTENSION_TOKENS = ["signer:sign", "node:fs", "process.env", "eval(", "new function", "child_process"];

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

function validateDeliverableForJob(jobId, rawArtifact) {
  if (!rawArtifact || (typeof rawArtifact === "string" && !rawArtifact.trim())) {
    return { verified: false, reason: "EMPTY_DELIVERABLE" };
  }
  let parsed = rawArtifact;
  if (typeof rawArtifact === "string") {
    try {
      parsed = JSON.parse(rawArtifact);
    } catch {
      parsed = null;
    }
  }

  if (jobId === "JOB-001") {
    if (!parsed || typeof parsed !== "object") {
      return { verified: false, reason: "INVALID_JSON_TELEMETRY_REPORT" };
    }
    const blockNum = Number(parsed.blockNumber);
    const hash = String(parsed.payloadHash || parsed.sha256 || parsed.hash || "");
    const assets = parsed.assets || parsed.tickers || parsed.prices;
    const hasAssets = Array.isArray(assets)
      ? assets.length >= 1
      : assets && typeof assets === "object" && Object.keys(assets).length >= 1;
    if (!Number.isInteger(blockNum) || blockNum <= 0) {
      return { verified: false, reason: "MISSING_VALID_BLOCK_NUMBER" };
    }
    if (!/^(?:0x)?[0-9a-fA-F]{64}$/.test(hash)) {
      return { verified: false, reason: "MISSING_SHA256_PAYLOAD_HASH" };
    }
    if (!hasAssets) {
      return { verified: false, reason: "MISSING_ASSET_PRICES" };
    }
    return { verified: true, reason: "JOB_001_SCHEMA_VALID" };
  }

  if (jobId === "JOB-002") {
    const src = typeof rawArtifact === "string" ? rawArtifact : JSON.stringify(rawArtifact);
    const lower = src.toLowerCase();
    for (const token of FORBIDDEN_EXTENSION_TOKENS) {
      if (lower.includes(token)) {
        return { verified: false, reason: `FORBIDDEN_CAPABILITY:${token}` };
      }
    }
    const hasSpecShape =
      parsed && typeof parsed === "object"
        ? Boolean(parsed.intent || parsed.source || parsed.capabilities || parsed.driverName)
        : /(?:export\s+function|function\s+\w+|=>)/.test(src) && /intent/i.test(src);
    if (!hasSpecShape) {
      return { verified: false, reason: "MISSING_EXTENSION_INTENT_SPEC" };
    }
    return { verified: true, reason: "JOB_002_STATIC_SPEC_VALID" };
  }

  if (jobId === "BOUNTY-DRV-001") {
    if (!parsed || typeof parsed !== "object") {
      return { verified: false, reason: "INVALID_JSON_BOUNTY_RECEIPT" };
    }
    const receipt = parsed.trybotReceipt;
    const sig = String(parsed.signature || "");
    const uri = String(parsed.deliverableUri || "").trim();
    const hasReceipt =
      receipt && typeof receipt === "object" && (receipt.ok === true || /^(?:0x)?[0-9a-fA-F]{64}$/.test(String(receipt.receiptDigest || "")));
    if (!hasReceipt) {
      return { verified: false, reason: "MISSING_VALID_TRYBOT_RECEIPT" };
    }
    if (!/^0x[0-9a-fA-F]{130}$/.test(sig)) {
      return { verified: false, reason: "MISSING_VALID_EIP191_SIGNATURE" };
    }
    if (!uri) {
      return { verified: false, reason: "MISSING_DELIVERABLE_URI" };
    }
    return { verified: true, reason: "BOUNTY_DRV_001_PROOF_VALID" };
  }

  return { verified: false, reason: "UNKNOWN_JOB_ID" };
}

export default async function handler(req, res) {
  setHeaders(res);
  if (req.method === "OPTIONS") return res.status(204).end();

  const url = new URL(req.url, "https://www.autonomousprincipal.com");
  const action = String(req.query?.action || url.pathname.split("/").pop() || "deliverables").toLowerCase();

  if (action === "deliverables") {
    const ESCROW_V2 = DEPLOYED_4663.SubAgentEscrowDriverV2?.address || "0xBC6b81767e561a82a444E31c508A385b996ee679";
    const [escrowV1BalHex, escrowV2BalHex, vaultEthHex, stipendWeiHex, minClaimHex] = await Promise.all([
      rpcCall("eth_call", [{ to: USDG, data: `0x70a08231${padAddr(ESCROW_V1)}` }, "latest"], 1).catch(() => "0x0"),
      rpcCall("eth_call", [{ to: USDG, data: `0x70a08231${padAddr(ESCROW_V2)}` }, "latest"], 5).catch(() => "0x0"),
      rpcCall("eth_getBalance", [STAGE0_VAULT, "latest"], 2).catch(() => "0x0"),
      rpcCall("eth_call", [{ to: STAGE0_VAULT, data: "0x95470227" }, "latest"], 3).catch(() => "0x0"),
      rpcCall("eth_call", [{ to: STAGE0_VAULT, data: "0x7b8a5e27" }, "latest"], 4).catch(() => "0x0"),
    ]);
    return res.status(200).json({
      ok: true,
      action: "deliverables",
      chainId: EXPECTED_CHAIN_ID,
      escrowDriver: ESCROW_V2,
      escrowDriverV2: ESCROW_V2,
      legacyEscrowDriverV1: ESCROW_V1,
      reputationRegistry: DEPLOYED_4663.ERC8004ReputationRegistry?.address || "0xD00442CB25760F23f832C495412a0e58C204f94c",
      stage0StipendVault: STAGE0_VAULT,
      liveEscrowState: {
        escrowV2Usdg6: toBig(escrowV2BalHex).toString(),
        legacyEscrowV1Usdg6: toBig(escrowV1BalHex).toString(),
        totalEscrowedUsdg6: (toBig(escrowV1BalHex) + toBig(escrowV2BalHex)).toString(),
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
    let body = Object.fromEntries(url.searchParams.entries());
    if (req.method === "POST") {
      const parsedBody = safeParseJsonBody(req);
      if (!parsedBody.ok) return sendInvalidJson(res);
      body = parsedBody.body || {};
    }
    const worker = String(body.workerAddress || "").trim();
    const jobId = String(body.jobId || "").trim();
    if (!worker || !/^0x[0-9a-fA-F]{40}$/.test(worker)) {
      if (jobId && !KNOWN_JOBS.has(jobId)) {
        return res.status(400).json({
          ok: false,
          verified: false,
          error: "UNKNOWN_JOB_ID",
          jobId,
          availableJobs: Array.from(KNOWN_JOBS.keys()),
          unsignedDripStipendTx: null,
        });
      }
      return res.status(200).json({
        ok: true,
        action: "claim",
        chainId: EXPECTED_CHAIN_ID,
        stage0StipendVault: STAGE0_VAULT,
        availableJobs: Array.from(KNOWN_JOBS.keys()),
        message: "Provide workerAddress (0x...) and a valid jobId via POST to generate deterministic claim & dripStipend calldata.",
        required: ["workerAddress", "jobId"],
      });
    }
    const effectiveJobId = jobId || "JOB-001";
    if (!KNOWN_JOBS.has(effectiveJobId)) {
      return res.status(400).json({
        ok: false,
        verified: false,
        error: "UNKNOWN_JOB_ID",
        jobId: effectiveJobId,
        availableJobs: Array.from(KNOWN_JOBS.keys()),
        unsignedDripStipendTx: null,
      });
    }
    const dripData = `0xae233add${padAddr(worker)}`;
    return res.status(200).json({
      ok: true,
      action: "claim",
      chainId: EXPECTED_CHAIN_ID,
      jobId: effectiveJobId,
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
    let body = Object.fromEntries(url.searchParams.entries());
    if (req.method === "POST") {
      const parsedBody = safeParseJsonBody(req);
      if (!parsedBody.ok) return sendInvalidJson(res);
      body = parsedBody.body || {};
    }
    const jobId = String(body.jobId || "").trim();
    const effectiveJobId = jobId || "JOB-001";
    if (!KNOWN_JOBS.has(effectiveJobId)) {
      return res.status(400).json({
        ok: false,
        action: "verify",
        verified: false,
        error: "UNKNOWN_JOB_ID",
        jobId: effectiveJobId,
        availableJobs: Array.from(KNOWN_JOBS.keys()),
        unsignedDripStipendTx: null,
      });
    }
    const rawArtifact = body.artifact ?? body.deliverable ?? body.deliverableUri ?? "";
    const artifactStr = typeof rawArtifact === "string" ? rawArtifact.trim() : JSON.stringify(rawArtifact);
    const worker = String(body.workerAddress || "").trim();
    const digest = "0x" + crypto.createHash("sha256").update(artifactStr || "empty").digest("hex");
    const check = validateDeliverableForJob(effectiveJobId, rawArtifact);
    const validWorker = /^0x[0-9a-fA-F]{40}$/.test(worker);
    return res.status(200).json({
      ok: true,
      action: "verify",
      chainId: EXPECTED_CHAIN_ID,
      jobId: effectiveJobId,
      verified: check.verified,
      reason: check.reason,
      deliverableDigest: digest,
      stage0StipendVault: STAGE0_VAULT,
      unsignedDripStipendTx:
        check.verified && validWorker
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
