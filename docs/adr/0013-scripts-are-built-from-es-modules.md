# Scripts are built from ES modules

Status: accepted, 2026-12-15 (Chris, 2026-12-15, triage grilling of #1681). Supersedes the copying half of
`docs/adr/0002-shared-code-copied-into-marked-blocks.md`; its case against `@require` stands.

Each published script is written as ES modules in `src/<script name>/`, importing shared code from `lib/`, which also becomes ES
modules. A dev-only esbuild build (`npm run build`) writes the same root `*.user.js` an installed copy updates from: one file, no
minifying, the `// ==UserScript==` header kept as a banner, and the test exports kept, so `test/` still `require`s the root file.
The root files stay committed, and a test in `npm test` fails when one differs from a fresh build, as `test/sync-lib.test.js` did
for the marked blocks. The build raises a script's patch version when its output changed, as `sync-lib.js` did. The handover
`color-by-digit.user.js` is never built.

Why: a script split into modules is easier for an agent to read and change, because each module names what it uses at its top
and is small enough to read whole (Chris, 2026-12-15). Size is not the reason: the marked blocks carry about 1% unused shared
code (`docs/research/tooling/unused-shared-code.md`), so dropping unused code saves almost nothing.

How a script splits is a rule in `CODING_STANDARDS.md`: pure functions apart from the code that touches SudokuPad and the DOM; each
module hides one decision behind a small interface; a few deep modules over many shallow ones; an entry file that declares
`FEATURES` and starts the script through the guard.

What it costs: esbuild as a devDependency; a one-time move of every published script, one ticket per script; and a build step
before a change to a script or to `lib/` can be tested. The `@version` clash between two PRs that change `lib/` stays as it was
(`.out-of-scope/version-bumps-at-merge.md`). `@require` is still not used: a second file would have to stay up for every install
(ADR 0002).
