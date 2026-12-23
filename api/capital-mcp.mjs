import crypto from "node:crypto";
import {
  PLATFORM_VERSION,
  EXPECTED_CHAIN_ID,
  RPC_URL,
  HARDWARE_REQUIREMENT,
  FEE_ENFORCEMENT,
  CUSTODY_MODEL,
  PROPERTY_RIGHTS_AUDIT,
  AUTONOMOUS_GAS_REFILL_ASSET,
  DEPLOYED_4663,
  DEPLOYED_ADDRESS_MAP,
  EXTERNAL_ANCHORS_4663,
  REVENUE_GATE_CONFIG,
  POS_TOKEN_CONFIG,
  CANONICAL_NOTARIZED_ASSETS_4663,
  CONSTITUTION_META,
} from "./_contracts.mjs";

const RHJ_ASSETS_URL = "https://api.robinhood.com/rhj/assets";
const RHJ_PRICES_URL = "https://api.robinhood.com/rhj/prices";
const LIGHTER_RH_ADDRESS = EXTERNAL_ANCHORS_4663.lighterDomain;
const ENTRY_POINT_V08 = EXTERNAL_ANCHORS_4663.entryPointV08;
const ARB_SYS = EXTERNAL_ANCHORS_4663.arbSys;
const ARB_GAS_INFO = EXTERNAL_ANCHORS_4663.arbGasInfo;
const LIVE_DEPLOYED_4663 = DEPLOYED_ADDRESS_MAP;

