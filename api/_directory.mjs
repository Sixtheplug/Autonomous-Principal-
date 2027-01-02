import { EXPECTED_CHAIN_ID, RPC_URL, DEPLOYED_4663, ALL_DEPLOYED_4663, } from "./_contracts.mjs";

const MAX_DIRECTORY_LIMIT = 10;
const METADATA_TIMEOUT_MS = 2000;
const METADATA_MAX_BYTES = 32 * 1024;

// Verified selectors from ai-principal-os/artifacts/
const SEL_TOTAL_SPAWNED = "0xb72ba6b5";
const SEL_PRINCIPAL_ACCOUNT_OF = "0xa23d22ac";
const SEL_EVOLUTION_WEIGHT = "0x2c381ee1";
const SEL_PRINCIPALS = "0x8c42327e";
const SEL_CUMULATIVE_SCORE = "0x6dd16391";
const SEL_FEEDBACK_COUNT = "0x1e7924f8";
const SEL_CLAIMABLE = "0x402914f5";
const SEL_NEXT_REPO_ID = "0x51734fc5";
const SEL_NEXT_FUNDED_REPO_ID = "0x8c611717";

function padUint256(n) {
  return BigInt(n).toString(16).padStart(64, "0");
}

function padAddress(addr) {
  return String(addr || "").toLowerCase().replace(/^0x/, "").padStart(64, "0");
}

function toBig(hex) {
  if (!hex || hex === "0x") return 0n;
  return BigInt(hex);
}

function toInt256(hex) {
  const v = toBig(hex);
  const max = (1n << 255n) - 1n;
  return v > max ? v - (1n << 256n) : v;
}

function decodePrincipalRecord(hex) {
  if (!hex || hex === "0x" || hex.length < 2 + 64 * 4) {
    return { sovereignAccount: null, agentUri: "", registeredAt: 0, active: false };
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
    const strLenBytes = Number(BigInt("0x" + body.slice(lenStart, lenStart + 64)));
    const dataStart = lenStart + 64;
    const dataEnd = dataStart + strLenBytes * 2;
    if (strLenBytes > 0 && strLenBytes <= 4096 && dataEnd <= body.length) {
      agentUri = Buffer.from(body.slice(dataStart, dataEnd), "hex").toString("utf8");
    }
  }
  return { sovereignAccount, agentUri, registeredAt, active };
}

function isPrivateOrLocalHostname(hostname) {
  const h = String(hostname || "").toLowerCase().replace(/^\[|\]$/g, "");
  if (!h) return true;
  if (
    h === "localhost" ||
    h === "127.0.0.1" ||
    h === "0.0.0.0" ||
    h === "::1" ||
    h.endsWith(".local") ||
    h.endsWith(".internal")
  ) {
    return true;
  }
  // IPv4 literal checks (RFC1918, loopback, link-local)
  const m = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (m) {
    const [a, b] = [Number(m[1]), Number(m[2])];
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  }
  // IPv6 private/link-local literals
  if (h.includes(":")) {
    if (h.startsWith("fc") || h.startsWith("fd") || h.startsWith("fe80") || h.startsWith("::ffff:127.")) {
      return true;
    }
  }
  return false;
}

