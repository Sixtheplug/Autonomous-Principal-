# Autonomous-Principal
The research layer for sovereign AI

Dedicated research site (`https://autonomousprincipal.com`) tracking our work on making software agents increasingly autonomous—covering domain-structured market neural architectures, deterministic safety firewalls, formal verification, permissionless economic rails, calibrated forecasting, and recursive R&D loops.

## Structure

- `public/index.html` — Editorial research index with Schema.org `ResearchOrganization` metadata
- `public/styles.css` — Vanilla CSS design system
- `public/app.js` — Filterable research tracks, technical note reader modal (`#note/<slug>`), and capability progression ledger
- `public/research.json` — Canonical machine-readable research catalog (both human UI and external agents read from this file)
- `vercel.json` — Vercel static deployment config (`outputDirectory: "public"`)
