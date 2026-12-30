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
    plain: "Six, The Dreamweaver (Toluwalase Oloruntoba), \"The Stage Is Set, Your Move: A Paper About Man and Machine\" (Authored December 22, 2026; Anchored December 30, 2026). Autonomous Capital. All Rights Reserved. SHA-256: " + EXPECTED_SHA256 + ". https://www.autonomousprincipal.com/constitution#founding-source",
  });

  async function verifyIntegritySeal(bodyEl) {
    const badge = document.getElementById("ap-seal-status");
    if (!bodyEl || !window.crypto?.subtle) return;
    try {
      const text = bodyEl.textContent.trim();
      const buf = new TextEncoder().encode(text);
      const digest = await window.crypto.subtle.digest("SHA-256", buf);
      const hex = Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
      if (badge) {
        badge.textContent = hex === EXPECTED_SHA256 ? "SHA-256 Verified (" + hex.slice(0, 12) + "…)" : "Integrity Mismatch";
      }
    } catch {}
  }

  function initFoundingSourceProtection() {
    const viewer = document.getElementById("founding-source-viewer");
    const bodyEl = document.getElementById("founding-source-body");
    if (!viewer || !bodyEl) return;

    const initialText = bodyEl.textContent;
    verifyIntegritySeal(bodyEl);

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
      if (bodyEl.textContent !== initialText) {
        bodyEl.textContent = initialText;
        verifyIntegritySeal(bodyEl);
      }
    });
    observer.observe(bodyEl, { childList: true, characterData: true, subtree: true });

    const copyBtn = document.getElementById("ap-copy-citation-btn");
    const fmtSel = document.getElementById("ap-citation-format");
    if (copyBtn && fmtSel) {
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

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initFoundingSourceProtection);
  } else {
    initFoundingSourceProtection();
  }
})();
