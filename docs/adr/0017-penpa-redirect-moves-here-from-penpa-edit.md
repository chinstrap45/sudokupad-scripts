# Penpa+ Redirect moves here from penpa-edit

Status: accepted, 2026-12-24 (Chris). Built (#1940), but for the handover in `penpa-edit`, which waits for a promotion. It reverses the ruling of 2026-11-23 on #1174, that the script stays in `chinstrap45/penpa-edit`.

Penpa+ Redirect sends Penpa+ links to ChinStrap's version of Penpa+. Its source, tests, dev copy and promotion move to this repo, like every other
published script, and `penpa-edit` keeps no source of it.

Why: the Megapack holds it (ADR 0016), and a second copy that fell behind would break links: one without the `ui=penpa` check sends people straight back
when they use the fork's own Penpa+ button. The homepage's Install link also named `penpa-edit`'s old `master` branch, which had come to lead to its `dev`, so
it installed the unreleased version.

**Installed copies carry over.** The `@name` and `@namespace` stay, since a changed one installs as a second script. Every installed copy checks
`userscript/penpa-redirect.user.js` on `penpa-edit`'s `main`, so that file stays as a handover: a last version that changes only its update addresses,
as Color by Digit's is (ADR 0012). It goes there only once the script is on this repo's `main`.

What it costs: the script follows how the fork's links work, so a change there (a new page, the `ui=penpa` mark) needs its change here too, in a second
repo.
