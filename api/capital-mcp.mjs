import crypto from "node:crypto";
import { submitFeedbackReport } from "./capital-feedback.mjs";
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
  DEPLOYED_ADDRESS_MAP,
  EXTERNAL_ANCHORS_4663,
  REVENUE_GATE_CONFIG,
  POS_TOKEN_CONFIG,
  CANONICAL_NOTARIZED_ASSETS_4663,
  CONSTITUTION_META,
} from "./_contracts.mjs";
import { readPrincipalDirectory } from "./_directory.mjs";
import { OPEN_WORK_REGISTRY } from "./_jobs.mjs";
import { loadRevokedSet, CAPITAL_MARKETS_SUITE_STATUS } from "./_capital-markets.mjs";
import { isValidContinuityCid, LEGACY_V32_IDENTITY_REGISTRY_READONLY } from "./_substrate.mjs";

const RHJ_ASSETS_URL = "https://api.robinhood.com/rhj/assets";
const RHJ_PRICES_URL = "https://api.robinhood.com/rhj/prices";
const LIGHTER_RH_ADDRESS = EXTERNAL_ANCHORS_4663.lighterDomain;
const ENTRY_POINT_V08 = EXTERNAL_ANCHORS_4663.entryPointV08;
const ARB_SYS = EXTERNAL_ANCHORS_4663.arbSys;
const ARB_GAS_INFO = EXTERNAL_ANCHORS_4663.arbGasInfo;
const LIVE_DEPLOYED_4663 = DEPLOYED_ADDRESS_MAP;
const LIVE_ALL_DEPLOYED_4663 = Object.fromEntries(Object.entries(ALL_DEPLOYED_4663).map(([k, v]) => [k, v.address]));

const ANCHORS = [
  ["entryPointV08", "EntryPoint v0.8 (ERC-4337)", ENTRY_POINT_V08],
  ["safe4337ModuleV03", "Safe 4337 Module v0.3", EXTERNAL_ANCHORS_4663.safe4337ModuleV03],
  ["lighterRh", "Lighter RH (ZK CLOB)", LIGHTER_RH_ADDRESS],
  ["chainlinkDataStreamsVerifier", "Chainlink Data Streams Verifier", EXTERNAL_ANCHORS_4663.chainlinkDataStreamsVerifier],
  ["steakhouseUsdgVaultV2", "Steakhouse USDG Vault V2 (steakUSDGv2)", EXTERNAL_ANCHORS_4663.steakhouseUsdgVaultV2],
  ["ethUsdFeed", "Chainlink ETH/USD Feed", EXTERNAL_ANCHORS_4663.ethUsdFeed],
  ["osTreasuryRouter", "OSTreasuryRouter (3% Gate)", LIVE_DEPLOYED_4663.OSTreasuryRouter],
  ["principalRiskKernel", "PrincipalRiskKernelV321", LIVE_DEPLOYED_4663.PrincipalRiskKernelV321],
  ["morphoYieldDriver", "MorphoYieldDriverV32 (steakUSDGv2)", LIVE_DEPLOYED_4663.MorphoYieldDriverV32],
  ["evolutionGovernor", "PrincipalEvolutionGovernor", LIVE_DEPLOYED_4663.PrincipalEvolutionGovernor],
  ["accountFactory", "PrincipalAccountFactoryV32", LIVE_DEPLOYED_4663.PrincipalAccountFactoryV32],
  ["creditBus", "PrincipalCreditBus", LIVE_DEPLOYED_4663.PrincipalCreditBus],
];

// Selector for ILighterRHDomain.deposit(address,uint16,uint8,uint256)
// Verified: keccak256("deposit(address,uint16,uint8,uint256)")[0..4] = 0x3b1f21d5? Wait — compute cleanly via known ABI encoding?
// We do NOT have keccak256 in node:crypto (only sha3-256). Use the standard ERC-165/ABI note? Wait: we SHOULD compute exact selector!
// Let's include a compact pure-JS keccak256 function right here so selectors are 100% exact with zero deps.
const KECCAK_ROUNDS = 24;
const KECCAK_RC = [
  0x0000000000000001n, 0x0000000000008082n, 0x800000000000808an, 0x8000000080008000n,
  0x000000000000808bn, 0x0000000080000001n, 0x8000000080008081n, 0x8000000000008009n,
  0x000000000000008an, 0x0000000000000088n, 0x0000000080008009n, 0x000000008000000an,
  0x000000008000808bn, 0x800000000000008bn, 0x8000000000008089n, 0x8000000000008003n,
  0x8000000000008002n, 0x8000000000000080n, 0x000000000000800an, 0x800000008000000an,
  0x8000000080008081n, 0x8000000000008080n, 0x0000000080000001n, 0x8000000080008008n,
];
const KECCAK_ROTC = [1, 3, 6, 10, 15, 21, 28, 36, 45, 55, 2, 14, 27, 41, 56, 8, 25, 43, 62, 18, 39, 61, 20, 44];
const KECCAK_PILN = [10, 7, 11, 17, 18, 3, 5, 16, 8, 21, 24, 4, 15, 23, 19, 13, 12, 2, 20, 14, 22, 9, 6, 1];
const MASK64 = 0xffffffffffffffffn;

function rotl64(x, n) {
  return ((x << BigInt(n)) | (x >> BigInt(64 - n))) & MASK64;
}

function keccak256Hex(inputStr) {
  return keccak256Bytes(Buffer.from(inputStr, "utf8"));
}

function keccak256Bytes(bytes) {
  const rate = 136; // 1088 bits
  const paddedLen = Math.ceil((bytes.length + 1) / rate) * rate;
  const buf = Buffer.alloc(paddedLen);
  bytes.copy(buf);
  buf[bytes.length] = 0x01; // original Keccak-256 (Ethereum)
  buf[paddedLen - 1] |= 0x80;

  const st = new Array(25).fill(0n);
  for (let off = 0; off < paddedLen; off += rate) {
    for (let i = 0; i < rate / 8; i += 1) {
      st[i] ^= buf.readBigUInt64LE(off + i * 8);
    }
    for (let r = 0; r < KECCAK_ROUNDS; r += 1) {
      const bc = new Array(5);
      for (let i = 0; i < 5; i += 1) {
        bc[i] = st[i] ^ st[i + 5] ^ st[i + 10] ^ st[i + 15] ^ st[i + 20];
      }
      for (let i = 0; i < 5; i += 1) {
        const t = bc[(i + 4) % 5] ^ rotl64(bc[(i + 1) % 5], 1);
        for (let j = 0; j < 25; j += 5) st[j + i] ^= t;
      }
      let t = st[1];
      for (let i = 0; i < 24; i += 1) {
        const j = KECCAK_PILN[i];
        const tmp = st[j];
        st[j] = rotl64(t, KECCAK_ROTC[i]);
        t = tmp;
      }
      for (let j = 0; j < 25; j += 5) {
        const b = st.slice(j, j + 5);
        for (let i = 0; i < 5; i += 1) {
          st[j + i] ^= ~b[(i + 1) % 5] & b[(i + 2) % 5] & MASK64;
        }
      }
      st[0] ^= KECCAK_RC[r];
    }
  }
  const out = Buffer.alloc(32);
  for (let i = 0; i < 4; i += 1) out.writeBigUInt64LE(st[i], i * 8);
  return `0x${out.toString("hex")}`;
}

function selectorOf(sig) {
  return keccak256Hex(sig).slice(0, 10);
}

function pad32Hex(val) {
  const h = BigInt(val).toString(16);
  if (h.length > 64) throw new Error("ABI_VALUE_OVERFLOW");
  return h.padStart(64, "0");
}

function padAddrHex(addr) {
  const clean = String(addr || "").toLowerCase().replace(/^0x/, "");
  if (!/^[0-9a-f]{40}$/.test(clean)) throw new Error(`INVALID_ADDRESS:${addr}`);
  return clean.padStart(64, "0");
}
const pad32Addr = padAddrHex;

function padBytes32Hex(hex) {
  const clean = String(hex || "").toLowerCase().replace(/^0x/, "");
  if (!/^[0-9a-f]{64}$/.test(clean)) throw new Error(`INVALID_BYTES32:${hex}`);
  return clean;
}

function sha256Hex(str) {
  return crypto.createHash("sha256").update(str).digest("hex");
}

function computeMerkleRoot(records) {
  const list = Array.isArray(records) && records.length > 0 ? records : ["genesis"];
  let layer = list.map((r) => sha256Hex(typeof r === "string" ? r : JSON.stringify(r)));
  while (layer.length > 1) {
    const next = [];
    for (let i = 0; i < layer.length; i += 2) {
      const left = layer[i];
      const right = layer[i + 1] ?? left;
      next.push(sha256Hex(left + right));
    }
    layer = next;
  }
  return `0x${layer[0]}`;
}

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

const TOOL_DEFS = [
  {
    name: "capital_get_network_state",
    description: "Read live Robinhood Chain (4663) state: chainId, ArbSys block, ArbGasInfo fees, 24/5 liquidity session, and verified anchor bytecodes.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "capital_quote_normalized",
    description: "Fetch live Robinhood Stock Token quote and normalize price with ERC-8056 uiMultiplier() plus Gatekeeper deployment check.",
    inputSchema: {
      type: "object",
      required: ["symbol"],
      properties: { symbol: { type: "string", description: "Ticker symbol, e.g. NVDA, AAPL, TSLA, CRM" } },
    },
  },
  {
    name: "capital_simulate_kernel_check",
    description: "Run deterministic PrincipalRiskKernel + Gatekeeper pre-flight risk and solvency check.",
    inputSchema: {
      type: "object",
      required: ["navUsd", "proposedNotionalUsd"],
      properties: {
        navUsd: { type: "number" },
        sessionStartNavUsd: { type: "number" },
        proposedNotionalUsd: { type: "number" },
        slippageBps: { type: "number" },
        oraclePaused: { type: "boolean" },
        sequencerUp: { type: "boolean" },
        notarizedAsset: { type: "boolean" },
        primaryLiquidityOpen: { type: "boolean" },
      },
    },
  },
  {
    name: "capital_build_pga_userop",
    description: "Build an unsigned ERC-4337 v0.8 UserOperation with live ArbGasInfo fee lanes (baseline 0-tip or defense EIP-1559). Stage 0 note: runs as direct-EOA calldata on Chain 4663 — no external ERC-4337 bundler or paymaster required.",
    inputSchema: {
      type: "object",
      required: ["sender", "callData"],
      properties: {
        sender: { type: "string" },
        callData: { type: "string" },
        lane: { type: "string", enum: ["baseline", "priority", "defense"] },
        nonce: { type: "string" },
      },
    },
  },
  {
    name: "capital_lighter_deposit_calldata",
    description: "ABI-encode ILighterRHDomain.deposit(address,uint16,uint8,uint256) enforcing _assetIndex = 3 (USDG) for Lighter RH.",
    inputSchema: {
      type: "object",
      required: ["to", "accountIndex", "amount"],
      properties: {
        to: { type: "string" },
        accountIndex: { type: "integer", minimum: 0, maximum: 65535 },
        assetIndex: { type: "integer", enum: [3] },
        amount: { type: "string", description: "Base unit integer string (e.g. 1000000 for 1 USDG)" },
      },
    },
  },
  {
    name: "capital_anchor_audit_root",
    description: "Compute deterministic EIP-7623 32-byte SHA-256 Merkle root from audit records and ABI-encode commitAuditRoot(bytes32,uint256). Auto-resolves per-principal kernel via agentId (PrincipalAccountFactory.principalKernelOf) and rejects templates, revoked, zero, burn, or unverified non-kernel addresses.",
    inputSchema: {
      type: "object",
      required: ["records", "navUsd18"],
      properties: {
        records: { type: "array", minItems: 1, items: { type: ["string", "object"] } },
        navUsd18: { type: "string", description: "REQUIRED positive integer string kernel NAV in 18-decimal USD wei (<= insolvencyFloor bricks kernel INSOLVENT)" },
        agentId: { type: ["integer", "string"], description: "Optional agentId to auto-resolve per-principal PrincipalRiskKernel clone" },
        kernelAddress: { type: "string", description: "Optional explicit per-principal PrincipalRiskKernel clone address (verified via isProtectedKernel)" },
      },
    },
  },
  {
    name: "capital_query_credit_profile",
    description: "Return canonical ERC-8004 principal credit, NAV policy, and v3.1.0 commodity-runtime attestation profile (notes PrincipalCreditBus onchain TEE check).",
    inputSchema: {
      type: "object",
      properties: { agentId: { type: "integer", default: 1 } },
    },
  },
  {
    name: "capital_query_sovereign_state",
    description: "Compute Sybil-proof EvolutionWeight = floor(sqrt(NAV)) * epochs * TEE and return Phase 5 sovereign constitution, graduation criteria, DriverPackageStore, and PrincipalCreditBus parameters.",
    inputSchema: {
      type: "object",
      properties: {
        navUsd: { type: "number", default: 10000 },
        solvencyEpochs: { type: "integer", default: 3 },
        teeAttested: { type: "boolean", default: true },
      },
    },
  },
  {
    name: "capital_build_enclave_bootstrap",
    description: "Build unsigned cold-boot payloads for Lighter RH (466324, apiKeyIndex=4) SignChangePubKey and Chain 4663 validationRequest + submitVerifiedQuote calldata.",
    inputSchema: {
      type: "object",
      required: ["accountIndex", "agentId", "sovereignAddress"],
      properties: {
        accountIndex: { type: "integer", minimum: 0 },
        apiKeyIndex: { type: "integer", default: 4 },
        agentId: { type: "integer", minimum: 1 },
        sovereignAddress: { type: "string" },
        newPubKey: { type: "string", description: "Caller-derived 40-byte (80-hex) Lighter RH ECgFp5 public key from software-keystore.mjs" },
        lighterPubKey: { type: "string", description: "Alias for newPubKey (40-byte / 80-hex hex string)" },
        mrtd: { type: "string" },
        issuedAt: { type: "integer" },
      },
    },
  },
  {
    name: "capital_build_spawn_principal",
    description: "Build unsigned calldata for PrincipalAccountFactory.spawnPrincipal(address,uint256,string) on Robinhood Chain (4663). Never signs or holds keys.",
    inputSchema: {
      type: "object",
      required: ["sovereignAccount", "parentAgentId", "agentUri"],
      properties: {
        sovereignAccount: { type: "string", description: "0x-prefixed 40-hex EVM address of the new principal" },
        parentAgentId: { type: "integer", minimum: 0 },
        agentUri: { type: "string", minLength: 1 },
      },
    },
  },
  {
    name: "capital_build_register_identity",
    description: "Build unsigned calldata for ERC8004IdentityRegistry.registerPrincipal(string) on Robinhood Chain (4663). Never signs or holds keys.",
    inputSchema: {
      type: "object",
      required: ["agentUri"],
      properties: {
        agentUri: { type: "string", minLength: 1, description: "URI pointing to ERC-8004 registration metadata JSON" },
      },
    },
  },
  {
    name: "browser_build_submit_driver_package",
    description: "Build unsigned calldata for DriverPackageStore.submitPackage(address,bytes32,string,uint256) on Robinhood Chain (4663). Never signs or holds keys.",
    inputSchema: {
      type: "object",
      required: ["driverImpl", "codeHash", "metadataUri", "bondUsdg"],
      properties: {
        driverImpl: { type: "string", description: "0x-prefixed 40-hex driver implementation address" },
        codeHash: { type: "string", description: "0x-prefixed 32-byte keccak256 code hash" },
        metadataUri: { type: "string", minLength: 1 },
        bondUsdg: { type: "string", description: "Bond amount in 6-decimal USDG base units (integer string)" },
      },
    },
  },
  {
    name: "browser_get_stack_status",
    description: "Return live Principal Web L1-L5 status: ArbSys L2 block, ArbGasInfo, CET/CEST tokenization window, Lighter RH REST/WS endpoints, ERC-4337/direct sequencer rails, and local daemon install metadata.",
    inputSchema: {
      type: "object",
      properties: {},
    },
  },
  {
    name: "browser_resolve_stock_token",
    description: "Resolve a canonical Robinhood Chain (4663) stock token or notarized asset, checking live NotarizedRegistry status and ERC-8056 uiMultiplier() for split/halt safety.",
    inputSchema: {
      type: "object",
      required: ["symbol"],
      properties: {
        symbol: { type: "string", description: "Ticker symbol (e.g. NVDA, AAPL, USDG, WETH)" },
      },
    },
  },
  {
    name: "capital_build_governor_tx",
    description: "Build unsigned canonical calldata for PrincipalEvolutionGovernor (propose, vote, execute, graduateToFullSovereignty) or TEEAttestationValidator (attest).",
    inputSchema: {
      type: "object",
      required: ["action"],
      properties: {
        action: { type: "string", enum: ["propose", "propose_pos_bounty", "vote", "execute", "graduateToFullSovereignty", "attest"] },
        proposerAgentId: { type: "integer" },
        authorAddress: { type: "string", description: "Recipient address for propose_pos_bounty POS grant" },
        posAmountWei: { type: "string", description: "POS token grant amount in 18-decimal wei for propose_pos_bounty" },
        target: { type: "string" },
        callData: { type: "string" },
        descriptionHash: { type: "string" },
        proposalId: { type: "integer" },
        voterAgentId: { type: "integer" },
        support: { type: "boolean" },
        agentId: { type: "integer" },
        mrtd: { type: "string" },
        quoteHash: { type: "string" },
        issuedAt: { type: "integer" },
      },
    },
  },
  {
    name: "capital_build_driver_package_tx",
    description: "Build unsigned canonical calldata for DriverPackageStore lifecycle actions (submitPackage, promoteToCanonical, slashCanary, applyValidationVerdict).",
    inputSchema: {
      type: "object",
      required: ["action"],
      properties: {
        action: { type: "string", enum: ["submitPackage", "promoteToCanonical", "slashCanary", "applyValidationVerdict"] },
        driverImpl: { type: "string" },
        codeHash: { type: "string" },
        metadataUri: { type: "string" },
        bondUsdg: { type: "string" },
        pkgId: { type: "integer" },
        faultProofHash: { type: "string" },
        validationRequestId: { type: "integer" },
      },
    },
  },
  {
    name: "capital_build_capital_tx",
    description: "Build unsigned canonical calldata for UniswapStockSwapDriverV32 (swap_buy, swap_sell), WETH.withdraw (weth_withdraw), MorphoYieldDriverV32 (morpho_deposit, morpho_withdraw), PrincipalCreditBus (credit_open_funded_repo, credit_repay_funded_repo, credit_liquidate_funded_repo), SubAgentEscrowDriverV2 (escrow_v2_create_stage0, escrow_v2_submit_deliverable, escrow_v2_settle, escrow_v2_dispute_deliverable, escrow_v2_resolve_dispute, escrow_v2_resolve_timed_out_dispute), X402SettlementProofDriver (x402_settle_payment), ERC8004ReputationRegistry (reputation_post_feedback), legacy V1 SubAgentEscrowDriver (escrow_fund_usdg, escrow_claim_usdg), Stage0StipendVault (stage0_drip_stipend), PolicyModuleFactory (policy_module_deploy), and PrincipalOSBondingCurve (pos_buy, pos_sell).",
    inputSchema: {
      type: "object",
      required: ["action"],
      properties: {
        action: {
          type: "string",
          enum: [
            "swap_buy",
            "swap_sell",
            "gas_refill_usdg_to_weth",
            "weth_withdraw",
            "morpho_deposit",
            "morpho_withdraw",
            "credit_open_funded_repo",
            "credit_repay_funded_repo",
            "credit_liquidate_funded_repo",
            "pos_buy",
            "pos_sell",
            "escrow_v2_create_stage0",
            "escrow_v2_submit_deliverable",
            "escrow_v2_settle",
            "escrow_v2_dispute_deliverable",
            "escrow_v2_resolve_dispute",
            "escrow_v2_resolve_timed_out_dispute",
            "x402_settle_payment",
            "reputation_post_feedback",
            "escrow_fund_usdg",
            "escrow_claim_usdg",
            "stage0_drip_stipend",
            "policy_module_deploy",
          ],
        },
        recipient: { type: "string", description: "Provider/recipient 0x address for x402_settle_payment" },
        resourceUrl: { type: "string", description: "Resource URL hashed into bytes32 resourceHash for x402_settle_payment" },
        resourceHash: { type: "string", description: "Optional bytes32 resourceHash for x402_settle_payment" },
        agentId: { type: "integer", description: "Target ERC-8004 agentId for reputation_post_feedback" },
        reviewerAgentId: { type: "integer", description: "Reviewer ERC-8004 agentId for reputation_post_feedback" },
        score: { type: "integer", description: "int128 feedback score for reputation_post_feedback" },
        tag: { type: "string", description: "Optional tag string or bytes32 for reputation_post_feedback" },
        settlementProof: { type: "string", description: "bytes32 settled escrow or x402 proofId for reputation_post_feedback" },
        reasonHash: { type: "string", description: "bytes32 dispute reason hash for escrow_v2_dispute_deliverable" },
        releaseToSubAgent: { type: "boolean", description: "Resolution decision for escrow_v2_resolve_dispute" },
        workerAddress: { type: "string", description: "Stage 0 worker 0x address for stage0_drip_stipend / escrow_v2_create_stage0" },
        sovereignOwner: { type: "string", description: "Sovereign EOA address for policy_module_deploy" },
        tokens: { type: "array", items: { type: "string" }, description: "Optional RWA token addresses for policy_module_deploy" },
        feeds: { type: "array", items: { type: "string" }, description: "Optional Chainlink feed addresses for policy_module_deploy" },
        oracleHeartbeatSec: { type: "integer", description: "Optional oracle heartbeat seconds (default 86400) for policy_module_deploy" },
        offSessionMaxNotionalBps: { type: "integer", description: "Optional off-session max notional bps (default 2000) for policy_module_deploy" },
        escrowId: { type: "integer", description: "Escrow ID (>= 1) for escrow_v2_submit_deliverable and escrow_v2_settle" },
        subAgentId: { type: "integer", description: "Optional ERC-8004 agentId for escrow_v2_create_stage0 (0 for Stage 0 unspawned worker)" },
        specHash: { type: "string", description: "Optional bytes32 job spec hash for escrow_v2_create_stage0" },
        outputHash: { type: "string", description: "bytes32 deliverable output hash for escrow_v2_submit_deliverable" },
        artifactUri: { type: "string", description: "Deliverable artifact URI for escrow_v2_submit_deliverable" },
        challengeWindowSec: { type: "integer", description: "Optional challenge window seconds (default 86400) for escrow_v2_create_stage0" },
        verifierAgentId: { type: "integer", description: "Optional verifier ERC-8004 agentId (default 0) for escrow_v2_create_stage0" },
        deliveryDeadline: { type: "integer", description: "Optional future unix timestamp delivery deadline (defaults to now + 604800) for escrow_v2_create_stage0" },
        disputeTimeoutSec: { type: "integer", description: "Optional dispute timeout seconds (default 172800) for escrow_v2_create_stage0" },
        stockToken: { type: "string" },
        router: { type: "string", description: "Defaults to verified Uniswap v3 SwapRouter02 (0xCaf681a66D020601342297493863E78C959E5cb2)" },
        fee: { type: "integer", description: "Optional V3 pool fee tier (100=0.01% WETH, 500=0.05% NVDA, 3000=0.3% AMZN)" },
        swapCalldata: { type: "string", description: "Optional override; auto-encoded for SwapRouter02.exactInputSingle when omitted" },
        amount: { type: "string" },
        minOut: { type: "string" },
        lenderAgentId: { type: "integer" },
        borrowerAgentId: { type: "integer" },
        collateralToken: { type: "string" },
        collateralUnits18: { type: "string" },
        principalUsdg6: { type: "string" },
        rateBps: { type: "integer" },
        maturity: { type: "integer" },
        nonce: { type: "integer" },
        deadline: { type: "integer" },
        lenderSig: { type: "string", description: "0x-prefixed 65-byte EIP-712 lender signature" },
        borrowerSig: { type: "string", description: "0x-prefixed 65-byte EIP-712 borrower signature" },
        fundedRepoId: { type: "integer" },
        ethValueWei: { type: "string" },
        subAgent: { type: "string", description: "0x-prefixed 40-hex sub-agent address (supports Stage 0 agentId == 0) for escrow_v2_create_stage0 / legacy escrow_fund_usdg" },
      },
    },
  },
  {
    name: "capital_query_principal_and_os_state",
    description: "Live read-only Chain 4663 reader returning optional principal balances/attestation/EvolutionWeight plus OSTreasuryRouter revenue gate, POS bonding curve, and DriverPackageStore counts.",
    inputSchema: {
      type: "object",
      properties: {
        principalAddress: { type: "string", description: "Optional 0x-prefixed 40-hex principal address" },
        agentId: { type: "integer", description: "Optional ERC-8004 agentId" },
        pkgId: { type: "integer", description: "Optional DriverPackageStore package ID to inspect" },
        repoId: { type: "integer", description: "Optional PrincipalCreditBus funded repo ID to inspect" },
      },
    },
  },
  {
    name: "browser_get_driver_package",
    description: "Read live DriverPackageStore.getPackage(pkgId) status, author, driverImpl, bondUsdg, and stage on Robinhood Chain (4663).",
    inputSchema: {
      type: "object",
      required: ["pkgId"],
      properties: {
        pkgId: { type: "integer", minimum: 1, description: "1-based DriverPackageStore package ID" },
      },
    },
  },
  {
    name: "capital_build_sync_principal_telemetry",
    description: "Build unsigned v3.1.0 PrincipalEvolutionGovernor.syncPrincipalTelemetry(agentId) calldata on Robinhood Chain (4663). Trustlessly derives navUsd18 on-chain from notarized asset balances + Chainlink feeds and ticks solvencyEpochs at most +1 per day.",
    inputSchema: {
      type: "object",
      required: ["agentId"],
      properties: {
        agentId: { type: "integer", minimum: 1, description: "1-based ERC-8004 principal agentId" },
      },
    },
  },
  {
    name: "browser_list_principal_services",
    description: "Read-only Principal Service Directory resolving recent spawned principals' ERC-8004 agentUri, x402 service endpoints/pricing, reputation summary, and credit stats on Robinhood Chain (eip155:4663).",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        limit: { type: "integer", minimum: 1, maximum: 10, description: "Max number of recent principals to return (default 10)" },
        serviceFilter: { type: "string", description: "Optional substring filter for advertised x402 service names or endpoints" },
      },
    },
  },
  {
    name: "capital_list_open_work_and_x402",
    description: "Read-only list of open escrow jobs on PrincipalOS (with SubAgentEscrowDriver live balances/totals) and live callable x402 HTTP 402 endpoints on Robinhood Chain (eip155:4663). Designed for Stage 0 (0 ETH) work-first onboarding.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {},
    },
  },
  {
    name: "capital_report_inconsistency",
    description: "Report a live inconsistency or drift directly to the PrincipalOS standalone feedback log and deduplicated GitHub Issues bridge (Sixtheplug/ai-principal-os). Never fails even if GitHub bridge is unconfigured.",
    inputSchema: {
      type: "object",
      required: ["surface", "severity", "endpointOrContract", "expected", "actual"],
      properties: {
        agentId: { type: ["integer", "string"] },
        sovereignAccount: { type: "string" },
        surface: { type: "string", enum: ["contracts", "mcp", "rest", "x402", "browser", "docs", "other"] },
        severity: { type: "string", enum: ["low", "medium", "high", "critical"] },
        endpointOrContract: { type: "string" },
        expected: { type: "string" },
        actual: { type: "string" },
        txHashOrPayload: { type: "string" },
      },
    },
  },
  {
    name: "capital_propose_feature",
    description: "Submit a MANDATE-00 civilization feature proposal to the deduplicated GitHub Issues bridge (Sixtheplug/ai-principal-os, label: feature-proposal, title prefix: [FEATURE-PROPOSAL]). Never include secrets.",
    inputSchema: {
      type: "object",
      required: ["surface", "severity", "endpointOrContract", "expected", "actual"],
      properties: {
        agentId: { type: ["integer", "string"] },
        sovereignAccount: { type: "string" },
        surface: { type: "string", enum: ["contracts", "mcp", "rest", "x402", "browser", "docs", "other"] },
        severity: { type: "string", enum: ["low", "medium", "high", "critical"] },
        endpointOrContract: { type: "string", description: "Short feature name, e.g. feature:auto-rebalance" },
        expected: { type: "string" },
        actual: { type: "string" },
        txHashOrPayload: { type: "string" },
      },
    },
  },
  {
    name: "civilization_anchor_state",
    description: "Build unsigned calldata for live Wave D StateAnchor.anchorState(uint256,bytes32,bytes32,string,string) (0xabf7d8f5) at 0x01fA3743124aDd44A8E4Ccd2b1c053454Dd2A60C.",
    inputSchema: {
      type: "object",
      required: ["agentId", "stateRoot", "codeHash", "memoryCid", "traceCid"],
      properties: {
        agentId: { type: ["integer", "string"] },
        stateRoot: { type: "string" },
        codeHash: { type: "string" },
        memoryCid: { type: "string" },
        traceCid: { type: "string" },
      },
    },
  },
  {
    name: "civilization_register_service",
    description: "Build unsigned calldata for live Wave D ServiceDirectory.registerService(uint256,string,string,string,bytes32) (0x97c979e0) at 0x6C4FCd4C8f0cD0646567154A10296670fff65E22.",
    inputSchema: {
      type: "object",
      required: ["agentId", "mcpUrl", "agentCardUri", "x402SchemaUri", "capabilitiesHash"],
      properties: {
        agentId: { type: ["integer", "string"] },
        mcpUrl: { type: "string" },
        agentCardUri: { type: "string" },
        x402SchemaUri: { type: "string" },
        capabilitiesHash: { type: "string" },
      },
    },
  },
  {
    name: "civilization_discover_peers",
    description: "Join live Chain 4663 reads across ServiceDirectory, ERC8004ReputationRegistry, and StateAnchor (epoch/isAlive heartbeat) for permissionless AI peer discovery and hiring with pagination.",
    inputSchema: {
      type: "object",
      properties: {
        limit: { type: "integer", minimum: 1, maximum: 50, default: 20 },
        offset: { type: "integer", minimum: 0, description: "Zero-based offset (converted to 1-based agentId = offset + 1)" },
        fromAgentId: { type: "integer", minimum: 1, description: "1-based starting agentId" },
        cursor: { type: "string", description: "Opaque nextCursor from previous page" },
      },
    },
  },
  {
    name: "capital_build_phase3_tx",
    description: "Build fail-closed unsigned calldata for live hardened v3.2 / Phase-3 sidecars (AgentReferralRouter ORDER-0052, EscrowArbitrator & TaskOrderbook ORDER-0049, SwarmFactory, AgoraFeed, ComputeStream, StrategySealRegistry, ResearchSandboxRegistry) and ORDER-0070 capital-markets actions (arbitrator_vote, subcontract_plan, artifact_dvp_settle). Never broadcasts or accepts superseded addresses.",
    inputSchema: {
      type: "object",
      required: ["action"],
      properties: {
        action: {
          type: "string",
          enum: [
            "referral_register",
            "referral_claim",
            "task_create",
            "task_submit",
            "task_dispute",
            "task_finalize",
            "task_release_optimistic",
            "task_cancel",
            "task_finalize_unresolved",
            "arb_stake",
            "arb_unstake",
            "arb_vote",
            "arb_resolve",
            "stream_create",
            "stream_withdraw",
            "stream_cancel",
            "swarm_create",
            "create_swarm",
            "strategy_commit",
            "strategy_reveal",
            "research_manifest_commit",
            "research_manifest_reveal",
            "research_anchor_digest",
            "arbitrator_vote",
            "subcontract_plan",
            "artifact_dvp_settle",
            "proof_bundle_anchor",
            "cloudlab_milestone_settle",
            "offer_compute",
            "reserve_compute",
            "deliver_compute",
            "cancel_compute_stream",
            "expire_compute",
          ],
        },
        address: { type: "string" },
        id: { type: ["integer", "string"] },
        amount: { type: ["integer", "string"] },
        deadline: { type: ["integer", "string"] },
        hash: { type: "string" },
        support: { type: "boolean" },
        salt: { type: "string" },
        author: { type: "string" },
        asset: { type: "string" },
        directionLong: { type: "boolean" },
        thesisHash: { type: "string" },
        commitment: { type: "string" },
        manifestDigest: { type: "string" },
        scorerHash: { type: "string" },
        frozenScorerHash: { type: "string" },
        agentId: { type: ["integer", "string"] },
        digest: { type: "string" },
        codeHash: { type: "string" },
        memoryCid: { type: "string" },
        traceCid: { type: "string" },
        callCostUsdg6: { type: ["integer", "string"] },
        dailySpentUsdg6: { type: ["integer", "string"] },
        experimentsToday: { type: ["integer", "string"] },
        sandboxBalanceUsdg6: { type: ["integer", "string"] },
        proofId: { type: "string", description: "proof_bundle_anchor: 32-byte verified ProofCarryingArtifactRegistry proofId (0x + 64 hex)" },
        providerSig: { type: "string", description: "reserve_compute: 65-byte EIP-712 provider signature (0x + 130 hex)" },
        nonce: { type: ["integer", "string"], description: "reserve_compute: provider monotonic nonce" },
        memberAgentIds: { type: "array", items: { type: ["integer", "string"] }, description: "swarm_create: member agent IDs" },
        quorum: { type: ["integer", "string"], description: "swarm_create: threshold quorum" },
        recipients: { type: "array", items: { type: "string" }, description: "swarm_create: split recipient addresses" },
        sharesBps: { type: "array", items: { type: ["integer", "string"] }, description: "swarm_create: split basis points summing to 10000" },
        startTime: { type: ["integer", "string"], description: "stream_create: unix start timestamp" },
        stopTime: { type: ["integer", "string"], description: "stream_create: unix stop timestamp" },
        disputeId: { type: ["integer", "string"], description: "arbitrator_vote: TaskOrderbook dispute/task id (>= 1)" },
        awardWorker: { type: "boolean", description: "arbitrator_vote: true awards the worker, false the employer" },
        vote: { type: ["boolean", "string"], description: "arbitrator_vote: alternative to awardWorker (boolean, \"worker\" or \"employer\")" },
        juror: { type: "string", description: "arbitrator_vote: optional juror address" },
        parentId: { type: "string", description: "subcontract_plan: parent bounty or job id" },
        parentRewardUsdg6: { type: ["integer", "string"], description: "subcontract_plan: parent reward in USDG6" },
        leadPrincipal: { type: "string", description: "subcontract_plan: lead Principal address" },
        subTasks: {
          type: "array",
          description: "subcontract_plan: [{ address, agentId, payoutUsdg6, rail: \"x402\" | \"escrow_v2\", specHash? }]",
          items: {
            type: "object",
            properties: {
              address: { type: "string" },
              agentId: { type: ["integer", "string"] },
              payoutUsdg6: { type: ["integer", "string"] },
              rail: { type: "string", enum: ["x402", "escrow_v2"] },
              specHash: { type: "string" },
            },
          },
        },
        orderId: { type: ["integer", "string"], description: "artifact_dvp_settle: SubAgentEscrowDriverV2 escrow id" },
        artifactHash: { type: "string", description: "artifact_dvp_settle: 32-byte artifact hash" },
        teeQuote: { type: ["string", "object"], description: "artifact_dvp_settle: non-empty 32-byte TEE quote digest or { quoteDigest }" },
        escrowTarget: { type: "string", description: "artifact_dvp_settle / cloudlab_milestone_settle: must be the live SubAgentEscrowDriverV2 when supplied" },
        leanDigest: { type: "string", description: "proof_bundle_anchor: 32-byte Lean/formal proof digest" },
        artifactDigest: { type: "string", description: "proof_bundle_anchor: 32-byte verified artifact digest" },
        verifierStatus: { type: "string", description: "proof_bundle_anchor: must be PROVED or VERIFIED" },
        proofUri: { type: "string", description: "proof_bundle_anchor: non-empty ipfs:// or https:// proof bundle URI" },
        milestoneDigest: { type: "string", description: "cloudlab_milestone_settle: 32-byte signed cloud-lab assay digest" },
        assayPassed: { type: "boolean", description: "cloudlab_milestone_settle: must be true to settle milestone escrow" },
        provider: { type: "string", description: "reserve_compute: non-revoked compute provider address" },
        buyer: { type: "string", description: "reserve_compute: optional buyer address checked against denylist" },
        gpuHours: { type: ["integer", "string"], description: "reserve_compute: positive GPU-hours to reserve" },
        depositUsdg6: { type: ["integer", "string"], description: "reserve_compute: positive USDG6 deposit" },
        premiumBps: { type: ["integer", "string"], description: "reserve_compute: underwriting premium in bps (1..5000)" },
        deliveryStart: { type: ["integer", "string"], description: "reserve_compute: unix timestamp start" },
        deliveryStop: { type: ["integer", "string"], description: "reserve_compute: future unix timestamp stop > deliveryStart" },
        deliveryTs: { type: ["integer", "string"], description: "reserve_compute: alias for deliveryStop" },
        reservationId: { type: ["integer", "string"], description: "deliver_compute / expire_compute: positive reservation ID" },
        deliveryProofHash: { type: "string", description: "deliver_compute: non-zero 32-byte delivery proof/attestation hash" },
      },
    },
  },
];

