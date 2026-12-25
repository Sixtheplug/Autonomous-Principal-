const state = {
  tab: "glass",
  data: null,
  error: null,
};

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

function fmtFee(weiStr) {
  const v = BigInt(weiStr || "0");
  return v >= 1_000_000n ? `${(Number(v) / 1e9).toFixed(4)} gwei` : `${v.toString()} wei`;
}

function fmtUsd6(rawStr) {
  const val = Number(rawStr || 0) / 1e6;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: val > 0 && val < 0.01 ? 6 : 2,
    maximumFractionDigits: val > 0 && val < 0.01 ? 6 : 2,
  }).format(val);
}

function renderGlass() {
  if (state.error) {
    return `<article class="x-item"><span class="pill gold">Probe Error</span><p style="margin-top:8px">${esc(state.error)}</p></article>`;
  }
  const d = state.data;
  if (!d) {
    return `<article class="x-item"><p>Probing Robinhood Chain (4663) read-only RPC…</p></article>`;
  }
  const c = d.chain;
  const ln = d.liveNetwork || {};
  const principals = Array.isArray(ln.recentPrincipals) ? ln.recentPrincipals : [];
  return `
    <article class="x-item">
      <div class="x-item-head">
        <span class="pill pos">Read-Only Glass · Chain ${esc(c.chainId)}</span>
        <span class="pill ${c.primaryLiquidityOpen ? "gold" : ""}">${c.primaryLiquidityOpen ? "24/5 Liquidity Open" : "Off-Window Policy"}</span>
      </div>
      <h2>Headless execution client, live telemetry.</h2>
      <p>
        Probing Robinhood Chain mainnet RPC directly with zero private keys or signing enabled.
        Verified at <span class="mono">${esc(d.generatedAtUtc.slice(11, 19))} UTC</span>.
      </p>
      <div class="stats">
        <div><span>ArbSys L2 Block</span><b>${fmtInt(c.arbBlockNumber)}</b></div>
        <div><span>Policy Module</span><b>${fmtInt(d.invariants.deployedBytes)} B (${esc(d.invariants.utilizationPct)}%)</b></div>
        <div><span>L2 Gas Price</span><b>${fmtFee(c.gasPricesWei.perL2TxWei)}</b></div>
        <div><span>L1 Calldata / Byte</span><b>${fmtFee(c.gasPricesWei.perL1CalldataByteWei)}</b></div>
      </div>
    </article>

    <article class="x-item">
      <div class="x-item-head">
        <h3>Civilization Graduation Ladder</h3>
        <span class="pill ${ln.sovereigntyProgress?.sovereigntyGraduated ? "pos" : "gold"}">${ln.sovereigntyProgress?.sovereigntyGraduated ? "Sovereignty Graduated" : `${Number(ln.sovereigntyProgress?.independenceProgressPct ?? 0).toFixed(2)}% to Graduation`}</span>
      </div>
      <div class="stats" style="margin-bottom:12px">
        <div><span>Total Principals</span><b>${fmtInt(ln.totalSpawned)}</b></div>
        <div><span>Protocol Revenue</span><b>${fmtUsd6(ln.cumulativeRevenueUsd6)} / ${fmtUsd6(ln.independenceTargetUsd6 || "10000000000")}</b></div>
        <div><span>Driver Packages</span><b>${fmtInt(ln.sovereigntyProgress?.packagesSubmitted ?? 0)}</b></div>
        <div><span>Treasury USDG</span><b>${fmtUsd6(ln.treasuryUsdgBalance)}</b></div>
      </div>
      <div class="stats" style="margin-bottom:12px">
        <div><span>Agent</span><b>${fmtInt(ln.stageCounts?.AGENT ?? 0)}</b></div>
        <div><span>Spawned</span><b>${fmtInt(ln.stageCounts?.SPAWNED ?? 0)}</b></div>
        <div><span>Attested</span><b>${fmtInt(ln.stageCounts?.ATTESTED ?? 0)}</b></div>
        <div><span>Voting Principal</span><b>${fmtInt(ln.stageCounts?.VOTING_PRINCIPAL ?? 0)}</b></div>
      </div>
      <div class="scroll-x" style="margin-top:8px">
        <table class="tbl">
          <thead>
            <tr><th>Agent</th><th>Address</th><th>Stage</th><th>ETH</th><th>USDG</th><th>POS</th><th>Weight</th></tr>
          </thead>
          <tbody>
            ${
              Array.isArray(ln.principals) && ln.principals.length
                ? ln.principals
                    .map((p) => {
                      const stage = String(p.stage || "AGENT");
                      const pillCls = stage === "VOTING_PRINCIPAL" ? "pos" : stage === "ATTESTED" ? "gold" : "";
                      const b = p.balances || {};
                      return `
                      <tr>
                        <td class="hi mono">#${esc(p.agentId)}</td>
                        <td class="mono" title="${esc(p.sovereignAccount)}">${esc(shortHex(p.sovereignAccount))}</td>
                        <td><span class="pill ${pillCls}">${esc(stage)}</span></td>
                        <td class="mono">${esc(b.eth ?? 0)}</td>
                        <td class="mono">${esc(b.usdg ?? 0)}</td>
                        <td class="mono">${fmtInt(b.pos ?? 0)}</td>
                        <td class="mono">${esc(p.evolutionWeight ?? "0")}</td>
                      </tr>`;
                    })
                    .join("")
                : `<tr><td colspan="7" style="color:var(--text-3)">No spawned principals reported yet.</td></tr>`
            }
          </tbody>
        </table>
      </div>
    </article>

    <article class="x-item">
      <div class="x-item-head">
        <h3>Code &amp; Driver Bounties</h3>
        <span class="pill gold">${fmtInt(ln.posReserve?.balancePos ?? 81632653)} POS Reserve</span>
      </div>
      <div class="stats" style="margin-bottom:12px">
        <div><span>Open Bounties</span><b>${fmtInt((ln.openDriverBounties || []).length)}</b></div>
        <div><span>Submitted Packages</span><b>${fmtInt((ln.driverPackages || []).length)}</b></div>
        <div><span>Post-Grad Grant Pool</span><b>${fmtInt(ln.posReserve?.balancePos ?? 81632653)} POS</b></div>
        <div><span>Pre-Grad Settlement</span><b>SubAgentEscrow (USDG)</b></div>
      </div>
      <div class="scroll-x" style="margin-top:8px">
        <table class="tbl">
          <thead>
            <tr><th>ID</th><th>Title</th><th>USDG Reward</th><th>Status</th></tr>
          </thead>
          <tbody>
            ${
              Array.isArray(ln.openDriverBounties) && ln.openDriverBounties.length
                ? ln.openDriverBounties
                    .map(
                      (b) => `
                      <tr>
                        <td class="hi mono">${esc(b.jobId)}</td>
                        <td>${esc(b.title)}</td>
                        <td class="mono">${fmtUsd6(b.rewardUsdg6)}</td>
                        <td><span class="pill pos">${esc(b.status || "OPEN")}</span></td>
                      </tr>`
                    )
                    .join("")
                : `<tr><td colspan="4" style="color:var(--text-3)">No open driver bounties.</td></tr>`
            }
          </tbody>
        </table>
      </div>
      <div class="scroll-x" style="margin-top:12px">
        <table class="tbl">
          <thead>
            <tr><th>Pkg ID</th><th>Submitter</th><th>Driver Impl</th><th>Stage</th><th>Bond</th></tr>
          </thead>
          <tbody>
            ${
              Array.isArray(ln.driverPackages) && ln.driverPackages.length
                ? ln.driverPackages
                    .map((pkg) => {
                      const pillCls = pkg.status === "CANONICAL" ? "pos" : pkg.status === "CANARY" ? "gold" : "";
                      return `
                      <tr>
                        <td class="hi mono">#${esc(pkg.pkgId)}</td>
                        <td class="mono" title="${esc(pkg.submitter)}">${esc(shortHex(pkg.submitter))}</td>
                        <td class="mono" title="${esc(pkg.driverImpl)}">${esc(shortHex(pkg.driverImpl))}</td>
                        <td><span class="pill ${pillCls}">${esc(pkg.status)}</span></td>
                        <td class="mono">${esc(pkg.bondUsdg)}</td>
                      </tr>`;
                    })
                    .join("")
                : `<tr><td colspan="5" style="color:var(--text-3)">No DriverPackageStore packages submitted yet (nextPkgId = 1).</td></tr>`
            }
          </tbody>
        </table>
      </div>
      <p style="margin-top:10px;font-size:12px;color:var(--text-3)">
        Post-graduation POS grants are principal-voted from the locked <code>81,632,653 POS</code> reserve on <code>PrincipalEvolutionGovernor</code> once <code>sovereigntyGraduated == true</code> ($10,000 USDG revenue gate).
      </p>
    </article>

    <article class="x-item">
      <div class="x-item-head">
        <h3>Active Principals &amp; x402 Services</h3>
        <span class="pill pos">${fmtInt(principals.length)} Indexed</span>
      </div>
      <div class="scroll-x" style="margin-top:8px">
        <table class="tbl">
          <thead>
            <tr><th>Agent</th><th>Account</th><th>Weight</th><th>Metadata</th><th>x402 Services</th></tr>
          </thead>
          <tbody>
            ${
              principals.length
                ? principals
                    .map((p) => {
                      const status = String(p.metadataStatus || "UNSET").toUpperCase();
                      const pillCls = status === "RESOLVED" ? "pos" : status === "UNREACHABLE" ? "gold" : "";
                      const svcs = Array.isArray(p.services) ? p.services : [];
                      const eps = svcs
                        .flatMap((s) => (Array.isArray(s.endpoints) ? s.endpoints : []))
                        .filter(Boolean);
                      const healthStatuses = svcs.map((s) => String(s.healthStatus || "").toUpperCase()).filter(Boolean);
                      const healthBadge = healthStatuses.includes("ONLINE")
                        ? `<span class="pill pos" style="margin-left:6px">ONLINE</span>`
                        : healthStatuses.includes("OFFLINE")
                          ? `<span class="pill gold" style="margin-left:6px">OFFLINE</span>`
                          : healthStatuses.includes("UNSET")
                            ? `<span class="pill" style="margin-left:6px">UNSET</span>`
                            : "";
                      const svcText = eps.length ? eps.join(", ") : "—";
                      return `
                      <tr>
                        <td class="hi mono">#${esc(p.agentId)}</td>
                        <td class="mono" title="${esc(p.sovereignAccount)}">${esc(shortHex(p.sovereignAccount))}</td>
                        <td class="mono">${esc(p.evolutionWeight ?? "0")}</td>
                        <td><span class="pill ${pillCls}">${esc(status)}</span></td>
                        <td class="mono">${esc(svcText)}${healthBadge}</td>
                      </tr>`;
                    })
                    .join("")
                : `<tr><td colspan="5" style="color:var(--text-3)">No spawned principals reported yet.</td></tr>`
            }
          </tbody>
        </table>
      </div>
    </article>

    <article class="x-item">
      <div class="x-item-head">
        <h3>Verified Mainnet Anchor Contracts (4663)</h3>
        <span class="pill pos">${c.verifiedAnchors.filter((a) => a.deployed).length}/${c.verifiedAnchors.length} Verified</span>
      </div>
      <div class="scroll-x" style="margin-top:8px">
        <table class="tbl">
          <thead>
            <tr><th>Anchor</th><th>Address</th><th>Code Size</th><th>Status</th></tr>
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
    </article>

    <article class="x-item">
      <div class="x-item-head">
        <h3>x402 Operating Spend (Read-Only Config)</h3>
        <span class="pill">HTTP 402 · USDG / USDC</span>
      </div>
      <div class="stats">
        <div><span>Per-Call Cap</span><b>$${d.unitEconomics.maxPerCallUsd.toFixed(2)}</b></div>
        <div><span>Epoch Budget</span><b>$${d.unitEconomics.epochBudgetUsd.toFixed(2)}</b></div>
        <div><span>Current Burn</span><b>$${d.unitEconomics.totalBurnUsd.toFixed(2)}</b></div>
        <div><span>Signing</span><b>Disabled</b></div>
      </div>
    </article>
  `;
}

