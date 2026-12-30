# Architecture

Game Chase is a static HTML/CSS/JavaScript application. Build using `make build`; no external dependencies are needed. GitHub Pages serves `dist/` from the included Actions workflow. Relative assets work on project Pages subpaths and on a built local page.

## Components

- `site/index.html`: semantic shell, desktop sidebar/mobile navigation, dialog and import inputs.
- `site/styles.css`: responsive design tokens and components, accessible focus and reduced motion.
- `site/app.js`: catalog rendering, hash navigation, event delegation, filtering, details and backup workflows.
- `site/state.js`: pure state transitions, ranking, merge and Steam import helpers.
- `site/data/catalog.json`: source of truth for the curator-maintained catalog and initial selections; build also emits `data/catalog.js` for opening the build without an HTTP server.
- `scripts/serve.py`: loopback preview server that saves local edits to `site/data/personal.json`.
- `scripts/steam_import.py`: optional authenticated/local JSON Steam import (server/CLI only).
- `scripts/validate.py`, `tests/`: catalog schema checks, Python import tests, JS state tests and renderer/action smoke tests.

## State and data flow

Catalog data is maintained in Git in `site/data/catalog.json`. The local preview started with `make run` saves ratings, reviews and selections to `site/data/personal.json` and a browser copy in localStorage under `game-chase.state.v1`. All preview ports for this checkout share the JSON file. The browser copy belongs to the exact origin, including hostname and port. A plain static server cannot write the shared file and displays Browser only mode. Its data can be downloaded from `recover.html` at that same origin. The preview rejects saves from stale tabs when the shared snapshot has changed. Export the browser copy before reloading if a conflict occurs.

`make build` writes the read-only artifact to `dist/`, including the committed snapshot as `data/personal.js`. The published artifact omits settings, import controls, and the browser recovery page. It uses the bundled snapshot even on localhost. `make run` builds the editable preview in `dist-preview/`. Add `?view=published` to the local preview to browse its bundled snapshot in read-only mode.

First visits use the curated defaults when no snapshot exists. Releases displays the ranked watchlist first and upcoming games below it. The two lists retain separate saved selections. Discover uses the minimum score in the catalog profile for its default results. Library is a single list sorted by personal score, with unrated games last. Within each score, games with written reviews appear first, followed by alphabetical order. Review excerpts expand in place. Each game supports half-star ratings, a written review and up to six screenshots. Steam time is shown when recorded. Existing ten-point scores are converted once. JSON backup and restore remain available in the local preview.

The preview stores uploaded PNG, JPEG and WebP screenshots under `site/assets/reviews/` using content hashes. The personal snapshot references those files. Commit both the snapshot and images to include them in a published build. Removing an attachment removes its reference; the underlying file remains available for other reviews and backups. Published views are read only.

Local previews check the shared snapshot every 15 seconds and when the tab regains focus. Refreshing waits while a dialog is open or a save is pending. If a save fails, the preview keeps the local copy available for export and stops refreshing until reloaded. Legacy rating expansion preserves reviews and screenshots on the first resulting entry.

Catalog records retain stable IDs. `kind` is candidate or played; watchlist flags are separate, enabling watched replays. Each score is an independently sourced platform/edition-specific Metacritic observation. Each offer records price, regular price, edition, currency, store, source URL and observation/expiry dates. No known expiry means the offer is displayed as a current snapshot only on its observation date; it becomes a historical price after that. Curated artwork is stored under `site/assets/covers/` for reliable thumbnails. Series artwork is labeled when used for an unreleased title. Video links open YouTube in a new tab, with a search link when no specific trailer is recorded. No credentials or Steam account ID are in the deployed catalog.

## Trade-offs

- Static publishing has minimal operating cost and no server writing into GitHub. It does not provide cross-device automatic sync.
- Curated score, price, release and edition details are monthly snapshots; unknowns stay unknown and links support checking live details.
- The seed includes user-provided data. Review audience/visibility prior to GitHub publication.
- Catalog updates should not rename existing IDs; if an unknown Steam edition is resolved, preserve identity or migrate references explicitly.
