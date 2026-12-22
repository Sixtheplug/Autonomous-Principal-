const MCP_PRESETS = {
  capital_get_network_state: {},
  capital_quote_normalized: { symbol: "NVDA" },
  capital_simulate_kernel_check: {
    navUsd: 100000,
    sessionStartNavUsd: 100000,
    proposedNotionalUsd: 12000,
    slippageBps: 15,
    oraclePaused: false,
    sequencerUp: true,
    notarizedAsset: true,
  },
  capital_build_pga_userop: {
    sender: "0x000000000000000000000000000000000000cafe",
    callData: "0x",
    lane: "baseline",
    nonce: "0",
  },
  capital_lighter_deposit_calldata: {
    to: "0x000000000000000000000000000000000000cafe",
    accountIndex: 42,
    assetIndex: 3,
    amount: "1000000",
  },
  capital_anchor_audit_root: {
    records: [
      { seq: 1, action: "QUOTE_NVDA", status: "SIMULATED" },
      { seq: 2, action: "KERNEL_CHECK", status: "APPROVED" },
    ],
  },
  capital_query_credit_profile: { agentId: 1 },
};

const state = {
  tab: "monitor",
  live: null,
  assets: [],
  assetsTotal: 0,
  assetsQuery: "",
  assetsLoaded: false,
  selectedQuote: null,
  gatekeeperInput: "",
  gatekeeperResult: null,
  mcpTool: "capital_get_network_state",
  mcpArgsText: JSON.stringify(MCP_PRESETS.capital_get_network_state, null, 2),
  mcpOutput: null,
  mcpLatencyMs: null,
  mcpRunning: false,
};

