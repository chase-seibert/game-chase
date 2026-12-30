# game-chase

Also load `/Users/cseibert/.codex/AGENTS.md`.

## Repo map

- `site/` — static frontend and curated catalog (`data/catalog.json`).
- `scripts/` — validation and Steam history import.
- `tests/` — tests for state, rendering actions and Steam import.
- `docs/` — project documentation and initial idea.
- `Makefile` — common commands.
- `.github/workflows/pages.yml` — GitHub Pages deployment.

## Commands

Expose common commands as Makefile targets and prefer those targets for setup, validation, running and building. Use `make setup`, `make test`, `make build`, `make run`, and `make steam-import` as applicable.

## Documentation

- [Initial brainstorm](docs/initial-brainstorm.md)
- [Architecture](docs/architecture.md)
- [Product requirements](docs/product-requirements.md)
- [Design](docs/design.md)
- [Monthly refresh](docs/refresh.md)
