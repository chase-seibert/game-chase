# Game Chase

A personal game-discovery dashboard for choosing one or two exceptional games a year. Built as a lightweight static site intended for GitHub Pages.

## Run

Requires Python 3 and either Node.js or macOS JavaScriptCore for tests. No package install, database, or client API key. The local preview server saves edits and screenshots.

```sh
make setup
make build
make run
```

Open http://localhost:8080. If a server is unavailable, open `dist/index.html` in a browser after building. Browser storage behavior for local files varies; use the HTTP or deployed site for persistent use.

## What's included

- Discover fresh recommendations with sourced, platform-specific Metacritic scores where known.
- Watchlist seeded from Chase's current notes, preserving the original categories (To try, Remakes / replay, Research, Future, Oldies); reorder, remove, add custom games, or dismiss and restore suggestions.
- Upcoming release windows, plus dated store offers and recommendations for the edition with meaningful expansions.
- Library seeded from the supplied Steam games page: 45 titles with positive playtime (~1,085.6 hours) plus two previously discussed Switch games with unknown hours. Zero/blank Steam playtime titles were not treated as played. Library sorts by personal rating and supports written reviews and optional screenshots.
- Local browser state, JSON export/import, and Steam playtime import.

## Steam refresh

The provided Steam page was sufficient for the initial import. Future updates can use Steam's GetOwnedGames API, or a JSON response with `include_appinfo=true` and `playtime_forever` in minutes:

```sh
# Use a local shell with STEAM_ID and STEAM_API_KEY already set.
make steam-import
# Or a previously downloaded response (keep this file local).
make steam-import STEAM_JSON=/path/to/steam-owned-games.json
make build
```

The CLI merges played titles by Steam app ID, retaining curated metadata. Exact Steam editions that were not verified in the pasted page have stable non-Steam identifiers; reconcile these carefully if a later API import identifies the same title. The website also supports local Steam JSON import under Data & settings. Never commit API credentials or raw account responses. Steam game details must be accessible to the API caller.

## Refresh monthly

Edit `site/data/catalog.json` with researched releases, review scores, editions and price observations, following [monthly refresh](docs/refresh.md). Keep stable IDs so existing watchlist and rating selections survive. Run `make build` before publishing. The build writes `dist/` (including an offline-compatible generated catalog script). Initial recommendations are editorial, based on Chase's supplied history and notes, not algorithmically personalized.

## GitHub Pages

The repository includes an Actions workflow for deployment on pushes to `main`, plus manual deployment. Once the project is committed to an authorized GitHub repository, enable **Settings → Pages → Build and deployment → GitHub Actions**. The workflow validates, builds, and publishes the `dist/` directory. Private repository and Pages availability/access depend on the GitHub plan and organization settings; confirm the intended audience before publishing because a Pages site can be public even with a private repository. Local edits are saved to the project snapshot and screenshot files; they are published only when committed and deployed. The catalog includes the initial played history and watchlist. Previously, but the catalog includes the initial played history and watchlist.

Initial build is local only; GitHub CLI authentication/network access must be restored and the publication approved before creating or pushing the remote.

## Documentation

- [Product requirements](docs/product-requirements.md)
- [Architecture](docs/architecture.md)
- [Design](docs/design.md)
- [Monthly refresh](docs/refresh.md)
- [Initial brainstorm](docs/initial-brainstorm.md)