function esc(v) {
  return String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function fmtInt(n) {
  return new Intl.NumberFormat("en-US").format(Number(n || 0));
}

function shortHex(h) {
  const s = String(h || "");
  return s.length > 16 ? `${s.slice(0, 8)}…${s.slice(-6)}` : s;
}

function fmtFee(weiStr) {
  const v = BigInt(weiStr || "0");
  return v >= 1_000_000n ? `${(Number(v) / 1e9).toFixed(4)} gwei` : `${v.toString()} wei`;
}

function renderMonitor() {
  const d = state.live;
  const c = d?.chain;
  return `
    <article class="x-item">
      <div class="x-item-head">
        <span class="pill pos">${c ? `Live · Chain ${esc(c.chainId)}` : "Connecting…"}</span>
        <span class="mono" style="color:var(--text-3)">${d ? `${esc(d.generatedAtUtc.slice(11, 19))} UTC` : "Probing RPC"}</span>
      </div>
      <h2>PrincipalOS live control plane on Robinhood Chain.</h2>
      <p>
        Machine-usable REST and MCP Streamable HTTP endpoints backed by live <code>eip155:4663</code> RPC state,
        the live Robinhood Stock Token registry (ERC-8056 <code>uiMultiplier()</code>), and Gatekeeper anti-spoofing checks.
        All public endpoints are read-only or unsigned calldata builders.
      </p>
      <div class="stats">
        <div><span>ArbSys L2 Block</span><b>${c ? fmtInt(c.arbBlockNumber) : "—"}</b></div>
        <div><span>Primary Liquidity</span><b>${c ? (c.primaryLiquidityOpen ? "Open (24/5)" : "Off-Window") : "—"}</b></div>
        <div><span>Notarized Tokens</span><b>${state.assetsTotal ? fmtInt(state.assetsTotal) : "—"}</b></div>
      </div>
    </article>

    <article class="x-item">
      <div class="x-item-head">
        <h3>Principal #1 · ERC-8004 Profile</h3>
        <a href="/capital/v1/principals/1/registration.json" target="_blank" rel="noopener" class="pill gold">registration.json</a>
      </div>
      <div class="stats" style="margin-top:8px">
        <div><span>Kernel Cap</span><b>9,590 / 98,304 B</b></div>
        <div><span>Drawdown Stop</span><b>300 bps</b></div>
        <div><span>Settlement</span><b>Pull-Over-Push</b></div>
      </div>
      <p style="margin-top:12px;font-size:13.5px">
        TEE Runtime: <strong>Intel TDX / dstack</strong> (dev spec ready) &middot; Audit: <strong>EIP-7623 32-byte Merkle roots</strong> &middot; OpEx: <strong>x402 v2 (USDG/USDC)</strong>
      </p>
    </article>

    <article class="x-item">
      <h3>Live Machine-Discovery Endpoints</h3>
      <div class="ap-endpoint-list">
        <a class="ap-endpoint" href="/capital/llms.txt" target="_blank" rel="noopener">
          <code>GET /capital/llms.txt</code><span class="pill pos">Agent Guide</span>
        </a>
        <a class="ap-endpoint" href="/.well-known/agent-card.json" target="_blank" rel="noopener">
          <code>GET /.well-known/agent-card.json</code><span class="pill pos">A2A Card</span>
        </a>
        <a class="ap-endpoint" href="/capital/v1/openapi.json" target="_blank" rel="noopener">
          <code>GET /capital/v1/openapi.json</code><span class="pill pos">OpenAPI 3.1</span>
        </a>
        <a class="ap-endpoint" href="/capital/mcp" target="_blank" rel="noopener">
          <code>POST /capital/mcp</code><span class="pill gold">7 MCP Tools</span>
        </a>
        <a class="ap-endpoint" href="/capital/v1/assets?limit=10" target="_blank" rel="noopener">
          <code>GET /capital/v1/assets</code><span class="pill pos">Gatekeeper</span>
        </a>
        <a class="ap-endpoint" href="/capital/v1/quote/NVDA" target="_blank" rel="noopener">
          <code>GET /capital/v1/quote/NVDA</code><span class="pill pos">ERC-8056</span>
        </a>
      </div>
    </article>

    ${
      c
        ? `
      <article class="x-item">
        <h3>Verified Mainnet Anchor Contracts (4663)</h3>
        <div class="scroll-x" style="margin-top:8px">
          <table class="tbl">
            <thead>
              <tr><th>Anchor</th><th>Address</th><th>Size</th><th>Status</th></tr>
            </thead>
            <tbody>
              ${c.verifiedAnchors
                .map(
                  (a) => `
                  <tr>
                    <td class="hi">${esc(a.label)}</td>
                    <td class="mono" title="${esc(a.address)}">${esc(shortHex(a.address))}</td>
                    <td class="mono">${fmtInt(a.codeBytes)} B</td>
                    <td><span class="pill ${a.deployed ? "pos" : "gold"}">${a.deployed ? "Verified" : "Missing"}</span></td>
                  </tr>`
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </article>`
        : ""
    }
  `;
}

function renderTokens() {
  const q = state.assetsQuery.trim().toLowerCase();
  const filtered = q
    ? state.assets.filter(
        (a) =>
          a.tokenSymbol?.toLowerCase().includes(q) ||
          a.tokenName?.toLowerCase().includes(q) ||
          a.contractAddress?.toLowerCase().includes(q)
      )
    : state.assets;

  const quoteHtml = state.selectedQuote
    ? `
      <article class="x-item">
        <div class="x-item-head">
          <span class="pill pos">Live Quote · ${esc(state.selectedQuote.tokenSymbol)}</span>
          <span class="mono" style="color:var(--text-3)">${esc(state.selectedQuote.generatedAt || "")}</span>
        </div>
        <h3>${esc(state.selectedQuote.tokenName)}</h3>
        <div class="stats">
          <div><span>Raw Mid</span><b>$${Number(state.selectedQuote.rawMidUsd || 0).toFixed(4)}</b></div>
          <div><span>uiMultiplier</span><b>${Number(state.selectedQuote.currentMultiplier || 1).toFixed(6)}</b></div>
          <div><span>Normalized Mid</span><b>$${Number(state.selectedQuote.normalizedMidUsd || 0).toFixed(4)}</b></div>
        </div>
        <p class="mono" style="margin-top:10px;color:var(--text-3)">
          Contract (4663): ${esc(state.selectedQuote.contractAddress)} &middot; Bid $${esc(state.selectedQuote.bid)} / Ask $${esc(state.selectedQuote.ask)}
        </p>
      </article>`
    : "";

  const gkHtml = state.gatekeeperResult
    ? `
      <div style="margin-top:10px">
        <span class="pill ${state.gatekeeperResult.notarized ? "pos" : "gold"}">
          ${esc(state.gatekeeperResult.verdict)}
        </span>
        ${
          state.gatekeeperResult.asset
            ? `<p class="mono" style="margin-top:6px;color:var(--text-2)">${esc(state.gatekeeperResult.asset.tokenSymbol)} — ${esc(state.gatekeeperResult.asset.tokenName)}</p>`
            : `<p style="margin-top:6px;font-size:13px">Address not found in official Robinhood Chain (4663) stock token deployments.</p>`
        }
      </div>`
    : "";

  return `
    <article class="x-item">
      <h3>Gatekeeper Anti-Spoofing Verifier</h3>
      <p style="margin-bottom:10px">Check any <code>0x…</code> contract address against the official notarized Robinhood Chain (4663) deployments.</p>
      <div class="ap-row">
        <input id="gk-input" class="ap-input" style="flex:1;min-width:220px" placeholder="0xd0601CE157Db5bdC3162BbaC2a2C8aF5320D9EEC" value="${esc(state.gatekeeperInput)}" />
        <button type="button" id="gk-verify-btn" class="btn gold sm">Verify Address</button>
      </div>
      ${gkHtml}
    </article>

    ${quoteHtml}

    <article class="x-item">
      <div class="x-item-head">
        <h3>Live Robinhood Stock Tokens (${state.assetsTotal ? fmtInt(state.assetsTotal) : "Loading…"})</h3>
        <span class="pill">Chain 4663</span>
      </div>
      <div style="margin:10px 0 12px">
        <input id="asset-search" class="ap-input" placeholder="Filter by symbol, name, or 0x contract (e.g. NVDA, AAPL, CRM)…" value="${esc(state.assetsQuery)}" />
      </div>
      <div class="scroll-x">
        <table class="tbl">
          <thead>
            <tr><th>Symbol</th><th>Token</th><th>Multiplier</th><th>4663 Contract</th><th>Quote</th></tr>
          </thead>
          <tbody>
            ${
              !state.assetsLoaded
                ? `<tr><td colspan="5">Loading live stock token universe from /capital/v1/assets…</td></tr>`
                : filtered.length === 0
                  ? `<tr><td colspan="5">No matching stock tokens.</td></tr>`
                  : filtered
                      .slice(0, 60)
                      .map(
                        (a) => `
                        <tr>
                          <td class="hi">${esc(a.tokenSymbol)}</td>
                          <td>${esc(a.tokenName.replace(" • Robinhood Token", ""))}</td>
                          <td class="mono">${Number(a.currentMultiplier || 1).toFixed(4)}</td>
                          <td class="mono" title="${esc(a.contractAddress || "")}">${esc(shortHex(a.contractAddress || "—"))}</td>
                          <td><button type="button" class="btn line sm quote-btn" data-symbol="${esc(a.tokenSymbol)}">Quote</button></td>
                        </tr>`
                      )
                      .join("")
            }
          </tbody>
        </table>
      </div>
      ${filtered.length > 60 ? `<p style="margin-top:10px;font-size:12.5px;color:var(--text-3)">Showing first 60 of ${fmtInt(filtered.length)} matching tokens. Refine filter to narrow.</p>` : ""}
    </article>
  `;
}

function renderMcp() {
  const options = Object.keys(MCP_PRESETS)
    .map((name) => `<option value="${esc(name)}" ${state.mcpTool === name ? "selected" : ""}>${esc(name)}</option>`)
    .join("");

  return `
    <article class="x-item">
      <div class="x-item-head">
        <span class="pill gold">Live JSON-RPC 2.0</span>
        <span class="mono" style="color:var(--text-3)">POST /capital/mcp</span>
      </div>
      <h2>MCP Tool Playground</h2>
      <p style="margin-bottom:14px">Invoke any of the 7 live PrincipalOS MCP tools directly against Robinhood Chain (4663) and the live stock token API.</p>
      <label for="mcp-tool-select" style="display:block;font-size:12px;font-weight:700;color:var(--text-3);margin-bottom:6px;text-transform:uppercase;letter-spacing:0.05em">Tool</label>
      <select id="mcp-tool-select" class="ap-select">${options}</select>
      <label for="mcp-args-text" style="display:block;font-size:12px;font-weight:700;color:var(--text-3);margin:14px 0 6px;text-transform:uppercase;letter-spacing:0.05em">Arguments (JSON)</label>
      <textarea id="mcp-args-text" class="ap-textarea">${esc(state.mcpArgsText)}</textarea>
      <div class="ap-row" style="margin-top:12px">
        <button type="button" id="mcp-run-btn" class="btn gold sm" ${state.mcpRunning ? "disabled" : ""}>${state.mcpRunning ? "Running…" : "Run Live Tool"}</button>
        ${state.mcpLatencyMs !== null ? `<span class="pill pos">${state.mcpLatencyMs} ms</span>` : ""}
      </div>
      ${
        state.mcpOutput !== null
          ? `<pre class="ap-pre">${esc(state.mcpOutput)}</pre>`
          : `<pre class="ap-pre" style="color:var(--text-3)">Select a tool and click "Run Live Tool" to inspect the live JSON-RPC response.</pre>`
      }
    </article>
  `;
}

function renderArchitecture() {
  const phases = [
    ["Phase 1", "XNU Kernel + Gatekeeper + App Sandbox", "PrincipalRiskKernel.sol · NotarizedRegistry.sol · ICapitalDriver.sol · MorphoYieldDriver.sol", "Monolithic 96 KB solvency kernel, anti-spoofing notarized factory firewall, and ERC-7579 idle-cash yield driver."],
    ["Phase 2", "Unified State Graph + launchd Daemon", "unified-state-graph.mjs · launchd-reconciler.mjs · pga-router.mjs", "Real-time balance-sheet memory (ERC-8056 uiMultiplier, Lighter equity, Morpho shares, x402 burn) plus deterministic crash/hedge reconciliation outside the LLM loop."],
    ["Phase 3", "Driver Ecosystem + ERC-8004 Credit Layer", "UniswapStockSwapDriver · LighterHedgeDriver · SubAgentEscrowDriver · ERC8004Registries.sol", "Oracle slippage bounds, USDG _assetIndex=3 Lighter deposits with staleness haircuts, scoped sub-agent pull-over-push escrows, and MRTD/replay-protected TEE validation."],
    ["Phase 4", "Bootloader SDK + Lighter ECgFp5/TDX + Live Console", "bootloader.mjs · lighter-wasm-signer.mjs · dstack-enclave.mjs · Dockerfile.tdx · /capital", "One-call discovery/boot SDK, Chain ID 466324 Lighter signer adapter, reproducible TDX container spec, and this live Activity Monitor & MCP console."],
  ];
  return phases
    .map(
      ([code, title, primitive, desc]) => `
      <article class="x-item">
        <div class="x-item-head">
          <span class="pill gold">${code}</span>
          <span class="mono" style="color:var(--text-3)">${esc(primitive)}</span>
        </div>
        <h3>${esc(title)}</h3>
        <p>${esc(desc)}</p>
      </article>`
    )
    .join("");
}

function renderInvariants() {
  const items = [
    ["Gatekeeper Anti-Spoofing (NotarizedRegistry.sol)", "Blocks spoofed Robinhood Chain stock tokens by pinning official factory addresses, notarized deployments, and ERC-8056 uiMultiplier sanity bounds."],
    ["Dual Oracle Guards (ERC-8056)", "Checks L2 Sequencer UP + grace period, advisory oraclePaused() == false, and heartbeat freshness before opens, rebalances, or liquidations."],
    ["Post-PGA Dual-Lane Gas Router", "Baseline lane submits at maxPriorityFeePerGas = 0; defense lane applies dynamic EIP-1559 tipping with automated 12-second drop escalation."],
    ["EIP-7623 Calldata Hygiene", "Keeps full reasoning transcripts in offchain DA storage and commits only a 32-byte Merkle root per decision cycle via commitAuditRoot(bytes32)."],
    ["Pull-Over-Push Compliance Settlement", "Credits claimable balances internally so a compliance-blocked recipient can never freeze payouts or wind-downs."],
    ["Lighter RH USDG & Staleness Haircuts", "Enforces _assetIndex = 3 (USDG) on deposits, scoped API keys 4..156 / 158..254, and automatic equity haircuts on stale zk snapshots."],
    ["Nitro Precompile & Aliasing Invariants", "Uses ArbSys.arbBlockNumber() instead of raw block.number, bans block.prevrandao, checks ArbGasInfo for L1+L2 gas runway, and handles L1→L2 address aliasing."],
  ];
  return items
    .map(
      ([title, body]) => `
      <article class="x-item">
        <div class="x-item-head">
          <h3>${esc(title)}</h3>
          <span class="pill pos">Enforced</span>
        </div>
        <p>${esc(body)}</p>
      </article>`
    )
    .join("");
}

function bindTabEvents() {
  const gkBtn = document.getElementById("gk-verify-btn");
  if (gkBtn) {
    gkBtn.addEventListener("click", async () => {
      const addr = document.getElementById("gk-input").value.trim();
      state.gatekeeperInput = addr;
      if (!addr) return;
      gkBtn.disabled = true;
      try {
        const res = await fetch(`/capital/v1/assets?verifyAddress=${encodeURIComponent(addr)}`);
        state.gatekeeperResult = await res.json();
      } catch (err) {
        state.gatekeeperResult = { notarized: false, verdict: `ERROR: ${err.message}` };
      }
      renderActiveTab();
    });
  }

  const search = document.getElementById("asset-search");
  if (search) {
    search.addEventListener("input", (e) => {
      const pos = e.target.selectionStart;
      state.assetsQuery = e.target.value;
      renderActiveTab();
      const next = document.getElementById("asset-search");
      if (next) {
        next.focus();
        next.setSelectionRange(pos, pos);
      }
    });
  }

  document.querySelectorAll(".quote-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const sym = btn.dataset.symbol;
      btn.textContent = "…";
      try {
        const res = await fetch(`/capital/v1/quote/${encodeURIComponent(sym)}`);
        state.selectedQuote = await res.json();
      } catch {
        state.selectedQuote = null;
      }
      renderActiveTab();
    });
  });

  const toolSelect = document.getElementById("mcp-tool-select");
  if (toolSelect) {
    toolSelect.addEventListener("change", (e) => {
      state.mcpTool = e.target.value;
      state.mcpArgsText = JSON.stringify(MCP_PRESETS[state.mcpTool] || {}, null, 2);
      state.mcpOutput = null;
      state.mcpLatencyMs = null;
      renderActiveTab();
    });
  }

  const argsEl = document.getElementById("mcp-args-text");
  if (argsEl) {
    argsEl.addEventListener("input", (e) => {
      state.mcpArgsText = e.target.value;
    });
  }

  const runBtn = document.getElementById("mcp-run-btn");
  if (runBtn) {
    runBtn.addEventListener("click", async () => {
      let parsedArgs = {};
      try {
        parsedArgs = JSON.parse(state.mcpArgsText || "{}");
      } catch (err) {
        state.mcpOutput = `Invalid JSON arguments: ${err.message}`;
        renderActiveTab();
        return;
      }
      state.mcpRunning = true;
      renderActiveTab();
      const t0 = performance.now();
      try {
        const res = await fetch("/capital/mcp", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            jsonrpc: "2.0",
            id: Date.now(),
            method: "tools/call",
            params: { name: state.mcpTool, arguments: parsedArgs },
          }),
        });
        const data = await res.json();
        state.mcpLatencyMs = Math.round(performance.now() - t0);
        state.mcpOutput = JSON.stringify(data, null, 2);
      } catch (err) {
        state.mcpLatencyMs = Math.round(performance.now() - t0);
        state.mcpOutput = `Request failed: ${err.message}`;
      } finally {
        state.mcpRunning = false;
        renderActiveTab();
      }
    });
  }
}

