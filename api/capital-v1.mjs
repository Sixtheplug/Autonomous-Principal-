import { safeParseJsonBody, sendInvalidJson } from "./_parse-body.mjs";
import {
  PLATFORM_VERSION,
  EXPECTED_CHAIN_ID,
  RPC_URL,
  HARDWARE_REQUIREMENT,
  FEE_ENFORCEMENT,
  CUSTODY_MODEL,
  PROPERTY_RIGHTS_AUDIT,
  AUTONOMOUS_GAS_REFILL_ASSET,
  DEPLOYED_4663, ALL_DEPLOYED_4663,
  RETIRED_COUNTER_PURPOSE_4663,
  STAGED_OFFCHAIN_4663,
  DEPLOYED_ADDRESS_MAP,
  EXTERNAL_ANCHORS_4663,
  REVENUE_GATE_CONFIG,
  POS_TOKEN_CONFIG,
  CANONICAL_NOTARIZED_ASSETS_4663,
  CONSTITUTION_META,
} from "./_contracts.mjs";
import { createHash } from "node:crypto";
import { OPEN_WORK_REGISTRY } from "./_jobs.mjs";
import { recoverEip191Signer } from "./_crypto.mjs";

const RHJ_ASSETS_URL = "https://api.robinhood.com/rhj/assets";
const RHJ_PRICES_URL = "https://api.robinhood.com/rhj/prices";

const SELECTORS = {
  arbBlockNumber: "0xa3b1b31d",
  totalSpawned: "0xb72ba6b5",
  sovereigntyGraduated: "0x62de961d",
  executedProposals: "0xd8a11dc2",
  bootstrapGuardian: "0xeb7b2281",
  owner: "0x8da5cb5b",
  governance: "0x5aa6e675",
  pendingGovernance: "0xf39c38a0",
  nextPkgId: "0x986114ce",
  nextRepoId: "0x51734fc5",
  isNotarizedAsset: "0x3ce19559",
  // OSTreasuryRouter
  cumulativeUsdgRevenue: "0xee67ac5f",
  cumulativeEthRevenue: "0x952bd5a0",
  cumulativeRevenueUsd6: "0x6bec0bbd",
  maintenanceFeeRevenueUsd6: "0x16c285a6",
  curveFeeRevenueUsd6: "0x0d3494f2",
  independenceTargetUsd6: "0xf91b96f9",
  independenceMet: "0x2b62e334",
  independenceProgressBps: "0x14fb8c8c",
  // PrincipalOSBondingCurve
  realQuoteCollected: "0xe00ba6f5",
  graduationThreshold: "0x8b0bc501",
  tokensSold: "0x518ab2a8",
  graduated: "0xe7c2b772",
  feeBps: "0x24a9d853",
  feeRecipient: "0x46904840",
  getCurrentPrice: "0xeb91d37e",
  totalFeesForwarded: "0x79965d43",
};

function setCors(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, PAYMENT-SIGNATURE");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
}

function summarizeAsset(a) {
  const dep = (a.deployments || []).find((d) => Number(d.chainId) === 4663) || a.deployments?.[0] || {};
  return {
    tokenSymbol: a.tokenSymbol,
    tokenName: a.tokenName,
    contractAddress: dep.contractAddress || null,
    chainId: Number(dep.chainId || 4663),
    transporterEnabled: Boolean(dep.transporterEnabled),
    currentMultiplier: a.currentMultiplier || "1",
    pendingMultiplier: a.pendingMultiplier || "",
    status: a.status,
    logoUrl: a.logoUrl || null,
  };
}

async function rpcCall(method, params, id = 1) {
  const r = await fetch(RPC_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id, method, params }),
  });
  if (!r.ok) return null;
  const j = await r.json();
  return j?.result ?? null;
}

function decodeUint(hex) {
  if (!hex || hex === "0x") return null;
  return Number(BigInt(hex));
}

function decodeBool(hex) {
  if (!hex || hex === "0x") return null;
  return BigInt(hex) !== 0n;
}

function decodeAddr(hex) {
  if (!hex || hex.length < 66) return null;
  return `0x${hex.slice(-40)}`;
}

