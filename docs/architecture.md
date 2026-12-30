# Architecture

Game Chase is a static HTML/CSS/JavaScript application. Build using `make build`; no external dependencies are needed. GitHub Pages serves `dist/` from the included Actions workflow. Relative assets work on project Pages subpaths and on a built local page.

## Components

- `site/index.html`: semantic shell, desktop sidebar/mobile navigation, dialog and import inputs.
- `site/styles.css`: responsive design tokens and components, accessible focus and reduced motion.
- `site/app.js`: catalog rendering, hash navigation, event delegation, filtering, details and backup workflows.
- `site/state.js`: pure state transitions, ranking, merge and Steam import helpers.
- `site/data/catalog.json`: source of truth for the curator-maintained catalog and initial selections; build also emits `data/catalog.js` for opening the build without an HTTP server.
- `scripts/steam_import.py`: optional authenticated/local JSON Steam import (server/CLI only).
- `scripts/validate.py`, `tests/`: catalog schema checks, Python import tests, JS state tests and renderer/action smoke tests.

## State and data flow

Catalog data is maintained in Git and read-only to browsers. First visits initialize the watchlist using the supplied notes in their original order, with no inferred favorites. User changes (rank, watch/unwatch, dismiss, favorites, custom entries and local Steam imports) persist per origin/device using localStorage. JSON backup/restore transfers that state explicitly; it is not a cloud sync feature. Export the backup for a future Codex curation pass if you want the refresh to consider changes made locally.

Catalog records retain stable IDs. `kind` is candidate or played; watched/favorite flags are separate, enabling watched replays. Each score is an independently sourced platform/edition-specific Metacritic observation. Each offer records price, regular price, edition, currency, store, source URL and observation/expiry dates. No known expiry means the offer is displayed as a current snapshot only on its observation date; it becomes a historical price after that. Store artwork is remotely served by Steam's own asset CDN; fallback titles and backgrounds are used if unavailable. No credentials or Steam account ID are in the deployed catalog.

## Trade-offs

- Static publishing has minimal operating cost and no server writing into GitHub. It does not provide cross-device automatic sync.
- Curated score, price, release and edition details are monthly snapshots; unknowns stay unknown and links support checking live details.
- The seed includes user-provided data. Review audience/visibility prior to GitHub publication.
- Catalog updates should not rename existing IDs; if an unknown Steam edition is resolved, preserve identity or migrate references explicitly.