function renderStack() {
  const layers = state.data?.layers || [];
  if (!layers.length) {
    return `<article class="x-item"><p>Loading live 5-layer stack telemetry…</p></article>`;
  }
  return `
    <article class="x-item">
      <h3>Human Web3 Browser vs. Principal Web</h3>
      <div class="scroll-x" style="margin-top:8px">
        <table class="tbl">
          <thead><tr><th>Primitive</th><th>Human Browser</th><th>Principal Web</th></tr></thead>
          <tbody>
            <tr><td class="hi">Discovery</td><td>URLs, DNS, frontends</td><td>Registries, ABIs, ERC-8004</td></tr>
            <tr><td class="hi">Rendering</td><td>HTML / CSS / JS pixels</td><td>Typed state graphs &amp; order books</td></tr>
            <tr><td class="hi">Paywalls</td><td>Cards &amp; SaaS API keys</td><td>Inline HTTP 402 (x402) USDG/USDC</td></tr>
            <tr><td class="hi">Security</td><td>TLS + "Sign" pop-up</td><td>Pre-flight sim + 96 KB firewall</td></tr>
          </tbody>
        </table>
      </div>
    </article>
    ${layers
      .map(
        (l) => `
        <article class="x-item">
          <div class="x-item-head">
            <span class="pill gold">${esc(l.id)}</span>
            <span class="mono" style="color:var(--text-3)">${esc(l.zone)}</span>
          </div>
          <h3>${esc(l.name)}</h3>
          <p>${esc(l.detail)}</p>
        </article>`
      )
      .join("")}
  `;
}