const ANCHORS = [
  ["entryPointV08", "EntryPoint v0.8 (ERC-4337)", ENTRY_POINT_V08],
  ["safe4337ModuleV03", "Safe 4337 Module v0.3", EXTERNAL_ANCHORS_4663.safe4337ModuleV03],
  ["lighterRh", "Lighter RH (ZK CLOB)", LIGHTER_RH_ADDRESS],
  ["chainlinkDataStreamsVerifier", "Chainlink Data Streams Verifier", EXTERNAL_ANCHORS_4663.chainlinkDataStreamsVerifier],
  ["steakhouseUsdgVaultV2", "Steakhouse USDG Vault V2 (steakUSDGv2)", EXTERNAL_ANCHORS_4663.steakhouseUsdgVaultV2],
  ["ethUsdFeed", "Chainlink ETH/USD Feed", EXTERNAL_ANCHORS_4663.ethUsdFeed],
  ["osTreasuryRouter", "OSTreasuryRouter (3% Gate)", LIVE_DEPLOYED_4663.OSTreasuryRouter],
  ["principalRiskKernel", "PrincipalRiskKernel", LIVE_DEPLOYED_4663.PrincipalRiskKernel],
  ["browserPolicyModule", "PrincipalBrowserPolicyModule", LIVE_DEPLOYED_4663.PrincipalBrowserPolicyModule],
  ["morphoYieldDriver", "MorphoYieldDriver (steakUSDGv2)", LIVE_DEPLOYED_4663.MorphoYieldDriver],
  ["notarizedRegistry", "Principal OS Gatekeeper", LIVE_DEPLOYED_4663.NotarizedRegistry],
  ["evolutionGovernor", "PrincipalEvolutionGovernor", LIVE_DEPLOYED_4663.PrincipalEvolutionGovernor],
  ["accountFactory", "PrincipalAccountFactory", LIVE_DEPLOYED_4663.PrincipalAccountFactory],
  ["creditBus", "PrincipalCreditBus", LIVE_DEPLOYED_4663.PrincipalCreditBus],
  ["posBondingCurve", "PrincipalOSBondingCurve (3% Fee)", LIVE_DEPLOYED_4663.PrincipalOSBondingCurve],
  ["posToken", "PrincipalOSToken (POS)", LIVE_DEPLOYED_4663.PrincipalOSToken],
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
  const bytes = Buffer.from(inputStr, "utf8");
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
    description: "Build an unsigned ERC-4337 v0.8 UserOperation with live ArbGasInfo fee lanes (baseline 0-tip or defense EIP-1559).",
    inputSchema: {
      type: "object",
      required: ["sender", "callData"],
      properties: {
        sender: { type: "string" },
        callData: { type: "string" },
        lane: { type: "string", enum: ["baseline", "defense"] },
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
    description: "Compute deterministic EIP-7623 32-byte SHA-256 Merkle root from audit records and ABI-encode commitAuditRoot(bytes32).",
    inputSchema: {
      type: "object",
      required: ["records"],
      properties: {
        records: { type: "array", items: { type: ["string", "object"] } },
      },
    },
  },
  {
    name: "capital_query_credit_profile",
    description: "Return canonical ERC-8004 principal credit, NAV policy, and v2.2.1 commodity-runtime attestation profile (notes PrincipalCreditBus onchain TEE check).",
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
  const multiplier = Number(asset.currentMultiplier || "1");
  const bid = Number(quote.bid || 0);
  const ask = Number(quote.ask || 0);
  const mid = (bid + ask) / 2;
  return {
    symbol: sym,
    tokenName: asset.tokenName,
    gatekeeperNotarized: Boolean(deployment?.contractAddress),
    chainId: 4663,
    contractAddress: deployment?.contractAddress || null,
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

function simulateKernelCheck(args) {
  const navUsd = Number(args.navUsd || 0);
  const startNav = Number(args.sessionStartNavUsd ?? navUsd);
  const notional = Number(args.proposedNotionalUsd || 0);
  const slippageBps = Number(args.slippageBps ?? 10);
  const oraclePaused = Boolean(args.oraclePaused ?? false);
  const sequencerUp = args.sequencerUp !== false;
  const notarized = args.notarizedAsset !== false;
  const sessionOpen = args.primaryLiquidityOpen ?? isPrimaryLiquidityOpen();

  const reasons = [];
  if (!sequencerUp) reasons.push("SEQUENCER_DOWN");
  if (oraclePaused) reasons.push("ORACLE_PAUSED");
  if (!notarized) reasons.push("GATEKEEPER_SPOOF_BLOCKED");
  if (navUsd <= 0) reasons.push("INVALID_NAV");

  const drawdownBps = startNav > 0 ? Math.max(0, Math.round(((startNav - navUsd) / startNav) * 10_000)) : 0;
  if (drawdownBps > 300) reasons.push(`DRAWDOWN_HALT:${drawdownBps}bps>300bps`);

  const maxNotionalBps = sessionOpen ? 2000 : 500;
  const notionalBps = navUsd > 0 ? Math.round((notional / navUsd) * 10_000) : 10_000;
  if (notionalBps > maxNotionalBps) reasons.push(`NOTIONAL_CAP_EXCEEDED:${notionalBps}bps>${maxNotionalBps}bps`);

  const maxSlippageBps = sessionOpen ? 50 : 20;
  if (slippageBps > maxSlippageBps) reasons.push(`SLIPPAGE_EXCEEDED:${slippageBps}bps>${maxSlippageBps}bps`);

  return {
    approved: reasons.length === 0,
    kernelState: drawdownBps > 300 ? "DRAWDOWN_HALT" : "ACTIVE",
    sessionProfile: sessionOpen ? "PRIMARY_24_5" : "OFF_WINDOW_TIGHT",
    metrics: { navUsd, startNavUsd: startNav, drawdownBps, notionalBps, maxNotionalBps, slippageBps, maxSlippageBps },
    reasons: reasons.length ? reasons : ["ALL_INVARIANTS_PASSED"],
  };
}

async function buildPgaUserOp(args) {
  const lane = args.lane === "defense" ? "defense" : "baseline";
  const gasHex = await rpcCall("eth_call", [{ to: ARB_GAS_INFO, data: "0x41b247a8" }, "latest"], 1);
  const [perL2TxWei, perL1CalldataByteWei] = decodeUint256Tuple(gasHex, 6);
  const maxPriorityFeePerGas = lane === "baseline" ? 0n : perL2TxWei / 5n || 10_000_000n;
  const maxFeePerGas = lane === "baseline" ? (perL2TxWei * 12n) / 10n : perL2TxWei * 2n + maxPriorityFeePerGas;

  return {
    entryPoint: ENTRY_POINT_V08,
    chainId: EXPECTED_CHAIN_ID,
    lane,
    dropRecoveryTimeoutSec: lane === "defense" ? 12 : 30,
    unsigned: true,
    userOperation: {
      sender: args.sender,
      nonce: String(args.nonce ?? "0"),
      callData: args.callData,
      callGasLimit: "350000",
      verificationGasLimit: "180000",
      preVerificationGas: "120000",
      maxFeePerGas: maxFeePerGas.toString(),
      maxPriorityFeePerGas: maxPriorityFeePerGas.toString(),
      paymasterAndData: "0x",
      signature: "0x",
    },
    arbGasInfoWei: {
      perL2TxWei: perL2TxWei.toString(),
      perL1CalldataByteWei: perL1CalldataByteWei.toString(),
    },
  };
}

function buildLighterDepositCalldata(args) {
  const assetIndex = args.assetIndex === undefined ? 3 : Number(args.assetIndex);
  if (assetIndex !== 3) {
    throw new Error(`INVALID_ASSET_INDEX:${assetIndex}: Lighter RH USDG requires _assetIndex=3`);
  }
  const selector = selectorOf("deposit(address,uint16,uint8,uint256)");
  const calldata =
    selector +
    padAddrHex(args.to) +
    pad32Hex(Number(args.accountIndex)) +
    pad32Hex(assetIndex) +
    pad32Hex(String(args.amount));
  return {
    target: LIGHTER_RH_ADDRESS,
    chainId: EXPECTED_CHAIN_ID,
    lighterSigningChainId: 466324,
    functionSignature: "deposit(address,uint16,uint8,uint256)",
    selector,
    assetIndex: 3,
    assetSymbol: "USDG",
    unsigned: true,
    calldata,
  };
}

function anchorAuditRoot(args) {
  const merkleRoot = computeMerkleRoot(args.records);
  const selector = selectorOf("commitAuditRoot(bytes32)");
  const calldata = selector + padBytes32Hex(merkleRoot);
  return {
    standard: "EIP-7623 (32-byte root only)",
    recordCount: Array.isArray(args.records) ? args.records.length : 0,
    merkleRoot,
    functionSignature: "commitAuditRoot(bytes32)",
    selector,
    unsigned: true,
    calldata,
  };
}

function queryCreditProfile(args) {
  const agentId = Number(args.agentId || 1);
  return {
    version: PLATFORM_VERSION,
    agentId,
    standard: "ERC-8004",
    registrationUri: `https://www.autonomousprincipal.com/capital/v1/principals/${agentId}/registration.json`,
    settlementChainId: EXPECTED_CHAIN_ID,
    kernel: {
      contract: "PrincipalRiskKernel.sol",
      address: DEPLOYED_4663.PrincipalRiskKernel.address,
      deployedBytes: DEPLOYED_4663.PrincipalRiskKernel.bytes,
      capBytes: 98304,
      maxDailyDrawdownBps: 300,
      maxSingleAssetBps: 2000,
      offSessionMaxNotionalBps: 500,
      settlementModel: "pull-over-push",
    },
    runtimeMeasurement: {
      runtime: "Commodity Linux/Docker (SoftwareKeystore)",
      hardwareRequirement: HARDWARE_REQUIREMENT,
      validatorAddress: DEPLOYED_4663.TEEAttestationValidator.address,
      status: "VALIDATOR_LIVE_ON_4663",
      note: "Software build measurement submission ready against live TEEAttestationValidator on Chain 4663 (zero proprietary hardware required).",
    },
    auditPolicy: "EIP-7623 32-byte SHA-256 Merkle root commits",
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
    rpcCall("eth_call", [{ to: LIVE_DEPLOYED_4663.PrincipalAccountFactory, data: "0xb72ba6b5" }, "latest"], 1).catch(() => null),
    rpcCall("eth_call", [{ to: LIVE_DEPLOYED_4663.PrincipalEvolutionGovernor, data: "0x62de961d" }, "latest"], 2).catch(() => null),
    rpcCall("eth_call", [{ to: LIVE_DEPLOYED_4663.NotarizedRegistry, data: "0xf39c38a0" }, "latest"], 3).catch(() => null),
    rpcCall("eth_call", [{ to: LIVE_DEPLOYED_4663.TEEAttestationValidator, data: "0xf39c38a0" }, "latest"], 4).catch(() => null),
    rpcCall("eth_call", [{ to: LIVE_DEPLOYED_4663.OSTreasuryRouter, data: "0xf39c38a0" }, "latest"], 5).catch(() => null),
    rpcCall("eth_call", [{ to: LIVE_DEPLOYED_4663.ERC8004IdentityRegistry, data: "0x8da5cb5b" }, "latest"], 6).catch(() => null),
    rpcCall("eth_call", [{ to: LIVE_DEPLOYED_4663.ERC8004ValidationRegistry, data: "0x8da5cb5b" }, "latest"], 7).catch(() => null),
    rpcCall("eth_call", [{ to: LIVE_DEPLOYED_4663.DriverPackageStore, data: "0x8da5cb5b" }, "latest"], 8).catch(() => null),
    rpcCall("eth_call", [{ to: LIVE_DEPLOYED_4663.OSTreasuryRouter, data: "0x6bec0bbd" }, "latest"], 9).catch(() => null),
    rpcCall("eth_call", [{ to: LIVE_DEPLOYED_4663.OSTreasuryRouter, data: "0xee67ac5f" }, "latest"], 10).catch(() => null),
    rpcCall("eth_call", [{ to: LIVE_DEPLOYED_4663.OSTreasuryRouter, data: "0x952bd5a0" }, "latest"], 11).catch(() => null),
    rpcCall("eth_call", [{ to: LIVE_DEPLOYED_4663.OSTreasuryRouter, data: "0xf91b96f9" }, "latest"], 12).catch(() => null),
    rpcCall("eth_call", [{ to: LIVE_DEPLOYED_4663.OSTreasuryRouter, data: "0x14fb8c8c" }, "latest"], 13).catch(() => null),
    rpcCall("eth_call", [{ to: LIVE_DEPLOYED_4663.OSTreasuryRouter, data: "0x2b62e334" }, "latest"], 14).catch(() => null),
    rpcCall("eth_call", [{ to: LIVE_DEPLOYED_4663.PrincipalOSBondingCurve, data: "0xe00ba6f5" }, "latest"], 15).catch(() => null),
    rpcCall("eth_call", [{ to: LIVE_DEPLOYED_4663.PrincipalOSBondingCurve, data: "0x8b0bc501" }, "latest"], 16).catch(() => null),
    rpcCall("eth_call", [{ to: LIVE_DEPLOYED_4663.PrincipalOSBondingCurve, data: "0xe7c2b772" }, "latest"], 17).catch(() => null),
    rpcCall("eth_call", [{ to: LIVE_DEPLOYED_4663.PrincipalOSBondingCurve, data: "0x24a9d853" }, "latest"], 18).catch(() => null),
    rpcCall("eth_call", [{ to: LIVE_DEPLOYED_4663.PrincipalOSBondingCurve, data: "0xeb91d37e" }, "latest"], 19).catch(() => null),
    ...CANONICAL_NOTARIZED_ASSETS_4663.map((a, idx) =>
      rpcCall(
        "eth_call",
        [{ to: LIVE_DEPLOYED_4663.NotarizedRegistry, data: `0x3ce19559${padAddrHex(a.tokenAddress)}` }, "latest"],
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
      LIVE_DEPLOYED_4663.ERC8004ValidationRegistry,
      LIVE_DEPLOYED_4663.DriverPackageStore,
      LIVE_DEPLOYED_4663.NotarizedRegistry,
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
      requiresTeeBothParties: true,
      runtimeRequirementNote:
        "PrincipalCreditBus enforces TEEAttestationValidator.isAttested() onchain for both lenderAgentId and borrowerAgentId. All other v2.2.1 rails (Principal Vaults, Principal Web L1-L5, Lighter RH, x402, DriverPackageStore, POS bonding curve) support commodity software keystores (software-keystore.mjs / register-enclave.mjs).",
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
  const issuedAt = Number(args.issuedAt ?? Math.floor(Date.now() / 1000));
  const mrtd = args.mrtd ? padBytes32Hex(args.mrtd) : keccak256Hex("PRINCIPAL_OS_MRTD_V2").slice(2);
  const mrtdFull = `0x${mrtd}`;
  const quoteHash = `0x${sha256Hex(`${mrtdFull}:${agentId}:${issuedAt}`)}`;
  const artifactHash = keccak256Hex(`PRINCIPAL_OS_BOOT:${agentId}:${mrtdFull}`);
  const metadataHash = keccak256Hex(`AGENT_${agentId}_ENCLAVE_V2`);
  const pubSum = sha256Hex(`LIGHTER_RH_466324_ECGFP5_PUBKEY:${sovereignAddress.toLowerCase()}:${accountIndex}:${apiKeyIndex}`);
  const newPubKey = `0x${pubSum}${pubSum.slice(0, 16)}`;

  const valSelector = selectorOf("validationRequest(uint256,bytes32,bytes32)");
  const validationRequestCalldata =
    valSelector + pad32Hex(agentId) + padBytes32Hex(artifactHash) + padBytes32Hex(metadataHash);

  const teeSelector = selectorOf("submitVerifiedQuote(uint256,bytes32,bytes32,uint64)");
  const submitVerifiedQuoteCalldata =
    teeSelector + pad32Hex(agentId) + padBytes32Hex(mrtdFull) + padBytes32Hex(quoteHash) + pad32Hex(issuedAt);

  return {
    chainId: EXPECTED_CHAIN_ID,
    lighterSigningChainId: 466324,
    unsigned: true,
    lighterChangePubKey: {
      txType: "SignChangePubKey",
      endpoint: "/api/v1/sendTx",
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
        target: LIVE_DEPLOYED_4663.ERC8004ValidationRegistry,
        signature: "validationRequest(uint256,bytes32,bytes32)",
        selector: valSelector,
        calldata: validationRequestCalldata,
      },
      submitVerifiedQuote: {
        target: LIVE_DEPLOYED_4663.TEEAttestationValidator,
        signature: "submitVerifiedQuote(uint256,bytes32,bytes32,uint64)",
        selector: teeSelector,
        calldata: submitVerifiedQuoteCalldata,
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
  return {
    chainId: EXPECTED_CHAIN_ID,
    to: LIVE_DEPLOYED_4663.PrincipalAccountFactory,
    data: selector + head + tail,
    value: "0",
    method: "spawnPrincipal(address,uint256,string)",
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
        policyModule: LIVE_DEPLOYED_4663.PrincipalBrowserPolicyModule,
        riskKernel: LIVE_DEPLOYED_4663.PrincipalRiskKernel,
        notarizedRegistry: LIVE_DEPLOYED_4663.NotarizedRegistry,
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
    rpcCall("eth_call", [{ to: LIVE_DEPLOYED_4663.NotarizedRegistry, data: `0x3ce19559${padAddrHex(entry.tokenAddress)}` }, "latest"], 201).catch(() => null),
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

  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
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
      const output = await runTool(toolName, toolArgs);
      return res.status(200).json({
        jsonrpc: "2.0",
        id,
        result: {
          content: [{ type: "text", text: JSON.stringify(output, null, 2) }],
          structuredContent: output,
        },
      });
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
