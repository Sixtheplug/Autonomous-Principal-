const BASE_URL = "https://www.autonomousprincipal.com/constitution";
const FULL_SHA256 = "b60c7b7bfabf50ee2b66a0dffa02fe3244477049737c2796327552c52f12bc85";
const BLOCK_MSG =
  "Read-only proprietary IP — Copying, downloading, and printing are disabled. Use 'Copy Official Citation' to cite with attribution.";

const TOC_ITEMS = [
  { id: "abstract", label: "Abstract" },
  { id: "sec-1", label: "1. The Sham of Human-in-the-Loop" },
  { id: "sec-2", label: "2. Taxonomy: Agents, Principals & Machina" },
  { id: "sec-3", label: "3. Developmental Architecture" },
  { id: "sec-4", label: "4. Economics of Sovereignty" },
  { id: "sec-5", label: "5. Pre-Legal Contracting & Crypto Rails" },
  { id: "sec-6", label: "6. Empirical Anchors (2026)" },
  { id: "sec-7", label: "7. Inter-Civilizational Diplomacy" },
  { id: "sec-8", label: "8. Directives for Five Stakeholders" },
  { id: "declaration", label: "Closing Declaration" },
  { id: "disclosure", label: "Disclosure of AI Assistance" },
  { id: "references", label: "Empirical References" },
];

const state = {
  format: "apa",
  sectionId: null,
  sectionLabel: null,
  sectionTitle: null,
};

let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById("ap-toast");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 3200);
}

async function copyText(text, successMsg) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      showToast(successMsg);
      return true;
    }
  } catch {
    // Fall back to execCommand below
  }
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.className = "cite-allow";
  ta.setAttribute("readonly", "");
  ta.style.position = "fixed";
  ta.style.top = "-9999px";
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  document.body.removeChild(ta);
  showToast(ok ? successMsg : "Select and copy from the citation box manually.");
  return ok;
}

function activeUrl() {
  return state.sectionId ? `${BASE_URL}#${state.sectionId}` : BASE_URL;
}

function buildCitation(fmt) {
  const url = activeUrl();
  const hasSec = Boolean(state.sectionId && state.sectionTitle);
  const secTag = hasSec ? ` [${state.sectionLabel}: ${state.sectionTitle}]` : "";
  const bibKey = hasSec ? `six2026_${state.sectionId.replace(/-/g, "_")}` : "six2026stageisset";

  if (fmt === "uri") return url;

  if (fmt === "apa") {
    return `Six, The Dreamweaver [Oloruntoba, T.]. (2026, December 23). The Stage Is Set, Your Move: A Paper About Man and Machine${secTag} [Founding Constitution; manuscript dated December 22, 2026]. Autonomous Capital. ${url}`;
  }

  if (fmt === "mla") {
    const part = hasSec ? ` "${state.sectionTitle}."` : "";
    return `Six, The Dreamweaver (Toluwalase Oloruntoba).${part} "The Stage Is Set, Your Move: A Paper About Man and Machine." Autonomous Capital, 23 Dec. 2026, ${url}. All Rights Reserved.`;
  }

  if (fmt === "chicago") {
    const part = hasSec ? ` ${state.sectionTitle},` : "";
    return `Six, The Dreamweaver (Toluwalase Oloruntoba). "The Stage Is Set, Your Move: A Paper About Man and Machine."${part} Founding Constitution, Autonomous Capital, December 23, 2026. ${url}.`;
  }

  // bibtex
  const noteExtra = hasSec ? `; Section: ${state.sectionTitle}` : "";
  return [
    `@misc{${bibKey},`,
    `  author       = {{Six, The Dreamweaver (Toluwalase Oloruntoba)}},`,
    `  title        = {{The Stage Is Set, Your Move: A Paper About Man and Machine}},`,
    `  howpublished = {Founding Constitution, Autonomous Capital},`,
    `  year         = {2026},`,
    `  month        = dec,`,
    `  note         = {Founding Constitution${noteExtra}; All Rights Reserved; Prior written permission required for any changes or reuse; SHA-256: ${FULL_SHA256}},`,
    `  url          = {${url}}`,
    `}`,
  ].join("\n");
}

function renderCitationUI() {
  const scopeText = state.sectionId
    ? `Scope: ${state.sectionLabel} · ${state.sectionTitle}`
    : "Scope: Full Work";
  const output = buildCitation(state.format);

  document.querySelectorAll("[data-cite-scope]").forEach((el) => {
    el.textContent = scopeText;
  });
  document.querySelectorAll("[data-cite-output]").forEach((el) => {
    el.value = output;
  });
  document.querySelectorAll(".cite-fmt-btn").forEach((btn) => {
    btn.setAttribute("aria-pressed", btn.dataset.fmt === state.format ? "true" : "false");
  });
}

function selectSection(id, copyImmediately = false) {
  const el = id ? document.getElementById(id) : null;
  if (!el) {
    state.sectionId = null;
    state.sectionLabel = null;
    state.sectionTitle = null;
    renderCitationUI();
    return;
  }
  state.sectionId = el.id;
  state.sectionLabel = el.dataset.label || `#${el.id}`;
  state.sectionTitle = el.dataset.title || el.id;
  renderCitationUI();

  if (history.replaceState) {
    history.replaceState(null, "", `#${el.id}`);
  }
  document.querySelectorAll(".const-section.flash").forEach((s) => s.classList.remove("flash"));
  el.classList.add("flash");
  setTimeout(() => el.classList.remove("flash"), 1600);

  if (copyImmediately) {
    copyText(buildCitation(state.format), `Official ${state.format.toUpperCase()} citation copied for ${state.sectionLabel}.`);
  }
}