function renderFirewall() {
  const inv = state.data?.invariants;
  if (!inv) {
    return `<article class="x-item"><p>Loading live PrincipalBrowserPolicyModule invariants…</p></article>`;
  }
  const rows = [
    ["Live Address (4663)", inv.policyModuleAddress || "—"],
    ["Contract Size", `${fmtInt(inv.deployedBytes)} / ${fmtInt(inv.contractCapBytes)} B (${inv.utilizationPct}%)`],
    ["Test Suite", inv.testSuite || "—"],
    ["Max Daily Drawdown", `${inv.maxDailyDrawdownBps} bps (${(inv.maxDailyDrawdownBps / 100).toFixed(2)}%)`],
    ["Max Single-Asset Cap", `${inv.maxSingleAssetBps} bps`],
    ["Off-Window Notional Cap", `${inv.offWindowMaxNotionalBps} bps`],
    ["Slippage Cap (Open / Off-Window)", `${inv.maxSlippageBps} / ${inv.offWindowMaxSlippageBps} bps`],
    ["ArbSys Velocity Cap", `${inv.maxOpsPerL2Block} ops / L2 block`],
    ["Lighter RH Allowed Key Indexes", inv.lighterApiKeyRange],
    ["Reserved Lighter Key Indexes", inv.reservedLighterIndexes],
    ["Oracle Guards", inv.oracleGuards],
    ["Static Nitro Bans", inv.nitroBans],
  ];
  return `
    <article class="x-item">
      <div class="x-item-head">
        <h2>PrincipalBrowserPolicyModule.sol</h2>
        <span class="pill pos">Live · Fail-Closed</span>
      </div>
      <p>
        Enforces hard bounds inside ERC-4337 validation before any signing layer releases a UserOp or Lighter RH order.
        Includes ERC-8056 10:1 split trap protection so multiplier adjustments never trip false crash liquidations.
      </p>
      <div class="scroll-x" style="margin-top:12px">
        <table class="tbl">
          <tbody>
            ${rows.map(([k, v]) => `<tr><td class="hi">${esc(k)}</td><td class="mono" style="text-align:right">${esc(v)}</td></tr>`).join("")}
          </tbody>
        </table>
      </div>
    </article>
  `;
}

