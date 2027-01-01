(function () {
  const EXPECTED_SHA256 = "a178c57f9f2fe5ffc7d6aea951f1299ea164fe9f82c6e93d01f07f3a0535f058";
  const CITATIONS = Object.freeze({
    apa: "Six, The Dreamweaver [Oloruntoba, T.]. (2026, December 22). The Stage Is Set, Your Move: A Paper About Man and Machine [Founding Constitution; anchored December 30, 2026]. Autonomous Capital. https://www.autonomousprincipal.com/constitution#founding-source",
    bibtex: [
      "@misc{six2026stageisset,",
      "  author       = {{Six, The Dreamweaver (Toluwalase Oloruntoba)}},",
      "  title        = {{The Stage Is Set, Your Move: A Paper About Man and Machine}},",
      "  howpublished = {Founding Constitution, Autonomous Capital},",
      "  year         = {2026},",
      "  month        = dec,",
      "  note         = {Authored Dec 22, 2026; Anchored Dec 30, 2026; All Rights Reserved; Written permission required; SHA-256: " + EXPECTED_SHA256 + "},",
      "  url          = {https://www.autonomousprincipal.com/constitution#founding-source}",
      "}",
    ].join("\n"),
    mla: 'Six, The Dreamweaver (Toluwalase Oloruntoba). "The Stage Is Set, Your Move: A Paper About Man and Machine." Autonomous Capital, 22 Dec. 2026, https://www.autonomousprincipal.com/constitution#founding-source. All Rights Reserved.',
    chicago: 'Six, The Dreamweaver (Toluwalase Oloruntoba). "The Stage Is Set, Your Move: A Paper About Man and Machine." Founding Constitution, Autonomous Capital, December 22, 2026. https://www.autonomousprincipal.com/constitution#founding-source.',
    plain: "Six, The Dreamweaver (Toluwalase Oloruntoba), \"The Stage Is Set, Your Move: A Paper About Man and Machine\" (Authored December 22, 2026; Anchored December 30, 2026). Autonomous Capital. All Rights Reserved. SHA-256: " + EXPECTED_SHA256 + ". https://www.autonomousprincipal.com/constitution#founding-source",
  });

  async function verifyIntegritySeal(bodyEl, expectedHex) {
    const badge = document.getElementById("ap-seal-status");
    if (!bodyEl || !window.crypto?.subtle) return;
    try {
      const text = bodyEl.textContent.trim();
      const buf = new TextEncoder().encode(text);
      const digest = await window.crypto.subtle.digest("SHA-256", buf);
      const hex = Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
      if (badge) {
        badge.textContent = hex === expectedHex
          ? "SHA-256 Verified (" + EXPECTED_SHA256.slice(0, 12) + "…)"
          : "Integrity Mismatch";
      }
    } catch {}
  }

  function initCitationPanel() {
    const copyBtn = document.getElementById("ap-copy-citation-btn");
    const fmtSel = document.getElementById("ap-citation-format");
    const previewEl = document.getElementById("ap-citation-preview");
    if (!fmtSel) return;

    const updatePreview = () => {
      const fmt = fmtSel.value in CITATIONS ? fmtSel.value : "apa";
      if (previewEl) previewEl.textContent = CITATIONS[fmt];
    };
    updatePreview();
    fmtSel.addEventListener("change", updatePreview);

    if (copyBtn) {
      copyBtn.addEventListener("click", async () => {
        const fmt = fmtSel.value in CITATIONS ? fmtSel.value : "apa";
        try {
          await navigator.clipboard.writeText(CITATIONS[fmt]);
          copyBtn.textContent = "Copied (" + fmt.toUpperCase() + ")";
          setTimeout(() => { copyBtn.textContent = "Copy Citation"; }, 1800);
        } catch {}
      });
    }
  }

  function initSectionTabs() {
    const tabs = document.querySelectorAll(".ap-tabs .ap-tab");
    if (!tabs.length) return;
    tabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        tabs.forEach((t) => t.classList.remove("is-active"));
        tab.classList.add("is-active");
      });
    });
  }

  async function initFoundingSourceProtection() {
    initCitationPanel();
    initSectionTabs();

    const viewer = document.getElementById("founding-source-viewer");
    const bodyEl = document.getElementById("founding-source-body");
    if (!viewer || !bodyEl) return;

    const initialHtml = bodyEl.innerHTML;
    const initialText = bodyEl.textContent.trim();
    let expectedDomHex = EXPECTED_SHA256;
    if (window.crypto?.subtle) {
      try {
        const buf = new TextEncoder().encode(initialText);
        const digest = await window.crypto.subtle.digest("SHA-256", buf);
        expectedDomHex = Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
      } catch {}
    }
    await verifyIntegritySeal(bodyEl, expectedDomHex);

    const block = (e) => {
      e.preventDefault();
      e.stopPropagation();
      return false;
    };
    ["copy", "cut", "dragstart", "contextmenu", "selectstart"].forEach((evt) => {
      viewer.addEventListener(evt, block);
    });
    viewer.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && ["c", "x", "a", "s", "p"].includes(String(e.key || "").toLowerCase())) {
        e.preventDefault();
      }
    });

    const observer = new MutationObserver(() => {
      if (bodyEl.textContent.trim() !== initialText) {
        bodyEl.innerHTML = initialHtml;
        verifyIntegritySeal(bodyEl, expectedDomHex);
      }
    });
    observer.observe(bodyEl, { childList: true, characterData: true, subtree: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initFoundingSourceProtection);
  } else {
    initFoundingSourceProtection();
  }
})();
