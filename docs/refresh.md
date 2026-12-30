# Monthly refresh checklist

1. Ask for a current Game Chase backup if personal watchlist/ratings have changed; do not publish a backup containing private selections without approval.
2. Optionally refresh Steam played games with `make steam-import`. Reconcile imported editions carefully, retaining IDs used by the browser; verify totals and unknowns.
3. Review Chase’s ratings, written reviews and Steam time together. Give the reviews priority for play history when Steam time is incomplete or conflicts with a memory. Use `profile.discover` for the first-person thesis and the order of released recommendations. Favor freedom to explore, meaningful tactical choices, sustained difficulty and memorable writing. Explain each fit or tradeoff in `pitch`. The first eligible game leads Discover. Keep the watchlist order manual.
4. Verify announced release windows against publishers; never invent an exact date. Update `releaseWindow`, `releaseSource`, `year`, and `release` as appropriate.
5. Verify Metacritic score by platform and edition; record `score.value`, `platform`, `source`, and `asOf`. Steam often shows the Metascore directly. If primary Metacritic is inaccessible, link a reliable secondary source or leave unknown.
6. Check store listings for the base game and editions with substantive story expansions. Record `edition.name`, `reason`, `url` and `asOf`. Distinguish cosmetic/soundtrack bundles from meaningful content. Don't recommend repurchasing already owned content without verifying.
7. Record USD prices for the correct edition (not base-game discounts misrepresented as bundle discounts). Set expiry only when the store supplies one and remove stale offers when the price is refreshed; undated discounts age out after the observation day.
8. Update `updatedAt` only after curation, retain stable IDs, run `make build`, review the site and publish through the authorized GitHub Pages workflow.
9. Report catalog changes and unresolved data. User selections stay local unless explicitly exported and imported.

For Discover and Releases, check the exact Steam listing and Valve’s Steam Deck rating. Use `steam.appId` for catalog entries with a separate ID. Record the store’s controller, Steam Cloud and achievements flags and any Deck caveats. Strong support requires all three features and Deck Verified. Use `unconfirmed` for titles without a confirmed listing and `unavailable` for games exclusive to another platform.

The initial source catalog includes manually supplied Steam hours and notes, Steam store price snapshots and publisher release announcements, as of December 30, 2026. Actual future releases and promotions can change.
