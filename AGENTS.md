# sudokupad-scripts

Standalone Tampermonkey userscripts for SudokuPad, written to be shared, two for the Logic Masters puzzle portal and one for Penpa+. Each
script is one `*.user.js` file with no build step for users. Each script is written as ES modules in `src/<script name>/` and built into that
one file (the **A script built from `src/`** bullet), and shared code lives in `lib/<name>.js`, which the build bundles in
(spec #1681, ADR 0013). The handover `color-by-digit.user.js` is the one file not built.

- **Prod and dev** (#1529): work lands on `dev`, the default branch: every PR, spec branch and auto-shipped doc. `main` is prod,
  which every installed copy and the homepage read, and moves only on a promotion, on Chris's word. When script changes wait on `dev` and
  `main` last moved 3 days ago or more, start preparing one: read `docs/agents/promotion.md`, also before you merge into `dev` while a promotion is being prepared.
  **Prod branch**: `main`
- **Site and hosting**: before you change `site/`, a picture, a slideshow or the hosting: read `docs/agents/site.md`. `site/` is
  the static homepage and one details page per script, with one side menu.
- **`docs/research/`**: research notes, screenshots and frozen scratch. Before you add or move a note: read `docs/research/README.md`,
  which says where each kind goes and indexes every note; `test/doc-paths.test.js` fails when a path named there or in this file is missing.
- **Tests**: unit tests are in `test/` (`test/<script name>.test.js`), each shared module's in `lib/<name>.test.js`, and live tests in
  `live/<script name>/`. Every `*.user.js` stays at the root: every installed copy checks that address for updates. Never edit `color-by-digit.user.js`:
  it is Auto Color Cells' handover, frozen at 0.28.1 (`docs/adr/0012-color-by-digit-hands-over-to-auto-color-cells.md`), and a change to Auto Color Cells never touches it; `test/auto-color-cells-handover.test.js` fails when its bytes change (#1620).
- **Module formats**: CommonJS at the root and in `test/` (`require`, `.js`); ES modules in `src/` (`import` and `export`, `.js`, with `src/package.json` saying `"type": "module"`) and in `lib/` (`import` and `export`, `.js`, with `lib/package.json` saying `"type": "module"`; its `*.test.js` are ES modules too) and in `live/` (`.mjs`), and a `test/` file that reads `live/` as one (`.mjs`). A `test/` file reads a `lib/` module with `require('../lib/<name>.js')`, setting the page globals it reads (`Framework`, `document`) on `globalThis` first (#1700, ADR 0013).
- **The fuzz**: before you run or change the fuzz, read `live/README.md` § The fuzz run.
- **The dev-push gate** (`hooks/pre-push-main-gate.sh`, #1328, #1531): a push to `dev` runs `npm test` and `npm run lint` first and is refused on a red one; `sh hooks/install.sh` installs it, and the script's header has the rest.
- **The daily watch**: `.github/workflows/watch.yml` runs the full live suite (`npm run watch:live`) on `dev` every night at 06:17
  UTC on GitHub Actions (and by hand through `workflow_dispatch`), in Chromium and in Firefox (each in parts, with one report a browser), a file with a failed check once more;
  `live/README.md` § The daily watch has the rule.
- **The timing script** (`live/time.mjs`, `perf-baseline.json`): `node live/time.mjs` times the five ruled steps (six metrics)
  against the recorded SudokuPad; the performance audit runs it, and no workflow does. Before you change a step or its baseline:
  read `live/README.md` § The timing script.
- **The large puzzle timing** (`live/large-puzzle-timing/run.mjs`): watches for freezes and times opening, marks, digits, undo, dragging and zooming on a board of about 5,000 cells
  in Chrome on Chris's screen, with and without the scripts. Before a promotion that touches a script's drawing or Large Puzzle Tools, and before you say how fast or
  slow a large puzzle is: read `docs/agents/large-puzzle-timing.md`; every such claim comes from it.
- **Logic Masters Puzzle Preview** and **Logic Masters List Tools** run on logic-masters.de, not SudokuPad, and **Puzzle History**
  also reads a puzzle page there. Before you change `logic-masters-*.user.js` or `src/puzzle-history/logic-masters.js`, or query
  logic-masters.de: read `docs/agents/logic-masters.md` (no test requests the site).
- **`GLOSSARY.md`**: the vocabulary.
- **A change to what a script shows** (its panel, buttons, dialog or what it draws) updates that script's text in `site/`, in its
  reference page where it has one (`docs/<script name>.md`, as `docs/pen-tool-extras.md`) and in the README's script notes, and
  retakes its pictures, in the same PR (Chris, 2026-11-06). The picture and slideshow commands are in `docs/agents/site.md`.
- **A script built from `src/`** (#1701): edit `src/<script name>/` (its entry file `<script name>.js`, its modules, and `header.txt`, the
  `// ==UserScript==` block) and run `npm run build`, which bundles it with esbuild into the root `*.user.js` (an IIFE, not minified, the
  header as its banner, the test exports handed to `module.exports`). The
  build leaves `@version` and `const VERSION` (in `header.txt` and the entry file) alone: versions rise only at a promotion, through
  `npm run release` (Chris, 2026-12-25, #2123; `docs/agents/promotion.md`). Never edit the root file: `test/build.test.js` fails, naming `npm run build`, when it is not what
  `src/` builds. The split rule is `CODING_STANDARDS.md` § Structure. `npm run lint` checks `src/` and ignores the root file; the type check
  reads `src/`, never the root file. The tests read `src/` too (`entryOf`, `ownCode` and `libsOf` of `script-registry.js`; `test/script-from-src.js` to run
  a script), and only `test/build.test.js` checks that the root file exports what its entry file does.
- **The Puzzle Megapack** (`puzzle-megapack.user.js`, built from `src/puzzle-megapack/`, spec #1933): one file that holds every
  other published script as a part, from the same sources. A script starts through `launch(<script id>, start)` of
  `lib/boot.js`: alone it runs at once, and the Megapack, which calls `holdStarts()` first (`src/puzzle-megapack/hold.js`),
  keeps each start and runs the parts that are switched on (`src/puzzle-megapack/switches.js`, a part with no saved switch is
  off) and whose sites match the page (`src/puzzle-megapack/sites.js`; add a new script there, or `test/puzzle-megapack.test.js`
  fails). Its version constant is `MEGAPACK_VERSION` (and `MEGAPACK_NAME` is the one `build-site.js` gives " (dev)"), and `npm
  run build` builds it last, since it holds every other script's output. `scriptFiles()` leaves it out; `partFiles()` is every script it
  holds, and leaves out the scripts of `SETTING_SCRIPTS` (`script-registry.js`), the ones for setting puzzles such as SudokuMaker Linked Cosmetics, which the
  Megapack never holds, in `DEV_SCRIPTS` or after a promotion (Chris, 2026-12-31; ADR 0016). The site offers it: "Install all" in every page's menu and a large Install button on the homepage
  (`docs/agents/site.md`). `live/puzzle-megapack/` and `live/tampermonkey/megapack.tampermonkey.mjs` test it.
- **Shared code**: `lib/*.test.js` tests each module. After editing `lib/<name>.js`, run `npm run build`, which rebuilds each script that imports it;
  `test/build.test.js` fails until you do. The parameters of a `lib/` function and of a function a script exports carry JSDoc
  types, which `npm run lint` enforces (`noImplicitAny`, #1991); the types modules share are in `types/lib.d.ts`, and SudokuPad's globals in `types/sudokupad.d.ts`, which lists each
  member of `Framework` and of its app that is read (#1409).
- **The changelog** is one short list of big changes, `changelog-history.json`, that only a promotion adds to (Chris, 2026-12-24, #1994):
  a pull request never does.
- **What the scripts change in SudokuPad** is one list, `docs/sudokupad-changes.md`: a new `.wrap(` call, `withOwnProperty` swap or
  direct write to a member of the app, its puzzle or a tool needs a row there, and `test/sudokupad-changes.test.js` fails without it
  (#1579). Before you add one, read the list's own text for what the test cannot see.
- **No feature relies on a right-button drag** (Chris, 2026-11-07): a right click is fine, a right-drag may only be an extra on top of
  one, and the site teaches the right click (`docs/adr/0009-no-feature-relies-on-a-right-button-drag.md`).
- **Phones and tablets are not supported**, in any script, and never will be (Chris, 2026-11-07): `.out-of-scope/phones-and-tablets.md`.
- **Text Anywhere's notes follow Undo and Redo through undo marks** (Chris, 2026-12-06): a finished note change sends one invisible pen
  stroke, and the notes shown are read off the stack; the script wraps no Undo (`docs/adr/0010-text-anywhere-notes-follow-undo-through-undo-marks.md`).
- **SudokuPad's own dark mode** is not supported, in any script (Chris, 2026-11-06): `.out-of-scope/sudokupad-dark-mode.md`. A
  dark page means Dark Page.
- **A SudokuPad page is opened through the harness** (`npm run look`, or the `live/` helpers), never a hand-rolled Playwright page, because the harness is what turns the peeking mascot off (Chris, 2026-11-28; `live/README.md` § Peeking Sven). The scripts under `docs/research/` are left as they are, and the large puzzle timing opens a Chrome of its own on Windows, where the harness cannot reach, with the mascot off.
- **A visual check uses the picture options** (Chris, 2026-11-28), so two looks at the same thing compare: before you take a picture, read `live/README.md` § The picture options, and take it with `npm run look` or `pictureOf`.
- **SudokuPad's and SudokuMaker's own code is never published** (Chris, 2026-11-29; SudokuMaker's 2026-12-24: "It should never be published"): no artifact, upload, commit or page of this repo holds a file sudokupad.app or sudokumaker.app served (their scripts, styles or the recordings). Before a live test opens SudokuMaker: read `docs/agents/sudokumaker.md`. A Playwright trace of a page served by `route.fulfill` holds every served body (#1318), so a trace is uploaded only once that is stripped.
- **Nothing is reported to SudokuPad** (Chris, 2026-12-23): no bug report, message or issue goes to SudokuPad's author or site. A bug in SudokuPad's own code is worked around here and noted in a comment (#1914).
- **Keys**: before you propose, add or change a keyboard shortcut: read `docs/agents/keys.md`. A key SudokuPad's own pen tool acts on is never a script's shortcut.
- **A player's bug report** (Chris, 2026-12-29, #2347): first find out the browser, whether it happens with the script off, and what makes it go away. Test in
  that browser before any other; while it is unknown, test Chromium and Firefox alike. For something seen on the screen, photograph the real window
  (headed, under `xvfb-run`): a Playwright screenshot redraws the page first. A clean run names the browser and what it could not see.
- **Pen values are not scarce** (#721): Pen Tool Extras is not running out. Before you say it is, read `docs/research/sudokupad-pen-edge-marks.md`
  § Pen values past `z` (which characters work as a pen value). `lib/pen-claims.js`
  lists the values claimed (#1580): a new one goes there, and its test fails on a value claimed twice.
- **Test data holds only made-up puzzles or ChinStrap's own** (ChinStrap is
  Chris's setter name). Nobody else's real puzzle goes into a test, fixture,
  corpus, benchmark or live test: not its link, id, grid, rules text, solution
  or picture. A test that needs a real link form encodes a made-up puzzle in
  that form. (Chris, 2026-12-23: "only use chinstrap puzzles or simulated
  ones".)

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
  the live harness's helper tests (`live/**/*.test.mjs`) and every page in `site/` (`test/site.test.js`: every script is in the
  side menu and the homepage's `<link>` list; `build-site.js` leaves a `DEV_SCRIPTS` one off the prod site)
- **Narrowed**: `npm test && npm run lint && npm run test:live:changed -- --changed origin/dev`
- **Listing**: `node live/run-live.mjs --list --changed origin/dev`
- **Slice**: `npm test && npm run lint && npm run test:live:changed -- --changed origin/dev`
- **The per-change run** is the `Narrowed` line: `npm test`, lint, then the live files the diff itself adds or edits. GitHub runs
  every live file but the window pictures (`live/README.md` § The window pictures) on the pull request (§ The live gate) and repeats each live test it adds or edits 20 times (§ The repeat run; here, `npm run test:live:repeat`): merge only on a green `test` check.
- **Blind to**: real SudokuPad: the `Framework` calls, rendering, undo. `npm run test:live` (every `live/**/*.live.mjs`)
  covers them in headless Chromium (and in Firefox under `LIVE_BROWSER`) on a recording of sudokupad.app (`live/README.md` § The recording), with the script injected
  after Start Puzzle by default.
- Before you write or debug a live test: read `live/README.md`.
- **Concurrency**: `npm test` and `npm run test:live:files` (so `npm run test:live` too) run at most 4 test files at once (`node-test.js`, #1090), not one per core.
  `TESTS_JOBS=<k>` sets the width instead; a worker sets it only after recording the parallel job (`implement/SKILL.md` § Control). A value that is not a whole number of 1 or more stops the run with exit 2.
- Before you run `npm run test:live` or `npm run test:tampermonkey`: read `live/README.md` (§ The Tampermonkey test for the
  second); neither is in `npm test`.
- **Each check runs once** (Chris, 2026-11-28; caneff/agent-skills#2066): the worker runs it before "PR up", and the merge reruns
  nothing that report names by its command, with a pass count and no failure, at the PR's head, while the base is in that head. A
  moved base or a run the report does not name is run at the merge. The controller names each run it skipped in a PR comment.
  GitHub's `test` check (`npm test`, lint, every live file but the window pictures in Chromium and the repeat run) must be green on every PR.
  The live suite has a time limit (#2013): `live/README.md` § The live gate.
- Extra run: a change to a `// ==UserScript==` header line other than `@version`, or a new script, also runs `npm run test:tampermonkey`. A raised
  `@version` alone does not, and the nightly watch covers a new Tampermonkey.
- **A slice of a spec** (a PR into `spec-<n>`, which nobody installs from) runs the `Slice` line, with `--changed` at its spec branch, and no extra run.
  The spec's integration PR into `dev` is an ordinary change: the lines above apply to it once, against `origin/dev`.
- When your change alters behavior on purpose, first change the live tests that check the old behavior, then run them: a
  wrong expectation waits out its time limit. Find them by searching `live/`, or from the red CI run.
- A PR names as owed only what `live/README.md` § The Tampermonkey test says the test does not cover. `crackingthecryptic.com` only redirects to
  SudokuPad now, so no PR, ticket or report names it as owed (Chris, 2026-11-07).

`npm run lint` runs in CI (the `test` job) and in the dev-push gate, and the Narrowed line does not run it: run it before you hand off a change. It is StandardJS (excluding
`docs/research/`), then `npm run typecheck`; `typecheck.js`'s header explains its two `tsc` passes. Both packages come from `npm ci`,
run once, in the primary checkout: a worktree under `.claude/worktrees/` finds that copy by itself (one placed elsewhere does not). Install in a
worktree only when its branch changes `package-lock.json`.
