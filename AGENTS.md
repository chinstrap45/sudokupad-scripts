# sudokupad-scripts

Standalone Tampermonkey userscripts for SudokuPad, written to be shared, and two for the Logic Masters puzzle portal. Each
script is one `*.user.js` file with no build step for users. Shared code lives in `lib/<name>.js` and `node sync-lib.js` copies it into each
script between `// <lib:name>` and `// </lib:name>` markers, so an installed script is still one file. A script moved to `src/<script name>/`
(`SOURCE_FOLDERS` in `script-registry.js`; Dark Page so far, #1701) is written as ES modules and built into that one file instead: the next
bullet. The move is under way, one script a ticket (spec #1681, ADR 0013), so both paths are described until the last script has moved.

- **Prod and dev** (#1529): work lands on `dev`, the default branch: every PR, spec branch and auto-shipped doc. `main` is prod,
  which every installed copy and the homepage read, and moves only on a promotion, on Chris's word: read
  `docs/agents/promotion.md`.
  **Prod branch**: `main`
- **Site and hosting**: before you change `site/`, a picture, a slideshow or the hosting: read `docs/agents/site.md`. `site/` is
  the static homepage and one details page per script that has one.
- **`docs/research/`**: research notes, chiefly what was read from SudokuPad's source, and also screenshots, the scripts that take
  them and frozen scratch. Each script's notes and pictures are in its own folder (`docs/research/<script name>/`), pictures of a
  whole site page in `docs/research/site/`, notes about the repo's own tooling (fuzz, Tampermonkey, shared code, hosting) in
  `docs/research/tooling/`, and notes about SudokuPad itself at the top. `docs/research/README.md` indexes every note, and
  `test/doc-paths.test.js` fails when a path named there or in this file is missing.
- **Tests**: unit tests are in `test/` (`test/<script name>.test.js`), each shared module's in `lib/<name>.test.js`, and live tests in
  `live/<script name>/`. Every `*.user.js` stays at the root: every installed copy checks that address for updates. Never edit `color-by-digit.user.js`:
  it is Auto Color Cells' handover, frozen at 0.28.1 (`GLOSSARY.md`), and a change to Auto Color Cells never touches it; `test/auto-color-cells-handover.test.js` fails when its bytes change (#1620).
- **Module formats**: CommonJS at the root and in `test/` (`require`, `.js`); ES modules in `src/` (`import` and `export`, `.js`, with `src/package.json` saying `"type": "module"`) and in `lib/` (`import` and `export`, `.js`, with `lib/package.json` saying `"type": "module"`; its `*.test.js` are ES modules too) and in `live/` (`.mjs`), and a `test/` file that reads `live/` as one (`.mjs`). `node sync-lib.js` copies a `lib/` module into a script without its `import` and `export` (`as-script.js`), and a module's `// copy-global` line becomes the `/* global */` comment the copy holds; `test/load-lib.js` evaluates the same text for a `test/` file (#1700, ADR 0013).
- **The fuzz**: before you run or change the fuzz, read `live/README.md` § The fuzz run.
- **The PR fuzz** (`.github/workflows/fuzz-pr.yml`) is advisory, not a required check: read a red one, do not wait on it to merge; it comments the seed on the PR (`live/README.md` § The pull-request fuzz).
- **The dev-push gate** (`hooks/pre-push-main-gate.sh`, #1328, #1531): a push that updates the `dev` branch runs `npm test` and
  `npm run lint` first and is refused on a red one, or when the pushed commit is not the checked-out HEAD or tracked files differ
  from it. Other pushes, a promotion's push to `main` included, pass through, and no live test runs (Chris, 2026-12-01).
  `sh hooks/install.sh` writes `.git/hooks/pre-push.foreign`, which the commit-identity guard's `pre-push` calls; it runs the pushing
  checkout's tracked gate, so a gate change needs no reinstall, and a checkout whose branch lacks the gate file has every push
  refused until `dev` is merged into it. `test/pre-push-main-gate.test.js` covers both.
- **The daily watch**: `.github/workflows/watch.yml` runs `npm run watch:live`, the full live suite, on `dev` every night at 06:17
  UTC on GitHub Actions (and by hand through `workflow_dispatch`); `live/README.md` § The daily watch has the rule.
- **The timing script** (`live/time.mjs`, `perf-baseline.json`): `node live/time.mjs` times the five ruled steps (six metrics)
  against the recorded SudokuPad; the nightly watch runs it on `dev`, never the PR seam. Before you change a step or its baseline:
  read `live/README.md` § The timing script.
- **Logic Masters Puzzle Preview** (`logic-masters-puzzle-preview.user.js`) and **Logic Masters List Tools**
  (`logic-masters-list-tools.user.js`): run on logic-masters.de, not SudokuPad. Puzzle Preview's first version is juggler's,
  published here with their permission (Chris, 2026-11-21). `OTHER_SITE_SCRIPTS` in `script-registry.js` keeps them out of every
  loop over SudokuPad's scripts (`scriptFiles()`), while the homepage (only the dev site's for a `DEV_SCRIPTS` script, #1348) and
  version checks still cover them (`publishedScriptFiles()`). No test, check or screenshot requests logic-masters.de, which
  answered a few requests with a 503: `live/logic-masters-puzzle-preview/` and `live/logic-masters-list-tools/` serve synthetic
  pages. Debugging a bug by hand may query it, a few requests at a time and never in bulk (Chris, 2026-11-21): it answers 503
  after a few dozen requests in a minute or two.
- **`GLOSSARY.md`**: the vocabulary.
- **A change to what a script shows** (its panel, buttons, dialog or what it draws) updates that script's text in `site/`, in its
  reference page where it has one (`docs/<script name>.md`, as `docs/pen-tool-extras.md`) and in the README's script notes, and
  retakes its pictures, in the same PR (Chris, 2026-11-06). The picture and slideshow commands are in `docs/agents/site.md`.
- **A script built from `src/`** (#1701): edit `src/<script name>/` (its entry file `<script name>.js`, its modules, and `header.txt`, the
  `// ==UserScript==` block) and run `npm run build`, which bundles it with esbuild into the root `*.user.js` (an IIFE, not minified, the
  header as its banner, each `lib/` module it imports between `// <lib:name>` markers, the test exports handed to `module.exports`). The
  build raises the patch `@version` and `const VERSION` (in `header.txt` and the entry file) when the output differs from the committed
  file other than in those lines. Never edit the root file: `test/build.test.js` fails, naming `npm run build`, when it is not what
  `src/` builds. The split rule is `CODING_STANDARDS.md` § Structure. `npm run lint` checks `src/` and ignores the root file; the type check
  reads `src/` and gives the tests a stand-in for the root file. `live/changed.mjs` maps `src/<script name>/` and the `lib/` modules it
  imports to that script's live files.
- **Shared code** of a script not yet moved: never edit inside a marked block; `lib/*.test.js` tests each module. After editing `lib/<name>.js`, run
  `node sync-lib.js`: it rewrites each marked block in the `*.user.js` and raises the version of every script it changed.
  `test/sync-lib.test.js` fails until you do (it reads only the scripts not yet moved to `src/`; a moved script is rebuilt with `npm run build`). The parameters of a `lib/` function and of a function a script exports carry JSDoc
  types; the types modules share are in `types/lib.d.ts`, and SudokuPad's globals in `types/sudokupad.d.ts`, which lists each
  member of `Framework` and of its app that is read (#1409).
- **What the scripts change in SudokuPad** is one list, `docs/sudokupad-changes.md`: a new `.wrap(` call, `withOwnProperty` swap or
  direct write to a member of the app, its puzzle or a tool needs a row there, and `test/sudokupad-changes.test.js` fails without it
  (#1579). Before you add one, read the list's own text for what the test cannot see.
- **No feature relies on a right-button drag** (Chris, 2026-11-07): a right click is fine, a right-drag may only be an extra on top of
  one, and the site teaches the right click (`docs/adr/0009-no-feature-relies-on-a-right-button-drag.md`).
- **Phones and tablets are not supported**, in any script, and never will be (Chris, 2026-11-07): `.out-of-scope/phones-and-tablets.md`.
- **Text Anywhere's notes follow Undo and Redo through undo marks** (Chris, 2026-12-06): a finished note change sends one invisible pen
  stroke, and the notes shown are read off the stack; the script wraps no Undo (`docs/adr/0010-text-anywhere-notes-follow-undo-through-undo-marks.md`,
  which supersedes `docs/adr/0004-text-anywhere-notes-stay-off-the-undo-stack.md`).
- **SudokuPad's own dark mode** is not supported, in any script (Chris, 2026-11-06): `.out-of-scope/sudokupad-dark-mode.md`. A
  dark page means Dark Page.
- **A SudokuPad page is opened through the harness** (`npm run look`, or the `live/` helpers), never a hand-rolled Playwright page, because the harness is what turns the peeking mascot off (Chris, 2026-11-28; `live/README.md` § Peeking Sven). The scripts under `docs/research/` are left as they are.
- **A visual check uses the picture options** (Chris, 2026-11-28), so two looks at the same thing compare: before you take a picture, read `live/README.md` § The picture options, and take it with `npm run look` or `pictureOf`.
- **SudokuPad's own code is never published** (Chris, 2026-11-29): no artifact, upload, commit or page of this repo holds a file sudokupad.app served (its scripts, styles or the recording). A Playwright trace of a page served by `route.fulfill` holds every served body (#1318), so a trace is uploaded only once that is stripped.
- **Keys**: before you propose, add or change a keyboard shortcut: read `docs/agents/keys.md`. A key SudokuPad's own pen tool acts on is never a script's shortcut.
- **Pen values are not scarce** (#721): Pen Tool Extras is not running out. Before you say it is, read `docs/research/sudokupad-pen-edge-marks.md`
  § Pen values past `z` (which characters work as a pen value). `lib/pen-claims.js`
  lists the values claimed (#1580): a new one goes there, and its test fails on a value claimed twice.

## Agent skills

- Before you dispatch workers or after a drain run: read `docs/agents/dispatch.md` (the dispatch cap and the consistency survey).

### Issue tracker

GitHub issues at `chinstrap45/sudokupad-scripts`, through `gh`. See `docs/agents/issue-tracker.md`.

### Triage labels

The six default roles, each label string equal to its role: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `backlog`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: a root `GLOSSARY.md` and `docs/adr/`. See `docs/agents/domain.md`.

## Coding standards

Before you write or review code: read `CODING_STANDARDS.md`.

## End-to-end seam

- **Shell**: `npm test` runs `shellcheck -S error` over the tracked `*.sh` (`test/shellcheck.test.js`); a missing `shellcheck` fails it.
- **Seam**: `npm test` (`node --test`), against each script's pure functions (`test/`), each shared module's (`lib/*.test.js`),
  the live harness's helper tests (`live/**/*.test.mjs`) and every page in `site/` (`test/site.test.js`: every script has an
  install link on the homepage; `build-site.js` leaves a `DEV_SCRIPTS` one off the prod site)
- **Blind to**: real SudokuPad: the `Framework` calls, rendering, undo. `npm run test:live` (every `live/**/*.live.mjs`)
  covers them in headless Chromium on a recording of sudokupad.app (`live/README.md` § The recording), with the script injected
  after Start Puzzle by default.
- Before you write or debug a live test: read `live/README.md`.
- **Concurrency**: `npm test` and `npm run test:live:files` (so `npm run test:live` too) run at most 4 test files at once (`node-test.js`, #1090), not one per core.
  `TESTS_JOBS=<k>` sets the width instead; a worker sets it only after recording the parallel job (`implement/SKILL.md` § Control). A value that is not a whole number of 1 or more stops the run with exit 2.
- Before you run `npm run test:live` or `npm run test:tampermonkey`: read `live/README.md` (§ The Tampermonkey test for the
  second); neither is in `npm test` or `land.testcmd`.
- **Each check runs once** (Chris, 2026-11-28; caneff/agent-skills#2066): the worker runs it before "PR up", and the merge reruns nothing that report names by its
  command, with a pass count and no failure, at the PR's head, while the base is in that head. A moved base or a run the report does not name is run at the merge.
  The controller names each run it skipped in a PR comment. GitHub's `test` check (`npm test` and lint) is the second witness on every PR.
- Extra run: every change also runs `npm run test:live:changed`, the live files its diff touches (a path it cannot place widens it, and its last line says so;
  nothing touched runs nothing). `live/README.md` § The live gate has what it selects. The full live suite is no gate (#1026): the nightly watch has it.
- Extra run: a change to a `// ==UserScript==` header line other than `@version`, or a new script, also runs `npm run test:tampermonkey`. A raised
  `@version` alone does not: every script change raises it, and the nightly watch covers a new Tampermonkey.
- **The fuzz smoke is no gate**: GitHub's pull-request fuzz has `npm run test:fuzz:smoke` for a change under `live/fuzz/`, advisory like the rest of that workflow.
  Read its result on the PR when it is there; nobody waits on it or starts it on the shared box for a merge.
- **A slice of a spec** (a PR into `spec-<n>`, which nobody installs from) runs only `npm test`, `npm run lint` and
  `npm run test:live:files -- "live/<script name>/*.live.mjs"` for each script it changes, with no extra run. The spec's integration PR
  into `dev` is an ordinary change: the lines above apply to it once, against `origin/dev`.
- When your change alters behavior on purpose, first change the live tests that check the old behavior, then run them: a
  wrong expectation waits out its time limit.
- A PR names as owed only what `live/README.md` § The Tampermonkey test says the test does not cover. `crackingthecryptic.com` only redirects to
  SudokuPad now, so no PR, ticket or report names it as owed (Chris, 2026-11-07).

`npm run lint` runs after the tests in `land.testcmd` and in CI: run it before you hand off a change. It is StandardJS (excluding
`docs/research/`), then `npm run typecheck` (#1408): `typecheck.js` runs the pinned `tsc` with `checkJs` twice. The first run
covers `lib/`, `types/` and every published `*.user.js` (`tsconfig.json`, #1409), each copied lib block blanked so it is checked
once, in `lib/`. The second adds `live/` and `test/`, with Node's types from the pinned @types/node devDependency
(`tsconfig.tools.json`, #1410); what only they read is declared in `types/tools/`. Both packages come from `npm ci`.
