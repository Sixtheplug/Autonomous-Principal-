function esc(v) {
  return String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function shortHex(h) {
  const s = String(h || "");
  return s.length > 16 ? `${s.slice(0, 8)}…${s.slice(-6)}` : s;
}

function fmtInt(n) {
  return new Intl.NumberFormat("en-US").format(Number(n || 0));
}

function fmtGweiOrWei(weiStr) {
  const v = BigInt(weiStr || "0");
  if (v >= 1_000_000n) {
    return `${(Number(v) / 1e9).toFixed(4)} gwei`;
  }
  return `${v.toString()} wei`;
}

async function loadTelemetry() {
  const updatedPill = document.getElementById("updated-pill");
  updatedPill.textContent = "Probing 4663…";

  try {
    const res = await fetch("/api/browser-telemetry", { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();

    document.getElementById("chain-pill").textContent = `Chain ${data.chain.chainId} · Live`;
    document.getElementById("session-pill").textContent = data.chain.primaryLiquidityOpen
      ? "24/5 Primary Liquidity Open"
      : "Off-Window Policy Active";
    document.getElementById("audit-pill").textContent = data.auditChain.valid
      ? `SHA-256 Valid (${data.auditChain.count})`
      : "Audit Invalid";
    updatedPill.textContent = data.generatedAtUtc.slice(11, 19) + " UTC";

    document.getElementById("kpi-block").textContent = fmtInt(data.chain.arbBlockNumber);
    document.getElementById("kpi-l2-gas").textContent = fmtGweiOrWei(data.chain.gasPricesWei.perL2TxWei);
    document.getElementById("kpi-l1-gas").textContent = fmtGweiOrWei(data.chain.gasPricesWei.perL1CalldataByteWei);
    document.getElementById("rpc-source").textContent = `RPC: ${data.chain.rpcUrl.replace("https://", "")}`;

    document.querySelector("#anchors-table tbody").innerHTML = data.chain.verifiedAnchors
      .map(
        (a) => `
        <tr>
          <td>${esc(a.label)}</td>
          <td class="mono" title="${esc(a.address)}">${esc(shortHex(a.address))}</td>
          <td class="mono">${fmtInt(a.codeBytes)} B</td>
          <td><span class="pill ${a.deployed ? "pill-live" : ""}">${a.deployed ? "VERIFIED" : "MISSING"}</span></td>
        </tr>`
      )
      .join("");

    const inv = data.invariants;
    const invRows = [
      ["Contract Size", `${fmtInt(inv.deployedBytes)} / ${fmtInt(inv.contractCapBytes)} B (${inv.utilizationPct}%)`],
      ["Max Daily Drawdown", `${inv.maxDailyDrawdownBps} bps (${(inv.maxDailyDrawdownBps / 100).toFixed(2)}%)`],
      ["Max Single-Asset Cap", `${inv.maxSingleAssetBps} bps`],
      ["Off-Window Notional Cap", `${inv.offWindowMaxNotionalBps} bps`],
      ["Slippage Cap (Open / Off-Window)", `${inv.maxSlippageBps} / ${inv.offWindowMaxSlippageBps} bps`],
      ["ArbSys Velocity Cap", `${inv.maxOpsPerL2Block} ops / L2 block`],
      ["Lighter RH API Key Ranges", inv.lighterApiKeyRange],
      ["Reserved Lighter Indexes", inv.reservedLighterIndexes],
      ["Oracle Guards", inv.oracleGuards],
      ["Static Nitro Bans", inv.nitroBans],
    ];
    document.querySelector("#invariants-table tbody").innerHTML = invRows
      .map(([k, v]) => `<tr><td>${esc(k)}</td><td class="mono" style="text-align:right">${esc(v)}</td></tr>`)
      .join("");

    document.getElementById("layers-grid").innerHTML = data.layers
      .map(
        (l) => `
        <article class="layer-box">
          <span class="pill pill-gold">${esc(l.id)}</span>
          <h3>${esc(l.name)}</h3>
          <p class="mono" style="font-size:11px;margin-bottom:6px;color:var(--ink-muted)">${esc(l.zone)}</p>
          <p>${esc(l.detail)}</p>
        </article>`
      )
      .join("");

    const econ = data.unitEconomics;
    document.querySelector("#econ-table tbody").innerHTML = [
      ["Allowed Metering Assets", econ.allowedAssets.join(", ")],
      ["Per-Call Cap", `$${econ.maxPerCallUsd.toFixed(2)}`],
      ["Epoch Operating Budget (24h)", `$${econ.epochBudgetUsd.toFixed(2)}`],
      ["Current Burn (Read-Only Probe)", `$${econ.totalBurnUsd.toFixed(2)}`],
      ["Live Key Signing", econ.signingEnabled ? "ENABLED" : "DISABLED (READ-ONLY)"],
    ]
      .map(([k, v]) => `<tr><td>${esc(k)}</td><td class="mono" style="text-align:right">${esc(v)}</td></tr>`)
      .join("");

    document.querySelector("#stream-table tbody").innerHTML = data.decisionStream
      .map(
        (r) => `
        <tr>
          <td class="mono">#${esc(r.seq)}</td>
          <td class="mono">${esc(r.rail)}</td>
          <td><span class="pill pill-gold">${esc(r.status)}</span></td>
          <td class="mono" title="${esc(r.inputStateHash)}">${esc(shortHex(r.inputStateHash))}</td>
          <td class="mono" title="${esc(r.recordHash)}">${esc(shortHex(r.recordHash))}</td>
        </tr>`
      )
      .join("");
  } catch (err) {
    updatedPill.textContent = `Error: ${err.message}`;
  }
}

document.getElementById("refresh-btn").addEventListener("click", loadTelemetry);
loadTelemetry();
setInterval(loadTelemetry, 15_000);