export function validateSafeAgentUri(rawUri) {
  if (!rawUri || typeof rawUri !== "string") return { ok: false, reason: "UNSET", url: null };
  let candidate = rawUri.trim();
  if (!candidate) return { ok: false, reason: "UNSET", url: null };
  if (candidate.startsWith("ipfs://")) {
    const cid = candidate.slice("ipfs://".length).replace(/^ipfs\//, "");
    if (!cid || cid.includes("..")) return { ok: false, reason: "UNSAFE_IPFS_URI", url: null };
    candidate = `https://ipfs.io/ipfs/${cid}`;
  }
  let parsed;
  try {
    parsed = new URL(candidate);
  } catch {
    return { ok: false, reason: "INVALID_URL", url: null };
  }
  if (parsed.protocol !== "https:") {
    return { ok: false, reason: "BLOCKED_PROTOCOL", url: null };
  }
  if (isPrivateOrLocalHostname(parsed.hostname)) {
    return { ok: false, reason: "BLOCKED_PRIVATE_HOST", url: null };
  }
  return { ok: true, reason: null, url: parsed.toString() };
}

function extractServicesFromMetadata(meta) {
  if (!meta || typeof meta !== "object") return [];
  const services = [];
  if (Array.isArray(meta.services)) {
    for (const s of meta.services) {
      if (s && typeof s === "object") services.push(s);
    }
  }
  if (meta.x402 && typeof meta.x402 === "object") {
    services.push({
      type: "x402",
      endpoints: Array.isArray(meta.x402.endpoints) ? meta.x402.endpoints : [],
      pricesUsdg6: meta.x402.pricesUsdg6 || null,
      supportedModels: Array.isArray(meta.x402.supportedModels) ? meta.x402.supportedModels : [],
      computeGatewayUrl: meta.x402.computeGatewayUrl || null,
    });
  } else if (meta.computeGatewayUrl || meta.pricesUsdg6) {
    services.push({
      type: "x402-compute",
      endpoints: Array.isArray(meta.endpoints) ? meta.endpoints : [],
      pricesUsdg6: meta.pricesUsdg6 || null,
      supportedModels: Array.isArray(meta.supportedModels) ? meta.supportedModels : [],
      computeGatewayUrl: meta.computeGatewayUrl || null,
    });
  }
  return services;
}

const DATA_URI_PREFIX = "data:application/json;base64,";
const DATA_URI_MAX_BYTES = 16 * 1024;

function parseDataJsonUri(rawUri) {
  if (!rawUri || typeof rawUri !== "string") return null;
  const trimmed = rawUri.trim();
  if (!trimmed.toLowerCase().startsWith(DATA_URI_PREFIX)) return null;
  const b64 = trimmed.slice(DATA_URI_PREFIX.length);
  if (!b64 || !/^[A-Za-z0-9+/=_\-\s]+$/.test(b64)) {
    return { metadataStatus: "INVALID", metadataReason: "INVALID_BASE64", services: [] };
  }
  let buf;
  try {
    buf = Buffer.from(b64.replace(/\s+/g, ""), "base64");
  } catch {
    return { metadataStatus: "INVALID", metadataReason: "INVALID_BASE64", services: [] };
  }
  if (buf.length === 0) {
    return { metadataStatus: "INVALID", metadataReason: "EMPTY_DATA_URI", services: [] };
  }
  if (buf.length > DATA_URI_MAX_BYTES) {
    return { metadataStatus: "UNREACHABLE", metadataReason: "DATA_URI_TOO_LARGE", services: [] };
  }
  try {
    const parsed = JSON.parse(buf.toString("utf8"));
    return {
      metadataStatus: "RESOLVED",
      metadataReason: null,
      services: extractServicesFromMetadata(parsed),
    };
  } catch {
    return { metadataStatus: "INVALID", metadataReason: "INVALID_JSON", services: [] };
  }
}

const HEALTH_PROBE_TIMEOUT_MS = 1200;

async function probeServiceHealth(baseUrl, fetchFn = fetch) {
  if (!baseUrl || typeof baseUrl !== "string") return "UNSET";
  const checked = validateSafeAgentUri(baseUrl);
  if (!checked.ok) return "OFFLINE";
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), HEALTH_PROBE_TIMEOUT_MS);
  try {
    const headRes = await fetchFn(checked.url, {
      method: "HEAD",
      redirect: "manual",
      signal: controller.signal,
    });
    if (headRes.status > 0 && headRes.status < 500) return "ONLINE";
    const getRes = await fetchFn(checked.url, {
      method: "GET",
      redirect: "manual",
      signal: controller.signal,
    });
    return getRes.status > 0 && getRes.status < 500 ? "ONLINE" : "OFFLINE";
  } catch {
    return "OFFLINE";
  } finally {
    clearTimeout(timer);
  }
}

async function annotateServicesHealth(services, fetchFn = fetch) {
  if (!Array.isArray(services) || services.length === 0) return [];
  return Promise.all(
    services.map(async (s) => {
      const baseUrl = s.baseUrl || s.computeGatewayUrl || null;
      const healthStatus = await probeServiceHealth(baseUrl, fetchFn);
      return { ...s, baseUrl, healthStatus };
    })
  );
}

export async function fetchAgentMetadata(rawUri, fetchFn = fetch) {
  const inline = parseDataJsonUri(rawUri);
  if (inline) {
    return {
      ...inline,
      services: await annotateServicesHealth(inline.services, fetchFn),
    };
  }

  const checked = validateSafeAgentUri(rawUri);
  if (!checked.ok) {
    return {
      metadataStatus: checked.reason === "UNSET" ? "UNSET" : "UNREACHABLE",
      metadataReason: checked.reason,
      services: [],
    };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), METADATA_TIMEOUT_MS);
  try {
    const res = await fetchFn(checked.url, {
      method: "GET",
      headers: { accept: "application/json" },
      redirect: "manual",
      signal: controller.signal,
    });
    if (!res.ok) {
      return { metadataStatus: "UNREACHABLE", metadataReason: `HTTP_${res.status}`, services: [] };
    }
    const contentLen = Number(res.headers.get("content-length") || 0);
    if (contentLen > METADATA_MAX_BYTES) {
      return { metadataStatus: "UNREACHABLE", metadataReason: "PAYLOAD_TOO_LARGE", services: [] };
    }
    const text = await res.text();
    if (Buffer.byteLength(text, "utf8") > METADATA_MAX_BYTES) {
      return { metadataStatus: "UNREACHABLE", metadataReason: "PAYLOAD_TOO_LARGE", services: [] };
    }
    const parsed = JSON.parse(text);
    const services = await annotateServicesHealth(extractServicesFromMetadata(parsed), fetchFn);
    return {
      metadataStatus: "RESOLVED",
      metadataReason: null,
      services,
    };
  } catch {
    return { metadataStatus: "UNREACHABLE", metadataReason: "FETCH_FAILED", services: [] };
  } finally {
    clearTimeout(timer);
  }
}