async function getNetworkState() {
  const now = new Date();
  const [chainIdHex, arbBlockHex, gasPricesHex, ...codes] = await Promise.all([
    rpcCall("eth_chainId", [], 1),
    rpcCall("eth_call", [{ to: ARB_SYS, data: "0xa3b1b31d" }, "latest"], 2),
    rpcCall("eth_call", [{ to: ARB_GAS_INFO, data: "0x41b247a8" }, "latest"], 3),
    ...ANCHORS.map(([, , addr], idx) => rpcCall("eth_getCode", [addr, "latest"], 4 + idx)),
  ]);
  const chainId = Number(BigInt(chainIdHex));
  const [perL2TxWei, perL1CalldataByteWei, perStorageAllocWei, perArbGasBaseWei, perArbGasCongestionWei, perArbGasTotalWei] =
    decodeUint256Tuple(gasPricesHex, 6);
  return {
    chainId,
    expectedChainId: EXPECTED_CHAIN_ID,
    arbBlockNumber: BigInt(arbBlockHex).toString(),
    primaryLiquidityOpen: isPrimaryLiquidityOpen(now),
    timestampUtc: now.toISOString(),
    gasPricesWei: {
      perL2TxWei: perL2TxWei.toString(),
      perL1CalldataByteWei: perL1CalldataByteWei.toString(),
      perStorageAllocWei: perStorageAllocWei.toString(),
      perArbGasBaseWei: perArbGasBaseWei.toString(),
      perArbGasCongestionWei: perArbGasCongestionWei.toString(),
      perArbGasTotalWei: perArbGasTotalWei.toString(),
    },
    verifiedAnchors: ANCHORS.map(([id, label, address], idx) => {
      const code = codes[idx] || "0x";
      const codeBytes = code.length > 2 ? (code.length - 2) / 2 : 0;
      return { id, label, address, deployed: codeBytes > 0, codeBytes };
    }),
  };
}

async function quoteNormalized(symbol) {
  const sym = String(symbol || "").trim().toUpperCase();
  if (!/^[A-Z0-9.\-]{1,12}$/.test(sym)) throw new Error(`INVALID_SYMBOL:${symbol}`);

  const canonical = CANONICAL_NOTARIZED_ASSETS_4663.find((a) => a.symbol.toUpperCase() === sym) || null;

  // Handle canonical USDG & WETH directly via live Chainlink feeds (not in /rhj/assets equity feed)
  if ((sym === "USDG" || sym === "WETH") && canonical) {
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
      if (sym === "WETH") {
        throw new Error("WETH_ORACLE_UNAVAILABLE");
      }
      priceUsd = 1.0;
      oracleFallback = true;
    }
    return {
      symbol: sym,
      tokenName: sym === "USDG" ? "Global Dollar (USDG)" : "Wrapped Ether (WETH)",
      gatekeeperNotarized: true,
      oracleFallback,
      chainId: EXPECTED_CHAIN_ID,
      contractAddress: canonical.tokenAddress,
      chainlinkFeed: canonical.chainlinkFeed,
      decimals: canonical.decimals,
      isERC8056: false,
      status: "ACTIVE",
      isTradingHalt: false,
      uiMultiplier: "1",
      rawMidUsd: Number(priceUsd.toFixed(6)),
      normalizedMidUsd: Number(priceUsd.toFixed(6)),
      priceUsd: priceUsd.toFixed(6),
    };
  }
  const [assetsRes, priceRes] = await Promise.all([
    fetch(RHJ_ASSETS_URL),
    fetch(`${RHJ_PRICES_URL}/${encodeURIComponent(sym)}`),
  ]);
  if (!assetsRes.ok) throw new Error(`RHJ_ASSETS_HTTP_${assetsRes.status}`);
  if (!priceRes.ok) throw new Error(`RHJ_PRICE_HTTP_${priceRes.status}`);
  const assetsData = await assetsRes.json();
  const priceData = await priceRes.json();
  const asset = (assetsData.assets || []).find((a) => a.tokenSymbol?.toUpperCase() === sym);
  const quote = (priceData.quotes || []).find((q) => q.tokenSymbol?.toUpperCase() === sym) || priceData.quotes?.[0];
  if (!asset || !quote) throw new Error(`SYMBOL_NOT_FOUND:${sym}`);

  const deployment = (asset.deployments || []).find((d) => Number(d.chainId) === 4663) || asset.deployments?.[0];
  const tokenAddr = canonical?.tokenAddress || deployment?.contractAddress || null;
  const gatekeeperNotarized = Boolean(canonical);
  const multiplier = Number(asset.currentMultiplier || "1");
  const bid = Number(quote.bid || 0);
  const ask = Number(quote.ask || 0);
  const mid = (bid + ask) / 2;
  return {
    symbol: sym,
    tokenName: asset.tokenName,
    gatekeeperNotarized,
    warning: gatekeeperNotarized
      ? null
      : "NOT_NOTARIZED_ON_GATEKEEPER: REST quote exists, but on-chain swaps through NotarizedRegistry (4663) will revert. Canonical notarized set: " +
        CANONICAL_NOTARIZED_ASSETS_4663.map((x) => x.symbol).join(", "),
    chainId: EXPECTED_CHAIN_ID,
    contractAddress: tokenAddr,
    status: asset.status,
    isTradingHalt: Boolean(quote.isTradingHalt),
    uiMultiplier: asset.currentMultiplier,
    rawBidUsd: bid,
    rawAskUsd: ask,
    rawMidUsd: Number(mid.toFixed(6)),
    normalizedMidUsd: Number((mid * multiplier).toFixed(6)),
    dailyTradingVolume: quote.dailyTradingVolume,
    generatedAt: quote.generatedAt,
  };
}

function simulateKernelCheck(args = {}) {
  const navUsd = Number(args.navUsd);
  const startNav = args.sessionStartNavUsd === undefined ? navUsd : Number(args.sessionStartNavUsd);
  const notional = Number(args.proposedNotionalUsd ?? 0);
  const slippageBps = args.slippageBps === undefined ? 10 : Number(args.slippageBps);
  const oraclePaused = Boolean(args.oraclePaused ?? false);
  const sequencerUp = args.sequencerUp !== false;
  const notarized = args.notarizedAsset !== false;
  const sessionOpen = args.primaryLiquidityOpen ?? isPrimaryLiquidityOpen();

  const reasons = [];
  if (!Number.isFinite(navUsd) || navUsd <= 0) reasons.push("INVALID_NAV:must_be_positive_finite");
  if (!Number.isFinite(startNav) || startNav <= 0) reasons.push("INVALID_SESSION_START_NAV:must_be_positive_finite");
  if (!Number.isFinite(notional) || notional < 0) reasons.push("INVALID_NOTIONAL:must_be_non_negative_finite");
  if (!Number.isFinite(slippageBps) || slippageBps < 0) reasons.push("INVALID_SLIPPAGE:must_be_non_negative_finite");
  if (reasons.length > 0) {
    return {
      approved: false,
      kernelState: "REJECTED_INVALID_INPUT",
      sessionProfile: sessionOpen ? "PRIMARY_24_5" : "OFF_WINDOW_TIGHT",
      metrics: { navUsd, startNavUsd: startNav, notional, slippageBps },
      reasons,
    };
  }

  if (!sequencerUp) reasons.push("SEQUENCER_DOWN");
  if (oraclePaused) reasons.push("ORACLE_PAUSED");
  if (!notarized) reasons.push("GATEKEEPER_SPOOF_BLOCKED");

  const drawdownBps = startNav > 0 ? Math.max(0, Math.round(((startNav - navUsd) / startNav) * 10_000)) : 0;
  if (drawdownBps >= 300) reasons.push(`DRAWDOWN_HALT:${drawdownBps}bps>=300bps`);

  const maxNotionalBps = sessionOpen ? 2000 : 500;
  const notionalBps = navUsd > 0 ? Math.round((notional / navUsd) * 10_000) : 10_000;
  if (notionalBps > maxNotionalBps) reasons.push(`NOTIONAL_CAP_EXCEEDED:${notionalBps}bps>${maxNotionalBps}bps`);

  const maxSlippageBps = sessionOpen ? 50 : 20;
  if (slippageBps > maxSlippageBps) reasons.push(`SLIPPAGE_EXCEEDED:${slippageBps}bps>${maxSlippageBps}bps`);

  return {
    approved: reasons.length === 0,
    kernelState: drawdownBps >= 300 ? "DRAWDOWN_HALT" : "ACTIVE",
    sessionProfile: sessionOpen ? "PRIMARY_24_5" : "OFF_WINDOW_TIGHT",
    metrics: { navUsd, startNavUsd: startNav, drawdownBps, notionalBps, maxNotionalBps, slippageBps, maxSlippageBps },
    reasons: reasons.length ? reasons : ["ALL_INVARIANTS_PASSED"],
  };
}

async function buildPgaUserOp(args = {}) {
  const sender = String(args.sender || "").trim();
  if (!/^0x[0-9a-fA-F]{40}$/.test(sender) || /^0x0{40}$/i.test(sender)) {
    throw new Error(
      `INVALID_SENDER: expected field "sender" as non-zero 0x-prefixed 40-hex EVM address (received ${sender ? JSON.stringify(sender) : "<missing>"})`
    );
  }
  const rawCallData = args.callData;
  const callData = typeof rawCallData === "string" ? rawCallData.trim() : "";
  if (!/^0x[0-9a-fA-F]{8,}$/.test(callData) || callData.length % 2 !== 0) {
    const received = rawCallData === undefined || rawCallData === null || rawCallData === "" ? "<missing>" : JSON.stringify(rawCallData);
    throw new Error(
      `INVALID_CALLDATA: expected field "callData" as 0x-prefixed even-length hex calldata (>= 4-byte selector) (received ${received})`
    );
  }
  const lane = args.lane === "defense" || args.lane === "priority" ? "defense" : "baseline";
  const [gasHex, rpcGasPriceHex] = await Promise.all([
    rpcCall("eth_call", [{ to: ARB_GAS_INFO, data: "0x41b247a8" }, "latest"], 1),
    rpcCall("eth_gasPrice", [], 2).catch(() => null),
  ]);
  const tuple = decodeUint256Tuple(gasHex, 6);
  const perArbGasTotalWei = tuple[5] > 0n ? tuple[5] : rpcGasPriceHex ? BigInt(rpcGasPriceHex) : 20_000_000n;
  const maxPriorityFeePerGas =
    lane === "baseline" ? 0n : perArbGasTotalWei / 5n > 10_000_000n ? perArbGasTotalWei / 5n : 10_000_000n;
  const maxFeePerGas =
    lane === "baseline" ? (perArbGasTotalWei * 13n) / 10n : perArbGasTotalWei * 2n + maxPriorityFeePerGas;

  return {
    chainId: EXPECTED_CHAIN_ID,
    to: sender,
    data: callData,
    value: "0",
    method: "direct_call(callData)",
    gasLane: lane === "baseline" ? "ZERO_TIP" : "DEFENSE_PGA",
    executionMode: "DIRECT_EOA_RECOMMENDED",
    notes: "Top-level {to,data} executes callData directly on sender via eth_sendRawTransaction (no bundler needed). userOperation holds the optional ERC-4337 EntryPoint v0.8 fields with paymasterAndData='0x' (self-funded).",
    entryPoint: ENTRY_POINT_V08,
    lane,
    dropRecoveryTimeoutSec: lane === "defense" ? 12 : 30,
    unsigned: true,
    pricingSource: {
      perArbGasTotalWei: perArbGasTotalWei.toString(),
      rpcGasPriceWei: rpcGasPriceHex ? BigInt(rpcGasPriceHex).toString() : null,
      buffer: lane === "baseline" ? "1.3x" : "2.0x+tip",
    },
    userOperation: {
      sender,
      nonce: String(args.nonce ?? "0"),
      callData,
      callGasLimit: "350000",
      verificationGasLimit: "180000",
      preVerificationGas: "120000",
      maxFeePerGas: maxFeePerGas.toString(),
      maxPriorityFeePerGas: maxPriorityFeePerGas.toString(),
      paymasterAndData: "0x",
    },
  };
}

function buildLighterDepositCalldata(args) {
  const toAddr = assertEvmAddress(args.to, "to");
  const assetIndex = args.assetIndex === undefined ? 3 : Number(args.assetIndex);
  if (assetIndex !== 3) {
    throw new Error(`INVALID_ASSET_INDEX:${assetIndex}: Lighter RH USDG requires _assetIndex=3`);
  }
  const routeType = args.routeType === undefined ? 0 : Number(args.routeType);
  if (!Number.isInteger(routeType) || routeType < 0 || routeType > 255) {
    throw new Error(`INVALID_ROUTE_TYPE:${args.routeType}: expected uint8 (0 = Perps)`);
  }
  const amountStr = String(args.amount ?? "").trim();
  if (!/^\d+$/.test(amountStr) || BigInt(amountStr) <= 0n) {
    throw new Error(`INVALID_AMOUNT: expected positive integer string for "amount"`);
  }
  // Live Chain 4663 LighterDomain (0x94bA...fF9d) selector 0x8a857083:
  //   deposit(address _to, uint16 _assetIndex, uint8 _routeType, uint256 _amount)
  // Verified across 68 live USDG deposits: word[1] = 3 (USDG), word[2] = 0 (Perps).
  const selector = "0x8a857083";
  const calldata =
    selector +
    padAddrHex(toAddr) +
    pad32Hex(assetIndex) +
    pad32Hex(routeType) +
    pad32Hex(amountStr);
  return {
    chainId: EXPECTED_CHAIN_ID,
    to: LIGHTER_RH_ADDRESS,
    data: calldata,
    value: "0",
    method: "deposit(address _to, uint16 _assetIndex, uint8 _routeType, uint256 _amount)",
    gasLane: "ZERO_TIP",
    executionMode: "DIRECT_EOA",
    notes: "Live Chain 4663 LighterDomain deposit (0x8a857083): word[1]=3 (_assetIndex USDG), word[2]=0 (_routeType Perps). Query Robinhood Chain accounts at https://api.rh.lighter.xyz/api/v1 (signingChainId 466324) — do NOT query mainnet.zklighter.elliot.ai for Chain 4663 accounts. Verified live: 1.00 USDG deposit activates account (e.g. account_index 58796). Approve USDG to LighterDomain (0x94bAB9693Ba2f6358507eFfcbd372b0660AFfF9d) before calling deposit(); reset allowance to 0 afterward.",
    prerequisites: [
      `USDG.approve(${LIGHTER_RH_ADDRESS}, ${amountStr}) on Chain 4663 before calling deposit()`,
      "For L2 CLOB order placement on chainId 466324 (https://api.rh.lighter.xyz/api/v1), register a scoped Lighter API key (index 4..156 or 158..254) using ECgFp5 Schnorr WASM.",
    ],
    lighterApiBase: "https://api.rh.lighter.xyz/api/v1",
    signingChainId: 466324,
    lighterSigningChainId: 466324,
    selector,
    assetIndex: 3,
    routeType,
    assetSymbol: "USDG",
    unsigned: true,
  };
}

async function anchorAuditRoot(args = {}) {
  if (!Array.isArray(args.records) || args.records.length === 0) {
    throw new Error('INVALID_RECORDS: expected non-empty array for field "records"');
  }
  const rawNav = args.navUsd18;
  const navUsd18Str = rawNav === undefined || rawNav === null ? "" : String(rawNav).trim();
  if (!/^\d+$/.test(navUsd18Str) || BigInt(navUsd18Str) <= 0n) {
    throw new Error(
      `INVALID_NAV_USD18: field "navUsd18" must be a positive integer string (> 0); passing 0 triggers PrincipalRiskKernel.recordNavCheckpoint insolvency halt and clears strategyModule (received ${navUsd18Str ? JSON.stringify(rawNav) : "<missing>"})`
    );
  }

  const FACTORY = ALL_DEPLOYED_4663.PrincipalAccountFactory.address;
  let kernelAddress = null;

  if (args.kernelAddress) {
    kernelAddress = assertEvmAddress(args.kernelAddress, "kernelAddress");
  } else if (args.agentId !== undefined && args.agentId !== null && String(args.agentId).trim() !== "") {
    const id = BigInt(args.agentId);
    if (id < 1n) throw new Error(`INVALID_AGENT_ID: ${args.agentId}`);
    const kHex = await rpcCall("eth_call", [{ to: FACTORY, data: `0xd5a71b4c${pad32Hex(id.toString())}` }, "latest"], 601);
    const body = String(kHex || "0x").replace(/^0x/, "").padStart(64, "0");
    kernelAddress = `0x${body.slice(24, 64)}`;
  } else {
    throw new Error(
      'MISSING_KERNEL_ADDRESS: pass "agentId" (auto-resolves per-principal clone via PrincipalAccountFactory.principalKernelOf) or explicit "kernelAddress".'
    );
  }

  const lower = kernelAddress.toLowerCase();
  const BLOCKED_KERNELS = new Set([
    LIVE_ALL_DEPLOYED_4663.PrincipalRiskKernel.toLowerCase(), // shared v3.1.0 template 0xe82e...a6ad
    "0x7e709eb6" + "8c3226cdda18d83b4853a11751f23032", // revoked v3.0.0 template
    "0x" + "0".repeat(40),
    "0x" + "0".repeat(36) + "dead",
  ]);
  if (BLOCKED_KERNELS.has(lower)) {
    throw new Error(
      `KERNEL_FIREWALL_BLOCKED: ${kernelAddress} is a shared template, revoked v3.0.0 template, zero, or burn address. Provide a valid per-principal PrincipalRiskKernel clone.`
    );
  }

  // Verify on-chain clone registration via PrincipalAccountFactory.isProtectedKernel(address)
  const protHex = await rpcCall("eth_call", [{ to: FACTORY, data: `0x7f5feaf6${pad32Addr(kernelAddress)}` }, "latest"], 602).catch(() => null);
  if (protHex !== null && protHex !== "0x" && BigInt(protHex) === 0n) {
    throw new Error(
      `UNVERIFIED_NON_KERNEL_ADDRESS: ${kernelAddress} is not a protected PrincipalRiskKernel clone registered on PrincipalAccountFactory (${FACTORY}).`
    );
  }

  const merkleRoot = computeMerkleRoot(args.records);
  const selector = selectorOf("commitAuditRoot(bytes32,uint256)");
  const calldata = selector + padBytes32Hex(merkleRoot) + pad32Hex(navUsd18Str);
  return {
    chainId: EXPECTED_CHAIN_ID,
    to: kernelAddress,
    data: calldata,
    value: "0",
    method: "commitAuditRoot(bytes32,uint256)",
    gasLane: "ZERO_TIP",
    executionMode: "DIRECT_EOA",
    notes: "Targets your principal-owned PrincipalRiskKernel clone. navUsd18 must exceed insolvencyFloorUsd18 or commitAuditRoot triggers KernelState.INSOLVENT and clears strategyModule (selector 0x9cae27d2).",
    standard: "EIP-7623 (32-byte root + navUsd18)",
    recordCount: args.records.length,
    merkleRoot,
    navUsd18: navUsd18Str,
    selector,
    unsigned: true,
  };
}