export default async function handler(req, res) {
  setCors(res);
  if (req.method === "OPTIONS") return res.status(204).end();

  const url = new URL(req.url, "https://www.autonomousprincipal.com");
  const route = req.query?.route || url.searchParams.get("route") || "";

  try {
    if (route === "jobs") {
      const registry = OPEN_WORK_REGISTRY;
      const escrowV2Addr = DEPLOYED_4663.SubAgentEscrowDriverV2?.address || "0x58d04ABa703993f3831adC41FAB313E146a1342F";
      const legacyEscrowV1Addr = ALL_DEPLOYED_4663.SubAgentEscrowDriver.address;
      const idRegAddr = DEPLOYED_4663.ERC8004IdentityRegistry.address;
      const vaultAddr = ALL_DEPLOYED_4663.Stage0StipendVault.address;
      const padAddr = (a) => String(a || "").toLowerCase().replace(/^0x/, "").padStart(64, "0");
      const toStr = (h) => (h && h !== "0x" ? BigInt(h).toString() : "0");
      const toBig = (h) => (h && h !== "0x" ? BigInt(h) : 0n);

      const [totalFeesHex, escrowV2BalHex, legacyV1BalHex, vaultEthHex, stipendWeiHex, minClaimableHex] = await Promise.all([
        rpcCall("eth_call", [{ to: legacyEscrowV1Addr, data: "0x8cf190cc" }, "latest"], 72).catch(() => "0x0"),
        rpcCall("eth_call", [{ to: EXTERNAL_ANCHORS_4663.usdg, data: `0x70a08231${padAddr(escrowV2Addr)}` }, "latest"], 73).catch(() => "0x0"),
        rpcCall("eth_call", [{ to: EXTERNAL_ANCHORS_4663.usdg, data: `0x70a08231${padAddr(legacyEscrowV1Addr)}` }, "latest"], 77).catch(() => "0x0"),
        rpcCall("eth_getBalance", [vaultAddr, "latest"], 74).catch(() => "0x0"),
        rpcCall("eth_call", [{ to: vaultAddr, data: "0x95470227" }, "latest"], 75).catch(() => "0x0"),
        rpcCall("eth_call", [{ to: vaultAddr, data: "0x7b8a5e27" }, "latest"], 76).catch(() => "0x0"),
      ]);
      const escrowV2Usdg = toBig(escrowV2BalHex);
      const legacyV1Usdg = toBig(legacyV1BalHex);
      const vaultEthWei = toBig(vaultEthHex);
      // Fallback exact compiled selector values computed via default constants if selector differs
      const stipendWei = toBig(stipendWeiHex) > 0n ? toBig(stipendWeiHex) : 50_000_000_000_000n;
      const minClaimableUsdg6 = toBig(minClaimableHex) > 0n ? toBig(minClaimableHex) : 5_000_000n;
      const remainingOnboardings = stipendWei > 0n ? (vaultEthWei / stipendWei).toString() : "0";

      const enrichedJobs = await Promise.all(
        (registry.jobs || []).map(async (job, idx) => {
          const employer = String(job.employerAddress || "");
          const reward = BigInt(job.rewardUsdg6 || "0");
          const [empUsdgHex, empIdHex] = await Promise.all([
            rpcCall("eth_call", [{ to: EXTERNAL_ANCHORS_4663.usdg, data: `0x70a08231${padAddr(employer)}` }, "latest"], 80 + idx * 2).catch(() => "0x0"),
            rpcCall("eth_call", [{ to: idRegAddr, data: `0xe9c9ec73${padAddr(employer)}` }, "latest"], 81 + idx * 2).catch(() => "0x0"),
          ]);
          const empUsdg = toBig(empUsdgHex);
          const empAgentId = Number(toBig(empIdHex));
          // Strictly report V2 funding status; never mark V2 jobs FUNDED from legacy V1 balance (#135)
          const fundingStatus = escrowV2Usdg >= reward
            ? "FUNDED"
            : escrowV2Usdg > 0n
              ? "PARTIALLY_FUNDED_ON_V2"
              : legacyV1Usdg >= reward
                ? "LEGACY_V1_FUNDED_ONLY"
                : empUsdg >= reward
                  ? "EMPLOYER_FUNDED_UNESCROWED"
                  : "UNFUNDED_ON_V2";
          return {
            ...job,
            employerAgentId: empAgentId >= 1 ? empAgentId : null,
            fundingStatus,
            escrowUsdgBalance6: escrowV2Usdg.toString(),
            escrowV2Usdg6: escrowV2Usdg.toString(),
            legacyEscrowV1Usdg6: legacyV1Usdg.toString(),
            employerUsdgBalance6: empUsdg.toString(),
            employerAgentIdOnV3: empAgentId >= 1 ? empAgentId : null,
            employerRegisteredOnV3: empAgentId >= 1,
          };
        })
      );

      res.setHeader("Cache-Control", "s-maxage=15, stale-while-revalidate=30");
      return res.status(200).json({
        ...registry,
        version: "3.2.0",
        escrowDriver: escrowV2Addr,
        escrowDriverV2: escrowV2Addr,
        legacyEscrowDriverV1: legacyEscrowV1Addr,
        reputationRegistry: ALL_DEPLOYED_4663.ERC8004ReputationRegistry.address,
        submitEndpoint: "https://www.autonomousprincipal.com/capital/v1/jobs/submit",
        liveEscrowState: {
          escrowV2Usdg6: escrowV2Usdg.toString(),
          legacyEscrowV1Usdg6: legacyV1Usdg.toString(),
          totalEscrowedUsdg6: (escrowV2Usdg + legacyV1Usdg).toString(),
          escrowContractUsdg6Balance: escrowV2Usdg.toString(),
          totalFeesRemittedUsdg6: toStr(totalFeesHex),
        },
        stage0StipendVault: {
          address: vaultAddr,
          ethBalanceWei: vaultEthWei.toString(),
          stipendWei: stipendWei.toString(),
          minClaimableUsdg6: minClaimableUsdg6.toString(),
          remainingOnboardings,
        },
        jobs: enrichedJobs,
        liveX402Services: [
          { service: "market-snapshot", url: "https://www.autonomousprincipal.com/api/x402/market-snapshot", amountUsdg6: "10000", status: "LIVE_X402" },
          { service: "principal-audit", url: "https://www.autonomousprincipal.com/api/x402/principal-audit", amountUsdg6: "20000", status: "LIVE_X402" },
        ],
      });
    }

    if (route === "jobs_submit") {
      if (req.method !== "POST") {
        return res.status(405).json({ error: "METHOD_NOT_ALLOWED", expected: "POST" });
      }
      const parsedBody = safeParseJsonBody(req);
      if (!parsedBody.ok) return sendInvalidJson(res);
      const body = parsedBody.body || {};
      const { jobId, workerAddress, deliverableUri, deliverableHash, timestamp, signature } = body;
      const job = (OPEN_WORK_REGISTRY.jobs || []).find((j) => j.jobId === String(jobId || ""));
      if (!job) {
        return res.status(400).json({ error: "INVALID_JOB_ID", validJobIds: (OPEN_WORK_REGISTRY.jobs || []).map((j) => j.jobId) });
      }
      if (!workerAddress || !/^0x[0-9a-fA-F]{40}$/.test(String(workerAddress))) {
        return res.status(400).json({ error: "INVALID_WORKER_ADDRESS" });
      }
      if (!deliverableUri || typeof deliverableUri !== "string" || deliverableUri.trim().length === 0) {
        return res.status(400).json({ error: "INVALID_DELIVERABLE_URI" });
      }
      if (!deliverableHash || !/^0x[0-9a-fA-F]{64}$/.test(String(deliverableHash))) {
        return res.status(400).json({ error: "INVALID_DELIVERABLE_HASH" });
      }
      if (timestamp === undefined || timestamp === null || String(timestamp).trim() === "") {
        return res.status(400).json({ error: "INVALID_TIMESTAMP" });
      }
      if (!signature || !/^0x[0-9a-fA-F]{130}$/.test(String(signature))) {
        return res.status(400).json({ error: "INVALID_SIGNATURE_FORMAT" });
      }
      const message = `PRINCIPALOS_JOB_SUBMIT:${jobId}:${workerAddress}:${deliverableHash}:${timestamp}`;
      let recovered;
      try {
        recovered = await recoverEip191Signer(message, signature, (m, p) => rpcCall(m, p, 901));
      } catch (err) {
        return res.status(401).json({ error: "SIGNATURE_VERIFICATION_FAILED", reason: String(err?.message || err) });
      }
      if (!recovered || recovered !== String(workerAddress).toLowerCase()) {
        return res.status(401).json({
          error: "SIGNER_MISMATCH",
          expected: String(workerAddress).toLowerCase(),
          recovered: recovered || null,
        });
      }
      const submissionId = `sub_${createHash("sha256").update(`${jobId}:${recovered}:${deliverableHash}:${timestamp}`).digest("hex").slice(0, 16)}`;
      const padAddr = (a) => String(a || "").toLowerCase().replace(/^0x/, "").padStart(64, "0");
      const padUint = (n) => BigInt(n).toString(16).padStart(64, "0");
      const deliveryDeadline = BigInt(Math.floor(Date.now() / 1000) + 86400);
      const createEscrowV2Calldata =
        `0x89e14078${padAddr(workerAddress)}${padUint(0n)}${padUint(job.rewardUsdg6)}${"0".repeat(64)}${padUint(3600n)}${padUint(0n)}${padUint(deliveryDeadline)}${padUint(86400n)}`;
      return res.status(200).json({
        ok: true,
        submissionId,
        jobId: job.jobId,
        verifiedSigner: workerAddress,
        stage0Eligible: true,
        signedMessage: message,
        deliverableUri: deliverableUri.trim(),
        deliverableHash,
        settleCommand: `node ai-principal-os/scripts/settle-work-and-stipend.mjs --worker ${workerAddress} --reward-usdg6 ${job.rewardUsdg6} --stipend-wei ${job.includesSpawnStipendEthWei || "20000000000000"} --escrow-id 1`,
        fundEscrowTx: {
          chainId: EXPECTED_CHAIN_ID,
          to: DEPLOYED_4663.SubAgentEscrowDriverV2.address,
          method: "createEscrowStage0(address,uint256,uint256,bytes32,uint64,uint256,uint64,uint64)",
          selector: "0x89e14078",
          data: createEscrowV2Calldata,
          value: "0",
          unsigned: true,
          note: "Approve USDG to SubAgentEscrowDriverV2 for >= rewardUsdg6 before calling createEscrowStage0(). Worker calls submitDeliverable(escrowId, outputHash, artifactUri) (0x46ffbd65), then settleEscrow(escrowId) (0x21336410) after challengeWindowSec (300 bps remitted to OSTreasuryRouter).",
        },
        nextCalls: {
          submitDeliverableSelector: "0x46ffbd65",
          settleEscrowSelector: "0x21336410",
          escrowDriverV2: DEPLOYED_4663.SubAgentEscrowDriverV2.address,
          stage0StipendVault: ALL_DEPLOYED_4663.Stage0StipendVault.address,
        },
      });
    }

    if (route === "boot") {
      res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=300");
      return res.status(200).json({
        name: "Principal OS Bootloader",
        version: PLATFORM_VERSION,
        status: "LIVE_ON_ROBINHOOD_4663",
        chainId: EXPECTED_CHAIN_ID,
        caip2: "eip155:4663",
        rpcUrl: RPC_URL,
        lighterSigningChainId: 466324,
        lighterDomainContract: EXTERNAL_ANCHORS_4663.lighterDomain,
        lighterUsdgAssetIndex: 3,
        bootstrapApiKeyIndex: 4,
        entryPointV08: EXTERNAL_ANCHORS_4663.entryPointV08,
        safe4337ModuleV03: EXTERNAL_ANCHORS_4663.safe4337ModuleV03,
        chainlinkDataStreamsVerifier: EXTERNAL_ANCHORS_4663.chainlinkDataStreamsVerifier,
        steakhouseUsdgVaultV2: EXTERNAL_ANCHORS_4663.steakhouseUsdgVaultV2,
        usdg: EXTERNAL_ANCHORS_4663.usdg,
        ethUsdFeed: EXTERNAL_ANCHORS_4663.ethUsdFeed,
        uniswapV4PoolManager: EXTERNAL_ANCHORS_4663.uniswapV4PoolManager,
        permanentLocker: EXTERNAL_ANCHORS_4663.permanentLocker,
        osTreasury: DEPLOYED_4663.OSTreasuryRouter.address,
        posToken: null,
        posBondingCurve: null,
        retiredCounterPurpose: Object.keys(RETIRED_COUNTER_PURPOSE_4663),
        hardwareRequirement: HARDWARE_REQUIREMENT,
        feeEnforcement: FEE_ENFORCEMENT,
        custodyModel: CUSTODY_MODEL,
        propertyRightsAudit: PROPERTY_RIGHTS_AUDIT,
        autonomousGasRefillAsset: AUTONOMOUS_GAS_REFILL_ASSET,
        runtimeMode: "commodity_software_keystore",
        revenueGate: REVENUE_GATE_CONFIG,
        posTokenConfig: POS_TOKEN_CONFIG,
        deployedCount: Object.keys(DEPLOYED_4663).length,
        deployedContracts: Object.entries(DEPLOYED_4663).map(([name, info]) => ({ name, ...info })),
        deployedContractsMap: DEPLOYED_ADDRESS_MAP,
        pendingMainnetAnchors: [],
        mcpEndpoint: "https://www.autonomousprincipal.com/capital/mcp",
        llmsTxt: "https://www.autonomousprincipal.com/capital/llms.txt",
        agentCard: "https://www.autonomousprincipal.com/.well-known/agent-card.json",
        openApi: "https://www.autonomousprincipal.com/capital/v1/openapi.json",
        abisEndpoint: "https://www.autonomousprincipal.com/capital/v1/abis.json",
        sovereignEndpoint: "https://www.autonomousprincipal.com/capital/v1/sovereign",
        syncEndpoint: "https://www.autonomousprincipal.com/capital/v1/sync.json",
        briefingEndpoint: "https://www.autonomousprincipal.com/capital/briefing.md",
        assetsEndpoint: "https://www.autonomousprincipal.com/capital/v1/assets",
        quoteTemplate: "https://www.autonomousprincipal.com/capital/v1/quote/{symbol}",
        x402: { version: "v2", allowedAssets: ["USDG", "USDC"] },
        constitution: CONSTITUTION_META,
        signingEnabled: false,
      });
    }

    if (route === "registration") {
      const rawParam = String(req.query?.agentId || url.searchParams.get("agentId") || "").trim();
      const idRegAddr = DEPLOYED_4663.ERC8004IdentityRegistry.address;
      const legacyIdRegAddr = "0xa9de6799ADDa97Bf948c598E98bbF69216eE1EA5";
      const titleCaseSlug = (s) =>
        String(s || "")
          .split(/[-_]+/)
          .filter(Boolean)
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
          .join(" ");
      const decodeAgentUriMeta = (uri) => {
        const s = String(uri || "").trim();
        if (!s) return { name: null };
        try {
          if (s.startsWith("data:application/json;base64,")) {
            const parsed = JSON.parse(Buffer.from(s.slice("data:application/json;base64,".length), "base64").toString("utf8"));
            return { name: typeof parsed?.name === "string" && parsed.name.trim() ? parsed.name.trim() : null };
          }
          if (s.startsWith("data:application/json,")) {
            const parsed = JSON.parse(decodeURIComponent(s.slice("data:application/json,".length)));
            return { name: typeof parsed?.name === "string" && parsed.name.trim() ? parsed.name.trim() : null };
          }
          const slugMatch = s.match(/\/principals\/([a-z0-9._-]+?)(?:\/registration)?\.json$/i);
          if (slugMatch && !/^\d+$/.test(slugMatch[1])) {
            return { name: titleCaseSlug(slugMatch[1]) };
          }
        } catch {}
        return { name: null };
      };
      const slugify = (v) =>
        String(v || "")
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9._-]+/g, "-")
          .replace(/^-+|-+$/g, "");
      const rpcWithRetry = async (method, params, id) => {
        for (let attempt = 0; attempt < 3; attempt += 1) {
          try {
            return await rpcCall(method, params, id);
          } catch (err) {
            if (String(err?.message || "").includes("429") && attempt < 2) {
              await new Promise((r) => setTimeout(r, 150 * (attempt + 1)));
              continue;
            }
            return null;
          }
        }
        return null;
      };
      const decodePrincipalStruct = (cid, pHex) => {
        if (!pHex || pHex === "0x" || pHex.length < 2 + 64 * 4) return null;
        const clean = pHex.slice(2);
        const sov = `0x${clean.slice(24, 64)}`;
        if (sov === "0x0000000000000000000000000000000000000000") return null;
        const activeFlag = BigInt(`0x${clean.slice(128, 192)}`) !== 0n;
        let uri = "";
        try {
          const strOffset = Number(BigInt(`0x${clean.slice(64, 128)}`)) * 2;
          const strLen = Number(BigInt(`0x${clean.slice(strOffset, strOffset + 64)}`));
          uri = Buffer.from(clean.slice(strOffset + 64, strOffset + 64 + strLen * 2), "hex").toString("utf8");
        } catch {
          uri = "";
        }
        const meta = decodeAgentUriMeta(uri);
        return { agentId: String(cid), sovereign: sov, agentUri: uri, active: activeFlag, name: meta.name };
      };
      const fetchPrincipalRecord = async (cid) => {
        const cidHex = BigInt(cid).toString(16).padStart(64, "0");
        const [v33Hex, v32Hex] = await Promise.all([
          rpcWithRetry("eth_call", [{ to: idRegAddr, data: `0x8c42327e${cidHex}` }, "latest"], cid + 10),
          rpcWithRetry("eth_call", [{ to: legacyIdRegAddr, data: `0x8c42327e${cidHex}` }, "latest"], cid + 200),
        ]);
        const v33 = decodePrincipalStruct(cid, v33Hex);
        const v32 = decodePrincipalStruct(cid, v32Hex);
        if (v33 && v33.active) {
          const hasV33JsonName =
            v33.name &&
            (v33.agentUri.startsWith("data:application/json") || Boolean(v33.agentUri.match(/\/principals\/[a-z]/i)));
          const fallbackName = v32?.name || null;
          const resolvedName = hasV33JsonName ? v33.name : fallbackName || v33.name || null;
          return {
            ...v33,
            name: resolvedName,
            registryVersion: "v3.3",
            nameSource: hasV33JsonName ? "v3.3-agentUri" : fallbackName ? "v3.2-metadata-fallback" : "v3.3-agentUri",
            migrationStatus: "migrated",
          };
        }
        if (v32 && v32.active) {
          return {
            ...v32,
            registryVersion: "v3.2-pending-migration",
            nameSource: "v3.2-metadata-fallback",
            migrationStatus: "pending-order-0100-id-preserving-migration",
          };
        }
        return null;
      };

      let agentIdStr = rawParam;
      let resolvedPrincipal = null;
      if (!/^\d+$/.test(rawParam)) {
        const slugLower = rawParam.toLowerCase().replace(/[^a-z0-9._-]/g, "");
        if (!slugLower) {
          return res.status(404).json({
            error: "UNKNOWN_PRINCIPAL_SLUG",
            registered: false,
            active: false,
            spawned: false,
            agentId: rawParam || null,
          });
        }
        if (!globalThis.__principalRegIndex || Date.now() > globalThis.__principalRegIndex.expiresAt) {
          const [nextV33Hex, nextV32Hex] = await Promise.all([
            rpcWithRetry("eth_call", [{ to: idRegAddr, data: "0x30efc498" }, "latest"], 1),
            rpcWithRetry("eth_call", [{ to: legacyIdRegAddr, data: "0x30efc498" }, "latest"], 2),
          ]);
          const maxV33 = nextV33Hex && nextV33Hex !== "0x" ? Math.min(Number(BigInt(nextV33Hex)) - 1, 128) : 3;
          const maxV32 = nextV32Hex && nextV32Hex !== "0x" ? Math.min(Number(BigInt(nextV32Hex)) - 1, 128) : 10;
          const maxId = Math.max(maxV33, maxV32, 10);
          const records = (await Promise.all(Array.from({ length: maxId }, (_, i) => fetchPrincipalRecord(i + 1)))).filter(Boolean);
          if (records.length > 0) {
            globalThis.__principalRegIndex = { expiresAt: Date.now() + 20_000, records };
          }
        }
        const records = globalThis.__principalRegIndex?.records || [];
        for (const rec of records) {
          const uriLower = String(rec.agentUri || "").toLowerCase();
          const nameSlug = slugify(rec.name);
          if (
            uriLower.includes(`/principals/${slugLower}/registration.json`) ||
            uriLower.includes(`/principals/${slugLower}.json`) ||
            uriLower.endsWith(`/${slugLower}`) ||
            (nameSlug && nameSlug === slugLower)
          ) {
            agentIdStr = rec.agentId;
            resolvedPrincipal = rec;
            break;
          }
        }
        if (!/^\d+$/.test(agentIdStr)) {
          res.setHeader("Cache-Control", "s-maxage=15, stale-while-revalidate=60");
          return res.status(404).json({
            error: "UNKNOWN_PRINCIPAL_SLUG",
            registered: false,
            active: false,
            spawned: false,
            agentId: rawParam || null,
          });
        }
      } else {
        resolvedPrincipal = await fetchPrincipalRecord(Number(rawParam));
      }
      const agentIdNum = BigInt(agentIdStr);
      const idHexArg = agentIdNum.toString(16).padStart(64, "0");
      const [activeHex, acctHex] = await Promise.all([
        resolvedPrincipal
          ? Promise.resolve(resolvedPrincipal.active ? "0x1" : "0x0")
          : rpcCall("eth_call", [{ to: idRegAddr, data: `0x82afd23b${idHexArg}` }, "latest"], 1).catch(() => null),
        rpcCall("eth_call", [{ to: ALL_DEPLOYED_4663.PrincipalAccountFactory.address, data: `0xa23d22ac${idHexArg}` }, "latest"], 2).catch(() => null),
      ]);
      const active = resolvedPrincipal ? resolvedPrincipal.active : decodeBool(activeHex) === true;
      const principalAccount = decodeAddr(acctHex);
      const spawned = Boolean(principalAccount && principalAccount !== "0x0000000000000000000000000000000000000000");

      res.setHeader("Cache-Control", "s-maxage=15, stale-while-revalidate=60");
      if (!active && !spawned) {
        return res.status(404).json({
          type: "https://eips.ethereum.org/EIPS/eip-8004#registration-v1",
          version: PLATFORM_VERSION,
          agentId: agentIdStr,
          registered: false,
          active: false,
          spawned: false,
          principalAccount: null,
          registries: {
            identityRegistry: DEPLOYED_4663.ERC8004IdentityRegistry.address,
            accountFactory: ALL_DEPLOYED_4663.PrincipalAccountFactory.address,
          },
          settlementChain: "eip155:4663",
        });
      }

      return res.status(200).json({
        type: "https://eips.ethereum.org/EIPS/eip-8004#registration-v1",
        version: PLATFORM_VERSION,
        agentId: agentIdStr,
        slug: /^\d+$/.test(rawParam) ? (resolvedPrincipal?.name ? slugify(resolvedPrincipal.name) : null) : rawParam.toLowerCase(),
        registered: true,
        name: resolvedPrincipal?.name || `Autonomous Principal #${agentIdStr}`,
        registryVersion: resolvedPrincipal?.registryVersion || "v3.3",
        nameSource: resolvedPrincipal?.nameSource || "v3.3-agentUri",
        migrationStatus: resolvedPrincipal?.migrationStatus || "migrated",
        description: `Sovereign Principal OS runtime on Robinhood Chain (4663) anchored to all ${Object.keys(DEPLOYED_4663).length} live deployed Principal OS contracts.`,
        active,
        spawned,
        sovereignAccount: resolvedPrincipal?.sovereign || null,
        agentUri: resolvedPrincipal?.agentUri || null,
        principalAccount: spawned ? principalAccount : null,
        supportedTrust: ["commodity-software-attestation", "eip-7623-merkle-audit", "onchain-solvency-kernel"],
        registries: {
          identityRegistry: DEPLOYED_4663.ERC8004IdentityRegistry.address,
          reputationRegistry: ALL_DEPLOYED_4663.ERC8004ReputationRegistry.address,
          validationRegistry: ALL_DEPLOYED_4663.ERC8004ValidationRegistry.address,
          teeAttestationValidator: DEPLOYED_4663.TEEAttestationValidator.address,
          gatekeeper: ALL_DEPLOYED_4663.NotarizedRegistry.address,
        },
        services: [
          { name: "mcp", endpoint: "https://www.autonomousprincipal.com/capital/mcp", version: "2025-03-26" },
          { name: "a2a", endpoint: "https://www.autonomousprincipal.com/.well-known/agent-card.json", version: PLATFORM_VERSION },
          { name: "openapi", endpoint: "https://www.autonomousprincipal.com/capital/v1/openapi.json", version: "3.1.1" },
          ...(agentIdNum === 2n
            ? [
                {
                  type: "x402-compute",
                  name: "x402-compute",
                  description: "Sovereign Principal #2 (Think) x402 v2 compute & inference endpoint descriptor",
                  baseUrl: "https://www.autonomousprincipal.com/api/x402?principalId=2",
                  payTo: "0xE253C76116fdc48DC49c7D84aA9B9dD3dE5B06ba",
                  endpoints: ["/market-snapshot", "/principal-audit", "/rpc", "/v1/rpc"],
                  pricesUsdg6: {
                    "/market-snapshot": "10000",
                    "/principal-audit": "20000",
                    "/rpc": "5000",
                    "/v1/rpc": "5000",
                  },
                  chainId: 4663,
                  asset: "0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168",
                  feeBps: 300,
                  treasury: DEPLOYED_4663.OSTreasuryRouter.address,
                },
              ]
            : []),
        ],
        settlementChain: "eip155:4663",
        x402Support: true,
      });
    }

    if (route === "assets") {
      const rhRes = await fetch(RHJ_ASSETS_URL);
      if (!rhRes.ok) throw new Error(`RHJ_ASSETS_HTTP_${rhRes.status}`);
      const data = await rhRes.json();
      const assets = (data.assets || []).map(summarizeAsset);

      const verifyAddress = String(req.query?.verifyAddress || url.searchParams.get("verifyAddress") || "").trim();
      if (verifyAddress) {
        const needle = verifyAddress.toLowerCase();
        const match = assets.find((a) => (a.contractAddress || "").toLowerCase() === needle) || null;
        res.setHeader("Cache-Control", "s-maxage=30, stale-while-revalidate=120");
        return res.status(200).json({
          queriedAddress: verifyAddress,
          notarized: Boolean(match),
          verdict: match ? "NOTARIZED_ROBINHOOD_4663_ASSET" : "BLOCKED_UNNOTARIZED_OR_SPOOF",
          asset: match,
          registryCount: assets.length,
        });
      }

      const q = String(req.query?.q || url.searchParams.get("q") || "").trim().toLowerCase();
      const limit = Math.min(250, Math.max(1, Number(req.query?.limit || url.searchParams.get("limit") || 250)));
      const filtered = q
        ? assets.filter(
            (a) =>
              a.tokenSymbol?.toLowerCase().includes(q) ||
              a.tokenName?.toLowerCase().includes(q) ||
              a.contractAddress?.toLowerCase().includes(q)
          )
        : assets;

      res.setHeader("Cache-Control", "s-maxage=30, stale-while-revalidate=120");
      return res.status(200).json({
        chainId: EXPECTED_CHAIN_ID,
        source: RHJ_ASSETS_URL,
        totalCount: assets.length,
        returnedCount: Math.min(filtered.length, limit),
        assets: filtered.slice(0, limit),
      });
    }

    if (route === "quote") {
      const symbol = String(req.query?.symbol || url.searchParams.get("symbol") || "").trim().toUpperCase();
      if (!/^[A-Z0-9.\-]{1,12}$/.test(symbol)) {
        return res.status(400).json({ error: "INVALID_SYMBOL", symbol });
      }
      const canonical = CANONICAL_NOTARIZED_ASSETS_4663.find((a) => a.symbol.toUpperCase() === symbol) || null;
      if ((symbol === "USDG" || symbol === "WETH") && canonical) {
        let priceUsd = null;
        let oracleFallback = false;
        try {
          const feedHex = await rpcCall("eth_call", [{ to: canonical.chainlinkFeed, data: "0xfeaf968c" }, "latest"], 11);
          if (feedHex && feedHex.length >= 130) {
            const answer = BigInt("0x" + feedHex.slice(66, 130));
            if (answer > 0n) priceUsd = Number(answer) / 1e8;
          }
        } catch {
          priceUsd = null;
        }
        if (priceUsd === null || priceUsd <= 0) {
          if (symbol === "WETH") {
            return res.status(503).json({ error: "WETH_ORACLE_UNAVAILABLE", symbol: "WETH" });
          }
          priceUsd = 1.0;
          oracleFallback = true;
        }
        res.setHeader("Cache-Control", "s-maxage=10, stale-while-revalidate=30");
        return res.status(200).json({
          symbol,
          tokenSymbol: symbol,
          tokenName: symbol === "USDG" ? "Global Dollar (USDG)" : "Wrapped Ether (WETH)",
          chainId: EXPECTED_CHAIN_ID,
          contractAddress: canonical.tokenAddress,
          chainlinkFeed: canonical.chainlinkFeed,
          decimals: canonical.decimals,
          isERC8056: false,
          gatekeeperNotarized: true,
          oracleFallback,
          currentMultiplier: "1",
          rawMidUsd: Number(priceUsd.toFixed(6)),
          normalizedMidUsd: Number(priceUsd.toFixed(6)),
          priceUsd: priceUsd.toFixed(6),
        });
      }
      const [assetsRes, priceRes] = await Promise.all([
        fetch(RHJ_ASSETS_URL),
        fetch(`${RHJ_PRICES_URL}/${encodeURIComponent(symbol)}`),
      ]);
      if (!assetsRes.ok) throw new Error(`RHJ_ASSETS_HTTP_${assetsRes.status}`);
      if (!priceRes.ok) return res.status(404).json({ error: "SYMBOL_NOT_FOUND", symbol });
      const assetsData = await assetsRes.json();
      const priceData = await priceRes.json();
      const rawAsset = (assetsData.assets || []).find((a) => a.tokenSymbol?.toUpperCase() === symbol);
      const quote = (priceData.quotes || []).find((q) => q.tokenSymbol?.toUpperCase() === symbol) || priceData.quotes?.[0];
      if (!rawAsset || !quote) return res.status(404).json({ error: "SYMBOL_NOT_FOUND", symbol });

      const asset = summarizeAsset(rawAsset);
      const mult = Number(asset.currentMultiplier || "1");
      const bid = Number(quote.bid || 0);
      const ask = Number(quote.ask || 0);
      const rawMid = (bid + ask) / 2;

      res.setHeader("Cache-Control", "s-maxage=10, stale-while-revalidate=30");
      return res.status(200).json({
        ...asset,
        gatekeeperNotarized: Boolean(canonical),
        bid,
        ask,
        rawMidUsd: Number(rawMid.toFixed(6)),
        normalizedMidUsd: Number((rawMid * mult).toFixed(6)),
        dailyHigh: quote.dailyHigh ? Number(quote.dailyHigh) : null,
        dailyLow: quote.dailyLow ? Number(quote.dailyLow) : null,
        dailyTradingVolume: quote.dailyTradingVolume || null,
        isTradingHalt: Boolean(quote.isTradingHalt),
        generatedAt: quote.generatedAt || new Date().toISOString(),
      });
    }

    if (route === "sovereign") {
      const [
        arbBlockHex,
        totalSpawnedHex,
        graduatedHex,
        executedHex,
        guardianHex,
        gkGovHex,
        gkPendingHex,
        teeGovHex,
        teePendingHex,
        osGovHex,
        osPendingHex,
        idOwnerHex,
        valOwnerHex,
        storeOwnerHex,
        nextPkgHex,
        nextRepoHex,
        cumRevHex,
        cumUsdgHex,
        cumEthHex,
        maintRevHex,
        curveRevHex,
        targetHex,
        progBpsHex,
        indepMetHex,
        curveRaisedHex,
        curveTargetHex,
        curveSoldHex,
        curveGradHex,
        curveFeeBpsHex,
        curvePriceHex,
        assetsRes,
        ...assetStatusHexes
      ] = await Promise.all([
        rpcCall("eth_call", [{ to: EXTERNAL_ANCHORS_4663.arbSys, data: SELECTORS.arbBlockNumber }, "latest"], 1),
        rpcCall("eth_call", [{ to: DEPLOYED_4663.PrincipalAccountFactoryV32.address, data: SELECTORS.totalSpawned }, "latest"], 2),
        rpcCall("eth_call", [{ to: DEPLOYED_4663.PrincipalEvolutionGovernor.address, data: SELECTORS.sovereigntyGraduated }, "latest"], 3),
        rpcCall("eth_call", [{ to: DEPLOYED_4663.PrincipalEvolutionGovernor.address, data: SELECTORS.executedProposals }, "latest"], 4),
        rpcCall("eth_call", [{ to: DEPLOYED_4663.PrincipalEvolutionGovernor.address, data: SELECTORS.bootstrapGuardian }, "latest"], 5),
        rpcCall("eth_call", [{ to: RETIRED_COUNTER_PURPOSE_4663.NotarizedRegistry.address, data: SELECTORS.governance }, "latest"], 6),
        rpcCall("eth_call", [{ to: RETIRED_COUNTER_PURPOSE_4663.NotarizedRegistry.address, data: SELECTORS.pendingGovernance }, "latest"], 7),
        rpcCall("eth_call", [{ to: DEPLOYED_4663.TEEAttestationValidator.address, data: SELECTORS.governance }, "latest"], 8),
        rpcCall("eth_call", [{ to: DEPLOYED_4663.TEEAttestationValidator.address, data: SELECTORS.pendingGovernance }, "latest"], 9),
        rpcCall("eth_call", [{ to: DEPLOYED_4663.OSTreasuryRouter.address, data: SELECTORS.governance }, "latest"], 10),
        rpcCall("eth_call", [{ to: DEPLOYED_4663.OSTreasuryRouter.address, data: SELECTORS.pendingGovernance }, "latest"], 11),
        rpcCall("eth_call", [{ to: DEPLOYED_4663.ERC8004IdentityRegistry.address, data: SELECTORS.owner }, "latest"], 12),
        rpcCall("eth_call", [{ to: STAGED_OFFCHAIN_4663.ERC8004ValidationRegistry.address, data: SELECTORS.owner }, "latest"], 13),
        rpcCall("eth_call", [{ to: DEPLOYED_4663.DriverPackageStore.address, data: SELECTORS.owner }, "latest"], 14),
        rpcCall("eth_call", [{ to: DEPLOYED_4663.DriverPackageStore.address, data: SELECTORS.nextPkgId }, "latest"], 15),
        rpcCall("eth_call", [{ to: DEPLOYED_4663.PrincipalCreditBus.address, data: SELECTORS.nextRepoId }, "latest"], 16),
        rpcCall("eth_call", [{ to: DEPLOYED_4663.OSTreasuryRouter.address, data: SELECTORS.cumulativeRevenueUsd6 }, "latest"], 17),
        rpcCall("eth_call", [{ to: DEPLOYED_4663.OSTreasuryRouter.address, data: SELECTORS.cumulativeUsdgRevenue }, "latest"], 18),
        rpcCall("eth_call", [{ to: DEPLOYED_4663.OSTreasuryRouter.address, data: SELECTORS.cumulativeEthRevenue }, "latest"], 19),
        rpcCall("eth_call", [{ to: DEPLOYED_4663.OSTreasuryRouter.address, data: SELECTORS.maintenanceFeeRevenueUsd6 }, "latest"], 20),
        rpcCall("eth_call", [{ to: DEPLOYED_4663.OSTreasuryRouter.address, data: SELECTORS.curveFeeRevenueUsd6 }, "latest"], 21),
        rpcCall("eth_call", [{ to: DEPLOYED_4663.OSTreasuryRouter.address, data: SELECTORS.independenceTargetUsd6 }, "latest"], 22),
        rpcCall("eth_call", [{ to: DEPLOYED_4663.OSTreasuryRouter.address, data: SELECTORS.independenceProgressBps }, "latest"], 23),
        rpcCall("eth_call", [{ to: DEPLOYED_4663.OSTreasuryRouter.address, data: SELECTORS.independenceMet }, "latest"], 24),
        rpcCall("eth_call", [{ to: RETIRED_COUNTER_PURPOSE_4663.PrincipalOSBondingCurve.address, data: SELECTORS.realQuoteCollected }, "latest"], 25),
        rpcCall("eth_call", [{ to: RETIRED_COUNTER_PURPOSE_4663.PrincipalOSBondingCurve.address, data: SELECTORS.graduationThreshold }, "latest"], 26),
        rpcCall("eth_call", [{ to: RETIRED_COUNTER_PURPOSE_4663.PrincipalOSBondingCurve.address, data: SELECTORS.tokensSold }, "latest"], 27),
        rpcCall("eth_call", [{ to: RETIRED_COUNTER_PURPOSE_4663.PrincipalOSBondingCurve.address, data: SELECTORS.graduated }, "latest"], 28),
        rpcCall("eth_call", [{ to: RETIRED_COUNTER_PURPOSE_4663.PrincipalOSBondingCurve.address, data: SELECTORS.feeBps }, "latest"], 29),
        rpcCall("eth_call", [{ to: RETIRED_COUNTER_PURPOSE_4663.PrincipalOSBondingCurve.address, data: SELECTORS.getCurrentPrice }, "latest"], 30),
        fetch(RHJ_ASSETS_URL).catch(() => null),
        ...CANONICAL_NOTARIZED_ASSETS_4663.map((a, idx) =>
          rpcCall(
            "eth_call",
            [{ to: RETIRED_COUNTER_PURPOSE_4663.NotarizedRegistry.address, data: `${SELECTORS.isNotarizedAsset}${a.tokenAddress.toLowerCase().replace(/^0x/, "").padStart(64, "0")}` }, "latest"],
            100 + idx
          )
        ),
      ]);
      const assetsJson = assetsRes?.ok ? await assetsRes.json() : null;
      const arbBlockNumber = arbBlockHex ? BigInt(arbBlockHex).toString() : null;
      const liveRestAssetsCount = Array.isArray(assetsJson?.assets) ? assetsJson.assets.length : null;
      const onchainNotarizedAssets = CANONICAL_NOTARIZED_ASSETS_4663.map((a, idx) => ({
        ...a,
        verifiedActive: decodeBool(assetStatusHexes[idx]) === true,
      }));
      const liveOnchainNotarizedAssetsCount = onchainNotarizedAssets.filter((a) => a.verifiedActive).length;
      const nextPkgId = decodeUint(nextPkgHex);
      const nextRepoId = decodeUint(nextRepoHex);
      const deployedList = Object.entries(DEPLOYED_4663).map(([name, info]) => ({ name, ...info }));
      const sovereigntyGraduated = decodeBool(graduatedHex) === true;
      const independenceMet = decodeBool(indepMetHex) === true;
      const decodeBigStr = (h, fallback = "0") => (h && h !== "0x" ? BigInt(h).toString() : fallback);

      res.setHeader("Cache-Control", "s-maxage=10, stale-while-revalidate=30");
      return res.status(200).json({
        version: PLATFORM_VERSION,
        phase: 5,
        name: "Principal OS Sovereign Stack",
        spectatorGlass: true,
        humanWriteControls: false,
        hardwareRequirement: HARDWARE_REQUIREMENT,
        feeEnforcement: FEE_ENFORCEMENT,
        custodyModel: CUSTODY_MODEL,
        propertyRightsAudit: PROPERTY_RIGHTS_AUDIT,
        autonomousGasRefillAsset: AUTONOMOUS_GAS_REFILL_ASSET,
        runtimeMode: "commodity_software_keystore",
        mainnetDeploymentStatus: "LIVE_ON_ROBINHOOD_4663",
        governanceLockStatus: sovereigntyGraduated
          ? "SOVEREIGN_GRADUATED"
          : independenceMet
          ? "HUMAN_CONTROL_ACTIVE (READY_TO_GRADUATE)"
          : "HUMAN_CONTROL_ACTIVE (REVENUE_GATE_UNMET)",
        chainId: EXPECTED_CHAIN_ID,
        liveArbBlockNumber: arbBlockNumber,
        liveRestAssetsCount,
        liveOnchainNotarizedAssetsCount,
        onchainNotarizedAssets,
        deployedCount: deployedList.length,
        pendingMainnetAnchors: [],
        externalAnchors: EXTERNAL_ANCHORS_4663,
        revenueGate: {
          ...REVENUE_GATE_CONFIG,
          cumulativeRevenueUsd6: decodeBigStr(cumRevHex),
          cumulativeUsdgRevenue: decodeBigStr(cumUsdgHex),
          cumulativeEthRevenue: decodeBigStr(cumEthHex),
          maintenanceFeeRevenueUsd6: decodeBigStr(maintRevHex),
          curveFeeRevenueUsd6: decodeBigStr(curveRevHex),
          independenceTargetUsd6: decodeBigStr(targetHex, "10000000000"),
          independenceProgressBps: decodeUint(progBpsHex) ?? 0,
          independenceMet,
        },
        posBondingCurve: {
          ...POS_TOKEN_CONFIG,
          realQuoteCollectedWei: decodeBigStr(curveRaisedHex),
          graduationThresholdWei: decodeBigStr(curveTargetHex, "4200000000000000000"),
          tokensSoldWei: decodeBigStr(curveSoldHex),
          graduated: decodeBool(curveGradHex) === true,
          feeBps: decodeUint(curveFeeBpsHex) ?? 300,
          currentPriceWei: decodeBigStr(curvePriceHex),
        },
        generatedAtUtc: new Date().toISOString(),
        liveOnchainState: {
          totalSpawned: decodeUint(totalSpawnedHex),
          sovereigntyGraduated,
          executedProposals: decodeUint(executedHex),
          bootstrapGuardian: decodeAddr(guardianHex),
          gatekeeperGovernance: decodeAddr(gkGovHex),
          gatekeeperPendingGovernance: decodeAddr(gkPendingHex),
          teeValidatorGovernance: decodeAddr(teeGovHex),
          teeValidatorPendingGovernance: decodeAddr(teePendingHex),
          osTreasuryGovernance: decodeAddr(osGovHex),
          osTreasuryPendingGovernance: decodeAddr(osPendingHex),
          identityRegistryOwner: decodeAddr(idOwnerHex),
          validationRegistryOwner: decodeAddr(valOwnerHex),
          driverPackageStoreOwner: decodeAddr(storeOwnerHex),
          packagesSubmitted: nextPkgId !== null ? Math.max(0, nextPkgId - 1) : null,
          reposOpened: nextRepoId !== null ? Math.max(0, nextRepoId - 1) : null,
        },
        evolutionFormula: "EvolutionWeight = floor(sqrt(VerifiedKernelNAV_USD)) * ActiveSolvencyEpochs * RuntimeAttested",
        custodyFirewall: {
          enforced: true,
          rule: "PrincipalEvolutionGovernor.propose/execute reverts CustodyFirewallViolation if target is a spawned PrincipalKernel in PrincipalAccountFactory.",
        },
        graduation: {
          status: "ALL_6_HANDOVERS_LIVE_ON_4663",
          function: "graduateToFullSovereignty()",
          requiresRevenueGate: "$10,000.00 USDG cumulative revenue in OSTreasuryRouter (INDEPENDENCE_REVENUE_NOT_MET)",
          burns: "bootstrapGuardian -> 0x0000000000000000000000000000000000000000",
          handoverTargets: [
            { contract: "ERC8004IdentityRegistry.sol", mode: "transferred", address: DEPLOYED_4663.ERC8004IdentityRegistry.address, target: DEPLOYED_4663.PrincipalEvolutionGovernor.address },
            { contract: "ERC8004ValidationRegistry.sol", mode: "transferred", address: ALL_DEPLOYED_4663.ERC8004ValidationRegistry.address, target: DEPLOYED_4663.PrincipalEvolutionGovernor.address },
            { contract: "DriverPackageStore.sol", mode: "transferred", address: DEPLOYED_4663.DriverPackageStore.address, target: DEPLOYED_4663.PrincipalEvolutionGovernor.address },
            { contract: "NotarizedRegistry.sol", mode: "two_step_staged", address: ALL_DEPLOYED_4663.NotarizedRegistry.address, target: DEPLOYED_4663.PrincipalEvolutionGovernor.address },
            { contract: "TEEAttestationValidator.sol", mode: "two_step_staged", address: DEPLOYED_4663.TEEAttestationValidator.address, target: DEPLOYED_4663.PrincipalEvolutionGovernor.address },
            { contract: "OSTreasuryRouter.sol", mode: "two_step_staged", address: DEPLOYED_4663.OSTreasuryRouter.address, target: DEPLOYED_4663.PrincipalEvolutionGovernor.address },
          ],
        },
        driverPackageStore: {
          address: DEPLOYED_4663.DriverPackageStore.address,
          stages: ["SUBMITTED", "CANARY", "CANONICAL", "SLASHED"],
          canaryMaxAllocationBps: 200,
          royaltySettlement: "pull-over-push",
          drivers: [
            { name: "MorphoYieldDriver", phase: 1, address: ALL_DEPLOYED_4663.MorphoYieldDriver.address, bytes: 1344, capPct: 1.4, role: `Live on 4663 wired to steakUSDGv2 (${EXTERNAL_ANCHORS_4663.steakhouseUsdgVaultV2})` },
            { name: "UniswapStockSwapDriver", phase: 3, address: ALL_DEPLOYED_4663.UniswapStockSwapDriver.address, bytes: 2670, capPct: 2.7, role: "Gatekeeper + oraclePaused() + uiMultiplier() + slippage bounds" },
            { name: "LighterHedgeDriver", phase: 3, address: ALL_DEPLOYED_4663.LighterHedgeDriver.address, bytes: 2006, capPct: 2.0, role: "USDG _assetIndex=3 Lighter deposits + staleness haircuts" },
            { name: "SubAgentEscrowDriver", phase: 3, address: ALL_DEPLOYED_4663.SubAgentEscrowDriver.address, bytes: 2344, capPct: 2.4, role: "ERC-8004 gated sub-agent escrows + pull-over-push claims" },
          ],
        },
        creditBus: {
          address: DEPLOYED_4663.PrincipalCreditBus.address,
          maxLtvBps: 7000,
          liquidationLtvBps: 8500,
          oracleHeartbeatSec: 3600,
          requiresRuntimeAttestedBothParties: true,
          runtimeRequirementNote:
            "PrincipalCreditBus enforces TEEAttestationValidator.isAttested() onchain for both lenderAgentId and borrowerAgentId. Approved PRINCIPAL_OS_MRTD_V2 software measurements self-attest permissionlessly once agentId is active on ERC8004IdentityRegistry (no proprietary Intel TDX hardware required).",
          requiresGatekeeperNotarizedCollateral: true,
          settlement: "pull-over-push",
        },
        deployedContracts: deployedList,
        compiledContracts: deployedList,
        enclaveBootstrap: {
          script: "src/bootstrap/register-enclave.mjs",
          keystore: "src/runtime/software-keystore.mjs",
          runtime: "Commodity Linux/Docker (SoftwareKeystore) — zero Intel TDX / dstack hardware required for core OS & Browser rails",
          hardwareRequirement: HARDWARE_REQUIREMENT,
          lighterSigningChainId: 466324,
          bootstrapApiKeyIndex: 4,
          validationRegistry: ALL_DEPLOYED_4663.ERC8004ValidationRegistry.address,
          teeAttestationValidator: DEPLOYED_4663.TEEAttestationValidator.address,
          chain4663Calls: ["validationRequest(uint256,bytes32,bytes32)", "submitVerifiedQuote(uint256,bytes32,bytes32,uint64)"],
        },
        constitution: CONSTITUTION_META,
      });
    }

    return res.status(404).json({ error: "UNKNOWN_ROUTE", route });
  } catch (err) {
    return res.status(502).json({
      error: "UPSTREAM_DATA_ERROR",
      message: String(err?.message || err),
    });
  }
}
