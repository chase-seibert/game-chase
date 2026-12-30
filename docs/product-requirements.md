# Product requirements

- As a selective player, I want a focused list of high-quality games from the last five years, with intentional exceptions for classics, so that my one or two games a year are worthwhile.
- As a player, I want to see actual Steam time alongside my personal ratings and attach written reviews and screenshots.
- As a curator, I want to see why a game is recommended and its sourced platform-specific critic score, if available, so that I can evaluate it.
- As a player, I want to watch or dismiss recommendations, add manually known games, and maintain a manually ranked list so that my next game remains my decision.
- As a player, I want my existing notes preserved in their categories, including replay and research candidates, upcoming games, and oldies.
- As a player, I want release windows, dated offers, and a recommended edition with meaningful story DLC so that I know when and what to buy.
- As a curator, I want an infrequent Codex-managed catalog refresh and static GitHub Pages deployment so that the site is low-maintenance.
- As a player, I want preferences to persist across refreshes and export/import between browsers so that the curator does not overwrite my choices.

## Initial scope and acceptance

The build renders four views. Library opens first. Discover defaults to 85+ Metacritic and offers an All scores filter. Releases shows the ranked watchlist with personal recommendations, followed by upcoming games. Deals displays dated offers. The site supports local state transitions and backups, Steam history and sourced recommendations. GitHub publication is separate from the local build.