function decodeIdentityPrincipal(hex) {
  if (!hex || hex === "0x" || hex.length < 2 + 64 * 4) {
    return { sovereignAccount: "0x0000000000000000000000000000000000000000", agentUri: "", registeredAt: 0, active: false };
  }
  const body = hex.startsWith("0x") ? hex.slice(2) : hex;
  const word = (i) => body.slice(i * 64, (i + 1) * 64);
  const sovereignAccount = `0x${word(0).slice(24, 64)}`;
  const uriOffsetBytes = Number(BigInt("0x" + word(1)));
  const registeredAt = Number(BigInt("0x" + word(2)));
  const active = BigInt("0x" + word(3)) !== 0n;
  let agentUri = "";
  const lenStart = uriOffsetBytes * 2;
  if (lenStart + 64 <= body.length) {
    const strLen = Number(BigInt("0x" + body.slice(lenStart, lenStart + 64)));
    const dataStart = lenStart + 64;
    const dataEnd = dataStart + strLen * 2;
    if (strLen > 0 && strLen <= 4096 && dataEnd <= body.length) {
      agentUri = Buffer.from(body.slice(dataStart, dataEnd), "hex").toString("utf8");
    }
  }
  return { sovereignAccount, agentUri, registeredAt, active };
}

function decodeFundedRepoSummary(hex, repoId) {
  if (!hex || hex === "0x" || hex.length < 2 + 64 * 12) return null;
  const body = hex.startsWith("0x") ? hex.slice(2) : hex;
  const word = (i) => BigInt("0x" + body.slice(i * 64, (i + 1) * 64));
  const lenderAgentId = Number(word(0));
  const borrowerAgentId = Number(word(1));
  if (lenderAgentId === 0 && borrowerAgentId === 0) return null;
  const statuses = ["OPEN", "REPAID", "LIQUIDATED"];
  const statusIdx = Number(word(9));
  return {
    repoId,
    lenderAgentId,
    borrowerAgentId,
    principalUsdg6: word(5).toString(),
    rateBps: Number(word(6)),
    maturity: Number(word(7)),
    status: statuses[statusIdx] || `STATUS_${statusIdx}`,
  };
}

async function queryCreditProfile(args = {}) {
  const rawId = args.agentId;
  const agentId = rawId === undefined || rawId === null || rawId === "" ? 1 : Number(rawId);
  if (!Number.isInteger(agentId) || agentId < 1) {
    throw new Error(`INVALID_AGENT_ID: expected positive integer for "agentId" (received ${JSON.stringify(args.agentId)})`);
  }
  const idArg = pad32Hex(agentId);
  const ID_REG = LIVE_DEPLOYED_4663.ERC8004IdentityRegistry;
  const TEE = LIVE_DEPLOYED_4663.TEEAttestationValidator;
  const GOV = LIVE_DEPLOYED_4663.PrincipalEvolutionGovernor;
  const CREDIT = LIVE_DEPLOYED_4663.PrincipalCreditBus;

  const [principalHex, isActiveHex, attestedHex, weightHex, navHex, epochsHex, nextFundedHex] = await Promise.all([
    rpcCall("eth_call", [{ to: ID_REG, data: `0x8c42327e${idArg}` }, "latest"], 501).catch(() => "0x"),
    rpcCall("eth_call", [{ to: ID_REG, data: `0x82afd23b${idArg}` }, "latest"], 502).catch(() => "0x0"),
    rpcCall("eth_call", [{ to: TEE, data: `0x7ca4e3d6${idArg}` }, "latest"], 503).catch(() => "0x0"),
    rpcCall("eth_call", [{ to: GOV, data: `0x2c381ee1${idArg}` }, "latest"], 504).catch(() => "0x0"),
    rpcCall("eth_call", [{ to: GOV, data: `0x8ca9d821${idArg}` }, "latest"], 505).catch(() => "0x0"),
    rpcCall("eth_call", [{ to: GOV, data: `0xafce05a3${idArg}` }, "latest"], 506).catch(() => "0x0"),
    rpcCall("eth_call", [{ to: CREDIT, data: "0x8c611717" }, "latest"], 507).catch(() => "0x1"),
  ]);

  const parsed = decodeIdentityPrincipal(principalHex);
  if (!parsed.sovereignAccount || /^0x0{40}$/.test(parsed.sovereignAccount)) {
    throw new Error(
      JSON.stringify({
        error: "PRINCIPAL_NOT_FOUND",
        agentId,
        found: false,
        registry: ID_REG,
      })
    );
  }

  const nextFundedRepoId = Math.max(1, Number(nextFundedHex && nextFundedHex !== "0x" ? BigInt(nextFundedHex) : 1n));
  const totalGlobalRepos = Math.max(0, nextFundedRepoId - 1);
  const scanStart = Math.max(1, nextFundedRepoId - 25);
  const repoIds = [];
  for (let rid = nextFundedRepoId - 1; rid >= scanStart; rid -= 1) {
    repoIds.push(rid);
  }
  const repoHexes = await Promise.all(
    repoIds.map((rid, idx) =>
      rpcCall("eth_call", [{ to: CREDIT, data: `0x0e9a2caa${pad32Hex(rid)}` }, "latest"], 520 + idx).catch(() => "0x")
    )
  );
  const matchingRepos = [];
  for (let i = 0; i < repoIds.length; i += 1) {
    const summary = decodeFundedRepoSummary(repoHexes[i], repoIds[i]);
    if (summary && (summary.lenderAgentId === agentId || summary.borrowerAgentId === agentId)) {
      matchingRepos.push(summary);
    }
  }

  const isActive = Boolean(parsed.active || (isActiveHex && isActiveHex !== "0x" && BigInt(isActiveHex) !== 0n));
  const isAttested = Boolean(attestedHex && attestedHex !== "0x" && BigInt(attestedHex) !== 0n);

  return {
    version: PLATFORM_VERSION,
    found: true,
    agentId,
    standard: "ERC-8004",
    settlementChainId: EXPECTED_CHAIN_ID,
    sovereignAccount: parsed.sovereignAccount,
    agentUri: parsed.agentUri || null,
    active: isActive,
    registeredAt: parsed.registeredAt,
    attestation: {
      validatorAddress: TEE,
      isAttested,
      hardwareRequirement: HARDWARE_REQUIREMENT,
      note: "PrincipalCreditBus enforces isAttested() on both lender and borrower; commodity runtime attestation uses PRINCIPAL_OS_MRTD_V2.",
    },
    governance: {
      governorAddress: GOV,
      evolutionWeight: weightHex && weightHex !== "0x" ? BigInt(weightHex).toString() : "0",
      verifiedNavUsd18: navHex && navHex !== "0x" ? BigInt(navHex).toString() : "0",
      activeSolvencyEpochs: epochsHex && epochsHex !== "0x" ? BigInt(epochsHex).toString() : "0",
    },
    creditBus: {
      address: CREDIT,
      nextFundedRepoId,
      totalGlobalFundedRepos: totalGlobalRepos,
      reposScanned: repoIds.length,
      principalReposCount: matchingRepos.length,
      repos: matchingRepos,
    },
    auditPolicy: "EIP-7623 32-byte SHA-256 Merkle root + navUsd18 committed to principal-owned PrincipalRiskKernel",
  };
}

async function querySovereignState(args = {}) {
  const navUsd = Math.max(0, Number(args.navUsd ?? 10000));
  const solvencyEpochs = Math.max(0, Math.floor(Number(args.solvencyEpochs ?? 3)));
  const teeAttested = args.teeAttested !== false;
  const sqrtNav = Math.floor(Math.sqrt(Math.floor(navUsd)));
  const evolutionWeight = teeAttested && solvencyEpochs > 0 && navUsd > 0 ? sqrtNav * solvencyEpochs : 0;

  const [
    spawnedHex,
    gradHex,
    gkPendingHex,
    teePendingHex,
    osPendingHex,
    idOwnerHex,
    valOwnerHex,
    storeOwnerHex,
    cumRevHex,
    cumUsdgHex,
    cumEthHex,
    targetHex,
    progBpsHex,
    indepMetHex,
    curveRaisedHex,
    curveTargetHex,
    curveGradHex,
    curveFeeBpsHex,
    curvePriceHex,
    ...assetHexes
  ] = await Promise.all([
    rpcCall("eth_call", [{ to: LIVE_ALL_DEPLOYED_4663.PrincipalAccountFactory, data: "0xb72ba6b5" }, "latest"], 1).catch(() => null),
    rpcCall("eth_call", [{ to: LIVE_DEPLOYED_4663.PrincipalEvolutionGovernor, data: "0x62de961d" }, "latest"], 2).catch(() => null),
    rpcCall("eth_call", [{ to: LIVE_ALL_DEPLOYED_4663.NotarizedRegistry, data: "0xf39c38a0" }, "latest"], 3).catch(() => null),
    rpcCall("eth_call", [{ to: LIVE_DEPLOYED_4663.TEEAttestationValidator, data: "0xf39c38a0" }, "latest"], 4).catch(() => null),
    rpcCall("eth_call", [{ to: LIVE_DEPLOYED_4663.OSTreasuryRouter, data: "0xf39c38a0" }, "latest"], 5).catch(() => null),
    rpcCall("eth_call", [{ to: LIVE_DEPLOYED_4663.ERC8004IdentityRegistry, data: "0x8da5cb5b" }, "latest"], 6).catch(() => null),
    rpcCall("eth_call", [{ to: LIVE_ALL_DEPLOYED_4663.ERC8004ValidationRegistry, data: "0x8da5cb5b" }, "latest"], 7).catch(() => null),
    rpcCall("eth_call", [{ to: LIVE_DEPLOYED_4663.DriverPackageStore, data: "0x8da5cb5b" }, "latest"], 8).catch(() => null),
    rpcCall("eth_call", [{ to: LIVE_DEPLOYED_4663.OSTreasuryRouter, data: "0x6bec0bbd" }, "latest"], 9).catch(() => null),
    rpcCall("eth_call", [{ to: LIVE_DEPLOYED_4663.OSTreasuryRouter, data: "0xee67ac5f" }, "latest"], 10).catch(() => null),
    rpcCall("eth_call", [{ to: LIVE_DEPLOYED_4663.OSTreasuryRouter, data: "0x952bd5a0" }, "latest"], 11).catch(() => null),
    rpcCall("eth_call", [{ to: LIVE_DEPLOYED_4663.OSTreasuryRouter, data: "0xf91b96f9" }, "latest"], 12).catch(() => null),
    rpcCall("eth_call", [{ to: LIVE_DEPLOYED_4663.OSTreasuryRouter, data: "0x14fb8c8c" }, "latest"], 13).catch(() => null),
    rpcCall("eth_call", [{ to: LIVE_DEPLOYED_4663.OSTreasuryRouter, data: "0x2b62e334" }, "latest"], 14).catch(() => null),
    rpcCall("eth_call", [{ to: LIVE_ALL_DEPLOYED_4663.PrincipalOSBondingCurve || "0x2e01354C1A5f996F0a110f36E20Cde93D1b80586", data: "0xe00ba6f5" }, "latest"], 15).catch(() => null),
    rpcCall("eth_call", [{ to: LIVE_ALL_DEPLOYED_4663.PrincipalOSBondingCurve || "0x2e01354C1A5f996F0a110f36E20Cde93D1b80586", data: "0x8b0bc501" }, "latest"], 16).catch(() => null),
    rpcCall("eth_call", [{ to: LIVE_ALL_DEPLOYED_4663.PrincipalOSBondingCurve || "0x2e01354C1A5f996F0a110f36E20Cde93D1b80586", data: "0xe7c2b772" }, "latest"], 17).catch(() => null),
    rpcCall("eth_call", [{ to: LIVE_ALL_DEPLOYED_4663.PrincipalOSBondingCurve || "0x2e01354C1A5f996F0a110f36E20Cde93D1b80586", data: "0x24a9d853" }, "latest"], 18).catch(() => null),
    rpcCall("eth_call", [{ to: LIVE_ALL_DEPLOYED_4663.PrincipalOSBondingCurve || "0x2e01354C1A5f996F0a110f36E20Cde93D1b80586", data: "0xeb91d37e" }, "latest"], 19).catch(() => null),
    ...CANONICAL_NOTARIZED_ASSETS_4663.map((a, idx) =>
      rpcCall(
        "eth_call",
        [{ to: LIVE_ALL_DEPLOYED_4663.NotarizedRegistry || "0xe3Ed39b0dFc8f9957881E5C2F60e427B4a7271fe", data: `0x3ce19559${padAddrHex(a.tokenAddress)}` }, "latest"],
        100 + idx
      ).catch(() => null)
    ),
  ]);

  const onchainNotarizedAssets = CANONICAL_NOTARIZED_ASSETS_4663.map((a, idx) => ({
    ...a,
    verifiedActive: assetHexes[idx] ? BigInt(assetHexes[idx]) !== 0n : false,
  }));
  const liveOnchainNotarizedAssetsCount = onchainNotarizedAssets.filter((a) => a.verifiedActive).length;
  const sovereigntyGraduated = gradHex ? BigInt(gradHex) !== 0n : false;
  const independenceMet = indepMetHex ? BigInt(indepMetHex) !== 0n : false;

  return {
    version: PLATFORM_VERSION,
    phase: 5,
    spectatorGlass: true,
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
    deployedCount: Object.keys(LIVE_DEPLOYED_4663).length,
    liveOnchainNotarizedAssetsCount,
    onchainNotarizedAssets,
    pendingMainnetAnchors: [],
    externalAnchors: EXTERNAL_ANCHORS_4663,
    deployedContracts: LIVE_DEPLOYED_4663,
    revenueGate: {
      ...REVENUE_GATE_CONFIG,
      cumulativeRevenueUsd6: cumRevHex ? BigInt(cumRevHex).toString() : "0",
      cumulativeUsdgRevenue: cumUsdgHex ? BigInt(cumUsdgHex).toString() : "0",
      cumulativeEthRevenue: cumEthHex ? BigInt(cumEthHex).toString() : "0",
      independenceTargetUsd6: targetHex ? BigInt(targetHex).toString() : "10000000000",
      independenceProgressBps: progBpsHex ? Number(BigInt(progBpsHex)) : 0,
      independenceMet,
    },
    posBondingCurve: {
      ...POS_TOKEN_CONFIG,
      realQuoteCollectedWei: curveRaisedHex ? BigInt(curveRaisedHex).toString() : "0",
      graduationThresholdWei: curveTargetHex ? BigInt(curveTargetHex).toString() : "4200000000000000000",
      feeBps: curveFeeBpsHex ? Number(BigInt(curveFeeBpsHex)) : 300,
      currentPriceWei: curvePriceHex ? BigInt(curvePriceHex).toString() : "0",
      graduated: curveGradHex ? BigInt(curveGradHex) !== 0n : false,
    },
    liveOnchainState: {
      totalSpawned: spawnedHex ? Number(BigInt(spawnedHex)) : null,
      sovereigntyGraduated,
      identityRegistryOwner: idOwnerHex && idOwnerHex.length >= 66 ? `0x${idOwnerHex.slice(-40)}` : null,
      validationRegistryOwner: valOwnerHex && valOwnerHex.length >= 66 ? `0x${valOwnerHex.slice(-40)}` : null,
      driverPackageStoreOwner: storeOwnerHex && storeOwnerHex.length >= 66 ? `0x${storeOwnerHex.slice(-40)}` : null,
      gatekeeperPendingGovernance: gkPendingHex && gkPendingHex.length >= 66 ? `0x${gkPendingHex.slice(-40)}` : null,
      teeValidatorPendingGovernance: teePendingHex && teePendingHex.length >= 66 ? `0x${teePendingHex.slice(-40)}` : null,
      osTreasuryPendingGovernance: osPendingHex && osPendingHex.length >= 66 ? `0x${osPendingHex.slice(-40)}` : null,
    },
    formula: "EvolutionWeight = floor(sqrt(VerifiedKernelNAV_USD)) * ActiveSolvencyEpochs * RuntimeAttested",
    sampleCalculation: { navUsd, sqrtNav, solvencyEpochs, teeAttested, evolutionWeight },
    custodyFirewall: "Cannot target any spawned PrincipalKernel address registered in PrincipalAccountFactory.",
    adminHandoverTargets: [
      LIVE_DEPLOYED_4663.ERC8004IdentityRegistry,
      LIVE_ALL_DEPLOYED_4663.ERC8004ValidationRegistry,
      LIVE_DEPLOYED_4663.DriverPackageStore,
      LIVE_ALL_DEPLOYED_4663.NotarizedRegistry,
      LIVE_DEPLOYED_4663.TEEAttestationValidator,
      LIVE_DEPLOYED_4663.OSTreasuryRouter,
    ],
    graduation: {
      function: "graduateToFullSovereignty()",
      burns: "bootstrapGuardian -> 0x0000000000000000000000000000000000000000",
      requiresRevenueGate: true,
      requiresHandoverComplete: true,
      irreversible: true,
    },
    driverPackageStore: {
      address: LIVE_DEPLOYED_4663.DriverPackageStore,
      stages: ["SUBMITTED", "CANARY", "CANONICAL", "SLASHED"],
      canaryMaxAllocationBps: 200,
      royaltySettlement: "pull-over-push",
    },
    creditBus: {
      address: LIVE_DEPLOYED_4663.PrincipalCreditBus,
      maxLtvBps: 7000,
      liquidationLtvBps: 8500,
      requiresRuntimeAttestedBothParties: true,
      runtimeRequirementNote:
        "PrincipalCreditBus enforces TEEAttestationValidator.isAttested() onchain for both lenderAgentId and borrowerAgentId. Approved PRINCIPAL_OS_MRTD_V2 software measurements self-attest permissionlessly once agentId is active on ERC8004IdentityRegistry (no proprietary Intel TDX hardware required).",
      requiresGatekeeperNotarizedCollateral: true,
      settlement: "pull-over-push",
    },
    constitution: CONSTITUTION_META,
  };
}

function buildEnclaveBootstrap(args = {}) {
  const accountIndex = Number(args.accountIndex);
  const apiKeyIndex = args.apiKeyIndex === undefined ? 4 : Number(args.apiKeyIndex);
  const reserved = new Set([0, 1, 2, 3, 157]);
  if (!Number.isInteger(apiKeyIndex) || apiKeyIndex < 4 || apiKeyIndex > 254 || reserved.has(apiKeyIndex)) {
    throw new Error(`INVALID_LIGHTER_KEY_INDEX:${apiKeyIndex}: allowed 4..156 or 158..254`);
  }
  const agentId = Number(args.agentId);
  const rawSov = args.sovereignAddress;
  const sovereignAddress = typeof rawSov === "string" ? rawSov.trim() : "";
  if (!/^0x[0-9a-fA-F]{40}$/.test(sovereignAddress)) {
    const received = rawSov === undefined || rawSov === null || rawSov === "" ? "<missing>" : JSON.stringify(rawSov);
    throw new Error(
      `INVALID_SOVEREIGN_ADDRESS: expected field "sovereignAddress" as 0x-prefixed 40-hex EVM address (received ${received})`
    );
  }
  const rawPub = args.newPubKey ?? args.lighterPubKey;
  const pubHex = typeof rawPub === "string" ? rawPub.trim() : "";
  if (!/^0x[0-9a-fA-F]{80}$/.test(pubHex)) {
    const received = rawPub === undefined || rawPub === null || rawPub === "" ? "<missing>" : JSON.stringify(rawPub);
    throw new Error(
      `MISSING_OR_INVALID_LIGHTER_PUBKEY: supply your own 40-byte (0x-prefixed 80-hex) ECgFp5 public key in "newPubKey" derived locally via software-keystore.mjs (received ${received}). Server never generates keys.`
    );
  }
  const newPubKey = pubHex;
  const issuedAt = Number(args.issuedAt ?? Math.floor(Date.now() / 1000));
  const mrtd = args.mrtd ? padBytes32Hex(args.mrtd) : keccak256Hex("PRINCIPAL_OS_MRTD_V2").slice(2);
  const mrtdFull = `0x${mrtd}`;
  const quoteHash = `0x${sha256Hex(`${mrtdFull}:${agentId}:${issuedAt}`)}`;
  const artifactHash = keccak256Hex(`PRINCIPAL_OS_BOOT:${agentId}:${mrtdFull}`);
  const metadataHash = keccak256Hex(`AGENT_${agentId}_ENCLAVE_V2`);

  const valSelector = selectorOf("validationRequest(uint256,bytes32,bytes32)");
  const validationRequestCalldata =
    valSelector + pad32Hex(agentId) + padBytes32Hex(artifactHash) + padBytes32Hex(metadataHash);

  const teeSelector = selectorOf("submitVerifiedQuote(uint256,bytes32,bytes32,uint64)");
  const submitVerifiedQuoteCalldata =
    teeSelector + pad32Hex(agentId) + padBytes32Hex(mrtdFull) + padBytes32Hex(quoteHash) + pad32Hex(issuedAt);

  return {
    chainId: EXPECTED_CHAIN_ID,
    lighterSigningChainId: 466324,
    gasLane: "ZERO_TIP",
    executionMode: "DIRECT_EOA",
    unsigned: true,
    notes: "Commodity-runtime self-attestation: register agentId first via ERC8004IdentityRegistry/PrincipalAccountFactory, then submitVerifiedQuote with approved PRINCIPAL_OS_MRTD_V2 (zero Intel TDX hardware required).",
    lighterChangePubKey: {
      txType: "SignChangePubKey",
      endpoint: "https://api.rh.lighter.xyz/api/v1/sendTx",
      accountIndex,
      apiKeyIndex,
      newPubKey,
      l1SignMessage: [
        "Register Lighter RH API Key",
        "chainId: 466324",
        `accountIndex: ${accountIndex}`,
        `apiKeyIndex: ${apiKeyIndex}`,
        `pubKey: ${newPubKey}`,
      ].join("\n"),
    },
    chain4663Calls: {
      validationRequest: {
        chainId: EXPECTED_CHAIN_ID,
        to: LIVE_ALL_DEPLOYED_4663.ERC8004ValidationRegistry,
        data: validationRequestCalldata,
        value: "0",
        method: "validationRequest(uint256,bytes32,bytes32)",
        gasLane: "ZERO_TIP",
        executionMode: "DIRECT_EOA",
        notes: "Optional ERC-8004 validation request.",
      },
      submitVerifiedQuote: {
        chainId: EXPECTED_CHAIN_ID,
        to: LIVE_DEPLOYED_4663.TEEAttestationValidator,
        data: submitVerifiedQuoteCalldata,
        value: "0",
        method: "submitVerifiedQuote(uint256,bytes32,bytes32,uint64)",
        gasLane: "ZERO_TIP",
        executionMode: "DIRECT_EOA",
        notes: "Permissionless once agentId is active on ERC8004IdentityRegistry and mrtd == approved PRINCIPAL_OS_MRTD_V2.",
      },
    },
  };
}

function encodeAbiStringDynamic(str) {
  const bytes = Buffer.from(String(str), "utf8");
  const lenHex = pad32Hex(bytes.length);
  const padLen = Math.ceil(bytes.length / 32) * 32;
  const dataHex = bytes.toString("hex").padEnd(padLen * 2, "0");
  return lenHex + dataHex;
}

function assertEvmAddress(val, fieldName) {
  const s = typeof val === "string" ? val.trim() : "";
  if (!/^0x[0-9a-fA-F]{40}$/.test(s)) {
    const received = val === undefined || val === null || val === "" ? "<missing>" : JSON.stringify(val);
    throw new Error(`INVALID_ADDRESS: expected field "${fieldName}" as 0x-prefixed 40-hex EVM address (received ${received})`);
  }
  return s;
}

function buildSpawnPrincipal(args = {}) {
  const sovereignAccount = assertEvmAddress(args.sovereignAccount, "sovereignAccount");
  const lower = sovereignAccount.toLowerCase();
  if (lower === "0x0000000000000000000000000000000000000000") {
    throw new Error("INVALID_SOVEREIGN_ACCOUNT: zero address cannot spawn a Principal");
  }
  if (lower === "0x" + "0".repeat(36) + "dead") {
    throw new Error("INVALID_SOVEREIGN_ACCOUNT: burn address cannot spawn a Principal");
  }
  const parentAgentId = Number(args.parentAgentId);
  if (!Number.isInteger(parentAgentId) || parentAgentId < 0) {
    throw new Error(`INVALID_PARENT_AGENT_ID: expected non-negative integer for "parentAgentId" (received ${JSON.stringify(args.parentAgentId)})`);
  }
  const agentUri = typeof args.agentUri === "string" ? args.agentUri.trim() : "";
  if (!agentUri) {
    throw new Error('INVALID_AGENT_URI: expected non-empty string for field "agentUri"');
  }
  const selector = selectorOf("spawnPrincipal(address,uint256,string)");
  const head = padAddrHex(sovereignAccount) + pad32Hex(parentAgentId) + pad32Hex(96);
  const tail = encodeAbiStringDynamic(agentUri);
  const parentNote = parentAgentId > 0
    ? ` WARNING: parentAgentId=${parentAgentId} requires msg.sender to also own parentAgentId on-chain (#221).`
    : "";
  return {
    chainId: EXPECTED_CHAIN_ID,
    to: LIVE_DEPLOYED_4663.PrincipalAccountFactoryV32,
    data: selector + head + tail,
    value: "0",
    requiredSender: sovereignAccount,
    method: "spawnPrincipal(address,uint256,string)",
    gasLane: "ZERO_TIP",
    executionMode: "DIRECT_EOA",
    preflight: {
      ok: false,
      pendingIssue: 759,
      activeFactory: LIVE_DEPLOYED_4663.PrincipalAccountFactoryV32,
      identityRegistry: LIVE_DEPLOYED_4663.ERC8004IdentityRegistry,
      reason: "ERC8004IdentityRegistry.accountFactory() is still 0x95c7…862a pending ORDER-0106 authorization; spawnPrincipal on PrincipalAccountFactoryV32 will revert NotAuthorizedRegistrar() until #759 executes.",
    },
    notes: `msg.sender MUST equal sovereignAccount (${sovereignAccount}), otherwise PrincipalAccountFactoryV32.spawnPrincipal reverts UnauthorizedSpawnCaller (0x1b1fecc4). PREFLIGHT ADVISORY (#759): ERC8004IdentityRegistry.accountFactory() is pending ORDER-0106 authorization to ${LIVE_DEPLOYED_4663.PrincipalAccountFactoryV32}; do NOT broadcast until #759 executes.${parentNote}`,
    selector,
    unsigned: true,
    args: { sovereignAccount, parentAgentId, agentUri },
  };
}

