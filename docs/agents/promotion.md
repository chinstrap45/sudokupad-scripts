# Promotion: moving prod to dev

Read this before you promote, or undo a promotion: follow `~/.agents/skills/flow/claude/PROMOTION.md`, the procedure every repo
with a prod branch shares.

Here work lands on `dev`, and `main` is prod, which every installed copy and the homepage read (`GLOSSARY.md` § Shared: dev,
prod, promotion; spec #1529). The push to `main` starts the Pages deploy.

**The changelog, before the push** (Chris, 2026-12-24, #1994): draft what `changelog-history.json` does not say yet of the commits this
promotion ships, big changes only (`docs/agents/site.md` § The changelog page), under a new first heading, the promotion's date
(`YYYY-MM-DD`). Show the lines to Chris with what the promotion ships, land the approved ones on `dev`, and promote that commit.

**The player trial, before the walk-through** (Chris, 2026-12-24): run `docs/agents/player-trial.md` on each script whose behavior this promotion changes,
and show Chris the confirmed problems with what the promotion ships. Chris decides whether one holds the promotion.

**The large puzzle timing, before the walk-through**, when the promotion touches a script's drawing or Large Puzzle Tools: `docs/agents/large-puzzle-timing.md`.
It takes over Chris's screen, so ask for it early.