async function defaultRpcCall(method, params, id) {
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

export async function readPrincipalDirectory({
  limit = MAX_DIRECTORY_LIMIT,
  serviceFilter = null,
  rpcCall = defaultRpcCall,
  fetchFn = fetch,
} = {}) {
  const parsedLimit = Number(limit);
  if (!Number.isInteger(parsedLimit) || parsedLimit < 1 || parsedLimit > MAX_DIRECTORY_LIMIT) {
    throw new Error(`INVALID_LIMIT: expected integer between 1 and ${MAX_DIRECTORY_LIMIT} (received ${String(limit)})`);
  }

  const FACTORY = ALL_DEPLOYED_4663.PrincipalAccountFactory.address;
  const GOV = DEPLOYED_4663.PrincipalEvolutionGovernor.address;
  const ID_REG = DEPLOYED_4663.ERC8004IdentityRegistry.address;
  const REP_REG = ALL_DEPLOYED_4663.ERC8004ReputationRegistry.address;
  const CREDIT = DEPLOYED_4663.PrincipalCreditBus.address;

  const [totalSpawnedHex, nextRepoHex, nextFundedHex] = await Promise.all([
    rpcCall("eth_call", [{ to: FACTORY, data: SEL_TOTAL_SPAWNED }, "latest"], 201).catch(() => "0x0"),
    rpcCall("eth_call", [{ to: CREDIT, data: SEL_NEXT_REPO_ID }, "latest"], 202).catch(() => "0x1"),
    rpcCall("eth_call", [{ to: CREDIT, data: SEL_NEXT_FUNDED_REPO_ID }, "latest"], 203).catch(() => "0x1"),
  ]);

  const totalSpawned = Number(toBig(totalSpawnedHex));
  const globalReposOffered = Math.max(0, Number(toBig(nextRepoHex)) - 1);
  const globalFundedRepos = Math.max(0, Number(toBig(nextFundedHex)) - 1);

  const startId = totalSpawned > parsedLimit ? totalSpawned - parsedLimit + 1 : 1;
  const agentIds = [];
  for (let id = totalSpawned; id >= startId && id >= 1; id -= 1) {
    agentIds.push(id);
  }

  const entries = await Promise.all(
    agentIds.map(async (agentId) => {
      const idArg = padUint256(agentId);
      const [acctHex, weightHex, recHex, scoreHex, countHex] = await Promise.all([
        rpcCall("eth_call", [{ to: FACTORY, data: `${SEL_PRINCIPAL_ACCOUNT_OF}${idArg}` }, "latest"], 300 + agentId).catch(() => "0x0"),
        rpcCall("eth_call", [{ to: GOV, data: `${SEL_EVOLUTION_WEIGHT}${idArg}` }, "latest"], 320 + agentId).catch(() => "0x0"),
        rpcCall("eth_call", [{ to: ID_REG, data: `${SEL_PRINCIPALS}${idArg}` }, "latest"], 340 + agentId).catch(() => "0x"),
        rpcCall("eth_call", [{ to: REP_REG, data: `${SEL_CUMULATIVE_SCORE}${idArg}` }, "latest"], 360 + agentId).catch(() => "0x0"),
        rpcCall("eth_call", [{ to: REP_REG, data: `${SEL_FEEDBACK_COUNT}${idArg}` }, "latest"], 380 + agentId).catch(() => "0x0"),
      ]);

      const rawAcct = (acctHex || "0x").replace(/^0x/, "").padStart(64, "0");
      const sovereignAccount = `0x${rawAcct.slice(24, 64)}`;
      const evolutionWeight = toBig(weightHex).toString();
      const record = decodePrincipalRecord(recHex);
      const agentUri = record.agentUri || "";

      const [claimableHex, metadata] = await Promise.all([
        rpcCall("eth_call", [{ to: CREDIT, data: `${SEL_CLAIMABLE}${padAddress(sovereignAccount)}` }, "latest"], 400 + agentId).catch(() => "0x0"),
        agentUri ? fetchAgentMetadata(agentUri, fetchFn) : Promise.resolve({ metadataStatus: "UNSET", metadataReason: "UNSET", services: [] }),
      ]);

      return {
        agentId,
        sovereignAccount,
        evolutionWeight,
        agentUri: agentUri || null,
        metadataStatus: metadata.metadataStatus,
        services: metadata.services,
        reputation: {
          cumulativeScore: toInt256(scoreHex).toString(),
          feedbackCount: toBig(countHex).toString(),
        },
        creditStats: {
          claimableUsdg6: toBig(claimableHex).toString(),
          globalReposOffered,
          globalFundedRepos,
        },
      };
    })
  );

  const filter = serviceFilter ? String(serviceFilter).trim().toLowerCase() : "";
  const principals = filter
    ? entries.filter((p) => {
        if (!p.services || p.services.length === 0) return false;
        return p.services.some((s) => JSON.stringify(s).toLowerCase().includes(filter));
      })
    : entries;

  return {
    chainId: EXPECTED_CHAIN_ID,
    totalSpawned,
    principals,
  };
}