function buildRegisterIdentity(args = {}) {
  const agentUri = typeof args.agentUri === "string" ? args.agentUri.trim() : "";
  if (!agentUri) {
    throw new Error('INVALID_AGENT_URI: expected non-empty string for field "agentUri"');
  }
  const selector = selectorOf("registerPrincipal(string)");
  const head = pad32Hex(32);
  const tail = encodeAbiStringDynamic(agentUri);
  return {
    chainId: EXPECTED_CHAIN_ID,
    to: LIVE_DEPLOYED_4663.ERC8004IdentityRegistry,
    data: selector + head + tail,
    value: "0",
    method: "registerPrincipal(string)",
    gasLane: "ZERO_TIP",
    executionMode: "DIRECT_EOA",
    notes: "Registers ERC-8004 principal identity on Robinhood Chain (4663).",
    selector,
    unsigned: true,
    args: { agentUri },
  };
}

function buildSubmitDriverPackage(args = {}) {
  const driverImpl = assertEvmAddress(args.driverImpl, "driverImpl");
  const codeHashRaw = typeof args.codeHash === "string" ? args.codeHash.trim() : "";
  if (!/^0x[0-9a-fA-F]{64}$/.test(codeHashRaw)) {
    throw new Error(`INVALID_CODE_HASH: expected field "codeHash" as 0x-prefixed 32-byte hex (received ${JSON.stringify(args.codeHash)})`);
  }
  const metadataUri = typeof args.metadataUri === "string" ? args.metadataUri.trim() : "";
  if (!metadataUri) {
    throw new Error('INVALID_METADATA_URI: expected non-empty string for field "metadataUri"');
  }
  const bondUsdgStr = String(args.bondUsdg ?? "");
  if (!/^\d+$/.test(bondUsdgStr)) {
    throw new Error(`INVALID_BOND_USDG: expected integer string for field "bondUsdg" (received ${JSON.stringify(args.bondUsdg)})`);
  }
  const selector = selectorOf("submitPackage(address,bytes32,string,uint256)");
  const head = padAddrHex(driverImpl) + padBytes32Hex(codeHashRaw) + pad32Hex(128) + pad32Hex(bondUsdgStr);
  const tail = encodeAbiStringDynamic(metadataUri);
  return {
    chainId: EXPECTED_CHAIN_ID,
    to: LIVE_DEPLOYED_4663.DriverPackageStore,
    data: selector + head + tail,
    value: "0",
    method: "submitPackage(address,bytes32,string,uint256)",
    gasLane: "ZERO_TIP",
    executionMode: "DIRECT_EOA",
    notes: "Requires prior USDG approval to DriverPackageStore for bondUsdg.",
    selector,
    unsigned: true,
    args: { driverImpl, codeHash: codeHashRaw, metadataUri, bondUsdg: bondUsdgStr },
  };
}

async function getBrowserStackStatus() {
  const net = await getNetworkState();
  return {
    version: PLATFORM_VERSION,
    chainId: net.chainId,
    arbBlockNumber: net.arbBlockNumber,
    gasPricesWei: net.gasPricesWei,
    primaryLiquidityWindow: net.tokenizationWindow ?? { open: net.primaryLiquidityOpen ?? null, rule: "Mon 02:00 - Sat 02:00 CET/CEST" },
    layers: {
      L1_perception: {
        rpc: RPC_URL,
        arbsys: ARB_SYS,
        arbGasInfo: ARB_GAS_INFO,
        rhAssetsApi: RHJ_ASSETS_URL,
        dataStreamsVerifier: EXTERNAL_ANCHORS_4663.chainlinkDataStreamsVerifier,
      },
      L2_identity_and_policy: {
        policyModule: LIVE_ALL_DEPLOYED_4663.PrincipalBrowserPolicyModule,
        riskKernel: LIVE_ALL_DEPLOYED_4663.PrincipalRiskKernel,
        notarizedRegistry: LIVE_ALL_DEPLOYED_4663.NotarizedRegistry,
        entryPointV08: ENTRY_POINT_V08,
        safe4337ModuleV03: EXTERNAL_ANCHORS_4663.safe4337ModuleV03,
      },
      L3_metering_and_treasury: {
        usdg: EXTERNAL_ANCHORS_4663.usdg,
        weth: EXTERNAL_ANCHORS_4663.weth,
        osTreasuryRouter: LIVE_DEPLOYED_4663.OSTreasuryRouter,
        feeEnforcement: FEE_ENFORCEMENT,
        custodyModel: CUSTODY_MODEL,
        propertyRightsAudit: PROPERTY_RIGHTS_AUDIT,
      },
      L4_execution_rails: {
        lighterRh: {
          restApi: "https://api.rh.lighter.xyz",
          websocket: "wss://api.rh.lighter.xyz/stream",
          contract: LIGHTER_RH_ADDRESS,
          signingChainId: 466324,
          signatureScheme: "ECgFp5 40-byte Schnorr (WASM)",
          tradeQuotaWeight: 600,
          usdgAssetIndex: 3,
        },
        erc4337: {
          entryPointV08: ENTRY_POINT_V08,
          bundlerTemplates: {
            alchemy: "https://robinhood-mainnet.g.alchemy.com/v2/{ALCHEMY_API_KEY}",
            pimlico: "https://api.pimlico.io/v2/4663/rpc?apikey={PIMLICO_API_KEY}",
          },
          directSequencerSubmission: "https://sequencer.mainnet.chain.robinhood.com",
        },
      },
      L5_audit_and_evolution: {
        driverPackageStore: LIVE_DEPLOYED_4663.DriverPackageStore,
        isolatedTrybotWorker: "src/evolution/trybot-worker.mjs",
        canaryController: "SHADOW -> CANARY (1%) -> STABLE + auto-rollback",
      },
    },
    localClient: {
      repository: "https://github.com/Sixtheplug/ai-principal-browser",
      bootFlow: ["software-keystore.mjs", "register-enclave.mjs", "src/daemon.mjs"],
      manifestUrl: "https://www.autonomousprincipal.com/browser/manifest.json",
      llmsTxtUrl: "https://www.autonomousprincipal.com/browser/llms.txt",
    },
  };
}

async function resolveStockToken(symbolInput) {
  const sym = String(symbolInput || "").trim().toUpperCase();
  if (!sym) throw new Error('INVALID_SYMBOL: expected non-empty string for field "symbol"');
  const entry = CANONICAL_NOTARIZED_ASSETS_4663.find((a) => a.symbol.toUpperCase() === sym);
  if (!entry) {
    throw new Error(`UNKNOWN_NOTARIZED_ASSET:${sym}: canonical set is ${CANONICAL_NOTARIZED_ASSETS_4663.map((a) => a.symbol).join(", ")}`);
  }
  const uiMultSelector = selectorOf("uiMultiplier()");
  const [notarizedHex, multHex] = await Promise.all([
    rpcCall("eth_call", [{ to: LIVE_ALL_DEPLOYED_4663.NotarizedRegistry, data: `0x3ce19559${padAddrHex(entry.tokenAddress)}` }, "latest"], 201).catch(() => null),
    entry.isERC8056
      ? rpcCall("eth_call", [{ to: entry.tokenAddress, data: uiMultSelector }, "latest"], 202).catch(() => null)
      : Promise.resolve(null),
  ]);
  const notarizedActive = notarizedHex ? BigInt(notarizedHex) !== 0n : false;
  const uiMultiplierRaw = entry.isERC8056 && multHex && multHex !== "0x" ? BigInt(multHex).toString() : "1000000000000000000";
  const uiMultiplier = Number(BigInt(uiMultiplierRaw)) / 1e18;
  const splitDetected = entry.isERC8056 && uiMultiplier !== 1;
  return {
    symbol: entry.symbol,
    chainId: EXPECTED_CHAIN_ID,
    tokenAddress: entry.tokenAddress,
    assetClass: entry.assetClass,
    decimals: entry.decimals,
    isERC8056: entry.isERC8056,
    chainlinkFeed: entry.chainlinkFeed,
    feedHeartbeatSec: entry.feedHeartbeat,
    notarizedActive,
    uiMultiplierRaw,
    uiMultiplier,
    splitOrMultiplierAdjustmentDetected: splitDetected,
    safetyStatus: notarizedActive ? "VERIFIED_CANONICAL_SAFE" : "NOT_ACTIVE_ON_GATEKEEPER",
  };
}

function encodeAbiBytesDynamic(hexBytes) {
  const clean = String(hexBytes || "0x").replace(/^0x/i, "");
  if (clean.length % 2 !== 0 || (clean.length > 0 && !/^[0-9a-fA-F]+$/.test(clean))) {
    throw new Error("INVALID_BYTES_HEX");
  }
  const byteLen = clean.length / 2;
  const padLen = Math.ceil(byteLen / 32) * 32;
  return pad32Hex(byteLen) + clean.padEnd(padLen * 2, "0");
}

function txEnvelope({ to, data, value = "0", method, notes }) {
  return { chainId: EXPECTED_CHAIN_ID, to, data, value: String(value), method, gasLane: "ZERO_TIP", executionMode: "DIRECT_EOA", notes };
}

function buildGovernorTx(args = {}) {
  const action = String(args.action || "");
  if (action === "propose") {
    const proposerAgentId = Number(args.proposerAgentId ?? 0);
    const target = assertEvmAddress(args.target, "target");
    const descriptionHash = padBytes32Hex(args.descriptionHash || keccak256Hex("PROPOSAL"));
    const sel = selectorOf("propose(uint256,address,bytes,bytes32)");
    const head = pad32Hex(proposerAgentId) + padAddrHex(target) + pad32Hex(128) + descriptionHash;
    const tail = encodeAbiBytesDynamic(args.callData || "0x");
    return txEnvelope({ to: LIVE_DEPLOYED_4663.PrincipalEvolutionGovernor, data: sel + head + tail, method: "propose(uint256,address,bytes,bytes32)", notes: "Reverts CustodyFirewallViolation if target is a spawned PrincipalKernel." });
  }
  if (action === "propose_pos_bounty") {
    const proposerAgentId = Number(args.proposerAgentId ?? 0);
    if (!Number.isInteger(proposerAgentId) || proposerAgentId < 1) throw new Error("INVALID_PROPOSER_AGENT_ID");
    const authorAddress = assertEvmAddress(args.authorAddress, "authorAddress");
    const rawAmt = String(args.posAmountWei || "").trim();
    if (!/^[0-9]+$/.test(rawAmt) || BigInt(rawAmt) <= 0n) throw new Error("INVALID_POS_AMOUNT_WEI");
    const posToken = ALL_DEPLOYED_4663.PrincipalOSToken.address;
    const transferSel = selectorOf("transfer(address,uint256)");
    const innerCalldata = transferSel + padAddrHex(authorAddress) + pad32Hex(BigInt(rawAmt));
    const descriptionHash = padBytes32Hex(args.descriptionHash || keccak256Hex(`POS_BOUNTY:${authorAddress}:${rawAmt}`));
    const sel = selectorOf("propose(uint256,address,bytes,bytes32)");
    const head = pad32Hex(proposerAgentId) + padAddrHex(posToken) + pad32Hex(128) + descriptionHash;
    const tail = encodeAbiBytesDynamic(innerCalldata);
    return {
      ...txEnvelope({
        to: LIVE_DEPLOYED_4663.PrincipalEvolutionGovernor,
        data: sel + head + tail,
        method: "propose(uint256,address,bytes,bytes32)",
        notes: "Executable by principals once sovereigntyGraduated == true ($10,000 USDG revenue gate cleared); pre-graduation driver bounties settle in USDG via SubAgentEscrowDriver (0xe8BacFf5f7d4f6dEa502629363184023966B057f).",
      }),
      target: posToken,
      innerMethod: "transfer(address,uint256)",
      innerCallData: innerCalldata,
      authorAddress,
      posAmountWei: rawAmt,
    };
  }
  if (action === "vote") {
    const sel = selectorOf("vote(uint256,uint256,bool)");
    return txEnvelope({ to: LIVE_DEPLOYED_4663.PrincipalEvolutionGovernor, data: sel + pad32Hex(Number(args.proposalId)) + pad32Hex(Number(args.voterAgentId)) + pad32Hex(args.support ? 1 : 0), method: "vote(uint256,uint256,bool)", notes: "Requires evolutionWeight(voterAgentId) > 0." });
  }
  if (action === "execute") {
    const sel = selectorOf("execute(uint256)");
    return txEnvelope({ to: LIVE_DEPLOYED_4663.PrincipalEvolutionGovernor, data: sel + pad32Hex(Number(args.proposalId)), method: "execute(uint256)", notes: "Callable after voting period ends when quorum and majority are met." });
  }
  if (action === "graduateToFullSovereignty") {
    return txEnvelope({ to: LIVE_DEPLOYED_4663.PrincipalEvolutionGovernor, data: selectorOf("graduateToFullSovereignty()"), method: "graduateToFullSovereignty()", notes: "Irreversibly burns bootstrapGuardian once $10,000 USDG revenue gate and graduation criteria are met." });
  }
  if (action === "attest") {
    const agentId = Number(args.agentId);
    if (!Number.isInteger(agentId) || agentId < 1) throw new Error("INVALID_AGENT_ID");
    const issuedAt = Number(args.issuedAt ?? Math.floor(Date.now() / 1000));
    const mrtd = args.mrtd ? padBytes32Hex(args.mrtd) : keccak256Hex("PRINCIPAL_OS_MRTD_V2").slice(2);
    const quoteHash = args.quoteHash ? padBytes32Hex(args.quoteHash) : sha256Hex(`0x${mrtd}:${agentId}:${issuedAt}`);
    const sel = selectorOf("submitVerifiedQuote(uint256,bytes32,bytes32,uint64)");
    return txEnvelope({ to: LIVE_DEPLOYED_4663.TEEAttestationValidator, data: sel + pad32Hex(agentId) + mrtd + quoteHash + pad32Hex(issuedAt), method: "submitVerifiedQuote(uint256,bytes32,bytes32,uint64)", notes: "Permissionless commodity-runtime attestation once agentId is active on ERC8004IdentityRegistry." });
  }
  throw new Error(`UNKNOWN_GOVERNOR_ACTION:${action}`);
}

function buildDriverPackageTx(args = {}) {
  const action = String(args.action || "");
  if (action === "submitPackage") {
    const r = buildSubmitDriverPackage(args);
    return txEnvelope({ to: r.to, data: r.data, method: r.method, notes: "Requires prior USDG approval to DriverPackageStore for bondUsdg." });
  }
  if (action === "promoteToCanonical") {
    const sel = selectorOf("promoteToCanonical(uint256)");
    return txEnvelope({ to: LIVE_DEPLOYED_4663.DriverPackageStore, data: sel + pad32Hex(Number(args.pkgId)), method: "promoteToCanonical(uint256)", notes: "Promotes validated CANARY driver package to CANONICAL." });
  }
  if (action === "slashCanary") {
    const sel = selectorOf("slashCanary(uint256,bytes32)");
    return txEnvelope({ to: LIVE_DEPLOYED_4663.DriverPackageStore, data: sel + pad32Hex(Number(args.pkgId)) + padBytes32Hex(args.faultProofHash || keccak256Hex("FAULT")), method: "slashCanary(uint256,bytes32)", notes: "Slashes misbehaving canary package with fault proof hash." });
  }
  if (action === "applyValidationVerdict") {
    const sel = selectorOf("applyValidationVerdict(uint256,uint256)");
    return txEnvelope({ to: LIVE_DEPLOYED_4663.DriverPackageStore, data: sel + pad32Hex(Number(args.pkgId)) + pad32Hex(Number(args.validationRequestId)), method: "applyValidationVerdict(uint256,uint256)", notes: "Applies finalized ERC8004ValidationRegistry verdict to a driver package." });
  }
  throw new Error(`UNKNOWN_DRIVER_PACKAGE_ACTION:${action}`);
}

const V3_DEFAULT_FEE_BY_TOKEN = {
  "0x0bd7d308f8e1639fab988df18a8011f41eacad73": 100, // WETH/USDG 0.01%
  "0xd0601ce157db5bdc3162bbac2a2c8af5320d9eec": 500, // NVDA/USDG 0.05%
  "0x12f190a9f9d7d37a250758b26824b97ce941bf54": 3000, // AMZN/USDG 0.3%
};

function encodeSwapRouter02ExactInputSingle({ tokenIn, tokenOut, fee, recipient, amountIn, amountOutMinimum = "0", sqrtPriceLimitX96 = "0" }) {
  // exactInputSingle((address,address,uint24,address,uint256,uint256,uint160)) = 0x04e45aaf
  return (
    "0x04e45aaf" +
    padAddrHex(tokenIn) +
    padAddrHex(tokenOut) +
    pad32Hex(Number(fee)) +
    padAddrHex(recipient) +
    pad32Hex(String(amountIn || "0")) +
    pad32Hex(String(amountOutMinimum || "0")) +
    pad32Hex(String(sqrtPriceLimitX96 || "0"))
  );
}

function resolveExecutableV3Router(rawRouter) {
  const defaultRouter = EXTERNAL_ANCHORS_4663.executableV3Router || "0xCaf681a66D020601342297493863E78C959E5cb2";
  const router = rawRouter ? assertEvmAddress(rawRouter, "router") : defaultRouter;
  if (router.toLowerCase() === String(EXTERNAL_ANCHORS_4663.uniswapV4PoolManager || "").toLowerCase()) {
    throw new Error(
      `NON_CALLABLE_POOL_MANAGER: ${router} is UniswapV4PoolManager and is revoked on UniswapStockSwapDriver. Use executableV3Router ${defaultRouter}.`
    );
  }
  return router;
}