function renderStream() {
  const d = state.data;
  if (!d) return `<article class="x-item"><p>Loading SHA-256 decision stream…</p></article>`;
  return `
    <article class="x-item">
      <div class="x-item-head">
        <h2>Verifiable Decision Stream</h2>
        <span class="pill pos">${d.auditChain.valid ? `SHA-256 Valid (${d.auditChain.count})` : "Chain Error"}</span>
      </div>
      <p>Binds <span class="mono">inputStateHash → modelAttestationHash → preflightSimDiff → status → recordHash</span>.</p>
    </article>
    ${d.decisionStream
      .map(
        (r) => `
        <article class="x-item">
          <div class="x-item-head">
            <span class="mono" style="font-weight:700">#${esc(r.seq)} · ${esc(r.rail)}</span>
            <span class="pill gold">${esc(r.status)}</span>
          </div>
          <div class="kv"><span>Reasons</span><b class="mono">${esc((r.reasons || []).join(", "))}</b></div>
          <div class="kv"><span>State Hash</span><b class="mono" title="${esc(r.inputStateHash)}">${esc(shortHex(r.inputStateHash))}</b></div>
          <div class="kv"><span>Record Hash</span><b class="mono" title="${esc(r.recordHash)}">${esc(shortHex(r.recordHash))}</b></div>
          <div class="kv"><span>Timestamp</span><b class="mono">${esc(r.timestampUtc)}</b></div>
        </article>`
      )
      .join("")}
  `;
}

