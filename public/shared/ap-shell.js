(function () {
  const STORAGE_KEY = "ap_view_mode";

  function resolveInitialMode() {
    try {
      const params = new URLSearchParams(window.location.search);
      const q = params.get("view");
      if (q === "human-glass" || q === "agent") {
        localStorage.setItem(STORAGE_KEY, q);
        return q;
      }
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === "human-glass") return "human-glass";
    } catch {}
    return "agent";
  }

  function applyMode(mode) {
    const normalized = mode === "human-glass" ? "human-glass" : "agent";
    document.documentElement.setAttribute("data-ap-view", normalized);
    document.querySelectorAll("[data-ap-view-btn]").forEach((btn) => {
      const target = btn.getAttribute("data-ap-view-btn");
      btn.setAttribute("aria-pressed", String(target === normalized));
    });
  }

  function initViewToggle() {
    applyMode(resolveInitialMode());
    document.querySelectorAll("[data-ap-view-btn]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const mode = btn.getAttribute("data-ap-view-btn");
        try { localStorage.setItem(STORAGE_KEY, mode); } catch {}
        try {
          const url = new URL(window.location.href);
          if (mode === "human-glass") url.searchParams.set("view", "human-glass");
          else url.searchParams.delete("view");
          window.history.replaceState(null, "", url.toString());
        } catch {}
        applyMode(mode);
      });
    });
  }

  function initFilter() {
    const input = document.getElementById("ap-filter-input");
    if (!input) return;
    const stream = document.querySelector(".ap-stream");
    let emptyEl = document.getElementById("ap-filter-empty");
    if (!emptyEl && stream) {
      emptyEl = document.createElement("div");
      emptyEl.id = "ap-filter-empty";
      emptyEl.className = "ap-empty-state";
      emptyEl.innerHTML =
        '<div style="font-weight:700;margin-bottom:4px;" id="ap-filter-empty-title">No matching items</div>' +
        '<div class="ap-muted" style="font-size:13px;margin-bottom:12px;">Try a different contract, rail, or keyword.</div>' +
        '<button type="button" class="ap-btn-secondary" id="ap-filter-clear-btn">Clear filter</button>';
      stream.appendChild(emptyEl);
      emptyEl.querySelector("#ap-filter-clear-btn")?.addEventListener("click", () => {
        input.value = "";
        input.dispatchEvent(new Event("input"));
        input.focus();
      });
    }

    const applyFilter = () => {
      const q = input.value.trim().toLowerCase();
      const items = document.querySelectorAll("[data-filter-item]");
      let visibleStreamCount = 0;
      items.forEach((el) => {
        const text = (el.textContent || "").toLowerCase();
        const match = !q || text.includes(q);
        el.style.display = match ? "" : "none";
        if (match && (!stream || stream.contains(el))) {
          visibleStreamCount += 1;
        }
      });
      if (stream) {
        stream.querySelectorAll("section.ap-section").forEach((sec) => {
          if (sec.hasAttribute("data-filter-item")) return;
          const childItems = sec.querySelectorAll("[data-filter-item]");
          if (childItems.length === 0) {
            sec.style.display = q ? "none" : "";
            return;
          }
          const anyVisible = Array.from(childItems).some((c) => c.style.display !== "none");
          sec.style.display = !q || anyVisible ? "" : "none";
        });
      }
      if (emptyEl) {
        const titleEl = emptyEl.querySelector("#ap-filter-empty-title");
        if (titleEl) {
          titleEl.textContent = q ? `No matching items for "${input.value.trim()}"` : "No matching items";
        }
        emptyEl.classList.toggle("is-visible", Boolean(q && items.length > 0 && visibleStreamCount === 0));
      }
    };
    input.addEventListener("input", applyFilter);
  }

  function initCopyAddresses() {
    document.addEventListener("click", async (e) => {
      const btn = e.target.closest("[data-copy-addr]");
      if (!btn) return;
      const addr = btn.getAttribute("data-copy-addr");
      if (!addr) return;
      try {
        await navigator.clipboard.writeText(addr);
        const orig = btn.textContent;
        btn.textContent = "Copied";
        setTimeout(() => { btn.textContent = orig; }, 1400);
      } catch {}
    });
  }

  async function hydrateLiveTelemetry() {
    const set = (id, val) => {
      const el = document.getElementById(id);
      if (el && val !== undefined && val !== null) el.textContent = String(val);
    };
    try {
      const [syncRes, subRes, nsRes] = await Promise.all([
        fetch("/capital/v1/sync.json").then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch("/capital/v1/substrate.json").then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch("/capital/v1/north-star").then((r) => (r.ok ? r.json() : null)).catch(() => null),
      ]);
      if (syncRes) {
        set("ap-live-contracts", syncRes.activeContractCount ?? 48);
        set("ap-live-version", syncRes.version ?? "3.2.0");
      }
      if (subRes && Array.isArray(subRes.principals)) {
        const spawned = subRes.principals.length;
        const alive = subRes.principals.filter((p) => p.isAlive === true).length;
        set("ap-live-principals", `${spawned} spawned · ${alive} active continuity`);
        set("ap-live-reads", subRes.liveChainReads ? "verified" : "degraded");
        const listEl = document.getElementById("ap-live-principals-list");
        if (listEl) {
          listEl.innerHTML = subRes.principals
            .map((p) => {
              const id = p.agentId ?? "?";
              const acct = String(p.registeredAccount || p.principal || "");
              const short = acct ? `${acct.slice(0, 6)}…${acct.slice(-4)}` : "unregistered";
              const status = p.isAlive === true ? "active" : p.readStatus === "unknown" ? "unknown" : "idle";
              return `<div class="ap-row" data-filter-item><span>Principal #${id} (<code class="mono">${short}</code>)</span><span class="mono">${status}</span></div>`;
            })
            .join("");
        }
      }
      if (nsRes) {
        set("ap-live-bounty-status", nsRes.replicationBountyMarketUnsafe ? "guarded" : "active");
      }
    } catch {}
  }

  function initTabsAndDrawer() {
    const tabs = Array.from(document.querySelectorAll(".ap-tabs .ap-tab[href^='#']"));
    const syncTabs = (targetHash) => {
      if (!tabs.length) return;
      const hash = targetHash || window.location.hash;
      if (!hash) return;
      const matched = tabs.find((t) => t.getAttribute("href") === hash);
      if (matched) {
        tabs.forEach((t) => t.classList.toggle("is-active", t === matched));
      }
    };
    tabs.forEach((t) => t.addEventListener("click", () => syncTabs(t.getAttribute("href"))));
    window.addEventListener("hashchange", () => syncTabs());
    syncTabs();

    const rail = document.querySelector(".ap-context-rail");
    const headerTop = document.querySelector(".ap-header-top");
    if (rail && headerTop && !document.getElementById("ap-drawer-toggle")) {
      const btn = document.createElement("button");
      btn.id = "ap-drawer-toggle";
      btn.type = "button";
      btn.className = "ap-drawer-toggle";
      btn.setAttribute("aria-expanded", "false");
      btn.textContent = "Filter & Telemetry";
      btn.addEventListener("click", () => {
        const open = rail.classList.toggle("is-open");
        btn.setAttribute("aria-expanded", String(open));
      });
      headerTop.appendChild(btn);
    }
  }

  function boot() {
    initViewToggle();
    initFilter();
    initCopyAddresses();
    initTabsAndDrawer();
    hydrateLiveTelemetry();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
