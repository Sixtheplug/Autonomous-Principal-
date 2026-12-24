import { RPC_URL } from "./_contracts.mjs";

const KECCAK_ROUNDS = 24;
const KECCAK_RC = [
  0x0000000000000001n, 0x0000000000008082n, 0x800000000000808an, 0x8000000080008000n,
  0x000000000000808bn, 0x0000000080000001n, 0x8000000080008081n, 0x8000000000008009n,
  0x000000000000008an, 0x0000000000000088n, 0x0000000080008009n, 0x000000008000000an,
  0x000000008000808bn, 0x000000008000008bn, 0x0000000080008089n, 0x0000000080008003n,
  0x8000000080008002n, 0x8000000000000080n, 0x000000000000800an, 0x800000008000000an,
  0x8000000080008081n, 0x8000000000008080n, 0x0000000080000001n, 0x8000000080008008n,
];
const KECCAK_ROTC = [1, 3, 6, 10, 15, 21, 28, 36, 45, 55, 2, 14, 27, 41, 56, 8, 25, 43, 62, 18, 39, 61, 20, 44];
const KECCAK_PILN = [10, 7, 11, 17, 18, 3, 5, 16, 8, 21, 24, 4, 15, 23, 19, 13, 12, 2, 20, 14, 22, 9, 6, 1];
const MASK64 = 0xffffffffffffffffn;

function rotl64(x, n) {
  return ((x << BigInt(n)) | (x >> BigInt(64 - n))) & MASK64;
}

export function keccak256Bytes(bytes) {
  const rate = 136;
  const paddedLen = Math.ceil((bytes.length + 1) / rate) * rate;
  const buf = Buffer.alloc(paddedLen);
  bytes.copy(buf);
  buf[bytes.length] = 0x01;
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

export function eip191HashHex(message) {
  const msgBuf = Buffer.from(String(message), "utf8");
  const prefix = Buffer.from(`\x19Ethereum Signed Message:\n${msgBuf.length}`, "utf8");
  return keccak256Bytes(Buffer.concat([prefix, msgBuf]));
}

async function defaultRpcCall(method, params) {
  const res = await fetch(RPC_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  if (!res.ok) throw new Error(`RPC_HTTP_${res.status}`);
  const body = await res.json();
  if (body.error) throw new Error(body.error.message || "RPC_ERROR");
  return body.result;
}

/**
 * Verifies an EIP-191 personal_sign signature via Chain 4663's native EVM ecrecover precompile (0x01).
 * Zero external npm dependencies and 100% consensus-exact.
 */
export async function recoverEip191Signer(message, signature, rpcCall = defaultRpcCall) {
  if (typeof signature !== "string" || !/^0x[0-9a-fA-F]{130}$/.test(signature)) {
    throw new Error("INVALID_SIGNATURE_FORMAT");
  }
  const digest = eip191HashHex(message).slice(2);
  const sig = signature.slice(2);
  const r = sig.slice(0, 64);
  const s = sig.slice(64, 128);
  let v = parseInt(sig.slice(128, 130), 16);
  if (v < 27) v += 27;
  if (v !== 27 && v !== 28) {
    throw new Error("INVALID_SIGNATURE_V");
  }
  const vWord = v.toString(16).padStart(64, "0");
  const data = `0x${digest}${vWord}${r}${s}`;
  const result = await rpcCall("eth_call", [{ to: "0x0000000000000000000000000000000000000001", data }, "latest"]);
  if (!result || result === "0x" || result.length < 66) {
    return null;
  }
  const addr = `0x${result.slice(-40)}`;
  if (/^0x0{40}$/.test(addr)) return null;
  return addr.toLowerCase();
}