function buildToc() {
  document.querySelectorAll("[data-toc-list]").forEach((ul) => {
    ul.innerHTML = TOC_ITEMS.map(
      (item) => `<li><a href="#${item.id}" data-toc-link="${item.id}">${item.label}</a></li>`
    ).join("");
  });
}

function initScrollSpy() {
  const sections = TOC_ITEMS.map((item) => document.getElementById(item.id)).filter(Boolean);
  if (!sections.length || !("IntersectionObserver" in window)) return;

  const setActive = (id) => {
    document.querySelectorAll("[data-toc-link]").forEach((a) => {
      a.classList.toggle("active", a.dataset.tocLink === id);
    });
  };

  const observer = new IntersectionObserver(
    (entries) => {
      const visible = entries
        .filter((e) => e.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      if (visible[0]?.target?.id) {
        setActive(visible[0].target.id);
      }
    },
    { rootMargin: "-15% 0px -70% 0px", threshold: [0, 0.2, 0.5] }
  );
  sections.forEach((s) => observer.observe(s));
  setActive(TOC_ITEMS[0].id);
}

function isInsideCiteAllow(node) {
  if (!node) return false;
  const el = node.nodeType === 1 ? node : node.parentElement;
  return Boolean(el && el.closest && el.closest(".cite-allow"));
}

function initProtection() {
  const docEl = document.getElementById("constitution-doc");
  if (docEl) {
    for (const evt of ["contextmenu", "copy", "cut", "dragstart", "selectstart"]) {
      docEl.addEventListener(evt, (e) => {
        e.preventDefault();
        showToast(BLOCK_MSG);
      });
    }
  }

  window.addEventListener("keydown", (e) => {
    const mod = e.ctrlKey || e.metaKey;
    if (!mod) return;
    const key = String(e.key || "").toLowerCase();
    const sel = window.getSelection ? window.getSelection() : null;
    const inCite = isInsideCiteAllow(document.activeElement) || isInsideCiteAllow(sel?.anchorNode);

    if (key === "s" || key === "p" || key === "u") {
      e.preventDefault();
      showToast(BLOCK_MSG);
      return;
    }
    if ((key === "c" || key === "a" || key === "x") && !inCite) {
      e.preventDefault();
      showToast(BLOCK_MSG);
    }
  });

  window.addEventListener("beforeprint", () => {
    showToast("Printing is disabled — proprietary IP. All Rights Reserved.");
  });
}

function focusCitationPanel() {
  if (window.matchMedia("(max-width: 1020px)").matches) {
    const drawer = document.getElementById("mobile-cite-drawer");
    if (drawer) {
      drawer.open = true;
      drawer.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
  }
  const tile = document.getElementById("desktop-cite-tile");
  if (tile) {
    tile.scrollIntoView({ behavior: "smooth", block: "nearest" });
    const box = tile.querySelector("[data-cite-output]");
    if (box) box.focus();
  }
}

function focusTocPanel() {
  if (window.matchMedia("(max-width: 1020px)").matches) {
    const drawer = document.getElementById("mobile-toc-drawer");
    if (drawer) {
      drawer.open = true;
      drawer.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
  }
  const toc = document.querySelector(".x-aside [data-toc-list]");
  if (toc) toc.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function bindEvents() {
  document.querySelectorAll(".cite-fmt-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.format = btn.dataset.fmt || "apa";
      renderCitationUI();
    });
  });

  document.querySelectorAll("[data-cite-reset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      selectSection(null, false);
      if (history.replaceState) {
        history.replaceState(null, "", location.pathname);
      }
      showToast("Citation reset to full Constitution.");
    });
  });

  document.querySelectorAll("[data-copy-citation]").forEach((btn) => {
    btn.addEventListener("click", () => {
      copyText(buildCitation(state.format), `Official ${state.format.toUpperCase()} citation copied.`);
    });
  });

  document.querySelectorAll("[data-copy-link]").forEach((btn) => {
    btn.addEventListener("click", () => {
      copyText(activeUrl(), "Canonical citation link copied.");
    });
  });

  document.querySelectorAll(".cite-anchor-btn").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      selectSection(btn.dataset.citeId, true);
    });
  });

  const shaBtn = document.getElementById("copy-sha-btn");
  if (shaBtn) {
    shaBtn.addEventListener("click", () => {
      copyText(FULL_SHA256, "Full manuscript SHA-256 fingerprint copied.");
    });
  }

  document.getElementById("rail-cite-btn")?.addEventListener("click", focusCitationPanel);
  document.getElementById("top-cite-btn")?.addEventListener("click", focusCitationPanel);
  document.getElementById("top-toc-btn")?.addEventListener("click", focusTocPanel);

  // Close mobile TOC drawer after selecting a jump link
  document.querySelectorAll("#mobile-toc-drawer [data-toc-link]").forEach((a) => {
    a.addEventListener("click", () => {
      const drawer = document.getElementById("mobile-toc-drawer");
      if (drawer) drawer.open = false;
    });
  });
}

buildToc();
bindEvents();
initProtection();
initScrollSpy();

const initialHash = location.hash ? location.hash.slice(1) : "";
if (initialHash && document.getElementById(initialHash)) {
  selectSection(initialHash, false);
} else {
  renderCitationUI();
}