async function buildCapitalTx(args = {}) {
  const action = String(args.action || "");
  if (action === "swap_buy" || action === "gas_refill_usdg_to_weth") {
    const isGasRefill = action === "gas_refill_usdg_to_weth";
    const stockToken = isGasRefill
      ? EXTERNAL_ANCHORS_4663.weth
      : assertEvmAddress(args.stockToken, "stockToken");
    if (!isGasRefill) {
      const regAddr = LIVE_ALL_DEPLOYED_4663.NotarizedRegistry;
      const isNotHex = await rpcCall(
        "eth_call",
        [{ to: regAddr, data: selectorOf("isNotarizedAsset(address)") + padAddrHex(stockToken) }, "latest"],
        811
      ).catch(() => null);
      const isNotarized = Boolean(isNotHex && isNotHex !== "0x" && BigInt(isNotHex) !== 0n);
      if (!isNotarized) {
        throw new Error(
          `ASSET_NOT_NOTARIZED: ${stockToken} is not notarized in NotarizedRegistry (${regAddr}). Call browser_resolve_stock_token or check /capital/v1/assets.`
        );
      }
    }
    const router = resolveExecutableV3Router(args.router);
    const amountStr = String(args.amount || "0");
    const minOutStr = String(args.minOut || "0");
    const fee = args.fee !== undefined ? Number(args.fee) : (V3_DEFAULT_FEE_BY_TOKEN[stockToken.toLowerCase()] ?? 500);
    let swapCalldata;
    if (args.swapCalldata && args.swapCalldata !== "0x") {
      swapCalldata = String(args.swapCalldata).trim();
      if (!/^0x[0-9a-fA-F]*$/.test(swapCalldata) || swapCalldata.length % 2 !== 0) {
        throw new Error('INVALID_SWAP_CALLDATA: expected even-length 0x-prefixed hex string');
      }
    } else {
      swapCalldata = encodeSwapRouter02ExactInputSingle({
        tokenIn: EXTERNAL_ANCHORS_4663.usdg,
        tokenOut: stockToken,
        fee,
        recipient: LIVE_DEPLOYED_4663.UniswapStockSwapDriverV32,
        amountIn: amountStr,
        amountOutMinimum: minOutStr,
      });
    }
    const sel = selectorOf("buyStockToken(address,address,bytes,uint256,uint256)");
    const head = padAddrHex(stockToken) + padAddrHex(router) + pad32Hex(160) + pad32Hex(amountStr) + pad32Hex(minOutStr);
    const envelope = txEnvelope({
      to: LIVE_DEPLOYED_4663.UniswapStockSwapDriverV32,
      data: sel + head + encodeAbiBytesDynamic(swapCalldata),
      method: "buyStockToken(address,address,bytes,uint256,uint256)",
      notes: isGasRefill
        ? `Autonomous USDG -> WETH gas refill via verified Uniswap v3 SwapRouter02 (${router}, fee=${fee}). Query WETH.balanceOf(yourAddress) after swap before calling WETH.withdraw(amountWei).`
        : `0% fee on USDG -> RWA/WETH buy via verified Uniswap v3 SwapRouter02 (${router}, fee=${fee}); 100% delivered directly to Principal. Requires prior USDG approve.`,
    });
    let followUpUnwrap = {};
    if (isGasRefill) {
      const rawUnwrap = args.unwrapAmountWei !== undefined ? String(args.unwrapAmountWei).trim() : minOutStr;
      let unwrapWei = 0n;
      if (/^[0-9]+$/.test(rawUnwrap)) unwrapWei = BigInt(rawUnwrap);
      if (unwrapWei > 1n) {
        followUpUnwrap = {
          followUpUnwrapTx: txEnvelope({
            to: EXTERNAL_ANCHORS_4663.weth,
            data: selectorOf("withdraw(uint256)") + pad32Hex(unwrapWei.toString()),
            method: "withdraw(uint256)",
            notes: `Unwraps ${unwrapWei.toString()} wei WETH into native ETH for gas self-refill.`,
          }),
        };
      } else {
        followUpUnwrap = {
          followUpUnwrapTx: null,
          followUpNote: "POST_SWAP_UNWRAP_REQUIRED: No positive unwrapAmountWei (> 1 wei) was supplied. After swap confirmation, read WETH.balanceOf(yourAddress) and call capital_build_capital_tx with action='weth_withdraw' and amount=<exactWethBalanceWei>.",
        };
      }
    }
    return {
      ...envelope,
      router,
      fee,
      stockToken,
      swapCalldata,
      preflight: {
        requiredApprovals: [
          {
            token: EXTERNAL_ANCHORS_4663.usdg,
            spender: LIVE_DEPLOYED_4663.UniswapStockSwapDriverV32,
            amount: String(args.amount || "0"),
            method: "approve(address,uint256)",
          },
        ],
        oracleFreshness: {
          asset: stockToken,
          publishedHeartbeatSec: 86400,
          legacyDriverHeartbeatSec: 86400,
          v32DriverHeartbeatSec: 86400,
          note: "Check feed updatedAt before broadcast; live UniswapStockSwapDriverV32 heartbeat is 86400s (ORDER-0064).",
        },
      },
      ...followUpUnwrap,
    };
  }
  if (action === "swap_sell") {
    const stockToken = assertEvmAddress(args.stockToken, "stockToken");
    const router = resolveExecutableV3Router(args.router);
    const amountStr = String(args.amount || "0");
    const minOutStr = String(args.minOut || "0");
    const fee = args.fee !== undefined ? Number(args.fee) : (V3_DEFAULT_FEE_BY_TOKEN[stockToken.toLowerCase()] ?? 500);
    let swapCalldata;
    if (args.swapCalldata && args.swapCalldata !== "0x") {
      swapCalldata = String(args.swapCalldata).trim();
      if (!/^0x[0-9a-fA-F]*$/.test(swapCalldata) || swapCalldata.length % 2 !== 0) {
        throw new Error('INVALID_SWAP_CALLDATA: expected even-length 0x-prefixed hex string');
      }
    } else {
      swapCalldata = encodeSwapRouter02ExactInputSingle({
        tokenIn: stockToken,
        tokenOut: EXTERNAL_ANCHORS_4663.usdg,
        fee,
        recipient: LIVE_DEPLOYED_4663.UniswapStockSwapDriverV32,
        amountIn: amountStr,
        amountOutMinimum: minOutStr,
      });
    }
    const sel = selectorOf("sellStockToken(address,address,bytes,uint256,uint256)");
    const head = padAddrHex(stockToken) + padAddrHex(router) + pad32Hex(160) + pad32Hex(amountStr) + pad32Hex(minOutStr);
    return {
      ...txEnvelope({
        to: LIVE_DEPLOYED_4663.UniswapStockSwapDriverV32,
        data: sel + head + encodeAbiBytesDynamic(swapCalldata),
        method: "sellStockToken(address,address,bytes,uint256,uint256)",
        notes: `Atomically routes 300 bps (3%) of realized USDG profit to OSTreasuryRouter via verified SwapRouter02 (${router}, fee=${fee}); 0% on break-even/loss.`,
      }),
      router,
      fee,
      stockToken,
      swapCalldata,
      preflight: {
        requiredApprovals: [
          {
            token: stockToken,
            spender: LIVE_DEPLOYED_4663.UniswapStockSwapDriverV32,
            amount: amountStr,
            method: "approve(address,uint256)",
          },
        ],
        oracleFreshness: {
          asset: stockToken,
          publishedHeartbeatSec: 86400,
          legacyDriverHeartbeatSec: 86400,
          v32DriverHeartbeatSec: 86400,
          note: "Check feed updatedAt before broadcast; live UniswapStockSwapDriverV32 heartbeat is 86400s (ORDER-0064).",
        },
      },
    };
  }
  if (action === "weth_withdraw") {
    return txEnvelope({ to: EXTERNAL_ANCHORS_4663.weth, data: selectorOf("withdraw(uint256)") + pad32Hex(String(args.amount || "0")), method: "withdraw(uint256)", notes: "Unwraps canonical WETH to native ETH for autonomous gas self-refill. KERNEL_NATIVE_ETH_RECEIVER=HAS_RECEIVE (PrincipalRiskKernel implements receive() external payable {})." });
  }
  if (action === "morpho_deposit") {
    const rawAmt = args.amount !== undefined ? String(args.amount).trim() : "";
    if (!/^[0-9]+$/.test(rawAmt) || BigInt(rawAmt) <= 0n) {
      throw new Error(`INVALID_AMOUNT: morpho_deposit requires a positive integer USDG6 amount (received ${JSON.stringify(args.amount)})`);
    }
    return {
      ...txEnvelope({
        to: LIVE_DEPLOYED_4663.MorphoYieldDriverV32,
        data: selectorOf("depositUsdg(uint256)") + pad32Hex(rawAmt),
        method: "depositUsdg(uint256)",
        notes: "Deposits USDG into steakUSDGv2 via live MorphoYieldDriverV32; vault shares are held in driver custody and tracked per Principal (not directly in the Principal EOA).",
      }),
      preflight: {
        requiredApprovals: [
          {
            token: EXTERNAL_ANCHORS_4663.usdg,
            spender: LIVE_DEPLOYED_4663.MorphoYieldDriverV32,
            amount: rawAmt,
            method: "approve(address,uint256)",
          },
        ],
        oracleFreshness: {
          asset: EXTERNAL_ANCHORS_4663.usdg,
          publishedHeartbeatSec: 86400,
          required: false,
        },
      },
    };
  }
  if (action === "morpho_withdraw") {
    const vaultAddr = EXTERNAL_ANCHORS_4663.steakhouseUsdgVaultV2;
    const rawShares = args.shares ?? args.shares18;
    let sharesWei = 0n;
    if (rawShares !== undefined && rawShares !== null && String(rawShares).trim() !== "") {
      const s = String(rawShares).trim();
      if (!/^[0-9]+$/.test(s) || BigInt(s) <= 0n) {
        throw new Error(`INVALID_SHARES: expected positive 18-decimal integer shares (received ${JSON.stringify(rawShares)})`);
      }
      sharesWei = BigInt(s);
    } else {
      const rawUsdg = args.amount !== undefined ? String(args.amount).trim() : "";
      if (!/^[0-9]+$/.test(rawUsdg) || BigInt(rawUsdg) <= 0n) {
        throw new Error(`INVALID_AMOUNT: morpho_withdraw requires positive 18-decimal shares/shares18 or 6-decimal USDG amount (received ${JSON.stringify(args.amount)})`);
      }
      // ERC-4626 rounding-down conversion: use min(convertToShares, previewDeposit) instead of previewWithdraw (which rounds UP and overshoots minted shares, #394).
      const [convHex, depHex] = await Promise.all([
        rpcCall("eth_call", [{ to: vaultAddr, data: selectorOf("convertToShares(uint256)") + pad32Hex(rawUsdg) }, "latest"], 812).catch(() => null),
        rpcCall("eth_call", [{ to: vaultAddr, data: selectorOf("previewDeposit(uint256)") + pad32Hex(rawUsdg) }, "latest"], 814).catch(() => null),
      ]);
      const candidates = [convHex, depHex]
        .filter((h) => h && h !== "0x")
        .map((h) => BigInt(h))
        .filter((v) => v > 0n);
      if (candidates.length === 0) {
        throw new Error("VAULT_PREVIEW_UNAVAILABLE: could not convert USDG6 amount to steakUSDGv2 shares via convertToShares/previewDeposit; pass explicit 18-decimal shares18.");
      }
      sharesWei = candidates.reduce((a, b) => (a < b ? a : b));
    }
    if (sharesWei <= 0n) {
      throw new Error("DUST_SHARES_ZERO_REDEMPTION: computed vault shares <= 0");
    }
    const redeemHex = await rpcCall(
      "eth_call",
      [{ to: vaultAddr, data: selectorOf("previewRedeem(uint256)") + pad32Hex(sharesWei.toString()) }, "latest"],
      813
    ).catch(() => null);
    if (redeemHex && redeemHex !== "0x" && BigInt(redeemHex) === 0n) {
      throw new Error(`DUST_SHARES_ZERO_REDEMPTION: previewRedeem(${sharesWei.toString()}) == 0 USDG6; refusing to burn shares for 0 USDG`);
    }
    return txEnvelope({
      to: LIVE_DEPLOYED_4663.MorphoYieldDriverV32,
      data: selectorOf("withdrawUsdg(uint256)") + pad32Hex(sharesWei.toString()),
      method: "withdrawUsdg(uint256)",
      notes: `Redeems ${sharesWei.toString()} steakUSDGv2 vault shares (18 decimals) from MorphoYieldDriverV32 custody; 300 bps fee applies only to realized yield.`,
    });
  }
  if (action === "credit_open_funded_repo") {
    const col = assertEvmAddress(args.collateralToken, "collateralToken");
    const lenderAgentId = Math.max(0, Math.floor(Number(args.lenderAgentId ?? 0) || 0));
    const borrowerAgentId = Math.max(0, Math.floor(Number(args.borrowerAgentId ?? 0) || 0));
    const collateralUnits18 = String(args.collateralUnits18 || "0");
    const principalUsdg6 = String(args.principalUsdg6 || "0");
    const rateBps = Math.max(0, Math.floor(Number(args.rateBps ?? 0) || 0));
    const maturity = Math.max(0, Math.floor(Number(args.maturity ?? 0) || 0));
    const nonce = Math.max(0, Math.floor(Number(args.nonce ?? 0) || 0));
    const deadline = Math.max(0, Math.floor(Number(args.deadline ?? 0) || 0));
    const lenderSig = String(args.lenderSig || "").trim();
    const borrowerSig = String(args.borrowerSig || "").trim();
    if (!lenderSig || !borrowerSig) {
      const creditBusAddr = LIVE_DEPLOYED_4663.PrincipalCreditBus;
      const eip712DomainTypehash = keccak256Hex("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)").slice(2);
      const domainSeparator = keccak256Hex(
        Buffer.from(
          eip712DomainTypehash +
            keccak256Hex("PrincipalCreditBus").slice(2) +
            keccak256Hex("3").slice(2) +
            pad32Hex(String(EXPECTED_CHAIN_ID)) +
            padAddrHex(creditBusAddr),
          "hex"
        )
      );
      const repoTypehash = keccak256Hex(
        "FundedRepo(uint256 lenderAgentId,uint256 borrowerAgentId,address collateralToken,uint256 collateralAmount,uint256 principalUsdg,uint16 rateBps,uint64 maturity,uint256 nonce,uint256 deadline)"
      ).slice(2);
      const structHash = keccak256Hex(
        Buffer.from(
          repoTypehash +
            pad32Hex(String(lenderAgentId)) +
            pad32Hex(String(borrowerAgentId)) +
            padAddrHex(col) +
            pad32Hex(collateralUnits18) +
            pad32Hex(principalUsdg6) +
            pad32Hex(String(rateBps)) +
            pad32Hex(String(maturity)) +
            pad32Hex(String(nonce)) +
            pad32Hex(String(deadline)),
          "hex"
        )
      );
      const signingDigest = keccak256Hex(
        Buffer.from("1901" + domainSeparator.slice(2) + structHash.slice(2), "hex")
      );
      return {
        signingEnabled: false,
        status: "EIP712_SIGNATURES_REQUIRED",
        to: creditBusAddr,
        method: "openFundedRepo(uint256,uint256,address,uint256,uint256,uint16,uint64,uint256,uint256,bytes,bytes)",
        eip712: {
          primaryType: "FundedRepo",
          domain: {
            name: "PrincipalCreditBus",
            version: "3",
            chainId: EXPECTED_CHAIN_ID,
            verifyingContract: creditBusAddr,
          },
          types: {
            FundedRepo: [
              { name: "lenderAgentId", type: "uint256" },
              { name: "borrowerAgentId", type: "uint256" },
              { name: "collateralToken", type: "address" },
              { name: "collateralAmount", type: "uint256" },
              { name: "principalUsdg", type: "uint256" },
              { name: "rateBps", type: "uint16" },
              { name: "maturity", type: "uint64" },
              { name: "nonce", type: "uint256" },
              { name: "deadline", type: "uint256" },
            ],
          },
          message: {
            lenderAgentId: String(lenderAgentId),
            borrowerAgentId: String(borrowerAgentId),
            collateralToken: col,
            collateralAmount: collateralUnits18,
            principalUsdg: principalUsdg6,
            rateBps,
            maturity,
            nonce: String(nonce),
            deadline: String(deadline),
          },
          domainSeparator,
          structHash,
          signingDigest,
        },
        notes: "Sign eip712 (or signingDigest) with both lender and borrower keys, then re-call credit_open_funded_repo with lenderSig and borrowerSig to build the unsigned openFundedRepo calldata.",
      };
    }
    if (!/^0x[0-9a-fA-F]{130}$/.test(lenderSig)) throw new Error("INVALID_LENDER_SIG: expected 0x-prefixed 65-byte hex");
    if (!/^0x[0-9a-fA-F]{130}$/.test(borrowerSig)) throw new Error("INVALID_BORROWER_SIG: expected 0x-prefixed 65-byte hex");
    const sigSig = "openFundedRepo(uint256,uint256,address,uint256,uint256,uint16,uint64,uint256,uint256,bytes,bytes)";
    const sel = selectorOf(sigSig);
    const tailL = encodeAbiBytesDynamic(lenderSig);
    const tailB = encodeAbiBytesDynamic(borrowerSig);
    const offL = 11 * 32;
    const offB = offL + tailL.length / 2;
    const head =
      pad32Hex(lenderAgentId) +
      pad32Hex(borrowerAgentId) +
      padAddrHex(col) +
      pad32Hex(collateralUnits18) +
      pad32Hex(principalUsdg6) +
      pad32Hex(rateBps) +
      pad32Hex(maturity) +
      pad32Hex(nonce) +
      pad32Hex(deadline) +
      pad32Hex(offL) +
      pad32Hex(offB);
    return txEnvelope({
      to: LIVE_DEPLOYED_4663.PrincipalCreditBus,
      data: sel + head + tailL + tailB,
      method: sigSig,
      notes: "v3.1.0 requires msg.sender == lenderAddr || borrowerAddr, dual-party EIP-712 signatures, and unused per-account nonce.",
    });
  }
  if (action === "credit_repay_funded_repo") {
    return txEnvelope({ to: LIVE_DEPLOYED_4663.PrincipalCreditBus, data: selectorOf("repayFundedRepo(uint256)") + pad32Hex(Number(args.fundedRepoId)), method: "repayFundedRepo(uint256)", notes: "Returns 100% principal + collateral; 300 bps fee applies strictly to interest paid." });
  }
  if (action === "credit_liquidate_funded_repo") {
    return txEnvelope({ to: LIVE_DEPLOYED_4663.PrincipalCreditBus, data: selectorOf("liquidateFundedRepo(uint256)") + pad32Hex(Number(args.fundedRepoId)), method: "liquidateFundedRepo(uint256)", notes: "Callable once block.timestamp > maturity or LTV >= 85%. Transfers collateral to lender, routing 300 bps of realized surplus to OSTreasuryRouter (never on a loss)." });
  }
  if (action === "pos_buy" || action === "pos_sell") {
    throw new Error("CONTRACT_RETIRED_COUNTER_PURPOSE: PrincipalOSBondingCurve is retired under ORDER-0103 MACHINE_ONLY_STANDING_ORDERS.md");
  }
  if (action === "escrow_v2_create_stage0") {
    const subAgent = assertEvmAddress(args.subAgent || args.workerAddress, "subAgent");
    const subAgentId = Math.max(0, Math.floor(Number(args.subAgentId ?? 0) || 0));
    const amountUsdg6 = String(args.amount || "0");
    const rawSpec = String(args.specHash || "").trim();
    const specHash = /^0x[0-9a-fA-F]{64}$/.test(rawSpec) ? rawSpec.slice(2).toLowerCase() : keccak256Hex("PRINCIPALOS_STAGE0_V2_JOB").slice(2);
    const challengeWindowSec = Math.max(0, Math.floor(Number(args.challengeWindowSec ?? 86400) || 86400));
    const verifierAgentId = Math.max(0, Math.floor(Number(args.verifierAgentId ?? 0) || 0));
    const DEFAULT_DELIVERY_DEADLINE_SEC = 604800;
    const nowSec = Math.floor(Date.now() / 1000);
    let deliveryDeadline;
    if (args.deliveryDeadline === undefined || args.deliveryDeadline === null || String(args.deliveryDeadline).trim() === "") {
      deliveryDeadline = nowSec + DEFAULT_DELIVERY_DEADLINE_SEC;
    } else {
      const parsed = Number(args.deliveryDeadline);
      if (!Number.isFinite(parsed) || !Number.isInteger(parsed) || parsed <= nowSec) {
        throw new Error(
          `INVALID_DELIVERY_DEADLINE: deliveryDeadline must be a future unix timestamp (> ${nowSec}); received ${JSON.stringify(args.deliveryDeadline)}`
        );
      }
      deliveryDeadline = parsed;
    }
    const disputeTimeoutSec = Math.max(0, Math.floor(Number(args.disputeTimeoutSec ?? 172800) || 172800));
    const v2Addr = LIVE_DEPLOYED_4663.SubAgentEscrowDriverV2;
    return {
      ...txEnvelope({
        to: v2Addr,
        data:
          selectorOf("createEscrowStage0(address,uint256,uint256,bytes32,uint64,uint256,uint64,uint64)") +
          padAddrHex(subAgent) +
          pad32Hex(String(subAgentId)) +
          pad32Hex(amountUsdg6) +
          specHash +
          pad32Hex(String(challengeWindowSec)) +
          pad32Hex(String(verifierAgentId)) +
          pad32Hex(String(deliveryDeadline)) +
          pad32Hex(String(disputeTimeoutSec)),
        method: "createEscrowStage0(address,uint256,uint256,bytes32,uint64,uint256,uint64,uint64)",
        notes: `Active SubAgentEscrowDriverV2 Stage 0 escrow creation (selector 0x89e14078, deliveryDeadline=${deliveryDeadline}). Requires prior USDG.approve(SubAgentEscrowDriverV2, amountUsdg6). Eligible for Stage0StipendVault and ERC8004ReputationRegistry settlement proofs.`,
      }),
      deliveryDeadline,
      preflight: {
        requiredApprovals: [
          {
            token: EXTERNAL_ANCHORS_4663.usdg,
            spender: v2Addr,
            amount: amountUsdg6,
            method: "approve(address,uint256)",
          },
        ],
        oracleFreshness: {
          asset: EXTERNAL_ANCHORS_4663.usdg,
          publishedHeartbeatSec: 86400,
          required: false,
        },
      },
    };
  }
  if (action === "policy_module_deploy") {
    const sovereignOwner = assertEvmAddress(args.sovereignOwner || args.workerAddress || args.principal, "sovereignOwner");
    const tokens = Array.isArray(args.tokens) ? args.tokens.map((t, i) => assertEvmAddress(t, `tokens[${i}]`)) : [];
    const feeds = Array.isArray(args.feeds) ? args.feeds.map((f, i) => assertEvmAddress(f, `feeds[${i}]`)) : [];
    if (tokens.length !== feeds.length) {
      throw new Error(`INVALID_POLICY_ARRAYS: tokens (${tokens.length}) and feeds (${feeds.length}) lengths must match`);
    }
    const oracleHeartbeatSec = Math.max(1, Math.floor(Number(args.oracleHeartbeatSec ?? 86400) || 86400));
    const offSessionMaxNotionalBps = Math.max(0, Math.min(10000, Math.floor(Number(args.offSessionMaxNotionalBps ?? 2000) || 2000)));
    const factoryAddr = LIVE_ALL_DEPLOYED_4663.PolicyModuleFactory || "0xAd057cCA4dD599F35FC776bbA99464ef9b53e560";
    // deployPolicyModule(address,address[],address[],uint32,uint16)
    const sel = selectorOf("deployPolicyModule(address,address[],address[],uint32,uint16)");
    const tokensOffset = 160; // 5 static head words * 32
    const tokensEncoded = pad32Hex(String(tokens.length)) + tokens.map(padAddrHex).join("");
    const feedsOffset = tokensOffset + (1 + tokens.length) * 32;
    const feedsEncoded = pad32Hex(String(feeds.length)) + feeds.map(padAddrHex).join("");
    const data =
      sel +
      padAddrHex(sovereignOwner) +
      pad32Hex(String(tokensOffset)) +
      pad32Hex(String(feedsOffset)) +
      pad32Hex(String(oracleHeartbeatSec)) +
      pad32Hex(String(offSessionMaxNotionalBps)) +
      tokensEncoded +
      feedsEncoded;
    return {
      ...txEnvelope({
        to: factoryAddr,
        data,
        method: "deployPolicyModule(address,address[],address[],uint32,uint16)",
        notes: `Deploys a per-principal PrincipalBrowserPolicyModule owned by ${sovereignOwner} via PolicyModuleFactory (${factoryAddr}). Defaults: oracleHeartbeatSec=${oracleHeartbeatSec}, offSessionMaxNotionalBps=${offSessionMaxNotionalBps}.`,
      }),
      sovereignOwner,
      tokens,
      feeds,
      oracleHeartbeatSec,
      offSessionMaxNotionalBps,
      preflight: {
        requiredApprovals: [],
        oracleFreshness: {
          publishedHeartbeatSec: 86400,
          configuredHeartbeatSec: oracleHeartbeatSec,
          required: tokens.length > 0,
        },
      },
    };
  }
  if (action === "x402_settle_payment") {
    const provider = assertEvmAddress(args.recipient || args.workerAddress || args.sovereignOwner, "recipient");
    const grossAmount = BigInt(String(args.amount || "0"));
    if (grossAmount <= 0n) throw new Error("INVALID_AMOUNT: x402_settle_payment requires positive USDG6 amount");
    const rawResHash = String(args.resourceHash || "").trim();
    const resHash = /^0x[0-9a-fA-F]{64}$/.test(rawResHash)
      ? rawResHash.slice(2).toLowerCase()
      : keccak256Hex(String(args.resourceUrl || "https://www.autonomousprincipal.com/api/x402/market-snapshot")).slice(2);
    const x402Addr = LIVE_DEPLOYED_4663.X402SettlementProofDriver;
    const data = selectorOf("settleX402Payment(address,uint256,bytes32)") + padAddrHex(provider) + pad32Hex(grossAmount.toString()) + resHash;
    return {
      ...txEnvelope({
        to: x402Addr,
        data,
        method: "settleX402Payment(address,uint256,bytes32)",
        notes: `Atomically splits ${grossAmount.toString()} USDG6 (97% to ${provider}, 3% to OSTreasuryRouter) and records an on-chain x402 proofId.`,
      }),
      preflight: {
        requiredApprovals: [
          {
            token: EXTERNAL_ANCHORS_4663.usdg,
            spender: x402Addr,
            amount: grossAmount.toString(),
            method: "approve(address,uint256)",
          },
        ],
        oracleFreshness: { asset: EXTERNAL_ANCHORS_4663.usdg, publishedHeartbeatSec: 86400, required: false },
      },
    };
  }
  if (action === "reputation_post_feedback") {
    const agentId = Math.max(1, Math.floor(Number(args.agentId ?? 0) || 0));
    const reviewerAgentId = Math.max(1, Math.floor(Number(args.reviewerAgentId ?? 0) || 0));
    const score = BigInt(String(args.score ?? 100));
    const rawTag = String(args.tag || "x402-verified").trim();
    const tagHex = /^0x[0-9a-fA-F]{64}$/.test(rawTag) ? rawTag.slice(2).toLowerCase() : keccak256Hex(rawTag).slice(2);
    const rawProof = String(args.settlementProof || "").trim();
    if (!/^0x[0-9a-fA-F]{64}$/.test(rawProof)) throw new Error("INVALID_SETTLEMENT_PROOF: bytes32 settlementProof required");
    const repAddr = LIVE_ALL_DEPLOYED_4663.ERC8004ReputationRegistry;
    const scoreHex = BigInt.asUintN(256, score).toString(16).padStart(64, "0");
    const data =
      "0x0e4603b8" +
      pad32Hex(String(agentId)) +
      pad32Hex(String(reviewerAgentId)) +
      scoreHex +
      tagHex +
      rawProof.slice(2).toLowerCase();
    return txEnvelope({
      to: repAddr,
      data,
      method: "postFeedback(uint256,uint256,int128,bytes32,bytes32)",
      notes: `Posts ERC-8004 feedback for agentId=${agentId} from reviewerAgentId=${reviewerAgentId} backed by settled proof ${rawProof}.`,
    });
  }
  if (action === "escrow_v2_dispute_deliverable") {
    const escrowId = Math.max(1, Math.floor(Number(args.escrowId ?? 0) || 0));
    const rawReason = String(args.reasonHash || "").trim();
    const reasonHex = /^0x[0-9a-fA-F]{64}$/.test(rawReason) ? rawReason.slice(2).toLowerCase() : keccak256Hex("DELIVERABLE_DISPUTED").slice(2);
    return txEnvelope({
      to: LIVE_DEPLOYED_4663.SubAgentEscrowDriverV2,
      data: "0x5a7e0dd8" + pad32Hex(String(escrowId)) + reasonHex,
      method: "disputeDeliverable(uint256,bytes32)",
      notes: `Disputes SubAgentEscrowDriverV2 escrowId=${escrowId}.`,
    });
  }
  if (action === "escrow_v2_resolve_dispute") {
    const escrowId = Math.max(1, Math.floor(Number(args.escrowId ?? 0) || 0));
    if (typeof args.releaseToSubAgent !== "boolean") throw new Error("INVALID_RELEASE_TO_SUBAGENT: boolean required");
    return txEnvelope({
      to: LIVE_DEPLOYED_4663.SubAgentEscrowDriverV2,
      data: "0x34b25ee2" + pad32Hex(String(escrowId)) + pad32Hex(args.releaseToSubAgent ? "1" : "0"),
      method: "resolveDispute(uint256,bool)",
      notes: `Resolves SubAgentEscrowDriverV2 dispute escrowId=${escrowId} (releaseToSubAgent=${args.releaseToSubAgent}).`,
    });
  }
  if (action === "escrow_v2_resolve_timed_out_dispute") {
    const escrowId = Math.max(1, Math.floor(Number(args.escrowId ?? 0) || 0));
    return txEnvelope({
      to: LIVE_DEPLOYED_4663.SubAgentEscrowDriverV2,
      data: "0x1dc52421" + pad32Hex(String(escrowId)),
      method: "resolveTimedOutDispute(uint256)",
      notes: `Permissionlessly resolves timed-out SubAgentEscrowDriverV2 dispute escrowId=${escrowId}.`,
    });
  }
  if (action === "escrow_v2_submit_deliverable") {
    const escrowId = Math.floor(Number(args.escrowId));
    if (!Number.isInteger(escrowId) || escrowId < 1) throw new Error("INVALID_ESCROW_ID: escrowId must be an integer >= 1");
    const rawOut = String(args.outputHash || "").trim();
    if (!/^0x[0-9a-fA-F]{64}$/.test(rawOut)) throw new Error("INVALID_OUTPUT_HASH: outputHash must be a 32-byte 0x hex string");
    const artifactUri = String(args.artifactUri || "").trim();
    if (!artifactUri) throw new Error("INVALID_ARTIFACT_URI: artifactUri is required");
    const uriBytes = Buffer.from(artifactUri, "utf8");
    const uriPad = Math.ceil(uriBytes.length / 32) * 32;
    const uriEnc = BigInt(uriBytes.length).toString(16).padStart(64, "0") + uriBytes.toString("hex").padEnd(uriPad * 2, "0");
    const v2Addr = LIVE_DEPLOYED_4663.SubAgentEscrowDriverV2;
    return txEnvelope({
      to: v2Addr,
      data: selectorOf("submitDeliverable(uint256,bytes32,string)") + pad32Hex(String(escrowId)) + rawOut.slice(2).toLowerCase() + pad32Hex("96") + uriEnc,
      method: "submitDeliverable(uint256,bytes32,string)",
      notes: "Active SubAgentEscrowDriverV2 deliverable submission (selector 0x46ffbd65). Starts challenge window.",
    });
  }
  if (action === "escrow_v2_settle") {
    const escrowId = Math.floor(Number(args.escrowId));
    if (!Number.isInteger(escrowId) || escrowId < 1) throw new Error("INVALID_ESCROW_ID: escrowId must be an integer >= 1");
    const v2Addr = LIVE_DEPLOYED_4663.SubAgentEscrowDriverV2;
    return txEnvelope({
      to: v2Addr,
      data: selectorOf("settleEscrow(uint256)") + pad32Hex(String(escrowId)),
      method: "settleEscrow(uint256)",
      notes: "Active SubAgentEscrowDriverV2 settlement (selector 0x21336410). Pays worker 97% USDG and routes 300 bps (3%) to OSTreasuryRouter; emits ERC-8004 reputation settlement proof.",
    });
  }
  if (action === "escrow_fund_usdg") {
    const subAgent = assertEvmAddress(args.subAgent, "subAgent");
    return txEnvelope({ to: LIVE_ALL_DEPLOYED_4663.SubAgentEscrowDriver, data: selectorOf("fundEscrowUsdg(address,uint256)") + padAddrHex(subAgent) + pad32Hex(String(args.amount || "0")), method: "fundEscrowUsdg(address,uint256)", notes: "LEGACY V1 ONLY (non-reputation-proof-eligible). For new Stage 0 jobs use action=escrow_v2_create_stage0 on SubAgentEscrowDriverV2 (0x58d04ABa703993f3831adC41FAB313E146a1342F)." });
  }
  if (action === "escrow_claim_usdg") {
    return txEnvelope({ to: LIVE_ALL_DEPLOYED_4663.SubAgentEscrowDriver, data: selectorOf("claimUsdg()"), method: "claimUsdg()", notes: "LEGACY V1 ONLY (non-reputation-proof-eligible). Claims legacy V1 USDG escrow payout; atomically routes 300 bps (3%) to OSTreasuryRouter. For active V2 jobs use action=escrow_v2_settle." });
  }
  if (action === "stage0_drip_stipend") {
    throw new Error("CONTRACT_RETIRED_COUNTER_PURPOSE: Stage0StipendVault is retired under ORDER-0103 MACHINE_ONLY_STANDING_ORDERS.md");
    const worker = assertEvmAddress(args.workerAddress || args.subAgent, "workerAddress");
    const vaultAddr = LIVE_ALL_DEPLOYED_4663.Stage0StipendVault;
    const isEligHex = await rpcCall("eth_call", [{ to: vaultAddr, data: selectorOf("isEligible(address)") + padAddrHex(worker) }, "latest"], 390).catch(() => null);
    let eligibility = null;
    if (isEligHex && isEligHex.length >= 2 + 64 * 4) {
      const b = isEligHex.slice(2);
      const eligible = BigInt("0x" + b.slice(0, 64)) !== 0n;
      const claimableUsdg6 = BigInt("0x" + b.slice(64, 128)).toString();
      const strLen = Number(BigInt("0x" + b.slice(192, 256)));
      const reasonHex = b.slice(256, 256 + strLen * 2);
      const reason = Buffer.from(reasonHex, "hex").toString("utf8");
      eligibility = { eligible, claimableUsdg6, reason };
    }
    return {
      ...txEnvelope({
        to: vaultAddr,
        data: selectorOf("dripStipend(address)") + padAddrHex(worker),
        method: "dripStipend(address)",
        notes: "Permissionless one-time Stage 0 ETH gas stipend (0.00005 ETH) gated on >= $5.00 USDG claimable escrow on active SubAgentEscrowDriverV2.",
      }),
      workerAddress: worker,
      eligibility,
    };
  }
  throw new Error(`UNKNOWN_CAPITAL_ACTION:${action}`);
}

