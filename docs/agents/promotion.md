# Promotion: moving prod to dev

Read this before you promote, or undo a promotion: follow `~/.agents/skills/flow/claude/PROMOTION.md`, the procedure every repo
with a prod branch shares.

Here work lands on `dev`, and `main` is prod, which every installed copy and the homepage read (`GLOSSARY.md` § Shared: dev,
prod, promotion; spec #1529). The push to `main` starts the Pages deploy.

**A green full run, before the walk-through** (Chris, 2026-12-27, #2253): a green run of `.github/workflows/watch.yml` on the commit to promote is enough. Name to Chris the checks that needed a second run
in it: the run's page lists them under "Passed the second time".

**The changelog, before the push** (Chris, 2026-12-24, #1994): draft what `changelog-history.json` does not say yet of the commits this
promotion ships, big changes only (`docs/agents/site.md` § The changelog page), under a new first heading, the promotion's date
(`YYYY-MM-DD`). Show the lines to Chris with what the promotion ships, land the approved ones on `dev`, and promote that commit.

**The release, with the changelog** (Chris, 2026-12-25, #2123): a change raises no `@version`; `npm run build` leaves versions alone. In the same commit as the
changelog, on `dev` just before the push, run `git fetch origin main && npm run release`: it raises, once, each script whose built file differs from `origin/main`'s, to
`main`'s next patch, the Megapack last, and a second run raises nothing. Commit what it changes. The push to `main` runs `test/version-bump.test.js` through
`hooks/pre-push-main-gate.sh` and is refused when a changed script is not above the `main` it replaces. A dev copy's number is `X.Y.(Z + the commits to its built file)`,
made by `build-site.js` from `dev`'s full history (`docs/agents/site.md`).

**The player trial, before the walk-through** (Chris, 2026-12-24): run `docs/agents/player-trial.md` on each script whose behavior this promotion changes,
and show Chris the confirmed problems with what the promotion ships. Chris decides whether one holds the promotion.

**The large puzzle timing, before the walk-through**, when the promotion touches a script's drawing or Large Puzzle Tools: `docs/agents/large-puzzle-timing.md`.
It takes over Chris's screen, so ask for it early.
