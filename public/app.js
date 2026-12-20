const state = {
  data: null,
  activeTrack: "all",
  query: "",
};

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function renderGuardrails(guardrails) {
  const el = document.getElementById("guardrail-grid");
  el.innerHTML = guardrails
    .map(
      (g) => `
      <div class="guardrail-card">
        <h3>${escapeHtml(g.title)}</h3>
        <p>${escapeHtml(g.summary)}</p>
      </div>`
    )
    .join("");
}

function renderTracks(tracks) {
  const el = document.getElementById("tracks-grid");
  el.innerHTML = tracks
    .map(
      (t) => `
      <article class="track-card">
        <div class="track-top">
          <span class="track-code">${escapeHtml(t.code)}</span>
          <span class="status-tag" data-status="${escapeHtml(t.status)}">${escapeHtml(t.status)}</span>
        </div>
        <h3>${escapeHtml(t.title)}</h3>
        <p class="track-summary">${escapeHtml(t.summary)}</p>
        <ul class="track-list">
          ${t.focus.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}
        </ul>
      </article>`
    )
    .join("");
}

function renderFilters(tracks) {
  const el = document.getElementById("filter-chips");
  const buttons = [
    { id: "all", label: "All Notes" },
    ...tracks.map((t) => ({ id: t.id, label: t.code + " · " + t.title.split(" ")[0] })),
  ];
  el.innerHTML = buttons
    .map(
      (b) => `
      <button
        type="button"
        class="chip"
        data-track="${escapeHtml(b.id)}"
        aria-pressed="${state.activeTrack === b.id ? "true" : "false"}"
      >${escapeHtml(b.label)}</button>`
    )
    .join("");

  el.querySelectorAll(".chip").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.activeTrack = btn.dataset.track;
      el.querySelectorAll(".chip").forEach((c) => {
        c.setAttribute("aria-pressed", c.dataset.track === state.activeTrack ? "true" : "false");
      });
      renderPublications();
    });
  });
}

function renderPublications() {
  const el = document.getElementById("pub-list");
  const q = state.query.trim().toLowerCase();
  const filtered = state.data.publications.filter((p) => {
    const matchTrack = state.activeTrack === "all" || p.track === state.activeTrack;
    if (!matchTrack) return false;
    if (!q) return true;
    const hay = `${p.title} ${p.summary} ${p.track_label} ${p.kind} ${p.status}`.toLowerCase();
    return hay.includes(q);
  });

  if (!filtered.length) {
    el.innerHTML = `<p class="empty-state">No technical notes match that filter.</p>`;
    return;
  }

  el.innerHTML = filtered
    .map(
      (p) => `
      <article class="pub-row" role="listitem" tabindex="0" data-slug="${escapeHtml(p.slug)}">
        <div class="pub-date">${escapeHtml(p.date)}</div>
        <div>
          <div class="pub-meta">
            <span class="pub-track">${escapeHtml(p.track_label)}</span>
            <span>&middot;</span>
            <span>${escapeHtml(p.kind)}</span>
            <span class="status-tag" data-status="${escapeHtml(p.status)}">${escapeHtml(p.status)}</span>
          </div>
          <h3 class="pub-title">${escapeHtml(p.title)}</h3>
          <p class="pub-summary">${escapeHtml(p.summary)}</p>
          <div class="pub-metrics">
            ${p.metrics
              .map((m) => `<span>${escapeHtml(m.label)}: <strong>${escapeHtml(m.value)}</strong></span>`)
              .join("")}
          </div>
        </div>
        <span class="pub-open">Read &rarr;</span>
      </article>`
    )
    .join("");

  el.querySelectorAll(".pub-row").forEach((row) => {
    const open = () => openNote(row.dataset.slug);
    row.addEventListener("click", open);
    row.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        open();
      }
    });
  });
}

function renderMilestones(milestones) {
  const el = document.getElementById("milestones-grid");
  el.innerHTML = milestones
    .map(
      (m) => `
      <article class="milestone-card">
        <div class="track-top">
          <span class="track-code">${escapeHtml(m.phase)}</span>
          <span class="status-tag" data-status="${escapeHtml(m.status)}">${escapeHtml(m.status)}</span>
        </div>
        <h3>${escapeHtml(m.title)}</h3>
        <ul>
          ${m.items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}
        </ul>
      </article>`
    )
    .join("");
}

function openNote(slug) {
  const note = state.data.publications.find((p) => p.slug === slug);
  if (!note) return;

  const body = document.getElementById("modal-body");
  body.innerHTML = `
    <div class="pub-meta">
      <span class="pub-track">${escapeHtml(note.track_label)}</span>
      <span>&middot;</span>
      <span>${escapeHtml(note.date)}</span>
      <span>&middot;</span>
      <span class="status-tag" data-status="${escapeHtml(note.status)}">${escapeHtml(note.status)}</span>
    </div>
    <h2 id="modal-title">${escapeHtml(note.title)}</h2>
    <p class="pub-summary">${escapeHtml(note.summary)}</p>
    <div class="modal-metrics">
      ${note.metrics
        .map(
          (m) => `
          <div class="modal-metric-item">
            <span>${escapeHtml(m.label)}</span>
            <strong>${escapeHtml(m.value)}</strong>
          </div>`
        )
        .join("")}
    </div>
    ${note.sections
      .map(
        (s) => `
        <div class="modal-section">
          <h3>${escapeHtml(s.heading)}</h3>
          <p>${escapeHtml(s.body)}</p>
        </div>`
      )
      .join("")}
  `;

  const modal = document.getElementById("note-modal");
  modal.classList.add("open");
  document.body.style.overflow = "hidden";
  if (location.hash !== `#note/${slug}`) {
    history.replaceState(null, "", `#note/${slug}`);
  }
}

function closeNote() {
  const modal = document.getElementById("note-modal");
  modal.classList.remove("open");
  document.body.style.overflow = "";
  if (location.hash.startsWith("#note/")) {
    history.replaceState(null, "", "#publications");
  }
}

async function init() {
  const res = await fetch("/research.json");
  state.data = await res.json();

  document.getElementById("stat-tracks").textContent = String(state.data.tracks.length);
  document.getElementById("stat-pubs").textContent = String(state.data.publications.length);

  renderGuardrails(state.data.guardrails);
  renderTracks(state.data.tracks);
  renderFilters(state.data.tracks);
  renderPublications();
  renderMilestones(state.data.milestones);

  document.getElementById("pub-search").addEventListener("input", (ev) => {
    state.query = ev.target.value;
    renderPublications();
  });

  document.getElementById("modal-close").addEventListener("click", closeNote);
  document.getElementById("note-modal").addEventListener("click", (ev) => {
    if (ev.target.id === "note-modal") closeNote();
  });
  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape") closeNote();
  });

  if (location.hash.startsWith("#note/")) {
    openNote(location.hash.slice(6));
  }
}

init();