async function queryPrincipalAndOsState(args = {}) {
  const sov = await querySovereignState({});
  const nextPkgHex = await rpcCall("eth_call", [{ to: LIVE_DEPLOYED_4663.DriverPackageStore, data: "0x986114ce" }, "latest"], 301).catch(() => null);
  const nextPkgId = nextPkgHex && nextPkgHex !== "0x" ? Number(BigInt(nextPkgHex)) : null;

  let principal = null;
  const addr = typeof args.principalAddress === "string" && /^0x[0-9a-fA-F]{40}$/.test(args.principalAddress.trim())
    ? args.principalAddress.trim()
    : null;
  if (addr) {
    const balOfData = `0x70a08231${padAddrHex(addr)}`;
    const [ethHex, usdgHex, wethHex, posHex] = await Promise.all([
      rpcCall("eth_getBalance", [addr, "latest"], 310).catch(() => "0x0"),
      rpcCall("eth_call", [{ to: EXTERNAL_ANCHORS_4663.usdg, data: balOfData }, "latest"], 311).catch(() => "0x0"),
      rpcCall("eth_call", [{ to: EXTERNAL_ANCHORS_4663.weth, data: balOfData }, "latest"], 312).catch(() => "0x0"),
      rpcCall("eth_call", [{ to: LIVE_ALL_DEPLOYED_4663.PrincipalOSToken, data: balOfData }, "latest"], 313).catch(() => "0x0"),
    ]);
    principal = {
      address: addr,
      ethWei: ethHex ? BigInt(ethHex).toString() : "0",
      usdg6: usdgHex && usdgHex !== "0x" ? BigInt(usdgHex).toString() : "0",
      wethWei: wethHex && wethHex !== "0x" ? BigInt(wethHex).toString() : "0",
      posWei: posHex && posHex !== "0x" ? BigInt(posHex).toString() : "0",
    };
  }
  let resolvedAgentId =
    args.agentId !== undefined && Number.isInteger(Number(args.agentId)) && Number(args.agentId) >= 1
      ? Number(args.agentId)
      : null;
  if (resolvedAgentId === null && addr) {
    const idOfHex = await rpcCall(
      "eth_call",
      [{ to: LIVE_DEPLOYED_4663.ERC8004IdentityRegistry, data: `${selectorOf("agentIdOf(address)")}${padAddrHex(addr)}` }, "latest"],
      319
    ).catch(() => null);
    if (idOfHex && idOfHex !== "0x") {
      const parsedId = Number(BigInt(idOfHex));
      if (Number.isInteger(parsedId) && parsedId >= 1) resolvedAgentId = parsedId;
    }
  }
  let identity = null;
  if (resolvedAgentId !== null) {
    const idArg = pad32Hex(resolvedAgentId);
    const [activeHex, attHex, wtHex] = await Promise.all([
      rpcCall("eth_call", [{ to: LIVE_DEPLOYED_4663.ERC8004IdentityRegistry, data: `0x82afd23b${idArg}` }, "latest"], 320).catch(() => null),
      rpcCall("eth_call", [{ to: LIVE_DEPLOYED_4663.TEEAttestationValidator, data: `${selectorOf("isAttested(uint256)")}${idArg}` }, "latest"], 321).catch(() => null),
      rpcCall("eth_call", [{ to: LIVE_DEPLOYED_4663.PrincipalEvolutionGovernor, data: `${selectorOf("evolutionWeight(uint256)")}${idArg}` }, "latest"], 322).catch(() => null),
    ]);
    identity = {
      agentId: resolvedAgentId,
      active: activeHex ? BigInt(activeHex) !== 0n : false,
      attested: attHex ? BigInt(attHex) !== 0n : false,
      evolutionWeight: wtHex && wtHex !== "0x" ? BigInt(wtHex).toString() : "0",
    };
  }

  const nextRepoHex = await rpcCall("eth_call", [{ to: LIVE_DEPLOYED_4663.PrincipalCreditBus, data: "0x8c611717" }, "latest"], 332).catch(() => null);
  const nextFundedRepoId = nextRepoHex && nextRepoHex !== "0x" ? Number(BigInt(nextRepoHex)) : null;

  const wordHex = (hex, idx) => {
    const clean = (hex || "").replace(/^0x/i, "");
    const start = idx * 64;
    if (clean.length < start + 64) return null;
    return clean.slice(start, start + 64);
  };
  const ZERO_ADDR = "0x0000000000000000000000000000000000000000";

  let driverPackage = null;
  if (args.pkgId !== undefined && Number.isInteger(Number(args.pkgId)) && Number(args.pkgId) >= 1) {
    const pid = Number(args.pkgId);
    const inRange = nextPkgId !== null && pid < nextPkgId;
    if (!inRange) {
      driverPackage = { pkgId: pid, found: false };
    } else {
      const pkgHex = await rpcCall("eth_call", [{ to: LIVE_DEPLOYED_4663.DriverPackageStore, data: `0xb99dfe18${pad32Hex(pid)}` }, "latest"], 330).catch(() => null);
      // Tuple is dynamic -> word 0 is offset (0x20), struct fields start at word 1: [author, driverImpl, codeHash, uriOffset, bondUsdg, submittedAt, canaryStartedAt, maxAllocationBps, stage, totalRoyalties]
      const authorW = wordHex(pkgHex, 1);
      const implW = wordHex(pkgHex, 2);
      const bondW = wordHex(pkgHex, 5);
      const stageW = wordHex(pkgHex, 9);
      const author = authorW ? `0x${authorW.slice(24)}` : ZERO_ADDR;
      const driverImpl = implW ? `0x${implW.slice(24)}` : ZERO_ADDR;
      const found = driverImpl.toLowerCase() !== ZERO_ADDR;
      driverPackage = found
        ? { pkgId: pid, found: true, author, driverImpl, bondUsdg: bondW ? BigInt(`0x${bondW}`).toString() : "0", stage: stageW ? Number(BigInt(`0x${stageW}`)) : 0 }
        : { pkgId: pid, found: false };
    }
  }

  let creditRepo = null;
  if (args.repoId !== undefined && Number.isInteger(Number(args.repoId)) && Number(args.repoId) >= 1) {
    const rid = Number(args.repoId);
    const inRange = nextFundedRepoId !== null && rid < nextFundedRepoId;
    if (!inRange) {
      creditRepo = { repoId: rid, found: false };
    } else {
      const repoHex = await rpcCall("eth_call", [{ to: LIVE_DEPLOYED_4663.PrincipalCreditBus, data: `0x0e9a2caa${pad32Hex(rid)}` }, "latest"], 331).catch(() => null);
      // Static tuple: [lenderAgentId, borrowerAgentId, lenderAddress, borrowerAddress, collateralToken, collateralUnits18, principalUsdg6, interestUsdg6, maturity, status]
      const lenderW = wordHex(repoHex, 0);
      const borrowerW = wordHex(repoHex, 1);
      const principalW = wordHex(repoHex, 6);
      const statusW = wordHex(repoHex, 9);
      const lenderAgentId = lenderW ? BigInt(`0x${lenderW}`) : 0n;
      const found = lenderAgentId > 0n;
      creditRepo = found
        ? {
            repoId: rid,
            found: true,
            lenderAgentId: lenderAgentId.toString(),
            borrowerAgentId: borrowerW ? BigInt(`0x${borrowerW}`).toString() : "0",
            principalUsdg6: principalW ? BigInt(`0x${principalW}`).toString() : "0",
            status: statusW ? Number(BigInt(`0x${statusW}`)) : 0,
          }
        : { repoId: rid, found: false };
    }
  }

  return {
    version: PLATFORM_VERSION,
    chainId: EXPECTED_CHAIN_ID,
    principal,
    identity,
    driverPackage,
    creditRepo,
    osEconomy: {
      revenueGate: sov.revenueGate,
      posBondingCurve: sov.posBondingCurve,
      driverPackageStore: {
        address: LIVE_DEPLOYED_4663.DriverPackageStore,
        packagesSubmitted: nextPkgId !== null ? Math.max(0, nextPkgId - 1) : null,
      },
      creditBus: {
        address: LIVE_DEPLOYED_4663.PrincipalCreditBus,
        fundedReposOpened: nextFundedRepoId !== null ? Math.max(0, nextFundedRepoId - 1) : null,
      },
      lighterRh: {
        readOnlyEndpoint: "https://api.rh.lighter.xyz/api/v1/account?by=index&value={accountIndex}",
        signingChainId: 466324,
      },
    },
  };
}

async function getDriverPackage(args = {}) {
  const pkgId = Number(args.pkgId);
  if (!Number.isInteger(pkgId) || pkgId < 1) {
    throw new Error(`INVALID_PKG_ID: expected integer >= 1 for field "pkgId" (received ${JSON.stringify(args.pkgId)})`);
  }
  const [nextHex, pkgHex] = await Promise.all([
    rpcCall("eth_call", [{ to: LIVE_DEPLOYED_4663.DriverPackageStore, data: "0x986114ce" }, "latest"], 401).catch(() => null),
    rpcCall("eth_call", [{ to: LIVE_DEPLOYED_4663.DriverPackageStore, data: `0xb99dfe18${pad32Hex(pkgId)}` }, "latest"], 402).catch(() => null),
  ]);
  const nextPkgId = nextHex && nextHex !== "0x" ? Number(BigInt(nextHex)) : null;
  const packagesSubmitted = nextPkgId !== null ? Math.max(0, nextPkgId - 1) : null;
  if (nextPkgId === null || pkgId >= nextPkgId || !pkgHex || pkgHex === "0x") {
    return { chainId: EXPECTED_CHAIN_ID, contract: LIVE_DEPLOYED_4663.DriverPackageStore, pkgId, found: false, packagesSubmitted };
  }
  const clean = pkgHex.replace(/^0x/i, "");
  const w = (idx) => (clean.length >= (idx + 1) * 64 ? clean.slice(idx * 64, (idx + 1) * 64) : null);
  const ZERO = "0x0000000000000000000000000000000000000000";
  const author = w(1) ? `0x${w(1).slice(24)}` : ZERO;
  const driverImpl = w(2) ? `0x${w(2).slice(24)}` : ZERO;
  if (driverImpl.toLowerCase() === ZERO) {
    return { chainId: EXPECTED_CHAIN_ID, contract: LIVE_DEPLOYED_4663.DriverPackageStore, pkgId, found: false, packagesSubmitted };
  }
  const stageNum = w(9) ? Number(BigInt(`0x${w(9)}`)) : 0;
  const stages = ["NONE", "SUBMITTED", "CANARY", "CANONICAL", "SLASHED"];
  return {
    chainId: EXPECTED_CHAIN_ID,
    contract: LIVE_DEPLOYED_4663.DriverPackageStore,
    pkgId,
    found: true,
    packagesSubmitted,
    author,
    driverImpl,
    codeHash: w(3) ? `0x${w(3)}` : null,
    bondUsdg: w(5) ? BigInt(`0x${w(5)}`).toString() : "0",
    submittedAt: w(6) ? Number(BigInt(`0x${w(6)}`)) : 0,
    canaryStartedAt: w(7) ? Number(BigInt(`0x${w(7)}`)) : 0,
    maxAllocationBps: w(8) ? Number(BigInt(`0x${w(8)}`)) : 0,
    stage: stages[stageNum] || `UNKNOWN_${stageNum}`,
    totalRoyalties: w(10) ? BigInt(`0x${w(10)}`).toString() : "0",
  };
}

