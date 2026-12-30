# Frustration log

- 2026-12-30 — Pages could not find the artifact immediately after it uploaded in the same job. Use separate build and deploy jobs so the upload job finishes before deployment starts.
- 2026-12-30 — Sandbox blocked binding localhost for Python HTTP server and in-app browser blocked file URLs. Build emits an offline-openable `dist/index.html` and generated catalog script; `make build` verifies data, JS syntax, state and renderer action smoke tests, but a real browser visual QA must be done outside that restriction.
- 2026-12-30 — GitHub CLI reported an invalid active credential; `gh api user` also could not connect. Do not create a repository or claim deployment until account and network access are verified.
- 2026-12-30 — Steam profile page disclosed actual playtime via the user-provided paste; no guessed hours or live API credentials were needed. Do not confuse titles shown without “TOTAL PLAYED” with played history.
