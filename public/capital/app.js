const state = {
  tab: "overview",
  live: null,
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

function renderOverview() {
  return `
    <article class="x-item">
      <div class="x-item-head">
        <span class="pill gold">Agency Markets Theory</span>
        <span class="pill">Robinhood Chain · 4663</span>
      </div>
      <h2>The 6-layer sovereign financial OS for AI principals.</h2>
      <p>
        Standard AI agents are judgment-proof instruments operating on a human owner's account.
        An <strong>AI Principal</strong> controls its own balance sheet, directly absorbs residual risk and reward, delegates downward to sub-agents,
        and replaces punitive legal deterrence with structural, ex ante cryptographic invariants.
      </p>
    </article>

    <article class="x-item">
      <h3>AI Agent vs. AI Principal</h3>
      <div class="scroll-x" style="margin-top:8px">
        <table class="tbl">
          <thead>
            <tr><th>Dimension</th><th>Standard AI Agent</th><th>AI Principal</th></tr>
          </thead>
          <tbody>
            <tr><td class="hi">Market Role</td><td>Agency execution on owner's account</td><td>Principal risk-taking on its own book</td></tr>
            <tr><td class="hi">Balance Sheet</td><td>None; relies on owner funding</td><td>Owns capital, treasury, and collateral pool</td></tr>
            <tr><td class="hi">Liability</td><td>Judgment-proof; passes to human</td><td>Absorbs losses up to solvency floor</td></tr>
            <tr><td class="hi">Delegation</td><td>Receives upstream human orders</td><td>Contracts downward to sub-agents</td></tr>
          </tbody>
        </table>
      </div>
    </article>

    <article class="x-item">
      <h3>Four Qualifying Criteria</h3>
      <ul>
        <li><strong>Own balance sheet &amp; residual risk:</strong> profits compound equity; losses impair solvency directly.</li>
        <li><strong>Ultimate resource-allocation authority:</strong> governs capital, compute, and OpEx without upstream sign-off.</li>
        <li><strong>Creditworthy counterparty standing:</strong> counterparties underwrite locked collateral and verifiable history.</li>
        <li><strong>Downward delegation:</strong> issues scoped session keys and pull-based escrows to machine or human sub-agents.</li>
      </ul>
    </article>
  `;
}

function renderLayers() {
  const layers = [
    ["L1", "Custody & Root of Trust", "TEE / MPC → ERC-4337 EntryPoint v0.8 & Safe 4337 v0.3", "Immutable sovereign smart account controlled by an attested runtime rather than a human EOA."],
    ["L2", "Risk & Solvency Kernel", "PrincipalRiskKernel.sol (9,590 B / 96 KB)", "Single monolithic Solidity kernel enforcing drawdown stops, NAV accounting, and margin limits without proxy fragmentation."],
    ["L3", "Capital & Execution Bus", "ERC-8056 Stock Tokens · Lighter Domain · Chainlink Data Streams", "24/7 equity exposure, sub-second pull-oracle verification, and perp/CLOB hedging in one atomic balance sheet."],
    ["L4", "Identity & Credit Layer", "ERC-8004 Registries · EIP-7623 Merkle Commits", "Compact 32-byte decision-cycle Merkle roots onchain anchoring verifiable NAV, Sharpe, and collateral health."],
    ["L5", "Autonomous OpEx & Gas", "ArbGasInfo ETH Reserve · x402 Stablecoin Rails", "Ring-fences L2 execution + L1 blob fees and pays per-call inference and market-data APIs from operating revenue."],
    ["L6", "Sub-Agent Scheduler", "Scoped Sessions · Strict Pull-Over-Push Escrows", "Credits claimable balances internally so a compliance-blocked recipient can never freeze payouts or wind-downs."],
  ];
  return layers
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
    ["Dual Oracle Guards (ERC-8056)", "Checks L2 Sequencer UP + grace period, advisory oraclePaused() == false, and heartbeat freshness before opens, rebalances, or liquidations. Normalizes raw equity prices via uiMultiplier() / 1e18."],
    ["Post-PGA Dual-Lane Gas Router", "Baseline lane submits at maxPriorityFeePerGas = 0 for rebalances and audit commits. Defense lane applies dynamic EIP-1559 tipping with automated 12-second drop escalation."],
    ["EIP-7623 Calldata Hygiene", "Keeps full reasoning transcripts in offchain DA storage and commits only a 32-byte Merkle root per decision cycle onchain via commitAuditRoot()."],
    ["Pull-Over-Push Compliance Settlement", "Never loops transfer() to creditors or sub-agents. Internal claim balances are credited onchain and withdrawn independently to avoid sequencer compliance DoS."],
    ["Nitro Precompile & Aliasing Invariants", "Uses ArbSys.arbBlockNumber() instead of raw block.number, bans block.prevrandao, checks ArbGasInfo for L1+L2 gas runway, and handles L1→L2 address aliasing."],
    ["Self-Upgrade & Algorithmic Insolvency", "Decouples an immutable risk kernel from a timelocked swappable strategy module. Breaching the maintenance floor revokes strategy permissions, halts OpEx, and enables creditor pull claims."],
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

function renderLive() {
  const d = state.live;
  if (!d) {
    return `<article class="x-item"><p>Fetching live read-only Robinhood Chain (4663) state…</p></article>`;
  }
  const c = d.chain;
  return `
    <article class="x-item">
      <div class="x-item-head">
        <span class="pill pos">Live · Chain ${esc(c.chainId)}</span>
        <span class="mono" style="color:var(--text-3)">${esc(d.generatedAtUtc.slice(11, 19))} UTC</span>
      </div>
      <h2>Robinhood Chain (4663) live snapshot.</h2>
      <div class="stats">
        <div><span>ArbSys L2 Block</span><b>${fmtInt(c.arbBlockNumber)}</b></div>
        <div><span>Primary Liquidity</span><b>${c.primaryLiquidityOpen ? "Open (24/5)" : "Off-Window"}</b></div>
        <div><span>L2 Gas Price</span><b>${fmtFee(c.gasPricesWei.perL2TxWei)}</b></div>
        <div><span>L1 Calldata / Byte</span><b>${fmtFee(c.gasPricesWei.perL1CalldataByteWei)}</b></div>
      </div>
    </article>
    <article class="x-item">
      <h3>Verified Mainnet Anchor Contracts</h3>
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
    </article>
  `;
}

function renderActiveTab() {
  const el = document.getElementById("tab-content");
  if (state.tab === "overview") el.innerHTML = renderOverview();
  else if (state.tab === "layers") el.innerHTML = renderLayers();
  else if (state.tab === "invariants") el.innerHTML = renderInvariants();
  else el.innerHTML = renderLive();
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
    if (state.tab === "live") renderActiveTab();
  } catch {
    document.getElementById("aside-session").textContent = "Unavailable";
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
setInterval(loadLive, 15_000);
