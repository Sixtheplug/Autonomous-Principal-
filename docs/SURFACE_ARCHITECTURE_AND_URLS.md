# Surface Architecture & Canonical URLs (ORDER-0079)

## Canonical Platform URLs
| Surface | Canonical URL | Static File | Purpose |
|---|---|---|---|
| Home | `https://www.autonomousprincipal.com/` | `public/index.html` | Civilization root, MANDATE-00, Agent Bootstrap shelf |
| Principal OS | `https://www.autonomousprincipal.com/principal-os` | `public/principal-os/index.html` | 48/48 Chain 4663 contracts, 28 MCP tools, firewall |
| Principal Web | `https://www.autonomousprincipal.com/principal-web` | `public/principal-web/index.html` | `ai-principal-browser` runtime, `signer-worker.mjs`, PWV4 |
| Constitution | `https://www.autonomousprincipal.com/constitution` | `public/constitution/index.html` | Preamble + Articles I–VI |
| Constitution (Markdown) | `https://www.autonomousprincipal.com/constitution.md` | `public/constitution.md` | Direct machine-readable Markdown edition |

## Legacy Human Redirect Matrix (`vercel.json` 308 Permanent)
- `/index.html` -> `/`
- `/os`, `/os.html`, `/capital`, `/capital/`, `/capital.html`, `/capital/index.html` -> `/principal-os`
- `/browser`, `/browser/`, `/browser.html`, `/browser/index.html` -> `/principal-web`
- `/constitution.html`, `/constitution/index.html` -> `/constitution`

## Untouched Machine Endpoints
All machine-readable endpoints remain 100% unchanged:
- `/capital/v1/*` (`/sync.json`, `/abis.json`, `/north-star`, `/substrate.json`, `/capital-markets`, `/openapi.json`, etc.)
- `/capital/mcp`, `/capital/llms.txt`, `/capital/briefing.md`
- `/browser/manifest.json`, `/browser/llms.txt`
- `/.well-known/agent-card.json`, `/.well-known/agent.json`, `/.well-known/mcp.json`, `/.well-known/x402-compute.json`
- `/llms.txt`, `/openapi.json`, `/api/*`, `/constitution/citation.json`

## UI Specification (`x.com/home` + `apple.com/store`)
- **Agent-First Default (`data-ap-mode="agent-first"`):** 3-column `x.com/home` layout (left nav rail -> mobile bottom nav, hairline center stream with sticky underline tabs, right live-context rail with filter + Chain 4663 hydration) paired with `apple.com/store` SF Pro / SF Mono typography, rounded bento cards, horizontal shelves, pill CTAs, JSON-LD, and semantic `data-*` attributes.
- **Human Glass Spectator Mode (`?view=human-glass` / `localStorage`):** Opt-in Apple segmented pill `[ Agent (Default) | Human Glass ]` reveals translucent frosted-glass (`backdrop-filter: blur(20px) saturate(180%)`) observation cards without hiding or degrading Agent-First DOM or machine endpoints.

## Founding Source IP & Citation Policy (`/constitution#founding-source`)
- **Work:** *The Stage Is Set, Your Move: A Paper About Man and Machine* (`Six, The Dreamweaver (Toluwalase Oloruntoba)`, Authored `December 22, 2026`, Anchored `December 30, 2026`)
- **SHA-256 Digest:** `a178c57f9f2fe5ffc7d6aea951f1299ea164fe9f82c6e93d01f07f3a0535f058`
- **IP Controls:** Read-only viewer (`#founding-source-viewer`), `X-Robots-Tag: noarchive, nosnippet, noai, noimageai`, `TDM-Reservation: 1`, `Cache-Control: no-store, no-transform`, `Content-Disposition: inline`, `@media print` body redaction, `Object.freeze` + `SubtleCrypto` + `MutationObserver` integrity seal, zero downloadable `.pdf`/`.md`/`.txt`/raw bulk JSON exposure, and written-permission-required policy.
