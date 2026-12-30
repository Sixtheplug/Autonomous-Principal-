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
        applyMode(mode);
      });
    });
  }

  function initFilter() {
    const input = document.getElementById("ap-filter-input");
    if (!input) return;
    input.addEventListener("input", () => {
      const q = input.value.trim().toLowerCase();
      document.querySelectorAll("[data-filter-item]").forEach((el) => {
        const text = (el.textContent || "").toLowerCase();
        el.style.display = !q || text.includes(q) ? "" : "none";
      });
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
        const alive = subRes.principals.filter((p) => p.isAlive === true).length;
        set("ap-live-principals", `${alive}/${subRes.principals.length} alive`);
        set("ap-live-reads", subRes.liveChainReads ? "verified" : "degraded");
      }
      if (nsRes) {
        set("ap-live-bounty-status", nsRes.replicationBountyMarketUnsafe ? "guarded (ORDER-0078 pending)" : "active");
      }
    } catch {}
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      initViewToggle();
      initFilter();
      hydrateLiveTelemetry();
    });
  } else {
    initViewToggle();
    initFilter();
    hydrateLiveTelemetry();
  }
})();