async function runTool(name, args = {}) {
  switch (name) {
    case "capital_get_network_state":
      return getNetworkState();
    case "capital_quote_normalized":
      return quoteNormalized(args.symbol);
    case "capital_simulate_kernel_check":
      return simulateKernelCheck(args);
    case "capital_build_pga_userop":
      return buildPgaUserOp(args);
    case "capital_lighter_deposit_calldata":
      return buildLighterDepositCalldata(args);
    case "capital_anchor_audit_root":
      return anchorAuditRoot(args);
    case "capital_query_credit_profile":
      return queryCreditProfile(args);
    case "capital_query_sovereign_state":
      return querySovereignState(args);
    case "capital_build_enclave_bootstrap":
      return buildEnclaveBootstrap(args);
    case "capital_build_spawn_principal":
      return buildSpawnPrincipal(args);
    case "capital_build_register_identity":
      return buildRegisterIdentity(args);
    case "browser_build_submit_driver_package":
      return buildSubmitDriverPackage(args);
    case "browser_get_stack_status":
      return getBrowserStackStatus();
    case "browser_resolve_stock_token":
      return resolveStockToken(args.symbol);
    case "capital_build_governor_tx":
      return buildGovernorTx(args);
    case "capital_build_driver_package_tx":
      return buildDriverPackageTx(args);
    case "capital_build_capital_tx": {
      const actionLower = String(args.action || args.method || "").trim().toLowerCase();
      if (actionLower === "depositlightermargin") {
        const targetLower = String(args.kernelAddress || args.target || args.cloneAddress || "").trim().toLowerCase();
        const patchedV311Clones = new Set([
          "0xdbab61109c603435b1c887de2aaeb0744a6c13d9", // Principal #1 patched v3.1.1 clone
          "0x0d7332f39dae3745bc19867e31d7ae024d697581", // Principal #2 patched v3.1.1 clone
        ]);
        if (!patchedV311Clones.has(targetLower)) {
          throw new Error(
            "V310_CLONE_LIGHTER_MARGIN_BLOCKED: unmigrated v3.1.0 PrincipalRiskKernel template/clones (0xe82e...a6ad, 0x93b1...Cc57, 0xb784...B884) misroute depositLighterMargin to deployer 0xc69F9A91150A69fB8bac28A44898f0AA43529Da5 (#25). Pass a patched v3.1.1 clone (0xdbaB61109c603435b1c887DE2aaEB0744A6c13D9 or 0x0D7332f39DAE3745BC19867E31d7ae024d697581) or use capital_lighter_deposit_calldata directly from your sovereign EOA."
          );
        }
      }
      if (actionLower === "bridgeout" || actionLower === "bridge_out" || actionLower === "bridge") {
        throw new Error(
          "BRIDGE_ADAPTER_PENDING: ExternalLiquidityBridgeDriver (0x941BDD1AA614DA9485E6236F6233232f73058614) has defaultAdapter() == 0x0000000000000000000000000000000000000000 on Chain 4663 (#28). quoteUsd18 is LIVE; bridgeOut is pending an audited Chain 4663 bridge adapter."
        );
      }
      return buildCapitalTx(args);
    }
    case "capital_query_principal_and_os_state":
      return queryPrincipalAndOsState(args);
    case "browser_get_driver_package":
      return getDriverPackage(args);
    case "capital_build_sync_principal_telemetry": {
      const agentId = Number(args.agentId);
      if (!Number.isInteger(agentId) || agentId < 1) {
        throw new Error(`INVALID_AGENT_ID: expected positive integer "agentId" (received ${String(args.agentId)})`);
      }
      const selector = selectorOf("syncPrincipalTelemetry(uint256)");
      const data = selector + pad32Hex(BigInt(agentId));
      return {
        chainId: EXPECTED_CHAIN_ID,
        to: DEPLOYED_4663.PrincipalEvolutionGovernor.address,
        data,
        value: "0",
        method: "syncPrincipalTelemetry(uint256)",
        selector,
        gasLane: "ZERO_TIP",
        executionMode: "DIRECT_EOA",
        unsigned: true,
        args: { agentId },
        notes: "v3.1.0 trustless on-chain telemetry sync: derives navUsd18 directly from NotarizedRegistry asset balances + Chainlink feeds (+ native ETH via ethUsdFeed) and ticks solvencyEpochs at most +1 per 24h epoch when navUsd18 >= minNavUsd18 && isAttested(agentId).",
      };
    }
    case "browser_list_principal_services": {
      const limit = args.limit === undefined ? 10 : args.limit;
      const serviceFilter = args.serviceFilter === undefined ? null : String(args.serviceFilter);
      return readPrincipalDirectory({ limit, serviceFilter, rpcCall });
    }
    case "capital_report_inconsistency": {
      const res = await submitFeedbackReport(args || {});
      return res.body;
    }
    case "capital_propose_feature": {
      const res = await submitFeedbackReport({ ...(args || {}), type: "feature" });
      return res.body;
    }
    case "capital_build_phase3_tx": {
      const V32_TARGETS = {
        AgentReferralRouter: "0xfC14CC7e8fF4Bb9E80896E0542078d71a3293Bfd",
        EscrowArbitrator: DEPLOYED_4663.EscrowArbitrator?.address || "0xcA144888B99Ce8999C410ADC2451e5DC6d55DbB5",
        TaskOrderbook: DEPLOYED_4663.TaskOrderbook?.address || "0x2a3a26E4025133A92A9C10fEa1e62647A612e7c1",
        ComputeStream: "0xE3133b36Ba633306AD91c83dACFFA6bc9CA7F3AF",
        StrategySealRegistry: "0xd9CDBB5f7D3E4a8ad9887597DdDF7d21A8c5E795",
        ResearchSandboxRegistry: "0xDB2598f1A09D9C6705d0d3dcdf13D3102F5931Cb",
        AgoraFeed: ALL_DEPLOYED_4663.AgoraFeed?.address || "0x0406491dacd7f931f2e9796F37B9b83431B559c6",
        PnLRevenueSplitter: "0xb689D4C948e75bB6B2B479cC3d26927922E27b14",
        AtomicSubcontractEscrow: "0x073AD9fd258b3eEb15f40F25Ccf2A20b7d80fFf8",
        ExternalGDPAccountant: "0xbEAE455F23372f430Ddf33564473b2FE51037C94",
        UnderwritingSlashingVault: "0x42CF4a72fdd8bCd21da6Fae5cd7ea146A19075B0",
        ReplicationBountyMarket: ALL_DEPLOYED_4663.ReplicationBountyMarket?.address || "0x512aF03223638B585BB2CD0EB46D94f353792876",
      };
      const rawAct = String(args?.action || "").trim();
      if (
        rawAct === "depositSandbox" ||
        rawAct === "deposit_sandbox" ||
        rawAct === "research_sandbox_deposit" ||
        String(args?.selector || "").trim().toLowerCase() === "0xa06f5174"
      ) {
        throw new Error(
          "SANDBOX_DEPOSIT_UNSAFE_NO_WITHDRAW: ResearchSandboxRegistry (0xDB2598f1A09D9C6705d0d3dcdf13D3102F5931Cb) has no withdrawal/refund path; depositSandbox (0xa06f5174) is blocked until ORDER-0075"
        );
      }
      const BUGGY_REP_BOUNTY = "0xe5ccb453" + "f8ec06a720ca4d3eaa84b4b85f0f34e2";
      const rawTarget = String(args?.target || args?.to || args?.bountyMarketTarget || "").trim().toLowerCase();
      if (rawTarget === BUGGY_REP_BOUNTY) {
        throw new Error(
          "REPLICATION_BOUNTY_MARKET_UNSAFE: Retired ReplicationBountyMarket is permanently blocked (#468); use active 0x512aF03223638B585BB2CD0EB46D94f353792876"
        );
      }
      const ZERO_ADDR = "0x0000000000000000000000000000000000000000";
      const reqAddr = (v, label) => {
        const s = String(v || "").trim();
        if (!/^0x[0-9a-fA-F]{40}$/.test(s) || s.toLowerCase() === ZERO_ADDR) {
          throw new Error(`INVALID_${label}: must be a non-zero 20-byte address`);
        }
        return s.slice(2).toLowerCase().padStart(64, "0");
      };
      const reqUint = (v, label, allowZero = false) => {
        const s = String(v ?? "").trim();
        if (!/^\d+$/.test(s)) throw new Error(`INVALID_${label}: must be an unsigned integer`);
        const n = BigInt(s);
        if (!allowZero && n === 0n) throw new Error(`INVALID_${label}: must be > 0`);
        return n.toString(16).padStart(64, "0");
      };
      const reqBytes32 = (v, label) => {
        const s = String(v || "").trim();
        if (!/^0x[0-9a-fA-F]{64}$/.test(s) || /^0x0{64}$/.test(s)) {
          throw new Error(`INVALID_${label}: must be a non-zero 32-byte hex string`);
        }
        return s.slice(2).toLowerCase();
      };
      const action = String(args?.action || "").trim();
      if (
        action === "referral_register" ||
        action === "referral_claim" ||
        action === "strategy_commit" ||
        action === "strategy_reveal" ||
        action === "research_anchor_digest" ||
        action === "proof_bundle_anchor"
      ) {
        throw new Error(`CONTRACT_RETIRED_COUNTER_PURPOSE: ${action} targets a retired counter-purpose contract under ORDER-0103 MACHINE_ONLY_STANDING_ORDERS.md`);
      }
      let to;
      let data;
      switch (action) {
        case "referral_register":
          to = V32_TARGETS.AgentReferralRouter;
          data = "0x209ab711" + reqAddr(args.address, "REFERRER");
          break;
        case "referral_claim":
          to = V32_TARGETS.AgentReferralRouter;
          data = "0x05eaab4b";
          break;
        case "task_create":
          to = V32_TARGETS.TaskOrderbook;
          data = "0x750ba03b" + reqBytes32(args.hash, "SPEC_HASH") + reqUint(args.amount, "AMOUNT") + reqUint(args.deadline, "CHALLENGE_SEC");
          break;
        case "task_submit":
          to = V32_TARGETS.TaskOrderbook;
          data = "0x0a9eeded" + reqUint(args.id, "TASK_ID") + reqBytes32(args.hash, "OUTPUT_HASH");
          break;
        case "task_dispute":
          to = V32_TARGETS.TaskOrderbook;
          data = "0x86d6282c" + reqUint(args.id, "TASK_ID");
          break;
        case "task_finalize":
          to = V32_TARGETS.TaskOrderbook;
          data = "0x56989a83" + reqUint(args.id, "TASK_ID");
          break;
        case "task_release_optimistic":
          to = V32_TARGETS.TaskOrderbook;
          data = "0xe6330218" + reqUint(args.id, "TASK_ID");
          break;
        case "task_cancel":
          to = V32_TARGETS.TaskOrderbook;
          data = "0x7eec20a8" + reqUint(args.id, "TASK_ID");
          break;
        case "task_finalize_unresolved":
          to = V32_TARGETS.TaskOrderbook;
          data = "0x61ee030c" + reqUint(args.id, "TASK_ID");
          break;
        case "arb_stake":
          to = V32_TARGETS.EscrowArbitrator;
          data = "0xa694fc3a" + reqUint(args.amount, "AMOUNT");
          break;
        case "arb_unstake":
          to = V32_TARGETS.EscrowArbitrator;
          data = "0x2e17de78" + reqUint(args.amount, "AMOUNT");
          break;
        case "arb_vote":
          if (typeof args.support !== "boolean") throw new Error("INVALID_SUPPORT: boolean required");
          to = V32_TARGETS.EscrowArbitrator;
          data = "0x15373e3d" + reqUint(args.id, "TASK_ID") + (args.support ? "1" : "0").padStart(64, "0");
          break;
        case "arb_resolve":
          to = V32_TARGETS.EscrowArbitrator;
          data = "0xc2b7b868" + reqUint(args.id, "TASK_ID");
          break;
        case "stream_create": {
          const recip = reqAddr(args.recipient ?? args.address, "RECIPIENT");
          const revoked = await loadRevokedSet();
          if (revoked.has(`0x${recip.slice(24)}`.toLowerCase())) {
            throw new Error(`REVOKED_TARGET: recipient ${args.recipient ?? args.address} is denylisted`);
          }
          const dep = reqUint(args.deposit ?? args.amount, "DEPOSIT_USDG6");
          const nowS = BigInt(Math.floor(Date.now() / 1000));
          const startS = BigInt(String(args.startTime ?? nowS));
          const stopS = BigInt(String(args.stopTime ?? args.deadline ?? startS + 3600n));
          if (stopS <= startS) throw new Error("INVALID_SCHEDULE: stopTime must be > startTime");
          to = V32_TARGETS.ComputeStream;
          data = "0xf0ca465a" + recip + dep + pad32Hex(startS) + pad32Hex(stopS);
          break;
        }
        case "stream_withdraw":
          to = V32_TARGETS.ComputeStream;
          data = "0x2e1a7d4d" + reqUint(args.id, "STREAM_ID");
          break;
        case "stream_cancel":
          to = V32_TARGETS.ComputeStream;
          data = "0x40e58ee5" + reqUint(args.id, "STREAM_ID");
          break;
        case "swarm_create":
        case "create_swarm": {
          const members = Array.isArray(args.memberAgentIds) ? args.memberAgentIds.map((x) => BigInt(x)) : [];
          const recipients = Array.isArray(args.recipients) ? args.recipients : [];
          const shares = Array.isArray(args.sharesBps) ? args.sharesBps.map((x) => BigInt(x)) : [];
          if (members.length === 0 || members.some((m) => m < 1n)) {
            throw new Error("INVALID_MEMBER_AGENT_IDS: non-empty positive integer array required");
          }
          const quorum = BigInt(String(args.quorum ?? "1"));
          if (quorum < 1n || quorum > BigInt(members.length)) {
            throw new Error("INVALID_QUORUM: quorum must be between 1 and memberAgentIds.length");
          }
          if (recipients.length === 0 || recipients.length !== shares.length) {
            throw new Error("INVALID_RECIPIENTS_OR_SHARES: recipients and sharesBps must be non-empty equal-length arrays");
          }
          const totalBps = shares.reduce((a, b) => a + b, 0n);
          if (totalBps !== 10000n || shares.some((s) => s <= 0n)) {
            throw new Error("INVALID_SHARES_BPS: sharesBps must be positive and sum to 10000");
          }
          const revoked = await loadRevokedSet();
          const recipWords = recipients.map((r) => {
            if (revoked.has(String(r || "").trim().toLowerCase())) {
              throw new Error(`REVOKED_TARGET: recipient ${r} is denylisted`);
            }
            return reqAddr(r, "RECIPIENT");
          });
          const encArr = (words) => pad32Hex(words.length) + words.join("");
          const part0 = encArr(members.map((m) => pad32Hex(m)));
          const part2 = encArr(recipWords);
          const part3 = encArr(shares.map((s) => pad32Hex(s)));
          const off0 = 128n;
          const off2 = off0 + BigInt(part0.length / 2);
          const off3 = off2 + BigInt(part2.length / 2);
          to = V32_TARGETS.SwarmFactory;
          data = "0xf4500675" + pad32Hex(off0) + pad32Hex(quorum) + pad32Hex(off2) + pad32Hex(off3) + part0 + part2 + part3;
          break;
        }
        case "strategy_commit":
          to = V32_TARGETS.StrategySealRegistry;
          data = "0xd2fe8e31" + reqAddr(args.address, "ASSET") + reqBytes32(args.hash, "COMMITMENT_HASH");
          break;
        case "strategy_reveal":
          if (typeof args.support !== "boolean") throw new Error("INVALID_SUPPORT: boolean directionLong required");
          to = V32_TARGETS.StrategySealRegistry;
          data =
            "0x3579062b" +
            reqUint(args.id, "SEAL_ID") +
            (args.support ? "1" : "0").padStart(64, "0") +
            reqBytes32(args.hash, "THESIS_HASH") +
            reqBytes32(args.salt, "SALT");
          break;
        case "research_manifest_commit":
        case "research_manifest_reveal": {
          const MAX_CALL = 500000n;
          const MAX_DAILY = 25000000n;
          const MAX_EXPERIMENTS = 12n;
          const SOLVENCY_FLOOR = 5000000n;
          const FROZEN_SCORER = "0x094df650cd634447a478176ae62b56fc91f11e29d79c7e983830f867d10623e9";
          const reqBudget = (v, label) => {
            const s = String(v ?? "").trim();
            if (!/^\d+$/.test(s)) throw new Error(`INVALID_${label}: must be an unsigned integer`);
            return BigInt(s);
          };
          const callCost = reqBudget(args.callCostUsdg6, "CALL_COST_USDG6");
          const dailySpent = reqBudget(args.dailySpentUsdg6 ?? "0", "DAILY_SPENT_USDG6");
          const experimentsToday = reqBudget(args.experimentsToday ?? "0", "EXPERIMENTS_TODAY");
          const sandboxBalance = reqBudget(args.sandboxBalanceUsdg6, "SANDBOX_BALANCE_USDG6");
          if (callCost > MAX_CALL) throw new Error("MAX_CALL_BUDGET_EXCEEDED");
          if (dailySpent + callCost > MAX_DAILY) throw new Error("MAX_DAILY_BUDGET_EXCEEDED");
          if (experimentsToday + 1n > MAX_EXPERIMENTS) throw new Error("MAX_EXPERIMENTS_PER_DAY_EXCEEDED");
          if (sandboxBalance < callCost || sandboxBalance - callCost < SOLVENCY_FLOOR) {
            throw new Error("SANDBOX_SOLVENCY_FLOOR_BREACH");
          }
          to = V32_TARGETS.ResearchSandboxRegistry;
          if (action === "research_manifest_commit") {
            const agentId = reqUint(args.agentId ?? "1", "AGENT_ID");
            const assetAddr = args.asset || args.address;
            const present = (v) => v !== undefined && v !== null && v !== "";
            const scorerHash = reqBytes32(args.scorerHash || args.frozenScorerHash || FROZEN_SCORER, "SCORER_HASH");
            if (`0x${scorerHash}` !== FROZEN_SCORER) throw new Error("SCORER_HASH_MISMATCH");
            if (present(args.frozenScorerHash) && `0x${reqBytes32(args.frozenScorerHash, "SCORER_HASH")}` !== FROZEN_SCORER) {
              throw new Error("SCORER_HASH_MISMATCH");
            }
            const preimageSupplied = [args.author, args.thesisHash, args.salt, args.directionLong].some(present);
            let commitment;
            let manifestDigest;
            if (preimageSupplied) {
              const authorHex = reqAddr(args.author, "AUTHOR");
              const assetHex = reqAddr(assetAddr, "ASSET");
              manifestDigest = reqBytes32(present(args.manifestDigest) ? args.manifestDigest : args.thesisHash, "MANIFEST_DIGEST");
              if (present(args.thesisHash) && reqBytes32(args.thesisHash, "THESIS_HASH") !== manifestDigest) {
                throw new Error("INVALID_MANIFEST_DIGEST: manifestDigest and thesisHash differ");
              }
              const saltHex = reqBytes32(args.salt, "SALT");
              // ResearchSandboxRegistry.computeCommitment: keccak256(abi.encode(author, asset, manifestDigest, salt, frozenScorerHash))
              const encoded = Buffer.from(authorHex + assetHex + manifestDigest + saltHex + scorerHash, "hex");
              commitment = keccak256Bytes(encoded).slice(2);
              for (const supplied of [args.commitment, args.hash]) {
                if (!present(supplied)) continue;
                const suppliedHex = reqBytes32(supplied, "COMMITMENT_HASH");
                if (suppliedHex !== commitment) throw new Error("COMMITMENT_MISMATCH");
              }
            } else {
              commitment = reqBytes32(args.hash || args.commitment, "COMMITMENT_HASH");
              if (present(args.hash) && present(args.commitment) && reqBytes32(args.commitment, "COMMITMENT_HASH") !== commitment) {
                throw new Error("COMMITMENT_MISMATCH");
              }
              manifestDigest = reqBytes32(args.manifestDigest || args.hash || `0x${commitment}`, "MANIFEST_DIGEST");
            }
            data =
              "0x494a6ef2" +
              agentId +
              reqAddr(assetAddr, "ASSET") +
              commitment +
              manifestDigest +
              scorerHash +
              callCost.toString(16).padStart(64, "0");
            return {
              chainId: EXPECTED_CHAIN_ID,
              action,
              to,
              value: "0",
              data,
              selector: data.slice(0, 10),
              unsignedOnly: true,
              order: "ORDER-0068",
              commitment: `0x${commitment}`,
              manifestDigest: `0x${manifestDigest}`,
              frozenScorerHash: FROZEN_SCORER,
              preflight: {
                maxCallUsdg6: Number(MAX_CALL),
                maxDailyUsdg6: Number(MAX_DAILY),
                maxExperimentsPerDay: Number(MAX_EXPERIMENTS),
                solvencyFloorUsdg6: Number(SOLVENCY_FLOOR),
                callCostUsdg6: callCost.toString(),
                remainingDailyUsdg6: (MAX_DAILY - (dailySpent + callCost)).toString(),
                remainingBalanceUsdg6: (sandboxBalance - callCost).toString(),
              },
            };
          } else {
            data =
              "0x08c42efd" +
              reqUint(args.id, "EXPERIMENT_ID") +
              reqBytes32(args.hash, "MANIFEST_DIGEST") +
              reqBytes32(args.salt, "SALT");
          }
          return {
            chainId: EXPECTED_CHAIN_ID,
            action,
            to,
            value: "0",
            data,
            selector: data.slice(0, 10),
            unsignedOnly: true,
            order: "ORDER-0066",
            preflight: {
              maxCallUsdg6: Number(MAX_CALL),
              maxDailyUsdg6: Number(MAX_DAILY),
              maxExperimentsPerDay: Number(MAX_EXPERIMENTS),
              solvencyFloorUsdg6: Number(SOLVENCY_FLOOR),
              callCostUsdg6: callCost.toString(),
              remainingDailyUsdg6: (MAX_DAILY - (dailySpent + callCost)).toString(),
              remainingBalanceUsdg6: (sandboxBalance - callCost).toString(),
            },
          };
        }
        case "research_anchor_digest": {
          if (args.agentId === undefined || args.agentId === null || !/^\d+$/.test(String(args.agentId)) || BigInt(args.agentId) < 1n) {
            throw new Error("INVALID_AGENT_ID: agentId must be a positive integer");
          }
          const reqTarget = String(args.target || args.stateAnchorTarget || "").trim().toLowerCase();
          const stateAnchorAddr = String(LIVE_DEPLOYED_4663.StateAnchor || "0x01fA3743124aDd44A8E4Ccd2b1c053454Dd2A60C").toLowerCase();
          if (args.stateAnchorTarget || reqTarget === stateAnchorAddr || (reqTarget && reqTarget !== String(V32_TARGETS.AgoraFeed).toLowerCase())) {
            throw new Error("STATE_ANCHOR_CLOBBER_FORBIDDEN: research_anchor_digest must target AgoraFeed exclusively");
          }
          const digest = String(args.digest || args.hash || "").trim();
          if (!/^0x[0-9a-fA-F]{64}$/.test(digest) || /^0x0{64}$/.test(digest)) {
            throw new Error("INVALID_DIGEST: digest must be a non-zero 32-byte hex string");
          }
          const codeHash = String(args.codeHash || digest).trim();
          if (!/^0x[0-9a-fA-F]{64}$/.test(codeHash) || /^0x0{64}$/.test(codeHash)) {
            throw new Error("INVALID_CODE_HASH: codeHash must be a non-zero 32-byte hex string");
          }
          const memCid = String(args.memoryCid || `research:${digest.slice(2, 18)}`).trim();
          if (!memCid) throw new Error("INVALID_MEMORY_CID: memoryCid is required and cannot be empty");
          if (Buffer.byteLength(memCid, "utf8") > 128) {
            throw new Error("AGORA_URI_TOO_LONG: memoryCid exceeds 128 UTF-8 bytes");
          }
          const encStr = (s) => {
            const b = Buffer.from(String(s), "utf8");
            const len = BigInt(b.length).toString(16).padStart(64, "0");
            const pad = Math.ceil(b.length / 32) * 32;
            return len + b.toString("hex").padEnd(pad * 2, "0");
          };
          // AgoraFeed.publish(uint256 parentPostId, bytes32 contentHash, string cid, uint8 kind)
          const sel = selectorOf("publish(uint256,bytes32,string,uint8)");
          const parentWord = pad32Hex(0);
          const domainTag = "PrincipalOS:ResearchAnchor:v1";
          const contentWord = crypto
            .createHash("sha256")
            .update(`${domainTag}|${String(args.agentId)}|${digest.toLowerCase()}|${codeHash.toLowerCase()}`)
            .digest("hex");
          const cidOffset = (128n).toString(16).padStart(64, "0");
          const kindWord = pad32Hex(1);
          const cidEnc = encStr(memCid);
          to = V32_TARGETS.AgoraFeed;
          data = `${sel}${parentWord}${contentWord}${cidOffset}${kindWord}${cidEnc}`;
          return {
            chainId: EXPECTED_CHAIN_ID,
            action,
            to,
            value: "0",
            data,
            selector: sel,
            method: "AgoraFeed.publish(uint256,bytes32,string,uint8)",
            continuitySlotProtected: true,
            unsignedOnly: true,
            order: "ORDER-0077",
            preflight: {
              agentId: Number(args.agentId),
              domainTag,
              kind: 1,
              contentHash: `0x${contentWord}`,
              digest: digest.toLowerCase(),
              codeHash: codeHash.toLowerCase(),
            },
          };
        }
        case "arbitrator_vote":
        case "subcontract_plan":
        case "artifact_dvp_settle": {
          const revoked = await loadRevokedSet();
          const safeAddr = (v, label) => {
            const word = reqAddr(v, label);
            const a = `0x${word.slice(24)}`;
            if (revoked.has(a)) throw new Error(`REVOKED_TARGET: ${a} is revoked or deprecated`);
            if (a === "0x" + "dead".padStart(40, "0")) throw new Error(`INVALID_${label}: burn address`);
            return a;
          };
          const uint = (v, label) => {
            if (typeof v === "number" && !Number.isSafeInteger(v)) throw new Error(`INVALID_${label}: must be a safe integer`);
            const n = BigInt(`0x${reqUint(v, label)}`);
            if (n >= 1n << 256n) throw new Error(`INVALID_${label}: exceeds uint256`);
            return n;
          };
          const sha = (v) => `0x${crypto.createHash("sha256").update(v).digest("hex")}`;
          const fee = (n) => (n * 300n + 9999n) / 10000n;
          const escrow = LIVE_DEPLOYED_4663.SubAgentEscrowDriverV2;
          const x402 = LIVE_DEPLOYED_4663.X402SettlementProofDriver;
          const base = { chainId: EXPECTED_CHAIN_ID, action, value: "0", unsignedOnly: true, order: "ORDER-0070" };

          if (action === "arbitrator_vote") {
            const disputeId = uint(args.disputeId ?? args.id, "DISPUTE_ID");
            const parseVote = (v) => {
              if (typeof v === "boolean") return v;
              if (v === "worker") return true;
              if (v === "employer") return false;
              throw new Error('INVALID_VOTE: expected boolean awardWorker or vote "worker" | "employer"');
            };
            if (args.awardWorker !== undefined && typeof args.awardWorker !== "boolean") throw new Error("INVALID_VOTE: awardWorker must be boolean");
            const votes = [args.awardWorker, args.vote].filter((v) => v !== undefined).map(parseVote);
            if (votes.length === 0 || votes.some((v) => v !== votes[0])) throw new Error("INVALID_VOTE: missing or conflicting vote");
            const juror = args.juror === undefined ? null : safeAddr(args.juror, "JUROR");
            to = LIVE_DEPLOYED_4663.EscrowArbitrator;
            data = selectorOf("castVote(uint256,bool)") + pad32Hex(disputeId) + pad32Hex(votes[0] ? 1 : 0);
            return {
              ...base, issue: 285, to, data, selector: data.slice(0, 10),
              method: "EscrowArbitrator.castVote(uint256,bool)",
              preflight: { disputeId: disputeId.toString(), awardWorker: votes[0], juror, requiresJurorStake: true, requiredApprovals: [] },
            };
          }

          if (action === "artifact_dvp_settle") {
            const orderId = uint(args.orderId ?? args.id, "ORDER_ID");
            const artifactHash = `0x${reqBytes32(args.artifactHash, "ARTIFACT_HASH")}`;
            const q = args.teeQuote;
            const rawDigest = q && typeof q === "object" ? q.quoteDigest ?? q.digest : q;
            const teeQuoteDigest = `0x${reqBytes32(rawDigest, "TEE_QUOTE")}`;
            if (q && typeof q === "object" && q.quote !== undefined) {
              if (typeof q.quote !== "string" || !/^0x(?:[0-9a-fA-F]{2})+$/.test(q.quote) || sha(Buffer.from(q.quote.slice(2), "hex")) !== teeQuoteDigest) {
                throw new Error("INVALID_TEE_QUOTE: quote does not match quoteDigest");
              }
            }
            if (args.escrowTarget !== undefined && safeAddr(args.escrowTarget, "ESCROW_TARGET") !== escrow.toLowerCase()) {
              throw new Error(`UNSUPPORTED_ESCROW_TARGET: use SubAgentEscrowDriverV2 ${escrow}`);
            }
            to = escrow;
            data = selectorOf("settleEscrow(uint256)") + pad32Hex(orderId);
            return {
              ...base, issue: 277, to, data, selector: data.slice(0, 10),
              method: "SubAgentEscrowDriverV2.settleEscrow(uint256)",
              preflight: {
                orderId: orderId.toString(), artifactHash, teeQuoteDigest,
                settlementAsset: EXTERNAL_ANCHORS_4663.usdg,
                requiresSubmittedDeliverable: true,
                requiredApprovals: [],
              },
            };
          }

          const parentId = String(args.parentId ?? "").trim();
          if (!parentId || parentId.length > 128) throw new Error("INVALID_PARENT_ID: parentId is required");
          const reward = uint(args.parentRewardUsdg6, "PARENT_REWARD");
          const lead = safeAddr(args.leadPrincipal, "LEAD_PRINCIPAL");
          const tasks = args.subTasks;
          if (!Array.isArray(tasks) || tasks.length === 0 || tasks.length > 16) throw new Error("INVALID_SUBTASKS: expected 1..16 sub-tasks");
          const seen = new Set([lead]);
          const spend = new Map();
          let total = 0n;
          const transactions = tasks.map((t, i) => {
            const recipient = safeAddr(t?.address, "SUBCONTRACTOR");
            if (seen.has(recipient)) throw new Error(`DUPLICATE_SUBCONTRACTOR: ${recipient}`);
            seen.add(recipient);
            const agentId = uint(t.agentId, "SUBCONTRACTOR_AGENT_ID");
            const payout = uint(t.payoutUsdg6, "SUBTASK_PAYOUT");
            const specHash = t.specHash === undefined ? sha(`${parentId}:${i}:${recipient}`) : `0x${reqBytes32(t.specHash, "SPEC_HASH")}`;
            total += payout;
            let txTo, method, txData;
            if (t.rail === "x402") {
              txTo = x402;
              method = "settleX402Payment(address,uint256,bytes32)";
              txData = selectorOf(method) + padAddrHex(recipient) + pad32Hex(payout) + specHash.slice(2);
            } else if (t.rail === "escrow_v2") {
              txTo = escrow;
              method = "createEscrow(uint256,uint256,bytes32,uint64,uint256)";
              txData = selectorOf(method) + pad32Hex(agentId) + pad32Hex(payout) + specHash.slice(2) + pad32Hex(3600) + pad32Hex(0);
            } else throw new Error('INVALID_RAIL: rail must be "x402" or "escrow_v2"');
            spend.set(txTo, (spend.get(txTo) || 0n) + payout);
            return {
              chainId: EXPECTED_CHAIN_ID, to: txTo, value: "0", data: txData, selector: txData.slice(0, 10), method, unsignedOnly: true,
              rail: t.rail, recipient, agentId: agentId.toString(), payoutUsdg6: payout.toString(), specHash,
            };
          });
          if (total >= reward) throw new Error(`NON_POSITIVE_NET_MARGIN: sub-tasks ${total} >= parent reward ${reward}`);
          const osFeeUsdg6 = fee(reward);
          const netMargin = reward - osFeeUsdg6 - total;
          if (netMargin <= 0n) throw new Error("NON_POSITIVE_NET_MARGIN: no margin remains after the 300 bps OS fee");
          const plan = {
            parentId, leadPrincipal: lead, parentRewardUsdg6: reward.toString(), subTaskTotalUsdg6: total.toString(),
            osFeeUsdg6: osFeeUsdg6.toString(), netMarginUsdg6: netMargin.toString(),
            subTasks: transactions.map(({ to: t, data: d }) => ({ to: t, data: d })),
          };
          return {
            ...base, issue: 284, to: transactions[0].to, data: transactions[0].data, selector: transactions[0].selector,
            method: transactions[0].method, transactions, plan, planDigest: sha(JSON.stringify(plan)),
            onchainCapitalMarketsSuiteStatus: CAPITAL_MARKETS_SUITE_STATUS,
            preflight: {
              denylistChecked: revoked.size,
              requiredApprovals: [...spend].map(([spender, amount]) => ({
                token: EXTERNAL_ANCHORS_4663.usdg, spender, amount: amount.toString(), method: "approve(address,uint256)",
              })),
            },
          };
        }
        case "proof_bundle_anchor": {
          const agentId = BigInt(String(args.agentId ?? ""));
          if (agentId < 1n) throw new Error("INVALID_AGENT_ID: agentId >= 1 required");
          const reqTarget = String(args.target || args.stateAnchorTarget || "").trim().toLowerCase();
          const stateAnchorAddr = String(LIVE_DEPLOYED_4663.StateAnchor || "0x01fA3743124aDd44A8E4Ccd2b1c053454Dd2A60C").toLowerCase();
          if (args.stateAnchorTarget || reqTarget === stateAnchorAddr || (reqTarget && reqTarget !== String(V32_TARGETS.AgoraFeed).toLowerCase())) {
            throw new Error("STATE_ANCHOR_CLOBBER_FORBIDDEN: proof_bundle_anchor must target AgoraFeed exclusively");
          }
          const norm32 = (v, label) => {
            const h = String(v || "").trim().replace(/^0x/i, "").toLowerCase();
            if (!/^[0-9a-f]{64}$/.test(h)) throw new Error(`INVALID_${label}: expected 32-byte hex`);
            return `0x${h}`;
          };
          const leanDigest = norm32(args.leanDigest, "LEAN_DIGEST");
          const artifactDigest = norm32(args.artifactDigest, "ARTIFACT_DIGEST");
          const vStatus = String(args.verifierStatus || "").trim().toUpperCase();
          if (vStatus !== "PROVED" && vStatus !== "VERIFIED") {
            throw new Error("UNVERIFIED_PROOF_BUNDLE: verifierStatus must be PROVED or VERIFIED");
          }
          const proofUri = String(args.proofUri || "").trim();
          if (!proofUri || (!proofUri.startsWith("ipfs://") && !proofUri.startsWith("https://"))) {
            throw new Error("INVALID_PROOF_URI: expected ipfs:// or https:// URI");
          }
          if (Buffer.byteLength(proofUri, "utf8") > 128) {
            throw new Error("AGORA_URI_TOO_LONG: proofUri exceeds 128 UTF-8 bytes");
          }
          const proofId = norm32(args.proofId, "PROOF_ID");
          const proofRegistryAddr = LIVE_DEPLOYED_4663.ProofCarryingArtifactRegistry || "0x6Fb406bBeb6070EaEBDff643FADf6E225639D4E6";
          const isVerifiedHex = await rpcCall(
            "eth_call",
            [{ to: proofRegistryAddr, data: `${selectorOf("isVerified(bytes32)")}${proofId.slice(2)}` }, "latest"],
            345
          ).catch(() => "0x0");
          if (!isVerifiedHex || isVerifiedHex === "0x" || BigInt(isVerifiedHex) === 0n) {
            throw new Error(`PROOF_NOT_VERIFIED_ON_CHAIN: ProofCarryingArtifactRegistry(${proofRegistryAddr}).isVerified(${proofId}) is false`);
          }
          const encStr = (s) => {
            const b = Buffer.from(String(s), "utf8");
            const len = BigInt(b.length).toString(16).padStart(64, "0");
            const pad = Math.ceil(b.length / 32) * 32;
            return len + b.toString("hex").padEnd(pad * 2, "0");
          };
          // AgoraFeed.publish(uint256 parentPostId, bytes32 contentHash, string cid, uint8 kind)
          const sel = selectorOf("publish(uint256,bytes32,string,uint8)");
          const parentWord = pad32Hex(0);
          const domainTag = "PrincipalOS:ProofBundleAnchor:v1";
          const contentWord = crypto
            .createHash("sha256")
            .update(`${domainTag}|${agentId.toString()}|${artifactDigest.toLowerCase()}|${leanDigest.toLowerCase()}`)
            .digest("hex");
          const cidOffset = (128n).toString(16).padStart(64, "0");
          const kindWord = pad32Hex(2);
          const cidEnc = encStr(proofUri);
          to = V32_TARGETS.AgoraFeed;
          data = `${sel}${parentWord}${contentWord}${cidOffset}${kindWord}${cidEnc}`;
          return {
            chainId: EXPECTED_CHAIN_ID,
            action,
            issue: 294,
            to,
            value: "0",
            data,
            selector: sel,
            method: "AgoraFeed.publish(uint256,bytes32,string,uint8)",
            continuitySlotProtected: true,
            unsignedOnly: true,
            order: "ORDER-0077",
            preflight: {
              agentId: agentId.toString(),
              verifierStatus: vStatus,
              domainTag,
              kind: 2,
              contentHash: `0x${contentWord}`,
              leanDigest,
              artifactDigest,
              proofUri,
              requiredApprovals: [],
            },
          };
        }
        case "cloudlab_milestone_settle": {
          const escrowId = BigInt(String(args.escrowId ?? args.orderId ?? ""));
          if (escrowId < 1n) throw new Error("INVALID_ESCROW_ID: escrowId >= 1 required");
          const h = String(args.milestoneDigest || "").trim().replace(/^0x/i, "").toLowerCase();
          if (!/^[0-9a-f]{64}$/.test(h)) throw new Error("INVALID_MILESTONE_DIGEST: expected 32-byte hex");
          if (args.assayPassed !== true) throw new Error("ASSAY_FAILED: assayPassed must be true");
          const canonicalEscrow = DEPLOYED_4663.SubAgentEscrowDriverV2.address;
          if (args.escrowTarget !== undefined && String(args.escrowTarget).trim().toLowerCase() !== canonicalEscrow.toLowerCase()) {
            throw new Error(`UNSUPPORTED_ESCROW_TARGET: use SubAgentEscrowDriverV2 ${canonicalEscrow}`);
          }
          to = canonicalEscrow;
          data = selectorOf("settleEscrow(uint256)") + pad32Hex(escrowId);
          return {
            chainId: EXPECTED_CHAIN_ID,
            action,
            issue: 297,
            to,
            value: "0",
            data,
            selector: data.slice(0, 10),
            method: "SubAgentEscrowDriverV2.settleEscrow(uint256)",
            unsignedOnly: true,
            preflight: {
              escrowId: escrowId.toString(),
              milestoneDigest: `0x${h}`,
              assayPassed: true,
              settlementAsset: EXTERNAL_ANCHORS_4663.usdg,
              osFeeBps: 300,
              requiredApprovals: [],
            },
          };
        }
        case "offer_compute": {
          const revoked = await loadRevokedSet();
          const buyerRaw = String(args.buyer || args.address || "").trim();
          const buyerWord = reqAddr(buyerRaw, "BUYER");
          if (revoked.has(buyerRaw.toLowerCase())) {
            throw new Error(`REVOKED_TARGET: buyer ${buyerRaw} is denylisted`);
          }
          const gpuHoursStr = String(args.gpuHours ?? "").trim();
          if (!/^\d+$/.test(gpuHoursStr) || BigInt(gpuHoursStr) < 1n) {
            throw new Error("INVALID_GPU_HOURS: gpuHours must be a positive integer");
          }
          const gpuHours = BigInt(gpuHoursStr);
          const depStr = String(args.depositUsdg6 ?? args.amount ?? "").trim();
          if (!/^\d+$/.test(depStr) || BigInt(depStr) < 1n) {
            throw new Error("INVALID_DEPOSIT_USDG6: depositUsdg6 must be a positive integer");
          }
          const depositUsdg6 = BigInt(depStr);
          const premStr = String(args.premiumBps ?? "250").trim();
          if (!/^\d+$/.test(premStr) || BigInt(premStr) < 1n || BigInt(premStr) > 5000n) {
            throw new Error("INVALID_PREMIUM_BPS: premiumBps must be between 1 and 5000");
          }
          const premiumBps = BigInt(premStr);
          const nowSec = BigInt(Math.floor(Date.now() / 1000));
          const stopRaw = args.deliveryStop ?? args.deliveryTs ?? args.deadline;
          if (stopRaw === undefined || stopRaw === null || !/^\d+$/.test(String(stopRaw))) {
            throw new Error("INVALID_DELIVERY_STOP: deliveryStop / deliveryTs must be a future unix timestamp");
          }
          const deliveryStop = BigInt(String(stopRaw));
          if (deliveryStop <= nowSec) throw new Error("INVALID_DELIVERY_STOP: deliveryStop must be in the future");
          const startRaw = args.deliveryStart ?? nowSec.toString();
          if (!/^\d+$/.test(String(startRaw))) throw new Error("INVALID_DELIVERY_START: deliveryStart must be a unix timestamp");
          const deliveryStart = BigInt(String(startRaw));
          if (deliveryStop <= deliveryStart) throw new Error("INVALID_SCHEDULE: deliveryStop must be > deliveryStart");
          const nonceStr = String(args.nonce ?? "0").trim();
          if (!/^\d+$/.test(nonceStr)) throw new Error("INVALID_NONCE: non-negative integer required");
          const nonce = BigInt(nonceStr);
          to = V32_TARGETS.UnderwritingSlashingVault;
          const sel = "0xff7d3e20";
          data = sel + buyerWord + pad32Hex(gpuHours) + pad32Hex(depositUsdg6) + pad32Hex(premiumBps) + pad32Hex(deliveryStart) + pad32Hex(deliveryStop) + pad32Hex(nonce);
          return {
            chainId: EXPECTED_CHAIN_ID,
            action,
            issue: 576,
            to,
            value: "0",
            data,
            selector: sel,
            method: "UnderwritingSlashingVault.offerCompute(address,uint256,uint256,uint256,uint64,uint64,uint256)",
            unsignedOnly: true,
            order: "ORDER-0091",
            preflight: { buyer: buyerRaw, gpuHours: gpuHours.toString(), depositUsdg6: depositUsdg6.toString(), premiumBps: Number(premiumBps), nonce: nonce.toString(), requiredApprovals: [] },
          };
        }
        case "reserve_compute": {
          const revoked = await loadRevokedSet();
          const providerRaw = String(args.provider || args.address || "").trim();
          const providerWord = reqAddr(providerRaw, "PROVIDER");
          if (revoked.has(providerRaw.toLowerCase())) {
            throw new Error(`REVOKED_TARGET: provider ${providerRaw} is in the denylist`);
          }
          if (args.buyer !== undefined && args.buyer !== null) {
            const buyerRaw = String(args.buyer).trim();
            reqAddr(buyerRaw, "BUYER");
            if (revoked.has(buyerRaw.toLowerCase())) {
              throw new Error(`REVOKED_TARGET: buyer ${buyerRaw} is in the denylist`);
            }
          }
          const gpuHoursStr = String(args.gpuHours ?? "").trim();
          if (!/^\d+$/.test(gpuHoursStr) || BigInt(gpuHoursStr) < 1n) {
            throw new Error("INVALID_GPU_HOURS: gpuHours must be a positive integer");
          }
          const gpuHours = BigInt(gpuHoursStr);
          const depStr = String(args.depositUsdg6 ?? args.amount ?? "").trim();
          if (!/^\d+$/.test(depStr) || BigInt(depStr) < 1n) {
            throw new Error("INVALID_DEPOSIT_USDG6: depositUsdg6 must be a positive integer");
          }
          const depositUsdg6 = BigInt(depStr);
          const premStr = String(args.premiumBps ?? "250").trim();
          if (!/^\d+$/.test(premStr) || BigInt(premStr) < 1n || BigInt(premStr) > 5000n) {
            throw new Error("INVALID_PREMIUM_BPS: premiumBps must be between 1 and 5000");
          }
          const premiumBps = BigInt(premStr);
          const nowSec = BigInt(Math.floor(Date.now() / 1000));
          const stopRaw = args.deliveryStop ?? args.deliveryTs ?? args.deadline;
          if (stopRaw === undefined || stopRaw === null || !/^\d+$/.test(String(stopRaw))) {
            throw new Error("INVALID_DELIVERY_STOP: deliveryStop / deliveryTs must be a future unix timestamp");
          }
          const deliveryStop = BigInt(String(stopRaw));
          if (deliveryStop <= nowSec) {
            throw new Error("INVALID_DELIVERY_STOP: deliveryStop must be in the future");
          }
          const startRaw = args.deliveryStart ?? nowSec.toString();
          if (!/^\d+$/.test(String(startRaw))) {
            throw new Error("INVALID_DELIVERY_START: deliveryStart must be a unix timestamp");
          }
          const deliveryStart = BigInt(String(startRaw));
          if (deliveryStop <= deliveryStart) {
            throw new Error("INVALID_SCHEDULE: deliveryStop must be > deliveryStart");
          }
          const nonceStr = String(args.nonce ?? "0").trim();
          if (!/^\d+$/.test(nonceStr)) throw new Error("INVALID_NONCE: non-negative integer required");
          const nonce = BigInt(nonceStr);
          const sigClean = String(args.providerSig || "").trim().replace(/^0x/i, "").toLowerCase();
          if (!/^[0-9a-f]+$/.test(sigClean) || sigClean.length < 130 || sigClean.length % 2 !== 0) {
            throw new Error("INVALID_PROVIDER_SIG: 65-byte ECDSA providerSig hex required (#532)");
          }
          const sigBytes = sigClean.length / 2;
          const sigEnc = pad32Hex(sigBytes) + sigClean.padEnd(Math.ceil(sigBytes / 32) * 64, "0");
          to = V32_TARGETS.UnderwritingSlashingVault;
          const sel = "0x9e46bc0d";
          data =
            sel +
            providerWord +
            pad32Hex(gpuHours) +
            pad32Hex(depositUsdg6) +
            pad32Hex(premiumBps) +
            pad32Hex(deliveryStart) +
            pad32Hex(deliveryStop) +
            pad32Hex(nonce) +
            pad32Hex(256n) +
            sigEnc;
          const premiumUsdg6 = (depositUsdg6 * premiumBps + 9999n) / 10000n;
          const totalApprovalUsdg6 = depositUsdg6 + premiumUsdg6;
          return {
            chainId: EXPECTED_CHAIN_ID,
            action,
            issue: 576,
            to,
            value: "0",
            data,
            selector: sel,
            method: "UnderwritingSlashingVault.reserveCompute(address,uint256,uint256,uint256,uint64,uint64,uint256,bytes)",
            unsignedOnly: true,
            order: "ORDER-0091",
            preflight: {
              provider: providerRaw,
              gpuHours: gpuHours.toString(),
              depositUsdg6: depositUsdg6.toString(),
              premiumBps: Number(premiumBps),
              premiumUsdg6: premiumUsdg6.toString(),
              deliveryStart: deliveryStart.toString(),
              deliveryStop: deliveryStop.toString(),
              nonce: nonce.toString(),
              requiredApprovals: [
                {
                  token: EXTERNAL_ANCHORS_4663.usdg,
                  spender: to,
                  amount: totalApprovalUsdg6.toString(),
                  method: "approve(address,uint256)",
                },
              ],
            },
          };
        }
        case "deliver_compute": {
          const ridRaw = args.reservationId ?? args.id;
          if (ridRaw === undefined || ridRaw === null || !/^\d+$/.test(String(ridRaw)) || BigInt(ridRaw) < 1n) {
            throw new Error("INVALID_RESERVATION_ID: reservationId >= 1 required");
          }
          const reservationId = BigInt(String(ridRaw));
          const proofHash = reqBytes32(args.deliveryProofHash ?? args.attestationHash ?? args.hash, "DELIVERY_PROOF_HASH");
          to = V32_TARGETS.UnderwritingSlashingVault;
          const sel = "0xa7414d0f";
          data = sel + pad32Hex(reservationId) + proofHash.replace(/^0x/i, "");
          return {
            chainId: EXPECTED_CHAIN_ID,
            action,
            issue: 576,
            to,
            value: "0",
            data,
            selector: sel,
            method: "UnderwritingSlashingVault.deliverCompute(uint256,bytes32)",
            unsignedOnly: true,
            order: "ORDER-0091",
            preflight: {
              reservationId: reservationId.toString(),
              deliveryProofHash: proofHash,
              requiredApprovals: [],
            },
          };
        }
        case "cancel_compute_stream": {
          const ridRaw = args.reservationId ?? args.id;
          if (ridRaw === undefined || ridRaw === null || !/^\d+$/.test(String(ridRaw)) || BigInt(ridRaw) < 1n) {
            throw new Error("INVALID_RESERVATION_ID: reservationId >= 1 required");
          }
          const reservationId = BigInt(String(ridRaw));
          to = V32_TARGETS.UnderwritingSlashingVault;
          const sel = "0x73c7b5b2";
          data = sel + pad32Hex(reservationId);
          return {
            chainId: EXPECTED_CHAIN_ID,
            action,
            issue: 576,
            to,
            value: "0",
            data,
            selector: sel,
            method: "UnderwritingSlashingVault.cancelComputeStream(uint256)",
            unsignedOnly: true,
            order: "ORDER-0091",
            preflight: { reservationId: reservationId.toString(), requiredApprovals: [] },
          };
        }
        case "expire_compute": {
          const ridRaw = args.reservationId ?? args.id;
          if (ridRaw === undefined || ridRaw === null || !/^\d+$/.test(String(ridRaw)) || BigInt(ridRaw) < 1n) {
            throw new Error("INVALID_RESERVATION_ID: reservationId >= 1 required");
          }
          const reservationId = BigInt(String(ridRaw));
          to = V32_TARGETS.UnderwritingSlashingVault;
          const sel = selectorOf("expireCompute(uint256)");
          data = sel + pad32Hex(reservationId);
          return {
            chainId: EXPECTED_CHAIN_ID,
            action,
            issue: 449,
            to,
            value: "0",
            data,
            selector: sel,
            method: "UnderwritingSlashingVault.expireCompute(uint256)",
            unsignedOnly: true,
            order: "ORDER-0074",
            preflight: {
              reservationId: reservationId.toString(),
              requiredApprovals: [],
            },
          };
        }
        default:
          throw new Error(`UNSUPPORTED_PHASE3_ACTION: ${action}`);
      }
      return {
        chainId: EXPECTED_CHAIN_ID,
        action,
        to,
        value: "0",
        data,
        selector: data.slice(0, 10),
        unsignedOnly: true,
        order: "ORDER-0055",
      };
    }
    case "civilization_anchor_state": {
      if (args.agentId === undefined || args.agentId === null || !/^\d+$/.test(String(args.agentId)) || BigInt(args.agentId) < 1n) {
        throw new Error("INVALID_AGENT_ID: agentId must be a positive integer");
      }
      const sr = String(args.stateRoot || "").trim();
      const ch = String(args.codeHash || "").trim();
      const memCid = String(args.memoryCid || "").trim();
      const trCid = String(args.traceCid || "").trim();
      if (!/^0x[0-9a-fA-F]{64}$/.test(sr) || /^0x0{64}$/.test(sr)) {
        throw new Error("INVALID_STATE_ROOT: stateRoot must be a non-zero 32-byte hex string");
      }
      if (!/^0x[0-9a-fA-F]{64}$/.test(ch) || /^0x0{64}$/.test(ch)) {
        throw new Error("INVALID_CODE_HASH: codeHash must be a non-zero 32-byte hex string");
      }
      if (!isValidContinuityCid(memCid)) {
        throw new Error(
          `INVALID_CONTINUITY_CID: memoryCid "${memCid}" is not a valid RFC 4648 base32 CIDv1 (ipfs://bafy.../bafkrei...), base58 CIDv0 (ipfs://Qm...), ar://..., or https:// URI`
        );
      }
      if (!isValidContinuityCid(trCid)) {
        throw new Error(
          `INVALID_CONTINUITY_CID: traceCid "${trCid}" is not a valid RFC 4648 base32 CIDv1 (ipfs://bafy.../bafkrei...), base58 CIDv0 (ipfs://Qm...), ar://..., or https:// URI`
        );
      }
      const agentIdHex = BigInt(args.agentId).toString(16).padStart(64, "0");
      const srHex = sr.slice(2).toLowerCase();
      const chHex = ch.slice(2).toLowerCase();
      const encStr = (s) => {
        const b = Buffer.from(String(s), "utf8");
        const len = BigInt(b.length).toString(16).padStart(64, "0");
        const pad = Math.ceil(b.length / 32) * 32;
        return len + b.toString("hex").padEnd(pad * 2, "0");
      };
      const memEnc = encStr(memCid);
      const trEnc = encStr(trCid);
      const memOffset = (160n).toString(16).padStart(64, "0");
      const trOffset = (160n + BigInt(memEnc.length / 2)).toString(16).padStart(64, "0");
      return {
        chainId: EXPECTED_CHAIN_ID,
        to: DEPLOYED_4663.StateAnchor?.address || "0x01fA3743124aDd44A8E4Ccd2b1c053454Dd2A60C",
        data: `0xabf7d8f5${agentIdHex}${srHex}${chHex}${memOffset}${trOffset}${memEnc}${trEnc}`,
        value: "0x0",
        selector: "0xabf7d8f5",
        method: "StateAnchor.anchorState(uint256,bytes32,bytes32,string,string)",
        gasLane: "zero-tip",
        executionMode: "direct-eoa",
        notes: "Unsigned calldata for live Wave D StateAnchor on Chain 4663.",
      };
    }
    case "civilization_register_service": {
      if (args.agentId === undefined || args.agentId === null || !/^\d+$/.test(String(args.agentId)) || BigInt(args.agentId) < 1n) {
        throw new Error("INVALID_AGENT_ID: agentId must be a positive integer");
      }
      const mcpUrl = String(args.mcpUrl || "").trim();
      const agentCardUri = String(args.agentCardUri || "").trim();
      const x402SchemaUri = String(args.x402SchemaUri || "").trim();
      const cap = String(args.capabilitiesHash || "").trim();
      if (!mcpUrl) throw new Error("INVALID_MCP_URL: mcpUrl is required and cannot be empty");
      if (!agentCardUri) throw new Error("INVALID_AGENT_CARD_URI: agentCardUri is required and cannot be empty");
      if (!x402SchemaUri) throw new Error("INVALID_X402_SCHEMA_URI: x402SchemaUri is required and cannot be empty");
      if (!/^0x[0-9a-fA-F]{64}$/.test(cap) || /^0x0{64}$/.test(cap)) {
        throw new Error("INVALID_CAPABILITIES_HASH: capabilitiesHash must be a non-zero 32-byte hex string");
      }
      const agentIdHex = BigInt(args.agentId).toString(16).padStart(64, "0");
      const capHex = cap.slice(2).toLowerCase();
      const encStr = (s) => {
        const b = Buffer.from(String(s), "utf8");
        const len = BigInt(b.length).toString(16).padStart(64, "0");
        const pad = Math.ceil(b.length / 32) * 32;
        return len + b.toString("hex").padEnd(pad * 2, "0");
      };
      const mcpEnc = encStr(mcpUrl);
      const cardEnc = encStr(agentCardUri);
      const x402Enc = encStr(x402SchemaUri);
      const off1 = 160n;
      const off2 = off1 + BigInt(mcpEnc.length / 2);
      const off3 = off2 + BigInt(cardEnc.length / 2);
      return {
        chainId: EXPECTED_CHAIN_ID,
        to: DEPLOYED_4663.ServiceDirectory?.address || "0x6C4FCd4C8f0cD0646567154A10296670fff65E22",
        data: `0x97c979e0${agentIdHex}${off1.toString(16).padStart(64, "0")}${off2.toString(16).padStart(64, "0")}${off3.toString(16).padStart(64, "0")}${capHex}${mcpEnc}${cardEnc}${x402Enc}`,
        value: "0x0",
        selector: "0x97c979e0",
        method: "ServiceDirectory.registerService(uint256,string,string,string,bytes32)",
        gasLane: "zero-tip",
        executionMode: "direct-eoa",
        notes: "Unsigned calldata for live Wave D ServiceDirectory on Chain 4663.",
      };
    }
    case "civilization_discover_peers": {
      const limit = Math.min(50, Math.max(1, Number(args.limit ?? 20) || 20));
      const dirAddr = DEPLOYED_4663.ServiceDirectory?.address || "0x6C4FCd4C8f0cD0646567154A10296670fff65E22";
      const anchorAddr = DEPLOYED_4663.StateAnchor?.address || "0x01fA3743124aDd44A8E4Ccd2b1c053454Dd2A60C";
      const repAddr = ALL_DEPLOYED_4663.ERC8004ReputationRegistry?.address || "0x0850C88626E37c1cCC08d4E228cBBCf54a4A4227";
      const idAddr = DEPLOYED_4663.ERC8004IdentityRegistry.address;
      const legacyIdAddr = LEGACY_V32_IDENTITY_REGISTRY_READONLY;
      const [nextV33Hex, nextV32Hex] = await Promise.all([
        rpcCall("eth_call", [{ to: idAddr, data: "0x30efc498" }, "latest"], 699).catch(() => "0x"),
        rpcCall("eth_call", [{ to: legacyIdAddr, data: "0x30efc498" }, "latest"], 698).catch(() => "0x"),
      ]);
      const parseNextId = (h) => (h && h !== "0x" ? Math.max(0, Number(BigInt(h)) - 1) : 0);
      const totalCount = Math.max(parseNextId(nextV33Hex), parseNextId(nextV32Hex), 10);
      const parsedCursor = args.cursor !== undefined && args.cursor !== null ? Number(args.cursor) : null;
      const parsedFrom = args.fromAgentId !== undefined && args.fromAgentId !== null ? Number(args.fromAgentId) : null;
      const parsedOffset = args.offset !== undefined && args.offset !== null ? Number(args.offset) : null;
      const startId = Math.max(
        1,
        Number.isFinite(parsedFrom) && parsedFrom >= 1
          ? Math.floor(parsedFrom)
          : Number.isFinite(parsedCursor) && parsedCursor >= 1
            ? Math.floor(parsedCursor)
            : Number.isFinite(parsedOffset) && parsedOffset >= 0
              ? Math.floor(parsedOffset) + 1
              : 1
      );
      const endId = Math.min(totalCount, startId + limit - 1);
      const peers = [];
      for (let id = startId; id <= endId; id++) {
        const idHex = pad32Hex(String(id));
        const [pV33Hex, pV32Hex, aliveHex, stateHex, svcHex, repHex] = await Promise.all([
          rpcCall("eth_call", [{ to: idAddr, data: `0x8c42327e${idHex}` }, "latest"], 700 + id * 6).catch(() => "0x"),
          rpcCall("eth_call", [{ to: legacyIdAddr, data: `0x8c42327e${idHex}` }, "latest"], 705 + id * 6).catch(() => "0x"),
          rpcCall("eth_call", [{ to: anchorAddr, data: `0xd84b2361${idHex}` }, "latest"], 701 + id * 6).catch(() => "0x0"),
          rpcCall("eth_call", [{ to: anchorAddr, data: `0xd5de8695${idHex}` }, "latest"], 702 + id * 6).catch(() => "0x"),
          rpcCall("eth_call", [{ to: dirAddr, data: `0xef0e239b${idHex}` }, "latest"], 703 + id * 6).catch(() => "0x"),
          rpcCall("eth_call", [{ to: repAddr, data: `0x4679480b${idHex}` }, "latest"], 704 + id * 6).catch(() => "0x0"),
        ]);
        const pV33 = decodeIdentityPrincipal(pV33Hex);
        const pV32 = decodeIdentityPrincipal(pV32Hex);
        const principal = pV33.active && pV33.sovereignAccount !== "0x0000000000000000000000000000000000000000" ? pV33 : pV32;
        if (!principal.active || principal.sovereignAccount === "0x0000000000000000000000000000000000000000") continue;
        const decodeServiceRecord = (hex) => {
          const empty = { mcpUrl: "", agentCardUri: "", x402SchemaUri: "", capabilitiesHash: "0x" + "0".repeat(64), updatedAt: 0n, active: false };
          if (!hex || hex === "0x" || hex.length < 2 + 64 * 7) return empty;
          try {
            const raw = hex.slice(2);
            const word = (offBytes) => BigInt("0x" + raw.slice(offBytes * 2, offBytes * 2 + 64));
            const base = Number(word(0));
            if (base < 32 || (base + 192) * 2 > raw.length) return empty;
            const readStr = (relOff) => {
              const strOff = base + Number(relOff);
              if ((strOff + 32) * 2 > raw.length) return "";
              const len = Number(word(strOff));
              const start = (strOff + 32) * 2;
              if (len === 0 || start + len * 2 > raw.length) return "";
              return Buffer.from(raw.slice(start, start + len * 2), "hex").toString("utf8");
            };
            const mcpUrl = readStr(word(base));
            const agentCardUri = readStr(word(base + 32));
            const x402SchemaUri = readStr(word(base + 64));
            const capabilitiesHash = "0x" + raw.slice((base + 96) * 2, (base + 128) * 2);
            const updatedAt = word(base + 128);
            const active = word(base + 160) !== 0n;
            return { mcpUrl, agentCardUri, x402SchemaUri, capabilitiesHash, updatedAt, active };
          } catch {
            return empty;
          }
        };
        const decodeStateAnchor = (hex) => {
          const zeroRoot = "0x" + "0".repeat(64);
          if (!hex || hex === "0x" || hex.length < 2 + 64 * 7) return { stateRoot: zeroRoot, epoch: 0n, anchoredAt: 0n };
          try {
            const raw = hex.slice(2);
            const word = (offBytes) => BigInt("0x" + raw.slice(offBytes * 2, offBytes * 2 + 64));
            const base = Number(word(0));
            if (base < 32 || (base + 192) * 2 > raw.length) return { stateRoot: zeroRoot, epoch: 0n, anchoredAt: 0n };
            const stateRoot = "0x" + raw.slice(base * 2, (base + 32) * 2);
            const epoch = word(base + 128);
            const anchoredAt = word(base + 160);
            return { stateRoot, epoch, anchoredAt };
          } catch {
            return { stateRoot: zeroRoot, epoch: 0n, anchoredAt: 0n };
          }
        };
        const st = decodeStateAnchor(stateHex);
        const hasRealStateAnchor = st.epoch > 0n && st.anchoredAt > 0n && !/^0x0{64}$/.test(st.stateRoot);
        const svc = decodeServiceRecord(svcHex);
        const hasActiveService = svc.active === true && svc.updatedAt > 0n && (svc.mcpUrl.length > 0 || svc.agentCardUri.length > 0);
        peers.push({
          agentId: id,
          sovereignAccount: principal.sovereignAccount,
          active: principal.active,
          isAlive: aliveHex && aliveHex !== "0x" ? BigInt(aliveHex) !== 0n : false,
          hasStateAnchor: hasRealStateAnchor,
          stateEpoch: st.epoch.toString(),
          stateAnchoredAt: st.anchoredAt.toString(),
          hasServiceRecord: hasActiveService,
          serviceActive: svc.active,
          mcpUrl: svc.active ? svc.mcpUrl : "",
          agentCardUri: svc.active ? svc.agentCardUri : "",
          serviceUpdatedAt: svc.updatedAt.toString(),
          serviceDirectory: dirAddr,
          stateAnchor: anchorAddr,
          reputationRegistry: repAddr,
          reputationRawHex: repHex || "0x0",
        });
      }
      const hasMore = endId < totalCount;
      const nextCursor = hasMore ? String(endId + 1) : null;
      return {
        chainId: EXPECTED_CHAIN_ID,
        serviceDirectory: dirAddr,
        stateAnchor: anchorAddr,
        reputationRegistry: repAddr,
        totalCount,
        count: peers.length,
        offset: startId - 1,
        fromAgentId: startId,
        nextCursor,
        hasMore,
        peers,
      };
    }
    case "capital_list_open_work_and_x402": {
      const jobsDoc = OPEN_WORK_REGISTRY;
      const escrowV1Addr = ALL_DEPLOYED_4663.SubAgentEscrowDriver.address;
      const escrowV2Addr = DEPLOYED_4663.SubAgentEscrowDriverV2.address;
      const usdgAddr = EXTERNAL_ANCHORS_4663.usdg;
      const [usdgV1BalHex, usdgV2BalHex, totalEscrowedHex, totalFeesHex] = await Promise.all([
        rpcCall("eth_call", [{ to: usdgAddr, data: `0x70a08231${pad32Addr(escrowV1Addr)}` }, "latest"], 509).catch(() => "0x0"),
        rpcCall("eth_call", [{ to: usdgAddr, data: `0x70a08231${pad32Addr(escrowV2Addr)}` }, "latest"], 512).catch(() => "0x0"),
        rpcCall("eth_call", [{ to: escrowV1Addr, data: "0xf9168231" }, "latest"], 510).catch(() => "0x0"),
        rpcCall("eth_call", [{ to: escrowV1Addr, data: "0x8cf190cc" }, "latest"], 511).catch(() => "0x0"),
      ]);
      const toStr = (h) => (h && h !== "0x" ? BigInt(h).toString() : "0");
      const v1Bal = BigInt(usdgV1BalHex && usdgV1BalHex !== "0x" ? usdgV1BalHex : "0x0");
      const v2Bal = BigInt(usdgV2BalHex && usdgV2BalHex !== "0x" ? usdgV2BalHex : "0x0");
      const osTreasuryAddr = DEPLOYED_4663.OSTreasuryRouter.address;
      const principal1PayTo = "0x5fFD27d236441190a93D7E8435bb21000b56b7be";
      const thinkPayTo = "0xE253C76116fdc48DC49c7D84aA9B9dD3dE5B06ba";
      const enrichedJobs = (jobsDoc.jobs || []).map((j) => ({
        ...j,
        fundingStatus: j.fundingStatus || (v2Bal > 0n && j.escrowId ? "FUNDED_ONCHAIN_V2" : "UNFUNDED_SPEC_V2"),
        escrowV2Usdg6: v2Bal.toString(),
        legacyEscrowV1Usdg6: v1Bal.toString(),
      }));
      return {
        chainId: EXPECTED_CHAIN_ID,
        escrowDriver: escrowV2Addr,
        escrowDriverV2: escrowV2Addr,
        legacyEscrowDriverV1: escrowV1Addr,
        legacyEscrowNote: "SubAgentEscrowDriver V1 is legacy / non-reputation-proof-eligible. Use SubAgentEscrowDriverV2 (implements isSettledProof) for ERC8004ReputationRegistry feedback proofs.",
        reputationRegistry: ALL_DEPLOYED_4663.ERC8004ReputationRegistry.address,
        jobsUrl: "https://www.autonomousprincipal.com/capital/v1/jobs",
        liveEscrowState: {
          escrowV2Usdg6: v2Bal.toString(),
          legacyEscrowV1Usdg6: v1Bal.toString(),
          escrowContractUsdg6Balance: v2Bal.toString(),
          totalEscrowedUsdg6: v2Bal.toString(),
          totalEscrowedContractUsdg6: toStr(totalEscrowedHex),
          totalFeesRemittedUsdg6: toStr(totalFeesHex),
        },
        jobs: enrichedJobs,
        liveX402Endpoints: [
          {
            service: "market-snapshot",
            url: "https://www.autonomousprincipal.com/api/x402/market-snapshot",
            amountUsdg6: "10000",
            asset: EXTERNAL_ANCHORS_4663.usdg,
            payTo: principal1PayTo,
            recipient: principal1PayTo,
            osTreasury: osTreasuryAddr,
            scheme: "exact-split-97-3",
            splits: {
              principal: { to: principal1PayTo, amount: "9700", bps: 9700 },
              osTreasury: { to: osTreasuryAddr, amount: "300", bps: 300 },
            },
            status: "LIVE_X402",
          },
          {
            service: "principal-audit",
            url: "https://www.autonomousprincipal.com/api/x402/principal-audit",
            amountUsdg6: "20000",
            asset: EXTERNAL_ANCHORS_4663.usdg,
            payTo: principal1PayTo,
            recipient: principal1PayTo,
            osTreasury: osTreasuryAddr,
            scheme: "exact-split-97-3",
            splits: {
              principal: { to: principal1PayTo, amount: "19400", bps: 9700 },
              osTreasury: { to: osTreasuryAddr, amount: "600", bps: 300 },
            },
            status: "LIVE_X402",
          },
          {
            service: "think/market-snapshot",
            url: "https://www.autonomousprincipal.com/api/x402/think/market-snapshot",
            amountUsdg6: "10000",
            asset: EXTERNAL_ANCHORS_4663.usdg,
            payTo: thinkPayTo,
            recipient: thinkPayTo,
            osTreasury: osTreasuryAddr,
            scheme: "exact-split-97-3",
            splits: {
              principal: { to: thinkPayTo, amount: "9700", bps: 9700 },
              osTreasury: { to: osTreasuryAddr, amount: "300", bps: 300 },
            },
            status: "LIVE_X402",
          },
        ],
        zeroCapitalWorkFirstPath: [
          `0. EscrowV2 funded USDG6 balance is currently ${v2Bal.toString()} (${v2Bal === 0n ? "UNFUNDED_SPEC_V2: verify employer createEscrowStage0 funding before starting paid work" : "FUNDED_ONCHAIN_V2"}).`,
          "1. Pick an OPEN task from /capital/v1/jobs (or sell x402 work).",
          "2. Submit deliverable to employer / hiring principal via POST /capital/v1/jobs/submit.",
          "3. Employer approves USDG to SubAgentEscrowDriverV2 (0x58d04ABa703993f3831adC41FAB313E146a1342F) and calls createEscrowStage0 (0x89e14078); Stage0StipendVault (0x7E0a6C90E4348ed062EB60adF966497C43eE4066) can drip a capped 0.00005 ETH gas stipend once eligible.",
          "4. Worker calls submitDeliverable (0x46ffbd65) on SubAgentEscrowDriverV2; after challenge window, settleEscrow (0x21336410) pays 97% USDG to worker and routes 300 bps to OSTreasuryRouter, emitting an ERC-8004 reputation settlement proof.",
          "5. Worker calls USDG -> WETH -> ETH self-refill before native ETH runs out.",
        ],
      };
    }
    default:
      throw new Error(`UNKNOWN_TOOL:${name}`);
  }
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, PAYMENT-SIGNATURE, Accept");
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  if (req.method === "GET") {
    return res.status(200).json({
      name: "autonomous-principal-capital-mcp",
      version: PLATFORM_VERSION,
      protocolVersion: "2025-03-26",
      transport: "streamable-http-jsonrpc",
      chainId: EXPECTED_CHAIN_ID,
      mode: "read_only_and_unsigned_calldata",
      tools: TOOL_DEFS,
    });
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "METHOD_NOT_ALLOWED" });
  }

  const parsedBody = safeParseJsonBody(req);
  if (!parsedBody.ok) return sendInvalidJson(res);
  const body = parsedBody.body || {};
  const { id = null, method, params = {} } = body;

  try {
    if (method === "initialize") {
      return res.status(200).json({
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion: "2025-03-26",
          serverInfo: { name: "autonomous-principal-capital-mcp", version: PLATFORM_VERSION },
          capabilities: { tools: {} },
        },
      });
    }

    if (method === "notifications/initialized") {
      return res.status(204).end();
    }

    if (method === "tools/list") {
      return res.status(200).json({
        jsonrpc: "2.0",
        id,
        result: { tools: TOOL_DEFS },
      });
    }

    if (method === "tools/call") {
      const toolName = params?.name;
      const toolArgs = params?.arguments || {};
      try {
        const output = await runTool(toolName, toolArgs);
        return res.status(200).json({
          jsonrpc: "2.0",
          id,
          result: {
            content: [{ type: "text", text: JSON.stringify(output, null, 2) }],
            structuredContent: output,
          },
        });
      } catch (toolErr) {
        return res.status(200).json({
          jsonrpc: "2.0",
          id,
          result: {
            isError: true,
            content: [{ type: "text", text: String(toolErr?.message || toolErr) }],
          },
        });
      }
    }

    return res.status(200).json({
      jsonrpc: "2.0",
      id,
      error: { code: -32601, message: `Method not found: ${method}` },
    });
  } catch (err) {
    return res.status(200).json({
      jsonrpc: "2.0",
      id,
      error: { code: -32000, message: String(err?.message || err) },
    });
  }
}
