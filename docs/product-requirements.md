# Product requirements

- As a selective player, I want a focused list of high-quality games from the last five years, with intentional exceptions for classics, so that my one or two games a year are worthwhile.
- As a player, I want to see the actual Steam time spent and identify favorites explicitly so that recommendations reflect real interests without assuming playtime means love.
- As a curator, I want to see why a game is recommended and its sourced platform-specific critic score, if available, so that I can evaluate it.
- As a player, I want to watch or dismiss recommendations, add manually known games, and maintain a manually ranked list so that my next game remains my decision.
- As a player, I want my existing notes preserved in their categories, including replay and research candidates, upcoming games, and oldies.
- As a player, I want release windows, dated offers, and a recommended edition with meaningful story DLC so that I know when and what to buy.
- As a curator, I want an infrequent Codex-managed catalog refresh and static GitHub Pages deployment so that the site is low-maintenance.
- As a player, I want preferences to persist across refreshes and export/import between browsers so that the curator does not overwrite my choices.

## Initial scope and acceptance

The build renders all five views, supports local state transitions and backups, seeds 45 Steam played titles with actual time plus two Switch history entries, preserves the 29-game notes list and provides sourced recommendations/editions/deals. It does not purchase games, require login, invent missing hours, infer favorites, or promise live/current pricing beyond an observed and unexpired snapshot. GitHub publication requires account access and confirmation, and is separate from the local build. Visual/browser verification remains pending in environments blocking local preview.
