# Scripts are built from ES modules

Status: accepted, 2026-12-15 (Chris, 2026-12-15, triage grilling of #1681). Shared code in `lib/` since 2026-11-07 (Chris; spec #334).

Each published script is written as ES modules in `src/<script name>/`, importing shared code from `lib/`. A dev-only esbuild build
(`npm run build`) writes the root `*.user.js` an installed copy updates from: one file, no minifying, the `// ==UserScript==` header
kept as a banner. The root files stay committed, `test/build.test.js` fails when one differs from a fresh build, and the build
raises a script's patch version when its output changed. The handover `color-by-digit.user.js` is never built.

Why: a script split into modules is easier for an agent to read and change, because each module names what it uses at its top
and is small enough to read whole (Chris, 2026-12-15). Size is not the reason: the copied blocks carried about 1% unused shared
code (`docs/research/tooling/unused-shared-code.md`). How a script splits is `CODING_STANDARDS.md` § Structure.

What it costs: esbuild as a devDependency, and a build step before a change to a script or to `lib/` can be tested. Two PRs that
change `lib/` still clash on version lines (`.out-of-scope/version-bumps-at-merge.md`).

## Considered Options

- **`lib/` copied into each script between `// <lib:name>` markers by `sync-lib.js`** (2026-11-07 to #1709): kept one file per
  install and was checked by a test, but each script stayed a 2,500 to 6,500 line file that an agent could not read whole.
- **`@require`** (rejected 2026-11-07, `docs/research/tooling/tampermonkey-shared-code.md`): no userscript manager fetches a changed
  library at an unchanged URL, so a change still ships only through each script's `@version`; the only safe URL is pinned to a sha,
  so every library change edits every script's `@require` and a second file must stay up for every install; `#sha256=` integrity
  is Tampermonkey's alone.
