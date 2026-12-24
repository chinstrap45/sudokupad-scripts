# Promotion: moving prod to dev

Read this before you promote, or undo a promotion: follow `~/.agents/skills/flow/claude/PROMOTION.md`, the procedure every repo
with a prod branch shares.

Here work lands on `dev`, and `main` is prod, which every installed copy and the homepage read (`GLOSSARY.md` § Shared: dev,
prod, promotion; spec #1529). The push to `main` starts the Pages deploy.

**The changelog, before the push** (Chris, 2026-12-24, #1994): draft the lines this promotion adds to `changelog-history.json` from the
commits it ships, big changes only (`docs/agents/site.md` § The changelog page), under a new first heading, the promotion's date
(`YYYY-MM-DD`). Show them to Chris with what the promotion ships, land the ones Chris approves on `dev`, and promote that commit. The first
promotion after 2026-12-24 ships the list as it stands: add only what landed after that day.
