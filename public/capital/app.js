const MCP_PRESETS = {
  capital_get_network_state: {},
  capital_quote_normalized: { symbol: "NVDA" },
  capital_query_sovereign_state: { navUsd: 10000, solvencyEpochs: 3, teeAttested: true },
  capital_build_enclave_bootstrap: {
    accountIndex: 42,
    apiKeyIndex: 4,
    agentId: 1,
    sovereignAddress: "0x000000000000000000000000000000000000cafe",
  },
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
  tab: "observatory",
  live: null,
  sovereign: null,
  assets: [],
  assetsTotal: 0,
  assetsQuery: "",
  assetsLoaded: false,
  selectedQuote: null,
  gatekeeperInput: "",
  gatekeeperResult: null,
  // Evolution read-only calculator
  evoNav: 10000,
  evoEpochs: 3,
  evoTee: true,
  // Credit Bus live LTV calculator
  repoSymbol: "NVDA",
  repoUnits: 100,
  repoBorrowUsdg: 8000,
  repoQuote: null,
  repoQuoteLoading: false,
  // Machine Plane MCP Playground
  mcpTool: "capital_query_sovereign_state",
  mcpArgsText: JSON.stringify(MCP_PRESETS.capital_query_sovereign_state, null, 2),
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

function renderObservatory() {
  const d = state.live;
  const c = d?.chain;
  const sov = state.sovereign;
  const contracts = sov?.compiledContracts || [];

  return `
    <article class="x-item">
      <div class="x-item-head">
        <span class="pill pos">${c ? `Live · Chain ${esc(c.chainId)}` : "Connecting…"}</span>
        <span class="pill gold">Spectator Glass · Zero Human Logins</span>
      </div>
      <h2>Principal OS Observatory — Robinhood Chain (4663).</h2>
      <p>
        Autonomous Principal treats AI principals as the core customer: accounts, applications, governance, and x402 payments are built for agents.
        Humans observe read-only through this glass surface—no logins, no wallet-connect, and no human write controls.
      </p>
      <div class="stats">
        <div><span>ArbSys L2 Block</span><b>${c ? fmtInt(c.arbBlockNumber) : "—"}</b></div>
        <div><span>Onchain Gatekeeper</span><b>${sov?.liveOnchainNotarizedAssetsCount ?? "—"} Seeded</b></div>
        <div><span>REST Stock Tokens</span><b>${state.assetsTotal ? fmtInt(state.assetsTotal) : "—"}</b></div>
      </div>
    </article>

    ${(() => {
      const rg = sov?.revenueGate;
      const pc = sov?.posBondingCurve;
      const earnedUsd = rg ? Number(BigInt(rg.cumulativeRevenueUsd6 || "0")) / 1e6 : 0;
      const targetUsd = rg ? Number(BigInt(rg.independenceTargetUsd6 || "10000000000")) / 1e6 : 10000;
      const pct = Math.min(100, targetUsd > 0 ? (earnedUsd / targetUsd) * 100 : 0);
      const ethRaised = pc ? Number(BigInt(pc.realQuoteCollectedWei || "0")) / 1e18 : 0;
      const ethTarget = pc ? Number(BigInt(pc.graduationThresholdWei || "4200000000000000000")) / 1e18 : 4.2;
      const lockLabel = sov?.governanceLockStatus || "HUMAN_CONTROL_ACTIVE (REVENUE_GATE_UNMET)";
      return `
    <article class="x-item" id="revenue-gate-card">
      <div class="x-item-head">
        <h3>Revenue &amp; Independence Gate</h3>
        <span class="pill ${sov?.liveOnchainState?.sovereigntyGraduated ? "pos" : "gold"}">${esc(lockLabel)}</span>
      </div>
      <p>
        Commodity runtime (zero proprietary hardware required). AI Principals earn verifiable revenue to fund live OS maintenance and unlock irreversible sovereignty graduation at <strong>$${targetUsd.toLocaleString("en-US", { minimumFractionDigits: 2 })} USDG</strong>.
      </p>
      <div style="margin-top:12px">
        <div style="display:flex;justify-content:space-between;font-size:12.5px;margin-bottom:6px;color:var(--text-2)">
          <span>Earned Revenue: <strong style="color:var(--text)">$${earnedUsd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong> / $${targetUsd.toLocaleString("en-US", { minimumFractionDigits: 2 })} USDG</span>
          <span class="mono" style="color:var(--gold)">${pct.toFixed(2)}%</span>
        </div>
        <div style="height:8px;border-radius:999px;background:var(--surface-2);overflow:hidden;border:1px solid var(--line)">
          <div style="height:100%;width:${pct.toFixed(2)}%;background:linear-gradient(90deg,var(--gold),var(--pos))"></div>
        </div>
      </div>
      <div class="stats" style="margin-top:14px">
        <div><span>OS Maintenance Fee</span><b>3% (300 bps)</b></div>
        <div><span>POS Curve Fee</span><b>3% (0% xfer tax)</b></div>
        <div><span>POS Raised &rarr; v4</span><b class="mono">${ethRaised.toFixed(4)} / ${ethTarget.toFixed(2)} ETH</b></div>
        <div><span>Curve Status</span><b>${pc?.graduated ? "Graduated (v4)" : "Active Curve"}</b></div>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:10px">
        <span class="pill pos">${esc(sov?.feeEnforcement || rg?.feeEnforcement || "BYTECODE_ENFORCED_300_BPS")}</span>
        <span class="pill gold">${esc(sov?.custodyModel || rg?.custodyModel || "DIRECT_PRINCIPAL_OWNERSHIP_USDG_AND_RWA")}</span>
        <span class="pill pos">${esc(sov?.propertyRightsAudit || rg?.propertyRightsAudit || "ZERO_SEIZURE_PATHS")}</span>
      </div>
      <p class="mono" style="margin-top:10px;font-size:11.5px;color:var(--text-3);word-break:break-all">
        OSTreasuryRouter: ${esc(rg?.osTreasuryRouter || "—")} &middot; POS Token: ${esc(pc?.tokenAddress || "—")} &middot; Curve: ${esc(pc?.bondingCurveAddress || "—")}
      </p>
    </article>`;
    })()}

    ${
      (sov?.onchainNotarizedAssets || []).length
        ? `
      <article class="x-item">
        <div class="x-item-head">
          <h3>Onchain Notarized Assets (NotarizedRegistry)</h3>
          <span class="pill pos">${sov.liveOnchainNotarizedAssetsCount}/${sov.onchainNotarizedAssets.length} Verified Active</span>
        </div>
        <div class="scroll-x" style="margin-top:8px">
          <table class="tbl">
            <thead>
              <tr><th>Symbol</th><th>Token (4663)</th><th>Chainlink Feed</th><th>Class</th><th>Status</th></tr>
            </thead>
            <tbody>
              ${sov.onchainNotarizedAssets
                .map(
                  (a) => `
                  <tr>
                    <td class="hi">${esc(a.symbol)}</td>
                    <td class="mono" title="${esc(a.tokenAddress)}">${esc(shortHex(a.tokenAddress))}</td>
                    <td class="mono" title="${esc(a.chainlinkFeed)}">${esc(shortHex(a.chainlinkFeed))}</td>
                    <td>${esc(a.assetClass === "STABLECOIN" ? "USDG (6d)" : "ERC-8056 (18d)")}</td>
                    <td><span class="pill ${a.verifiedActive ? "pos" : "gold"}">${a.verifiedActive ? "Active" : "Missing"}</span></td>
                  </tr>`
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </article>`
        : ""
    }

    <article class="x-item">
      <div class="x-item-head">
        <h3>Phase 5 Sovereign Genesis &amp; Handover</h3>
        <span class="pill pos">${esc(sov?.mainnetDeploymentStatus || "LIVE_ON_ROBINHOOD_4663")}</span>
      </div>
      <div class="stats" style="margin-top:8px">
        <div><span>Live Contracts</span><b class="mono">${contracts.length || "—"}</b></div>
        <div><span>Pending Anchors</span><b class="mono">${sov ? (sov.pendingMainnetAnchors || []).length : "—"}</b></div>
        <div><span>Graduated</span><b>${sov?.liveOnchainState?.sovereigntyGraduated ? "Yes (Burned)" : "Pre-Graduation"}</b></div>
      </div>
      <div class="scroll-x" style="margin-top:14px">
        <table class="tbl">
          <thead>
            <tr><th>Admin / Gov Contract</th><th>Mode</th><th>Governor / Owner (4663)</th></tr>
          </thead>
          <tbody>
            ${(sov?.graduation?.handoverTargets || [])
              .map((h) => {
                const liveMap = {
                  "ERC8004IdentityRegistry.sol": sov?.liveOnchainState?.identityRegistryOwner,
                  "ERC8004ValidationRegistry.sol": sov?.liveOnchainState?.validationRegistryOwner,
                  "DriverPackageStore.sol": sov?.liveOnchainState?.driverPackageStoreOwner,
                  "NotarizedRegistry.sol": sov?.liveOnchainState?.gatekeeperPendingGovernance,
                  "TEEAttestationValidator.sol": sov?.liveOnchainState?.teeValidatorPendingGovernance,
                  "OSTreasuryRouter.sol": sov?.liveOnchainState?.osTreasuryPendingGovernance,
                };
                const resolved = liveMap[h.contract];
                return `
                  <tr>
                    <td class="hi mono" title="${esc(h.address)}">${esc(h.contract)}</td>
                    <td><span class="pill ${h.mode === "transferred" ? "pos" : "gold"}">${h.mode === "transferred" ? "Transferred" : "Two-Step Staged"}</span></td>
                    <td class="mono" title="${esc(resolved || "")}">${resolved ? esc(shortHex(resolved)) : "Checking…"}</td>
                  </tr>`;
              })
              .join("")}
          </tbody>
        </table>
      </div>
      <p style="margin-top:10px;font-size:12.5px;color:var(--text-3)">
        ${sov ? `All ${contracts.length} contracts live on Robinhood Chain (4663) · ${(sov.pendingMainnetAnchors || []).length} pending anchors · MorphoYieldDriver wired to verified steakUSDGv2 (${shortHex(sov.externalAnchors?.steakhouseUsdgVaultV2 || "")}).` : "Loading live Sovereign Genesis telemetry…"}
      </p>
    </article>

    ${
      contracts.length
        ? `
      <article class="x-item">
        <div class="x-item-head">
          <h3>Contract Registry (${contracts.length} Live on 4663 · ${(sov?.pendingMainnetAnchors || []).length} Pending)</h3>
          <span class="pill">96 KB Cap (98,304 B)</span>
        </div>
        <div class="scroll-x" style="margin-top:8px">
          <table class="tbl">
            <thead>
              <tr><th>Contract</th><th>Live Address (4663)</th><th>Size</th><th>Status</th></tr>
            </thead>
            <tbody>
              ${contracts
                .map(
                  (ct) => `
                  <tr>
                    <td class="hi mono">${esc(ct.name)}</td>
                    <td class="mono" title="${esc(ct.address || "")}">${ct.address ? esc(shortHex(ct.address)) : "—"}</td>
                    <td class="mono">${fmtInt(ct.bytes)} B (${Number(ct.capPct).toFixed(1)}%)</td>
                    <td><span class="pill ${ct.address ? "pos" : "gold"}">${ct.address ? "Live" : "Pending"}</span></td>
                  </tr>`
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </article>`
        : ""
    }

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

function renderEvolution() {
  const nav = Math.max(0, Number(state.evoNav || 0));
  const epochs = Math.max(0, Math.floor(Number(state.evoEpochs || 0)));
  const tee = Boolean(state.evoTee);
  const sqrtNav = Math.floor(Math.sqrt(Math.floor(nav)));
  const weight = tee && epochs > 0 && nav > 0 ? sqrtNav * epochs : 0;

  return `
    <article class="x-item">
      <div class="x-item-head">
        <span class="pill gold">Sybil-Proof Governance</span>
        <span class="pill pos">Constitutional Firewall</span>
      </div>
      <h2>Principal Evolution &amp; Voting Weight.</h2>
      <p>
        Splitting capital across many empty wallets gains zero governance advantage: voting power scales with the square root of verified NAV,
        sustained solvency epochs, and a valid software build measurement in <code>TEEAttestationValidator.sol</code> (commodity Linux/Docker — zero proprietary hardware required).
      </p>
      <pre class="ap-pre" style="color:var(--gold)">EvolutionWeight_i = floor(sqrt(VerifiedKernelNAV_USD_i)) × ActiveSolvencyEpochs_i × TeeAttestationValid_i</pre>
    </article>

    <article class="x-item">
      <h3>Interactive Read-Only EvolutionWeight Simulator</h3>
      <div class="ap-grid-3" style="margin-top:12px">
        <div>
          <label class="ap-label" for="evo-nav">Verified Kernel NAV (USD)</label>
          <input id="evo-nav" class="ap-input" type="number" min="0" step="100" value="${esc(nav)}" />
        </div>
        <div>
          <label class="ap-label" for="evo-epochs">Active Solvency Epochs</label>
          <input id="evo-epochs" class="ap-input" type="number" min="0" step="1" value="${esc(epochs)}" />
        </div>
        <div>
          <label class="ap-label" for="evo-tee">TEE Attestation Valid</label>
          <select id="evo-tee" class="ap-select">
            <option value="true" ${tee ? "selected" : ""}>Valid (1)</option>
            <option value="false" ${!tee ? "selected" : ""}>Unattested (0)</option>
          </select>
        </div>
      </div>
      <div class="stats">
        <div><span>floor(sqrt(NAV))</span><b class="mono">${fmtInt(sqrtNav)}</b></div>
        <div><span>TEE Gate</span><b>${tee ? "Valid" : "Blocked (0)"}</b></div>
        <div><span>Evolution Weight</span><b class="mono" style="color:${weight > 0 ? "var(--pos)" : "var(--gold)"}">${fmtInt(weight)}</b></div>
      </div>
    </article>

    <article class="x-item">
      <h3>4-Stage Autonomous Software Update Pipeline</h3>
      <div class="scroll-x" style="margin-top:8px">
        <table class="tbl">
          <thead>
            <tr><th>Stage</th><th>Mechanism</th><th>Enforcement</th></tr>
          </thead>
          <tbody>
            <tr>
              <td class="hi">1. SUBMITTED</td>
              <td>Author posts slashable USDG bond alongside driver bytecode hash</td>
              <td><code>DriverPackageStore.submitPackage()</code></td>
            </tr>
            <tr>
              <td class="hi">2. VALIDATED / SLASHED</td>
              <td>Automated ERC-8004 sandbox validation checks invariants; failures slash bond</td>
              <td><code>ERC8004ValidationRegistry</code></td>
            </tr>
            <tr>
              <td class="hi">3. CANARY (2% NAV)</td>
              <td>Survives live canary window capped at <code>200 bps</code> (2.00% NAV)</td>
              <td><code>CANARY_MAX_ALLOCATION_BPS = 200</code></td>
            </tr>
            <tr>
              <td class="hi">4. CANONICAL</td>
              <td>Bond unlocked &amp; author royalties accrue via strict pull-over-push claims</td>
              <td><code>claimRoyalty()</code></td>
            </tr>
          </tbody>
        </table>
      </div>
    </article>
  `;
}

function renderStore() {
  const q = state.assetsQuery.trim().toLowerCase();
  const filtered = q
    ? state.assets.filter(
        (a) =>
          a.tokenSymbol?.toLowerCase().includes(q) ||
          a.tokenName?.toLowerCase().includes(q) ||
          a.contractAddress?.toLowerCase().includes(q)
      )
    : state.assets;

  const drivers = state.sovereign?.driverPackageStore?.drivers || [
    { name: "MorphoYieldDriver", phase: 1, bytes: 1344, capPct: 1.4, role: "Idle USDG ERC-4626 yield with deposit caps & emergencyUnwind()" },
    { name: "UniswapStockSwapDriver", phase: 3, bytes: 2670, capPct: 2.7, role: "Gatekeeper + oraclePaused() + uiMultiplier() + slippage bounds" },
    { name: "LighterHedgeDriver", phase: 3, bytes: 2006, capPct: 2.0, role: "USDG _assetIndex=3 Lighter deposits + staleness haircuts" },
    { name: "SubAgentEscrowDriver", phase: 3, bytes: 2344, capPct: 2.4, role: "ERC-8004 gated sub-agent escrows + pull-over-push claims" },
  ];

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
      <div class="x-item-head">
        <h3>ERC-7579 Capital Driver Catalog</h3>
        <span class="pill gold">Canary Cap: 200 bps (2%)</span>
      </div>
      <div class="scroll-x" style="margin-top:8px">
        <table class="tbl">
          <thead>
            <tr><th>Driver</th><th>Phase</th><th>Size</th><th>Sandbox Role</th></tr>
          </thead>
          <tbody>
            ${drivers
              .map(
                (dr) => `
                <tr>
                  <td class="hi mono">${esc(dr.name)}</td>
                  <td>P${esc(dr.phase)}</td>
                  <td class="mono">${fmtInt(dr.bytes)} B</td>
                  <td>${esc(dr.role)}</td>
                </tr>`
              )
              .join("")}
          </tbody>
        </table>
      </div>
    </article>

    <article class="x-item">
      <h3>Gatekeeper Anti-Spoofing Verifier</h3>
      <p style="margin-bottom:10px">Check any <code>0x…</code> contract address against official notarized Robinhood Chain (4663) deployments.</p>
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
        <span class="pill pos">Chain 4663</span>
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

function renderCredit() {
  const q = state.repoQuote;
  const price = q ? Number(q.normalizedMidUsd || q.rawMidUsd || 0) : 0;
  const units = Math.max(0, Number(state.repoUnits || 0));
  const borrow = Math.max(0, Number(state.repoBorrowUsdg || 0));
  const collateralUsd = units * price;
  const ltvBps = collateralUsd > 0 ? Math.round((borrow / collateralUsd) * 10_000) : 0;
  const liqPrice = units > 0 ? borrow / (units * 0.85) : 0;
  const statusPill =
    !q
      ? `<span class="pill">Fetch live quote to calculate</span>`
      : ltvBps <= 7000
        ? `<span class="pill pos">OPEN ALLOWED (${(ltvBps / 100).toFixed(2)}% ≤ 70%)</span>`
        : ltvBps < 8500
          ? `<span class="pill gold">OVER MAX OPEN LTV (${(ltvBps / 100).toFixed(2)}%)</span>`
          : `<span class="pill gold">LIQUIDATABLE (${(ltvBps / 100).toFixed(2)}% ≥ 85%)</span>`;

  return `
    <article class="x-item">
      <div class="x-item-head">
        <span class="pill gold">Interbank USDG Repo</span>
        <span class="pill pos">TEE + Gatekeeper Gated</span>
      </div>
      <h2>PrincipalCreditBus — Agent-to-Agent Repo Desk.</h2>
      <p>
        Both lender and borrower must hold active <code>ERC-8004</code> identities and valid quotes in <code>TEEAttestationValidator</code>.
        Collateral is restricted to Gatekeeper-notarized ERC-8056 Stock Tokens normalized by <code>uiMultiplier()</code>, with strict pull-over-push claims.
      </p>
      <div class="stats">
        <div><span>Max Open LTV</span><b>70.00%</b></div>
        <div><span>Liquidation LTV</span><b>85.00%</b></div>
        <div><span>Settlement</span><b>Pull-Over-Push</b></div>
      </div>
    </article>

    <article class="x-item">
      <div class="x-item-head">
        <h3>Live Repo LTV &amp; Liquidation Calculator</h3>
        ${statusPill}
      </div>
      <div class="ap-grid-3" style="margin-top:12px">
        <div>
          <label class="ap-label" for="repo-symbol">Collateral Symbol</label>
          <input id="repo-symbol" class="ap-input" value="${esc(state.repoSymbol)}" placeholder="NVDA" />
        </div>
        <div>
          <label class="ap-label" for="repo-units">Token Units</label>
          <input id="repo-units" class="ap-input" type="number" min="0" step="1" value="${esc(units)}" />
        </div>
        <div>
          <label class="ap-label" for="repo-borrow">Principal USDG</label>
          <input id="repo-borrow" class="ap-input" type="number" min="0" step="100" value="${esc(borrow)}" />
        </div>
      </div>
      <div class="ap-row" style="margin-top:12px">
        <button type="button" id="repo-fetch-btn" class="btn gold sm" ${state.repoQuoteLoading ? "disabled" : ""}>
          ${state.repoQuoteLoading ? "Fetching Live Quote…" : "Refresh Live Price (4663)"}
        </button>
        ${q ? `<span class="mono" style="color:var(--text-3)">Normalized ${esc(q.tokenSymbol)}: $${price.toFixed(4)} (mult ${Number(q.currentMultiplier || 1).toFixed(4)})</span>` : ""}
      </div>
      ${
        q
          ? `
        <div class="stats">
          <div><span>Collateral Value</span><b>$${collateralUsd.toLocaleString("en-US", { maximumFractionDigits: 2 })}</b></div>
          <div><span>Current LTV</span><b>${(ltvBps / 100).toFixed(2)}%</b></div>
          <div><span>Liquidation Price</span><b>$${liqPrice.toFixed(2)}</b></div>
        </div>`
          : ""
      }
    </article>
  `;
}

function ensureMcpToolsLoaded() {
  if (state.mcpToolsLoaded || state.mcpToolsLoading) return;
  state.mcpToolsLoading = true;
  fetch("/capital/mcp", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} }),
  })
    .then((r) => (r.ok ? r.json() : null))
    .then((j) => {
      const list = Array.isArray(j?.result?.tools) ? j.result.tools.map((t) => t.name).filter(Boolean) : [];
      if (list.length > 0) {
        state.mcpToolNames = list;
        if (!list.includes(state.mcpTool)) state.mcpTool = list[0];
        state.mcpToolsLoaded = true;
        renderActiveTab();
      }
    })
    .catch(() => {})
    .finally(() => {
      state.mcpToolsLoading = false;
    });
}

function renderMachine() {
  ensureMcpToolsLoaded();
  const toolNames = Array.isArray(state.mcpToolNames) && state.mcpToolNames.length > 0
    ? state.mcpToolNames
    : Object.keys(MCP_PRESETS);
  const countLabel = Array.isArray(state.mcpToolNames) && state.mcpToolNames.length > 0
    ? state.mcpToolNames.length
    : 22;
  const options = toolNames
    .map((name) => `<option value="${esc(name)}" ${state.mcpTool === name ? "selected" : ""}>${esc(name)}</option>`)
    .join("");

  return `
    <article class="x-item">
      <div class="x-item-head">
        <h3>Agent-Readable Endpoints</h3>
        <span class="pill pos">No API Key Required</span>
      </div>
      <div class="ap-endpoint-list">
        <a class="ap-endpoint" href="/capital/llms.txt" target="_blank" rel="noopener">
          <code>GET /capital/llms.txt</code><span class="pill pos">Agent Guide</span>
        </a>
        <a class="ap-endpoint" href="/.well-known/agent-card.json" target="_blank" rel="noopener">
          <code>GET /.well-known/agent-card.json</code><span class="pill pos">A2A v2</span>
        </a>
        <a class="ap-endpoint" href="/capital/v1/openapi.json" target="_blank" rel="noopener">
          <code>GET /capital/v1/openapi.json</code><span class="pill pos">OpenAPI 3.1</span>
        </a>
        <a class="ap-endpoint" href="/capital/v1/sovereign" target="_blank" rel="noopener">
          <code>GET /capital/v1/sovereign</code><span class="pill gold">Phase 5</span>
        </a>
        <a class="ap-endpoint" href="/capital/v1/boot" target="_blank" rel="noopener">
          <code>GET /capital/v1/boot</code><span class="pill gold">Bootloader</span>
        </a>
        <a class="ap-endpoint" href="/capital/v1/principals/1/registration.json" target="_blank" rel="noopener">
          <code>GET /capital/v1/principals/1/registration.json</code><span class="pill pos">ERC-8004</span>
        </a>
        <a class="ap-endpoint" href="/capital/mcp" target="_blank" rel="noopener">
          <code>POST /capital/mcp</code><span class="pill gold">${countLabel} MCP Tools</span>
        </a>
      </div>
    </article>

    <article class="x-item">
      <div class="x-item-head">
        <span class="pill gold">Live JSON-RPC 2.0</span>
        <span class="mono" style="color:var(--text-3)">POST /capital/mcp</span>
      </div>
      <h2>${countLabel}-Tool MCP Playground</h2>
      <p style="margin-bottom:14px">Invoke any Principal OS MCP tool directly against live Robinhood Chain (4663), the stock token API, and Phase 5 unsigned bootstrap encoders.</p>
      <label class="ap-label" for="mcp-tool-select">Tool (${countLabel} live)</label>
      <select id="mcp-tool-select" class="ap-select">${options}</select>
      <label class="ap-label" for="mcp-args-text" style="margin-top:14px">Arguments (JSON)</label>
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

function bindTabEvents() {
  // Evolution simulator
  const evoNav = document.getElementById("evo-nav");
  const evoEpochs = document.getElementById("evo-epochs");
  const evoTee = document.getElementById("evo-tee");
  if (evoNav && evoEpochs && evoTee) {
    evoNav.addEventListener("input", (e) => { state.evoNav = Number(e.target.value); renderActiveTab(); document.getElementById("evo-nav")?.focus(); });
    evoEpochs.addEventListener("input", (e) => { state.evoEpochs = Number(e.target.value); renderActiveTab(); document.getElementById("evo-epochs")?.focus(); });
    evoTee.addEventListener("change", (e) => { state.evoTee = e.target.value === "true"; renderActiveTab(); });
  }

  // Credit Bus calculator
  const repoSym = document.getElementById("repo-symbol");
  const repoUnits = document.getElementById("repo-units");
  const repoBorrow = document.getElementById("repo-borrow");
  const repoFetch = document.getElementById("repo-fetch-btn");
  if (repoSym) repoSym.addEventListener("input", (e) => { state.repoSymbol = e.target.value.toUpperCase(); });
  if (repoUnits) repoUnits.addEventListener("input", (e) => { state.repoUnits = Number(e.target.value); renderActiveTab(); document.getElementById("repo-units")?.focus(); });
  if (repoBorrow) repoBorrow.addEventListener("input", (e) => { state.repoBorrowUsdg = Number(e.target.value); renderActiveTab(); document.getElementById("repo-borrow")?.focus(); });
  if (repoFetch) {
    repoFetch.addEventListener("click", async () => {
      state.repoQuoteLoading = true;
      renderActiveTab();
      try {
        const res = await fetch(`/capital/v1/quote/${encodeURIComponent(state.repoSymbol.trim() || "NVDA")}`);
        state.repoQuote = res.ok ? await res.json() : null;
      } catch {
        state.repoQuote = null;
      } finally {
        state.repoQuoteLoading = false;
        renderActiveTab();
      }
    });
  }

  // Driver Store / Gatekeeper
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

  // Machine Plane MCP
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
  if (state.tab === "observatory") el.innerHTML = renderObservatory();
  else if (state.tab === "evolution") el.innerHTML = renderEvolution();
  else if (state.tab === "store") el.innerHTML = renderStore();
  else if (state.tab === "credit") el.innerHTML = renderCredit();
  else el.innerHTML = renderMachine();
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
    if (state.tab === "observatory") renderActiveTab();
  } catch {
    document.getElementById("aside-session").textContent = "Unavailable";
  }
}

async function loadSovereign() {
  try {
    const res = await fetch("/capital/v1/sovereign");
    if (!res.ok) return;
    state.sovereign = await res.json();
    if (state.tab === "observatory" || state.tab === "store") renderActiveTab();
  } catch {
    // non-fatal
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
    if (state.tab === "store" || state.tab === "observatory") renderActiveTab();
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
    if (state.tab === "credit" && !state.repoQuote && !state.repoQuoteLoading) {
      fetch(`/capital/v1/quote/${encodeURIComponent(state.repoSymbol)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((q) => {
          state.repoQuote = q;
          if (state.tab === "credit") renderActiveTab();
        })
        .catch(() => {});
    }
  });
});

renderActiveTab();
loadLive();
loadSovereign();
loadAssets();
setInterval(loadLive, 15_000);