function renderActiveTab() {
  const el = document.getElementById("tab-content");
  if (state.tab === "monitor") el.innerHTML = renderMonitor();
  else if (state.tab === "tokens") el.innerHTML = renderTokens();
  else if (state.tab === "mcp") el.innerHTML = renderMcp();
  else if (state.tab === "architecture") el.innerHTML = renderArchitecture();
  else el.innerHTML = renderInvariants();
  bindTabEvents();
}

async function loadLive() {
  try {
    const res = await fetch("/api/browser-telemetry", { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    state.live = await res.json();
    const c = state.live.chain;
    document.getElementById("top-chain-pill").textContent = `Chain ${c.chainId} · Live`;
    document.getElementById("aside-block").textContent = fmtInt(c.arbBlockNumber);
    document.getElementById("aside-l2").textContent = fmtFee(c.gasPricesWei.perL2TxWei);
    document.getElementById("aside-l1").textContent = fmtFee(c.gasPricesWei.perL1CalldataByteWei);
    document.getElementById("aside-session").textContent = c.primaryLiquidityOpen ? "Open (24/5)" : "Off-Window";
    if (state.tab === "monitor") renderActiveTab();
  } catch {
    document.getElementById("aside-session").textContent = "Unavailable";
  }
}

async function loadAssets() {
  try {
    const res = await fetch("/capital/v1/assets?limit=250");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    state.assets = data.assets || [];
    state.assetsTotal = data.totalCount || state.assets.length;
    state.assetsLoaded = true;
    const asideAssets = document.getElementById("aside-assets");
    if (asideAssets) asideAssets.textContent = fmtInt(state.assetsTotal);
    if (state.tab === "tokens" || state.tab === "monitor") renderActiveTab();
  } catch {
    state.assetsLoaded = true;
  }
}

document.querySelectorAll('.x-tabs button[role="tab"]').forEach((btn) => {
  btn.addEventListener("click", () => {
    state.tab = btn.dataset.tab;
    document.querySelectorAll('.x-tabs button[role="tab"]').forEach((b) => {
      b.setAttribute("aria-selected", b === btn ? "true" : "false");
    });
    renderActiveTab();
  });
});

renderActiveTab();
loadLive();
loadAssets();
setInterval(loadLive, 15_000);