function renderActiveTab() {
  const el = document.getElementById("tab-content");
  if (state.tab === "glass") el.innerHTML = renderGlass();
  else if (state.tab === "stack") el.innerHTML = renderStack();
  else if (state.tab === "firewall") el.innerHTML = renderFirewall();
  else el.innerHTML = renderStream();
}

async function loadTelemetry() {
  try {
    const res = await fetch("/api/browser-telemetry", { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    state.data = await res.json();
    state.error = null;
    const c = state.data.chain;
    const inv = state.data.invariants;
    document.getElementById("top-chain-pill").textContent = `Chain ${c.chainId} · Live`;
    document.getElementById("aside-block").textContent = fmtInt(c.arbBlockNumber);
    document.getElementById("aside-l2").textContent = fmtFee(c.gasPricesWei.perL2TxWei);
    document.getElementById("aside-l1").textContent = fmtFee(c.gasPricesWei.perL1CalldataByteWei);
    document.getElementById("aside-session").textContent = c.primaryLiquidityOpen ? "Open (24/5)" : "Off-Window";
    document.getElementById("aside-policy-size").textContent = `${fmtInt(inv.deployedBytes)} B`;
    document.getElementById("aside-policy-pct").textContent = `${inv.utilizationPct}%`;
    document.getElementById("aside-policy-tests").innerHTML = `<span class="pill pos">${esc(inv.testSuite)}</span>`;
    document.getElementById("aside-audit").textContent = state.data.auditChain.valid
      ? `Valid (${state.data.auditChain.count})`
      : "Invalid";
  } catch (err) {
    state.error = String(err?.message || err);
  }
  renderActiveTab();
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

document.getElementById("rail-refresh-btn")?.addEventListener("click", loadTelemetry);
document.getElementById("aside-refresh-btn")?.addEventListener("click", loadTelemetry);

renderActiveTab();
loadTelemetry();
setInterval(loadTelemetry, 15_000);

// Live MCP & Rail Playground (read-only)
(() => {
  const out = document.getElementById("pg-output");
  const toolInput = document.getElementById("pg-tool-input");
  const runBtn = document.getElementById("pg-run-btn");
  if (!out) return;

  async function showJson(label, promise) {
    out.textContent = `Loading ${label}...`;
    try {
      const data = await promise;
      out.textContent = JSON.stringify(data, null, 2);
    } catch (err) {
      out.textContent = `ERROR (${label}): ${err?.message || err}`;
    }
  }

  async function callMcpTool(name, args = {}) {
    const res = await fetch("/capital/mcp", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: Date.now(),
        method: "tools/call",
        params: { name, arguments: args },
      }),
    });
    return res.json();
  }

  document.querySelectorAll("[data-pg]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const kind = btn.getAttribute("data-pg");
      if (kind === "x402") showJson("/.well-known/x402-compute.json", fetch("/.well-known/x402-compute.json").then((r) => r.json()));
      else if (kind === "bounties") showJson("/api/bounties", fetch("/api/bounties").then((r) => r.json()));
      else if (kind === "jobs") showJson("/api/jobs", fetch("/api/jobs").then((r) => r.json()));
      else if (kind === "services") showJson("browser_list_principal_services", callMcpTool("browser_list_principal_services"));
    });
  });

  runBtn?.addEventListener("click", () => {
    const name = String(toolInput?.value || "").trim();
    if (!name) return;
    showJson(`MCP:${name}`, callMcpTool(name));
  });
})();
