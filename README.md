# Game Chase

A personal game-discovery dashboard for choosing one or two exceptional games a year. [Visit Game Chase](https://chase-seibert.github.io/game-chase/).

## Run

Requires Python 3 and either Node.js or macOS JavaScriptCore for tests. The local preview server saves edits and screenshots.

```sh
make setup
make run
```

Open http://localhost:8080 to edit the watchlist, ratings, and reviews. Run `make build` and open `dist/index.html` to browse the read-only build locally.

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

The CLI merges played titles by Steam app ID, retaining curated metadata. Exact Steam editions that were not verified in the pasted page have stable non-Steam identifiers; reconcile these carefully if a later API import identifies the same title. The local preview supports Steam JSON import under Data & settings. Keep API credentials and raw account responses out of Git. Steam game details must be accessible to the API caller.

## Refresh monthly

Edit `site/data/catalog.json` with researched releases, review scores, editions and price observations, following [monthly refresh](docs/refresh.md). Keep stable IDs so existing watchlist and rating selections survive. Run `make build` before publishing. The build writes `dist/` (including an offline-compatible generated catalog script). Initial recommendations are editorial, based on Chase's supplied history and notes, not algorithmically personalized.

## GitHub Pages

GitHub Actions validates and deploys the read-only `dist/` build on pushes to `main`. The workflow also supports manual deployment. To publish local ratings, reviews, and screenshots, include the updated snapshot at `site/data/personal.json` and its screenshot files in the commit.

## Documentation

- [Product requirements](docs/product-requirements.md)
- [Architecture](docs/architecture.md)
- [Design](docs/design.md)
- [Monthly refresh](docs/refresh.md)
- [Initial brainstorm](docs/initial-brainstorm.md)
