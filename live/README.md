# Live tests

`npm run test:live` runs every `live/**/*.live.mjs` in headless Chromium (Firefox under `LIVE_BROWSER`) on a recording of sudokupad.app (§ The recording),
with the script under test injected; the window pictures alone open a real window (§ The window pictures). `AGENTS.md` § End-to-end seam says when to run it; this file is what you need to write or
debug one. It needs a Playwright Chromium: `npx playwright install chromium` once per Playwright version (§ Running in Firefox for Firefox).
`npm run test:live` and `npm run test:live:files -- <files>` (a run of some files) give every test a time limit (`--test-timeout` in `package.json`):
Node applies it to each test and each hook, never to a `describe` or a file, so a suite of many tests may run longer. It is three times the longest test measured on GitHub
in Chromium and in the nightly's Firefox (#2013), so a slow runner does not fail a good test; `live/run-live.mjs` reads it off that script, so every part, the nightly in both browsers and the repeat run use it. A test that hangs on a promise that never settles fails there, and the watch reports it as a failed check. The limit is per test, so a hang that holds the
process open (a timer, a loop that never yields) still needs a kill; the repeat run alone stops one by itself (§ The repeat run). Run live files through these scripts, never `node --test` directly.
The full suite never runs in `npm test`: GitHub runs it on every pull request (§ The live gate) and every night (§ The daily watch).

## Time budgets (#1031)

A wall-clock budget is not a correctness check on a shared box: attack 78's 3 s budget failed 3 of 3 merge checks at load 12-50 on code that was fine. Attack 78's time budget
therefore decides the test only when the run sets `LIVE_TIMING=1` (`TIMED` in `live/attacks-display.live.mjs`; exactly `1`, anything else is off). The watch sets it (`suiteRunEnv` in `live/watch.mjs`), so a
regression in the time is a red check there and files the watch's bug. The watch runs the full suite every night. A merge check and a
bare `npm run test:live` measure the time, print it as a diagnostic, and fail only when the result is wrong (the action's result still has to show within 30 s). Attack 78 is the one budget gated this way;
attack 74's paste budget (`attacks-storage.live.mjs`) and Text Anywhere's frame budget (`text-anywhere-render.live.mjs`) still decide their tests everywhere.
Text Anywhere's note Undo budget (`text-anywhere/text-anywhere-undo-timing.live.mjs`, #1577) is gated like attack 78: with a stack of 2,000 entries and 200 undo marks it times one Undo, one Redo, a selection drag (100 selections) and a reload, prints the four times on every run and fails past its budgets (250, 250, 500 and 5000 ms) only when `LIVE_TIMING=1`. There is no quarantine: nothing is
skipped, so there is no list. CI's `live` job and the daily watch run a failed file again (§ The live gate, § The daily watch).

## The live gate (#2011)

CI runs every live file in Chromium (all but the window pictures, § The window pictures) on every pull request, a slice of a spec included, and on every push to `dev`
(`.github/workflows/ci.yml`, job `live`); only a pull request that changes nothing but `docs/` and `*.md` files skips them. Wait
for the check named `test`: it is red unless the unit tests, every part of `live` and the repeat run (§ The repeat run) passed.

- **Four parts**: `node live/run-live.mjs --part <k>/<n>` runs one part a runner. The files are split evenly by
  `live/file-seconds.json`, longest first. Each part's log has a `file seconds: {...}` line: merge the four lines of a green run on GitHub
  into that file when one part runs much longer than the others, and for a new `*.live.mjs`, whose entry `test/live-budget.test.mjs` requires.
- **The limit** (#2013): `test/live-budget.test.mjs` fails when the live files' seconds pass its `BUDGET_SECONDS` (a full run on GitHub plus 15%) or one file passes its
  `MAX_FILE_SECONDS` (a part cannot end before its longest file), and when a live file has no entry. Its message says how to get back under: move a check to a unit test
  (`CODING_STANDARDS.md` rule 16), or raise the constant on Chris's ruling; the run each constant comes from is in the comment beside it.
- **A second run**: a file that fails is run once more on the same runner. If it then passes the part is green, and its log says
  `needed a second run: <file>: <checks>`. The daily watch gives the same second run, and files what needed it (§ The daily watch).
- **The recording** is made by each runner and kept nowhere, so a sudokupad.app that is down turns a pull request red.

Before "PR up" a worker runs only the live files its branch adds or edits (`AGENTS.md` § End-to-end seam):

```
npm run test:live:changed -- [--changed <ref>] [--list]
```

`<ref>` is `origin/dev` when left out. `--list` prints the files and runs none. A change to what a script does on purpose also
changes the live tests that check the old behavior: find them by searching `live/`, or read them off the red CI run.

## The repeat run (#2253)

Each live test a pull request adds or edits runs 10 times in Chromium and 10 times in Firefox on a slowed machine, and one failure in
the 20 makes the `test` check red; the window pictures alone are left out (§ The window pictures), so a change to them is repeated by hand. There is no second try: a test that fails now and then is caught here and not on a later night.
`live/repeat-changed.mjs` runs it, in CI's jobs `repeat-plan` and `repeat`. The same run on this machine, one browser after the other, 4 test files at once:

```
npm run test:live:repeat -- [--changed <ref>]
```

- **Slowed** means 4 test files at once, with their browsers, on one core (`taskset`), and a busy loop in the place of each file once fewer than 4 are left: every process gets about a quarter of a core,
  in both browsers alike, and a shared machine gives up one core. Chromium's own CPU throttle does not reach Firefox and slows the page only. On GitHub, "is not drawn during a zoom or a pan, but once
  the board is still", as it was before #2247, failed 7 of 10 runs so in Firefox and none of 10 in Chromium (Actions run 52137946269). "can make SudokuPad's page scroll, ...", which waits on the clock too, failed
  10 of 10 and 3 of 10, while seven other tests or groups passed all 20 (run 52136547982).
- **Which tests** (`live/changed-tests.mjs`) is read from the code of the file before and after, comments and spacing aside. A test whose code changed runs alone. Where a `let` stands above it, the tests before it run first,
  since it may need what they left on the page; a failure of theirs is in the log and does not count. A changed helper, hook, import or loop runs
  the whole file, as a new file does, and every failure in it counts; a new import or helper whose name no older line uses does not. A changed module beside the live files (`live/page.mjs`, a script) repeats nothing.
- **The jobs**: `repeat-plan` splits the runs into jobs by `live/file-seconds.json`, about 15 minutes each and longer for a long file, since a job holds at least 4 runs, and never drops one: a pull request that needs more
  jobs than GitHub takes is red. A job past its time limit is red too.
- **A run that never ends** is stopped with its browsers, counts as failed, and the log names its file. The limit (`limitOf`) is the time limit of one test plus twice what the whole file should take on the slowed core,
  read from `live/file-seconds.json`: about 10 minutes for a short file, and an hour and a half for the longest in Firefox. A run of only some tests gets at most a test's limit for each and one more, 17 minutes for one test (#2371).

No pull request runs the fuzz or its smoke test: the nightly runs the smoke before the fuzz (§ The nightly fuzz).

## Opening SudokuPad

A suite launches no Chromium of its own: `const browser = useBrowser()` at the top of the file (`live/session.mjs`) launches one
before its tests and closes it after them. Its hooks run with the file's other top-level hooks, not before them, so a suite reads
`browser()` in a `describe`'s hooks or tests, never in a `before` at the top of the file. `openWith(browser(), scripts, { mode })` opens the puzzle in a context of its own and
gets it past Start Puzzle with `scripts` injected at `mode`; a script is a file name from `SCRIPT_FILES` or `{ code }`, text of
the test's own such as a script with a break planted (`scriptSource(file)` reads a script). `addPage` opens another page in the
same context and `reloadWith` reloads one,
saving SudokuPad's settings first (#1269). A script's own fixtures wrap them with what shows the script is up, as Text Anywhere's
and Pen Tool Extras' (`live/pen-tool-extras/pen-tool-extras-fixtures.mjs`, which also turns the pen tool on and opens it) `open` and `reload` do. `live/board.mjs` holds what every suite does to the board: where a cell is, a click and a drag there,
Undo back to the start, Restart, and a Text Anywhere note typed (`typeText`) or placed with the tool picked first (`placeNote`).
`live/pixels.mjs` reads a screenshot back as pixels in Node (`decode`, always RGBA, for the 8-bit RGB and RGBA PNGs Playwright and a canvas write), counts the pixels two pictures differ in (`pixelsDiffering`) and reads a live canvas (`canvasPixels`); `live/pixels.test.mjs` tests the first two.
Two openers serve audits and mock-ups. `openFresh(browser(), scripts, options)` (`live/session.mjs`) is `openWith` at `document-idle`
with no script setting saved and no `ready` step: the page a new user meets right after install (peeking Sven stays off, § Peeking Sven).
Every other opener plants each welcome bar (`lib/welcome-bar.js`) as answered, so no bar lies over a check; `firstRun: true` leaves them up, and `openFresh` sets it. `openSitePage(browser(), file, { viewport })`
(`live/site-page.mjs`) opens a page of `site/` from disk, light, at device scale 1, with its pictures read from the repo paths it names.
The settings dialogs' buttons are `live/settings.mjs`'s (`STATUS`, `actButton`). Each script with a dialog has one record in `live/scripts.mjs`
(`SETTINGS_SCRIPTS`: entry, editor, owned-key pattern, typed-out keys, `open`), which the settings-shell, copy-paste and storage suites loop over;
`live/scripts.test.mjs` fails when a script that imports `lib/settings-dialog.js` has none.

`live/logic-masters-puzzle-preview/` and `live/logic-masters-list-tools/` check Logic Masters Puzzle Preview and Logic Masters List Tools, which run on another site than SudokuPad. Each answers every request itself, from its own
routes with synthetic pages, and aborts the rest, so nothing reaches logic-masters.de. It opens its pages through `launchPersistent` (`live/session.mjs`), a context that
keeps its profile in a directory the check owns, and never loads SudokuPad.
`live/penpa-redirect/` checks Penpa+ Redirect and its dev copy on blank pages it serves itself, so no request reaches the network.
Puzzle History's Logic Masters test (`live/puzzle-history/`) also answers its synthetic puzzle page itself and aborts the rest of that site.

## Injection time

`live/session.mjs` injects every script a suite runs on SudokuPad, at one of three times: at `DOMContentLoaded` (`document-idle`),
after load before Start Puzzle (`before-start`), or after Start Puzzle (`after-start`, the default). Real
Tampermonkey can run a `document-idle` script earlier still, before SudokuPad's deferred scripts (#1641); `live/startup.live.mjs`
checks that on its own. `openWith`, `addPage` and
`reloadWith` take the time as `mode`. Two exports cover a suite that sets the page up itself:

- `addScripts(p, scripts)` injects into a page already past Start Puzzle, as `after-start` does, for a suite that reads the page
  without the script first: Auto Rules Resizer measures SudokuPad's own rules pane, then adds the script.
- `installAtIdle(p, scripts)` registers the scripts at `document-idle` for every later load of the page, as a userscript manager
  runs them, for a suite that opens puzzles in the tab itself: `installAll` (`live/puzzles.mjs`) for the puzzle attacks and the fuzz run.

A case about the injection time itself runs at all three times:

- `live/startup.live.mjs` checks each script's startup that way: it loads with no page error, its
  control appears, one action works.
- The two "auto mode saved on and no mode saved" groups of `live/auto-color-cells/auto-color-cells-mode.live.mjs` do too.
- Dark Page's page color dialog group injects at `DOMContentLoaded` only.

Four checks load a script another way, each because no time `live/session.mjs` offers is the one under test:

- Dark Page's `at document-start` group (`live/dark-page/dark-page.live.mjs`) runs it as an init script, before the page's own
  scripts and before Framework exists: the time its `@run-at document-start` asks a manager for, which no other script uses.
- Its `a saved color SudokuPad cannot read as the page starts` case (`live/dark-page/dark-page-look.live.mjs`) does too, so the early read of the color comes first.
- Its `a page with no puzzle` case adds it to a blank page that never loads SudokuPad.
- `npm run test:tampermonkey` (`live/tampermonkey/install.tampermonkey.mjs`) lets a real Tampermonkey inject each script.

## The page's clock

A check that something has not happened yet, or a press that must come, before one of the page's timers runs out goes inside
`withClockStopped` (`live/clock.mjs`, #2247): the page's dates, animation frames and the timers set inside the check then move only by the check's own `pass(ms)`, so
a slow machine cannot make the read late. Put the press that starts the timer inside too: a timer already running is not held. Inside it a helper that waits on the page's frames, as `textAnywhere.frames`, never returns: `pass` a frame's
time instead.

## Looking at SudokuPad

`npm run look -- <flags>` (`live/look.mjs`) is for a one-off look that would otherwise be a scratch Playwright script: it opens the
recorded SudokuPad as a suite does (`openWith`: the scripts are injected after Start Puzzle), runs each chosen script's `ready` from
`live/scripts.mjs` (the page a suite tests: Pen Tool Extras turns the pen tool on, UI Tweaks the letter tool, Auto Rules Resizer gives the puzzle
sample rules by "Tester"), selects a tool, then runs a snippet and/or takes a screenshot. It is not a check: `npm test` never runs it.

| Flag | Meaning |
| --- | --- |
| `--scripts a,b` | scripts to install, by file name with or without `.user.js`; default all |
| `--setting KEY=VALUE` | a saved setting planted before the page loads (repeatable); `KEY` is the script's own key (`PenColor_thickness`), `VALUE` the text it is saved as |
| `--url URL` | open this puzzle (`https://sudokupad.app/<puzzle>`) from the live site, not the recording: one page load, never in bulk, so a one-off look at another puzzle needs no scratch script |
| `--tool NAME` | the tool to select first, by its button (`#control-NAME`); default `normal` |
| `--eval FILE` | a file holding a function body, run in the page; `return` the result, which prints as JSON (`null` when nothing is returned) |
| `--screenshot PATH` | a picture of the page, taken with the picture options (`### The picture options`); with `--selector CSS`, of the first element it matches |
| `--keep-dialog` | leave the dialog the `--eval` snippet opened in the picture; without it the picture closes dialogs |

A `--url` page that loads no puzzle exits 1 with one line naming the link, its length, what was seen (the HTTP status, the error SudokuPad logged, or an empty board) and the likely fix: at once for a non-200 page or a load error, after 30 s for a board that stays empty (`gotoLivePuzzle`, `page.mjs`). The usual cause is a cut or mistyped `scl` link.

At least one of `--eval` and `--screenshot` is required. Every skip line a script logs and every uncaught page error prints on stderr, one
per line, as `skip or page error: ...`, also when the run fails. `--tool pen` needs `pen-tool-extras`. Relative paths are read from the directory you run it in. It replays the recording (`## The recording`) and never touches the network, even past the
recording's day of age (with `--url` it loads that one page from sudokupad.app and needs no recording); with no recording it stops and says to run `npm run test:live:files -- live/startup.live.mjs`, which records one.

### The picture options

Every visual check looks at a page with one set of options (Chris, 2026-11-28), so two looks at the same thing compare. `PICTURE_CONTEXT`, `PICTURE_SETTINGS`, `readyForPicture` and `pictureOf` in `live/page.mjs`
are the set; `npm run look` applies it with no flag. `live/page.test.mjs` fails when a context is opened without an option, `live/harness-picture.live.mjs` when a page is not quiet, and `live/look-picture.live.mjs` when `look` stops taking its picture through `pictureOf`:

- peeking Sven off (`PICTURE_SETTINGS`, `## Peeking Sven`);
- one viewport, 1200x900 (`VIEWPORT`), at a device scale of 1;
- every other SudokuPad setting at the default a fresh context holds, and SudokuPad's own dark mode off: its `darkmode` setting is never saved on, and the context's color scheme is light (`PICTURE_CONTEXT`);
- nothing selected, hovered or focused, and no dialog or tooltip left over: `readyForPicture` (which `pictureOf` runs) presses Escape, deselects, blurs, moves the mouse to the corner and throws while a `.dialog` is open; `--keep-dialog` (`keepDialog`) is for a picture of a dialog itself;
- SudokuPad's timer in the header held at 00:00: `readyForPicture` clears its redraw interval and writes the text, so the header reads 00:00 on that page until the timer is paused and resumed; the button beside it stays as it was;
- the hint bounce of SudokuPad's December and January snow button dropped, which would start 10 s after a load;
- running animations and transitions finished before the picture (`readyForPicture` waits for them; a paused or endless one is not waited on), then the screenshot is taken with `animations: 'disabled'`;
- the recorded puzzle, unless `--url` gives one.

A check that takes a picture calls `pictureOf(p, { path, selector })` on a page from `openWith`, `addPage` or `openPage`. The scripts under `docs/research/` and the site slide pictures they take stay at their own viewport and scale (Chris, 2026-11-28).

```
npm run look -- --scripts pen-tool-extras,text-anywhere --tool pen --screenshot out/pen.png
npm run look -- --scripts dark-page --eval probe.js
```

## The window pictures

`live/window-removals.live.mjs` (#2348) looks at what the browser has really painted. A Playwright screenshot paints the page first, so no other check sees a line that is off the page and still on the screen, which is how
Firefox left Pen Tool Extras' removed lines (#2347). For each script that draws on the board it draws or adds something, takes it away again (an Undo, or Adjustable Grid Labels' button), photographs the
window, makes the page paint everything anew and photographs it again. The two pictures must match. It holds no expected picture and knows nothing of what a script draws.

- **The window** (`live/window.mjs`) is a headed browser on a virtual screen, Xvfb, which the check starts itself: nothing opens on the desktop. The photographs need no other program: Xvfb keeps its screen in a file (`-fbdir`)
  that Node reads. GitHub's Ubuntu runners have Xvfb, and `npx playwright install-deps` installs it.
- **When it runs**: in the nightly watch, in both browsers, and so in the full run before a promotion. The watch sets `LIVE_WINDOW=1`, under which a machine with no Xvfb is red. CI sets `LIVE_WINDOW=0`, so it gates no pull request. With neither,
  as in `npm run test:live`, it runs where Xvfb is installed and is skipped by name where it is not. It takes a minute and a half a browser on the desktop, two to three minutes beside the other files on GitHub, and writes what it photographed into the run's summary. By hand:
  `LIVE_BROWSER=firefox npm run test:live:files -- live/window-removals.live.mjs`.
- **32 removals a script**, from a fixed seed: the fault of #2347 showed in 2 to 6 of 16. At 1 in 8 all 32 miss it once in 72 runs.
- **No picture waits on a clock alone.** A small square in the page's corner changes color after each change, and a picture is taken once the new color is on the screen: by then the browser has painted the change, or will not of itself.
  A board that does not look as it did before the drawing gets about another second.
- **A new script** goes into the file's `DRAWINGS`, or into `DRAW_NOTHING` with the reason; its first check, which CI does run, fails until it does.

What it cannot see:

- Something the script itself leaves in the page: it is in both pictures. That is for the script's own live files, which read the page.
- A virtual screen has no graphics card, so both browsers paint in software. A fault of a graphics card, its driver or the browser's use of them does not show, nor one of Windows or macOS.
- Only the board's side of the page is compared, at a device scale of 1, not the controls. Large Puzzle Tools' minimap, which shows only while zoomed in, is not up.
- Something that stays for less than about a second, or that any later change on the page clears, passes.
- Each script runs alone with its default settings (Auto Color Cells switched on, UI Tweaks' halo at 8), and one thing is removed at a time.

## Peeking Sven

SudokuPad's peeking mascot is off on every page the harness opens (Chris, 2026-11-28). `newPage` (so `openWith`, `addPage` and `openPage`) and `launchPersistent` call `plantPictureSettings`
(`live/page.mjs`), which plants `hidesvenpeek` in the `svencodes_settings` blob SudokuPad itself saves, before the page's scripts run: it holds across a load, `reloadWith`, a second page of
the context and a page the suite made with `context.newPage()` in a `launchPersistent` context. A suite, `npm run look` and a screenshot script under `docs/research/` that opens its page through the harness
therefore sets nothing of its own. `live/harness-sven-peek.live.mjs` fails when the harness stops turning it off. The screenshot scripts under `docs/research/` stay as they are (Chris, 2026-11-28): many open a page with
`browser.newContext()`, outside the harness, and hide the mascot with `#svenpeek` CSS of their own.

## Errors and skip lines

`openWith`, `addPage` and `newPage` (`live/page.mjs`) collect into the returned `errors` every uncaught page error and every skip line a script logs
(`<script>: <feature> skipped because SudokuPad has no <internal>` or `... changed:`), of any console type. A suite seeds
nothing for that: a feature that turns itself off at runtime fails any suite that asserts `errors` is empty.
`captureConsoleErrors` (a `seed`) adds the page's `console.error` lines. `collectWarnings(page, warned, pattern)` is the one capture of console warnings, for a suite that checks a
script warned (or warned once).

A suite that breaks a feature on purpose declares the skip lines it expects: `openWith(browser, scripts, { expectedSkips: [/^dark-page: /] })`
(patterns). Those lines stay out of `errors`, and the suite checks them itself; any other skip line fails it. Declare
as narrow a pattern as the break allows: a pattern for a whole script lets a second, unplanted skip line pass, unless the
suite also counts its warnings.
`live/harness-page-errors.live.mjs` plants a skip with no declaration and checks it lands in `errors`. It and `live/harness-settings-dialog.live.mjs` (that `openScriptDialog`
returns with the dialog at rest) test the harness itself, not a script, and are named `harness-*` for it.

## The predefined attacks

Every top-level attack suite is `live/attacks-*.live.mjs`, and each attack number belongs to one of them (`test/live-homes.test.mjs` checks both).
`live/attacks-sudokupad.live.mjs` (attacks 49-54 and 56, things a player does to SudokuPad) and `live/attacks-script-clash.live.mjs`
(attacks 57-61, scripts set against each other) are the fixed "try to break it" tests of #590, `live/attacks-replay.live.mjs` is attack 65 (SudokuPad's replay tool),
and the rest of `live/attacks-*.live.mjs` are #628's: every SudokuPad script on one page
(`live/all-scripts.mjs`), each test named for its attack number, checking the crash signals (a skip line, a page error, a console
error, the notice bar) and what a player expects to see. The ones for one script's own gestures are in `live/<script name>/`.

`live/digit-restyle.live.mjs` is the standing guard against a style rule that makes a huge board slow (Chris, 2026-12-25, #2094): with every SudokuPad script on,
it counts the elements one digit makes Chromium restyle on a 40x40 board. A red one names no script: look for a new `:has()` first.
`live/see-through-halo.live.mjs` is the guard against a see-through group that Chromium cannot keep in one drawing layer (#2110): it counts the layers of a nearly finished 48x48 board with the halo on and off.
`live/adjustable-grid-labels/adjustable-grid-labels-layers.live.mjs` guards against a board that Chromium splits into layers under Dark Page with the grid labels on (#2362): it counts the layers with and without Dark Page, in a Chromium started with `--disable-prefer-compositing-to-lcd-text`, so that the fault shows on any machine.
`live/large-board-work.live.mjs` is the standing guard over all scripts on a large, nearly finished board (#2118): on a 24x24 board with three cells in four filled and every script on, it counts the elements restyled
and five DOM calls over five steps (opening, a digit, the pointer over the controls, over the rules, a picture), and the drawing layers against the halo off (Large Puzzle Tools' tile halo; UI Tweaks' own is `see-through-halo`), never a time. A red one names a step and a call: the comment
over each limit says which fix it guards, and `docs/research/large-puzzle-speed.md` § A test over all scripts has the counts. About 16 s.

- A test that finds a bug on `dev` is marked `{ todo: '#<bug>' }` with a filed `bug` ticket, so the suite stays green; the fix
  PR removes the mark.
- Headless Chromium has no zoom keys, so attack 54 sets the page's CSS size and pixel ratio, which is what zoom changes.
- Attack 56 makes every key the scripts save under throw and leaves SudokuPad's own keys alone: SudokuPad's own saves throw
  uncaught errors on a page whose whole localStorage is blocked, with no script loaded.

## Running in Firefox

`LIVE_BROWSER=firefox` runs the live tests in Playwright's Firefox; `chromium`, the default, in Chromium (#1792). `useBrowser` and
`launchPersistent` (`live/session.mjs`) launch the browser it names, so every live file follows it. Any other value stops the run
with exit 2. It needs the Firefox build of the locked Playwright, `npx playwright install firefox`, beside Chromium's:

```
LIVE_BROWSER=firefox npm run test:live
LIVE_BROWSER=firefox npm run test:live:files -- <files>
```

- **The recording stays Chromium's.** `live/cache.mjs` records with Chromium whatever the variable says, and Firefox replays the
  same file, so a Firefox run with no recording needs the Chromium install too.
- **Chromium only, whatever the variable says:** the fuzz, the timing script (`live/time.mjs`) and `npm run look`. The live gate
  (§ The live gate) is run in Chromium: leave the variable unset for it.
- **A test that relies on Chromium's own behavior skips in Firefox** through `chromiumOnly(reason)` of `live/session.mjs`, given as
  the options of its `it` or `describe`; the reason names that behavior and is the test's skip line. It is for a behavior of the
  browser or of Playwright's driver for it, never for a script that fails in Firefox: that is a bug, filed as a `bug` ticket.
- **What the harness does for Firefox** (`live/page.mjs`, `live/session.mjs`): the clipboard comes from launch prefs, not from
  permissions; another pref keeps Ctrl+wheel from zooming, since the zoom would hold for every later page of the browser and move each
  point Playwright presses (the page still gets the wheel event); the errors SudokuPad's own cut-off loads raise are dropped; a console error's `Error` argument is printed as
  text; a navigation answered with an error status fails at once.
- **A pointer cannot leave the window.** Playwright's Firefox delivers every move to a point outside it as a `mousemove` on the
  document at (0, -86), so the harness drops those, and `p.mouse.move` ends such a move at the window's edge. A check that needs
  the pointer outside the window is Chromium only.
- **Writing a check that runs in both:** Firefox hit-tests a whole pixel, so press inside an edge or a corner, not on it; lays
  out in 1/64 and 1/60 px and rounds a computed font size (57.6px reads 57.625px), so compare sizes with a tolerance; takes an SVG shape's stroke into its `getBoundingClientRect`, so
  read a shape with its stroke off (`live/shape-box.mjs`); and writes a stack as `fn@url` lines with no message line. A limit loosened
  for Firefox, where a test does not skip, is not in the skip count: `rg IS_FIREFOX live` lists them.

## The recording

SudokuPad is served from a recording, not from sudokupad.app on every page load. `live/cache.mjs`
owns it; its header comment is the full rule.

- The recording is SudokuPad's own code, so it lives outside the repo, shared by every worktree:
  `${XDG_CACHE_HOME:-~/.cache}/sudokupad-scripts/live/`.
- With no recording, a run records one from sudokupad.app, once per run, under a lock.
- A recording older than a day is checked against SudokuPad's version with one plain request, and
  re-recorded only when the version changed. A recording of the same version is kept and its time
  restamped. A failed check replays the recording and warns.
- `LIVE_REFRESH=1` records again at once, whatever the version. It needs the network.
- `LIVE_OFFLINE=1` never touches the network: it replays what is there and fails when there is no
  recording.
- **The recording is always the latest SudokuPad** (Chris, 2026-12-08). A check, a repro or a triage
  replay runs without `LIVE_OFFLINE=1`, so the version check above can record a new SudokuPad, and a
  report names the version it ran on (`script.js?v=` in the recording). `LIVE_OFFLINE=1` is only for
  a machine with no network. SudokuPad is re-recorded only when its version changed (Chris,
  2026-12-08): leave that to the version check, and never use `LIVE_REFRESH=1` to bring a recording
  up to date. A replay on an older recording that passed proves nothing about the
  current SudokuPad: 2026-12-08's #1567 triage passed on 0.611.0 while the nightly failed on 0.616.0.
- A recording must hold fabric.js, which Test Markup loads only when it is on and Text Anywhere's live check needs. A
  fresh recording without it is not written and the run fails; an existing one without it is recorded again at once.
- **One recording for every consumer** (#1680): this repo's live checks and the renderer in a sibling checkout both read and write
  the one file. The renderer loads `live/cache.mjs` with `require()` (Node 24), so the module has no top-level `await`. `SUDOKUPAD_HAR`
  moves the file, as it does for the renderer. `recordedPage(har)`, `recordedPageUrl(har)` and `recordedFile(har, path)` (with
  `readHar(file)`) read the newest recorded body of the app's page and of one of its files, for a consumer that serves files itself.
  One HTML document serves every puzzle path, so a page held under another URL is not stored twice.
- **A refresh merges and never replaces**: it loads the puzzle page as before, then fetches again every other GET URL the file holds
  and drops one that now fails (a thrown error or a status of 400 or more), so entries only the renderer asked for survive and are
  current. The tracker, solve-counter and replay-test URLs the stubs answer are never fetched again, and an entry of an older
  SudokuPad version (`?v=`, which the server still answers) is dropped unfetched, so the file does not grow with every release. A
  refresh runs where a record did before: a new version, a recording without fabric.js or `LIVE_REFRESH=1`; a day-old recording of the
  same version is still only restamped.
- **A replayed request the recording lacks is fetched from the network and merged into the file**, under the same lock, for every
  consumer; the file's time is left alone, so the 24 hour version check stays due. With `LIVE_OFFLINE=1`, or when the fetch fails, the
  request is aborted and the process exits 1 naming each such URL. A miss that answers 400 or more is served, not kept, and so is one
  that finds the lock held for over 10 seconds (another process's refresh holds it for minutes).
- **Puzzle data is never recorded**: a request under `/api/puzzle/`, or to the two places the app falls back to for a puzzle
  (the svencodes ctclegacy host, Firebase storage), is fetched live every time and kept out of the file, on a
  record, a refresh and a miss.

- **SudokuMaker has a recording of its own** (#2373): `live/sudokumaker-cache.mjs`, in `sudokumaker.har` beside SudokuPad's, with the same
  `LIVE_REFRESH=1`, `LIVE_OFFLINE=1` and lock, a version check on the app's hashed main script, and no puzzle sent or kept. `docs/agents/sudokumaker.md` has the rest.

## Puzzles other than the recorded one

`live/puzzles.mjs` builds a puzzle as data (`puzzleData`: any grid size, boxes, givens, `overlays`, `foglight`, `metadata.bgimage`), turns it into
an id with the page's own compression (`puzzleIdFor`) and opens it by that id in the same tab (`openPuzzleId`); the page document is
served from the recording whatever the path, so no new recording is needed. Give every built puzzle its own `id`: an inline `scl` puzzle has none
and SudokuPad then saves its progress under `progress_undefined`, shared by every such puzzle. `installAll` runs every SudokuPad script at
`DOMContentLoaded` of every load, as a userscript manager does, and answers the requests the recording lacks for the solved dialog (two icons) and for Tag
Manager with empty files. `loadInPlace(p, id)` loads a second puzzle in the same tab through the page's own loader, with no reload, and answers Tag Manager's second load, which leaves a page error otherwise. A history move (Back, Forward) or a second puzzle leaves the pen and replay tools off again, which `startWithTools` and
`resumeAfterHistory` turn on.

## The solve requests (#1062)

A solve makes SudokuPad send two requests the recording lacks: the solve counter (`api.sudokupad.com/counter/<puzzle>`) and the replay-test list
(the file `replaytest.config.json` on sudokupad.app). `routeSudokuPad` (`live/cache.mjs`) answers both with a 200 and never aborts them: an aborted fetch rejects,
SudokuPad logs "Failed to fetch" as a console error, and the fuzz reads that as a crash. It also keeps a test's solve out of SudokuPad's counts.
The fuzz presses away the solved dialog before each action (`env.dismissSolvedDialog`), as a player does, since the dialog blocks every later click.
A reload of a solved puzzle shows SudokuPad's "already solved" dialog in place of the intro, so the fuzz's `reload` presses that overlay away
instead of waiting for Start Puzzle (#1212, `docs/research/sudokupad-already-solved-dialog.md`).

## The fuzz run

`npm run test:fuzz` (#593, from #590) tries to break the SudokuPad scripts with random sequences of what a user does, on real SudokuPad
(`live/fuzz/`): fast-check generates a list of actions, each list runs on a page of its own with every script installed the way a userscript
manager does, and the run fails on a crash signal. It runs for 2 minutes. It is not in `npm test` or `npm run test:live`.

The time limit can fire while a list is still running: `fuzz` returns only once that list's page is closed, and a page is
closed with its routes dropped first (`closeRouted` in `live/cache.mjs`), since a route still in flight would otherwise end
the process after a pass (#1429; `live/fuzz/close.live.mjs`).

```
npm run test:fuzz -- [--seed <n>] [--minutes <m>] [--runs <k>] [--path <printed path>] [--shrink-minutes <m>] [--focus <script> ...] [--coverage] [--config <name>] [--plant <id>] [--plant-escape-error]
```

- **`--config <name>`**, **`--plant <id>`** and **`--plant-escape-error`** are for replaying and measuring: `--config` picks a configuration of `live/fuzz/configs.mjs` (below), `--plant` puts a
  planted bug or a mutant in (§ Measuring the fuzz: planted bugs), and `--plant-escape-error` plants the page error on Escape during a drag that the smoke test catches.

- **`--coverage`** (#729) tags each injected script with `//# sourceURL=<file>` (V8 leaves an inline script with no URL out of
  coverage), turns on `page.coverage.startJSCoverage` on every page and, at the end of the run, prints per script the functions
  that no list made run, merged over every page (`live/fuzz/coverage.mjs`, tested in `npm test`). A page's coverage is read before
  a reload and at the end, since V8 keeps it per script load. A function inside a never-run one is not listed (V8 never compiles
  it). Off by default; the nightly passes it (`NIGHTLY_CONFIG`'s command in `nightly.mjs`), since the measured cost is small and
  the verdict's parser ignores the list after it. `docs/research/tooling/fuzz-hit-rate.md` § The first never-run list has the cost
  and the list.

- **`--focus <script>`** (#724) raises the weight of the actions that exercise that script, by `FOCUS_FACTOR` (4), so a run spends its time where a change is. It takes a script's name
  without `.user.js` (`pen-tool-extras`); another name stops the run before the browser starts and repeats for several. Every other action keeps its weight, so every action still comes up. Which script an action exercises is
  the `scripts` its kind declares in `KINDS` of `live/fuzz/actions.mjs`; a new kind declares it, which `actions.test.mjs` checks. The weights change the lists a seed gives, so a failure's printed replay
  command carries the same `--focus`, and a `--path` replays only with it.

- **Each action list names its puzzle** (#679), drawn first from the set in `puzzle-set.mjs`, so one run covers them all and a printed `--path` replays on the
  puzzle that failed. The set is the recorded 9x9 (`live/puzzle-url.txt`) and puzzles built in code with `puzzleData` and opened by
  their id, which cost no request to sudokupad.app: a 6x6 with 2x3 boxes, a 4x4 (no rules text), a 9x9 with killer cages, an arrow and thermometers, a jigsaw 9x9, an empty 9x9,
  a 9x9 with sandwich-style numbers outside the grid, a 12x12 and a 16x16 (digits past 9), a non-square 6x8, a nearly solved 9x9 with its solution (so the solved message can
  show), and the cages puzzle again with the long rules. A puzzle says its free cells, the digit keys its pad takes (1 up to the size, 9 at most, and 0 past 9),
  and its rules text: the long text (twenty paragraphs, which Auto Rules Resizer has to shrink), a short one, or none. A puzzle with clues outside the grid also
  has targets out there, the cells just beyond each edge, where notes and pen lines go; a target SudokuPad's own links cover is clicked at the nearest cell of the
  grid instead. Each page opened is checked against the set's free cells. A rule that cannot hold on some puzzle skips it in its own check, with a comment saying
  why: `rules-fit-pane` has nothing to fit on a puzzle with no rules text. Without `--seed` one is drawn and printed. `--runs` ends the run after that many action lists, whichever of it and `--minutes` comes first.
  A pass prints how many lists each puzzle ran. A path printed before #679 replays a different list now, since the puzzle is drawn first; a regression that must stay
  pinned is written as a scripted list (`scriptedList` of `actions.mjs`, run by `fuzzScripted` of `fuzz.mjs`: `[kind, arg]` steps on a named puzzle, each of which must be
  able to run) in `fuzz.smoke.mjs`, as the #668 test is.
- **The actions** (`actions.mjs`) are weighted so ordinary use is the bulk: ordinary use of every script and of SudokuPad (click, digit, undo,
  redo, undo back to the start, a digit entered, a tool key, Tab, pen lines and erase, the pen page, notes placed and moved, the Auto Color Cells button, Adjustable Grid Labels' pick of row 1 column 1 on the grid's last cell or one past it (#1753), Pen Tool Extras' settings dialog saved or cancelled, alone or with a changed arrow spacing, dash length and thickness (#713); the pen panel's Thickness and Opacity sliders and Text Anywhere's Size and Opacity sliders, dragged along the track or keyed; a line drawn with an arrow pen (page 3); a note with a box; Text Anywhere's Background button; and its settings dialog with a Box color picked, a preset or an Own color, then saved or cancelled); interruptions in the middle of a
  gesture (a pen drag, a held right-click erase or a note drag, each cut by Escape, Delete, a tool key, Ctrl+Z, a window resize, a second button,
  a blur, or the pointer leaving the window); and page events (blur and focus, a reload, a window resize, the Dark Page dialog saved or cancelled
  with a dark color: Dark Page has no off switch). Every action leaves the mouse up, so a shrunk list is plain steps and replays from numbers alone.
- **A crash signal** (`signals.mjs`) after every action, and once more 200 ms after the last (fast-check issue #462, so a late error still fails and
  still shrinks): an uncaught page error, a `console.error`, a skip line, or a row in the notice bar. Each action also waits before it is read, so
  a late error is blamed on the action that caused it: fast-check never removes the last action of a list while shrinking. The wait is 40 ms by default and, under
  `--config varied-wait` (#725), drawn per list from 40, 0 and 300 ms, so a bug that shows only when two inputs come close together or after a pause can appear; the wait is part of the
  list, so a replay and a shrink keep it (a shrink that does not need it ends on 40 ms). A 0 ms list that finds fault reads the page again after 40 ms before it blames the action,
  and an error that lands late, so that a 0 ms list reads it only at a later step, is still blamed on the step that caused it: after the shrink, the list's beginnings are run
  again with their last step given 40 ms, and the shortest that still fails names the step (one page more for each step it looks back).
  `--config busy-start` (#726) gives some lists a start of up to 30 steps (digits, marks, colors, pen lines, notes, saved settings), printed `(start) ...` ahead of the actions and dropped by a
  shrink that does not need it. Its steps are actions of the list (the kinds whose `KINDS` entry in `actions.mjs` declares `start`): what they put in SudokuPad's state (digits, marks, colors, pen lines) rides the
  undo stack, and the rest (settings, Dark Page, and notes, which `undo-to-start` does not read) is what it leaves out, so the rules hold unchanged and `undo-to-start` still compares with the board as SudokuPad opened it, not with the start. `--config` names one of `live/fuzz/configs.mjs`; a path replays
  only under the configuration it was found with, and the replay command names it.
- **The rules** (`rules.mjs`, #594) say what "working" means for each script, as pure functions over a snapshot of the page (`page-state.mjs` reads it) checked after
  every action, and once more after the last. They are: after undoing back to the start (an empty undo stack, which a new action `undo back to the start`
  reaches) SudokuPad's state holds nothing; Pen Tool Extras: every pen entry in the state is drawn and nothing else is; Text Anywhere: the saved notes are the
  drawn ones, and a reload keeps them; Auto Color Cells: in On mode a cell with a digit shows its group's
  color, a cell with a visible color of the player's shows only the player's, and in Off mode no cell shows one of the script's (`digit-cells-colored`), (`mode-change-saved`, #1600) a changed mode is the mode saved, and (`undo-keeps-mode`, #1753, #2283) no Undo or Redo moves the button or the profile; Dark Page: the page color stays dark; Auto Rules Resizer: the rules fit their pane, unless the text is already at 70% of SudokuPad's font; Adjustable Grid Labels (`numbering-pick-in-grid`, #1753): the cell saved as row 1 column 1 is a cell of the grid; UI
  Tweaks: Tab never turns the number pad to letters; Text Anywhere (`note-box-color`, #713): every note with a box is filled with the box color the script has saved (`boxFill` of the stored value and the note's own color, resolved by the page). Each fuzz page therefore has the letter tool on, and a puzzle with rules text shows it (the long text on most puzzles). A broken rule fails the run like a
  crash signal, named `rule broken after "<step>": <rule>: <what>`. The resizer and Tab rules are read from the scripts, not from the ticket's wording: the resizer
  promises a fit down to its smallest font, not for any length, and Tab can reach letters only while the letter tool is on.
- **Three rules check the scripts against themselves** (#677), knowing nothing of what a script should draw; each was written from what the scripts keep, and
  each leaves out what they do not:
  - `undo-redo-restores`: a redo straight after an undo gives back the whole snapshot from before the undo (the step before is passed to a rule as `earlier`).
    Read only when the undo took steps off the stack and the redo put the same number back. Leaves out an undo on an empty stack, which does nothing and leaves
    the redo stack for the next redo; an undo that also drops SudokuPad's selection entry, which a redo does not bring back; the rules pane (layout); the order
    strokes sit in on the page; and a redo after anything but an undo (`undo back to the start` included).
  - `reload-changes-nothing`: a reload keeps the pen strokes (state and drawn, as a set), the page color, the pen colors and Text Anywhere's note colors (as the page computes them), Auto Color Cells' mode, groups and the colors it shows, the cells with their digits, marks and colors, the selected pen and line mode (while the pen tool is current, which a reload rarely leaves it) and Text Anywhere's note color and Background button (while its tool is current with no note selected or open; #935).
    Leaves out the notes' position and look (`notes-survive-reload` counts their text), the cells selected (SudokuPad saves no progress for a selection, #943), the undo
    stack depth and the letter pad, which a reload does not promise to keep, and the rules pane. The fuzz's reload saves SudokuPad's settings first (#1557): SudokuPad saves them late, and a page
    that loads with the pen tool off replays every stroke in color 1 (`docs/research/pen-reload-color.md`).
  - `undo-to-start` also checks that no pen stroke is drawn and no cell holds a color. A cell's selection flag is left out: a reload brings back the cells SudokuPad saved
    as selected with an empty undo stack (#1788). Text Anywhere's notes are not read: a note's undo mark is an invisible stroke
    that goes with the rest (ADR 0010).
- **A failure** is shrunk (for 10 minutes at most) and printed with the seed, the shortest list that still fails as numbered steps, the one command that
  replays it (`npm run test:fuzz -- --seed <n> --path <path>`, which runs that one list and does not shrink) and the newest records of the shared error log
  (kept in the page's `localStorage` by the scripts' guard), or a line saying the log could not be read. The exit is 1.
- **Reaching a target** (`reach.mjs`, #1378): a button an action presses with a plain click, the pen panel's settings button, the rules box's corners and A buttons, and the note handle a double-click resets are all reached through one module, so a fix for one covers the others.
  It points at the part of the target that lies in the window and that nothing covers, nearest its middle (#1002, #1187), and points again when the target moved as the pointer came.
  When the press or hover is to show something and nothing shows, it is made again where the target is now, only if that place changed (#1067, #1068, #1188). A target that did not move and showed nothing still fails after the full wait.
  Before every action a note that covers a button is dragged off it (#880, #944, #1054, #1060; `note-drop.mjs` picks the place), a handle a nudge still hides included; one open for typing is finished with Escape first, since a drag inside it selects its text (#1613). The color button holds, the sliders and the drags of a note do not go through it.
  `docs/research/tooling/fuzz-timeouts-1067-1068.md` has the evidence for the moved targets.
- **A page is never reused between lists**: Restart empties the board but leaves the earlier digits behind Undo
  (`docs/research/tooling/ui-fuzz-tools.md`).
- **The tests**: `actions.test.mjs`, `signals.test.mjs`, `rules.test.mjs` (hand-built snapshots) and `engine.test.mjs` are unit tests on a fake page (`fake-target.mjs`) and run in `npm test`: a
  seed gives the same actions, every kind is generated and runs, and a planted page error is caught, shrunk to one step and replayed.
  `reach.test.mjs` runs `reach.mjs` on a fake page of boxes, with the cases past fixes patched and a target moved and covered at once.
  `puzzle-set.test.mjs` tests the puzzle set, and `actions.test.mjs` and `engine.test.mjs` that every puzzle is generated and a list's puzzle replays from its path.
  `npm run test:fuzz:smoke` (`fuzz.smoke.mjs`, about 3 minutes on a quiet box, up to 18 for the planted-bug test alone on a loaded one) is the live test: every puzzle opens once and takes a click, a digit key and an undo, short fixed-seed runs pass, and a page error planted on Escape during a drag (`--plant-escape-error` plants the same one by hand) is caught, shrunk to the one
  interrupted step and replayed from the command it prints; a bug planted in a script (`tab-turns-pad-to-letters`) is injected, caught, shrunk to the Tab and printed with its `--plant`.

Each failure the run finds is fixed in a ticket of its own, whose PR adds the shrunk list as a named fixed live test.

## Measuring the fuzz: planted bugs

`npm run fuzz:plants` (`live/fuzz/plants-run.mjs`, #678, #727) answers "can the fuzz catch a bug at all, and does a change catch more". It injects one planted bug at a time in place of the real script and
fuzzes it on K seeds with a short budget each, and prints per plant the fraction of seeds that caught it and the median time to catch (a miss counts as slower than any catch, so a median that is a
miss prints `> <budget> s`), with a total. It is not in `npm test`; the baseline is in `docs/research/tooling/fuzz-planted-bugs.md`.

```
npm run fuzz:plants -- [--seeds <k>] [--budget <seconds per hunt>] [--seed <first seed>] [--shrink-minutes <m>] [--plant <id> ...] [--config <name> ...] [--no-replay-check] [--coverage] [--shard <part>/<parts>] [--json <path>]
```

- **Compare**: `--config` twice or more runs each plant on the same seeds under each configuration (`live/fuzz/configs.mjs`: `current`, `varied-wait`, `busy-start`, `varied-wait+busy-start`, `long-40`, `long-50`, `busy-start+long-40`, `reload-after-settings`, `busy-start+reload-after-settings`) and prints them side by side.
  A name that is no configuration, or one named twice, stops the run before the browser starts.
- **`--coverage`** (#729) runs every hunt with the scripts tagged and coverage on, to compare a run with and without it on the same seeds: the tag and the coverage must change no catch.
- **Replay check**: each catch is run again from its own path, and the table says how many did not fail again. A failure that depends on timing may not repeat.
- **One line per run** prints as it starts and one as it finishes, so a killed run keeps what it found and names the run it was on; run it under `job-run`. A failed hunt's line ends with its `replay:` command, and a
  failure that is not the plant's (a bug the shipped scripts already have) prints its error too: the table counts it only as a miss.
- **`--shard <part>/<parts>`** runs every `<parts>`th plant, starting at `<part>`, so the parts together run each once. **`--json <path>`** also writes the runs to a file and takes one
  `--config`. The monthly score (§ Measuring the fuzz: mutants) uses both.
- **The plants** (`plants.mjs`) are 13 one-line bugs, each `{ id, file, kind, bug, find, replace, expect }` (`bug` says it in words): `find` and `replace` are applied to the text of the script read
  from disk and injected by `installAll`, so the root `*.user.js` never hold a bug. A `find` that matches anywhere but once fails the run before any page opens
  (`plants.test.mjs` checks every plant against the shipped scripts in `npm test`). `kind` is `rule` or `crash`; `expect` matches the failure message that counts as a catch (a crash plant names its own error text), so a
  failure the real scripts already have (it prints as "other failure") is not scored.
- **The time limit** (#1830, `time-limit.mjs`): a bug can freeze its page, where no Playwright call ever answers. Each `fuzz` call of a sweep (a hunt, or a catch's replay) past its budget, its shrink and 180 s more
  is abandoned, the browser is replaced, and the run is *timed out*; so is a `fuzz` call that fails while the browser is disconnected (#2121), which would otherwise count as a catch in 0 s: a miss (a catch whose replay timed out stays a catch that did not replay), counted under the table and left out of the monthly score's planted-bug hunts.
- **The budget** is 60 seconds a plant on each of 5 seeds, each hunt over the whole puzzle set (#679), plus a short shrink of each
  catch for the replay check. A hunt ends at its first failure, so the 13 plants take about 50 minutes per configuration on one
  core and one Chromium (the third run in `docs/research/tooling/fuzz-planted-bugs.md` took 2 h 08 min for three).
- **A miss** is read for its likely reason: no rule sees it, no action reaches it, the board is too empty, or timing. Add a plant by adding an entry to `plants.mjs`.
- **Replaying a catch**: the per-run line's `replay:` command, `npm run test:fuzz -- --seed <n> --path <path> --plant <id> [--config <name>]`, replays that one list with the plant in.

## The nightly fuzz

`npm run fuzz:nightly` (`live/fuzz/nightly.mjs`, #595) runs `live/fuzz/run.mjs` with a fresh random seed and the `busy-start`
configuration (`NIGHTLY_CONFIG`, chosen over the other seven measured in `docs/research/tooling/fuzz-planted-bugs.md`) and files
what it finds, on GitHub Actions in its own workflow (`.github/workflows/fuzz.yml`, 07:47 UTC, after the watch;
`workflow_dispatch` runs it by hand). It is a workflow of its own, not a job of `watch.yml`, so 30 minutes of fuzzing never holds
up the watch and the two keep separate concurrency groups.

- **The smoke test runs first** (#2017). `npm run test:fuzz:smoke` (§ The fuzz run) runs before the fuzz, on every run, a skipped night included, so a broken harness shows within a day.
  A red smoke files one `bug` and `needs-info` issue, "Fuzz smoke run failed", or comments on it with the run's link while it is open (#2337), and the fuzz runs anyway. The job's time limit covers both.
  No pull request runs either (a pull request's `test` check has the harness's unit tests on a fake page). SudokuPad is recorded fresh on every run (#1114), as the watch's is: a runner starts with no recording
  (`live/cache.mjs` records one, § The recording), and nothing is kept between runs.
- **A night with nothing changed is skipped** (#1750). A scheduled run first reads the commit of the last run of `fuzz.yml` that ended
  green on `dev` (`unchangedSince`). If no SudokuPad script, its `src/` folder, `lib/`, `live/fuzz/` or a file the fuzz imports changed
  between that commit and the head, it writes `skipped: nothing changed since <sha>` to the job summary, hunts not at all and exits
  green; a skipped night is a green run, so the next night compares with it. A lookup that fails (no green run found, a `gh` or `git`
  error) hunts, and a `workflow_dispatch` run or a run by hand always hunts. A change to SudokuPad alone does not wake it: the daily
  watch (§ The daily watch) runs every night.
- **One issue per distinct failure.** A failure files one `bug` and `needs-info` issue (a finding can be the fuzz's own rule bug, and is diagnosed before an agent builds it, #805) titled by what failed: `Fuzz: rule broken: <rule names>` for a broken rule, or
  `Fuzz: crash: <first signal>` (numbers folded to `N`) for a crash signal. The body has the seed, the puzzle, the shrunk steps, the replay command, the shared
  error log and the run's link, then a `## Blocked by` section reading `None`, as the watch's issues do. When an open issue already has that title, the run comments on it with the same details and files nothing. Closing the issue
  is what makes the next occurrence file a new one.
- **Hunts at once** (#925). `NIGHTLY_HUNTS` hunts run together, each on its own seeds and with its own "hunt again" loop below; two that fail on one title file or comment once.
  Each hunt's own never-run list is in the log, and after them one list of the functions no hunt ran
  (`mergeNeverRun`). `docs/research/tooling/fuzz-hit-rate.md` § Hunts at once has the measurement that chose the count.
- **The hunt goes on after a failure** (#676). `run.mjs` stops at its first failure, so after a failure is filed or commented on, the night starts `run.mjs` again on a
  new seed with the minutes left of the 30, until they are used (less than one minute left is not worth a page start). A failure's title is filed or
  commented on at most once a night, so a failure that keeps coming cannot bury a different one. A night with no failure is one 30-minute run per hunt, all at once, and passes. The 50-minute timeout (`FUZZ_TIMEOUT_MS`)
  bounds the whole night, shrinks included, not each run.
- **A "did not run" issue.** A run that ends with neither verdict (no Chromium, a crash before the first list, the process not starting, a hang killed 50 minutes into the night, a pass that ran no action list) files
  "Fuzz did not run: the nightly fuzz could not be checked", once while it is open (one, whatever the number of hunts), and ends the night: runs already going finish, and no hunt starts another. A workflow step before the fuzz that fails (`npm ci`, the Chromium
  install) files the same issue from the workflow.
- **Shared code.** Filing is `fileIssue` of `live/issues.mjs` (its `comment` option makes a duplicate a comment), which the watch shares, with `issueTrailer`. `live/fuzz/nightly.test.mjs` tests it in
  `npm test` with `gh` faked, the same seam as `live/watch.test.mjs`.
- The exit is 1 on a failure in any run of the night or a run that did not run, so the Actions run is red either way.

## Measuring the fuzz: mutants

`npm run fuzz:mutants` (`live/fuzz/mutants-run.mjs`, #723) is the yardstick that no author of the rules chose: it mutates the scripts mechanically and fuzzes each mutant like a plant. It is not in `npm test`;
the first full result is in `docs/research/tooling/fuzz-planted-bugs.md`.

```
npm run fuzz:mutants -- [--per-script <n>] [--seeds <k>] [--budget <seconds per hunt>] [--seed <first seed>] [--sample-seed <n>] [--coverage-runs <k>] [--shrink-minutes <m>] [--file <script> ...] [--config <name>] [--json <path>]
```

- **The generator** (`mutants.mjs`, on `acorn`, a direct `devDependency`; Stryker was ruled out in
  `docs/research/tooling/fuzz-hit-rate.md` row 7) finds, on each script's AST, the relational (`<` to `<=`, `===` to `!==`, ...),
  conditional (a tested condition negated, `&&` and `||` swapped) and statement-deletion (a call, assignment or update dropped)
  mutants. A mutant is an edit of the script's text in memory, so the root `*.user.js` never change. Its id,
  `mutant:<file>:<start>-<end>:<family>`, works as `--plant <id>` of `npm run test:fuzz`, so a catch replays like a plant's; it
  names an offset, so it stops matching when the script changes.
- **Only code a fuzz run reached.** The run first fuzzes the shipped scripts with coverage for `--coverage-runs` (40) action lists, and samples only mutants whose code ran: the edit, or for an `&&` / `||` swap the whole expression, since V8 counts the operator with its right-hand side. The sample is `--per-script` (30) mutants per script (the ticket's "30-50" read per script, so 210 in all over seven scripts; `--file` takes a script's short name, as `--focus` does), seeded
  by `--sample-seed` (723) and drawn from the code that coverage hunt ran, each family in turn so no family fills it.
- **Each mutant** is opened once first: one that crashes the page when it loads, or leaves it unreadable, is a *load error*, and one whose page does not open, answer or close within 120 s is *timed out*. Then it is fuzzed on `--seeds` (2) seeds for `--budget` (30) seconds each, over the whole puzzle set. Any failure catches it,
  since no message belongs to a mutant.
- **Invisible mutants** (#1752, `invisible.mjs`) change nothing a player sees or SudokuPad keeps (board, undo stack, saved settings), so a miss of one is no miss: one no seed caught is
  *invisible*, in its own column and out of the caught share. One a seed caught is *caught*, and the run says the marking is wrong. Only statement deletions are marked by rule, with a value that
  only reads: a `rel` of `noopener`, `noreferrer` or `nofollow`; an `aria-*` attribute that no selector, stylesheet or call of
  the script, and no selector of another script, reads; an `id` or `className`, on an element the script made, whose name nothing else in the script holds and no other script selects; and the build's test exports, since a browser has no
  `module`. `REVIEWED` is the short list of the others, read by a person, each with its reason. **The rules err toward visible**, since a wrong mark hides a real miss: a shape or a
  value the code cannot read is visible.
- Any other mutant no seed caught whose changed code (judged as above) ran in none of its hunts is *unreachable*: the hunts did not reach it, which is a shortfall of a short budget as much as of the actions, so read it as a lower bound on the misses; one whose code ran is *missed*. Each catch is replayed from its own path, and the run says how many did not repeat.
- **Timed out** (#1830): a run past the time limit (§ Measuring the fuzz: planted bugs) says nothing about the rules, so a load check past its limit, or a mutant no seed caught with such a run and no other seed that ran its changed code, is *timed out*: its own column, out of
  the caught share, with the number of such runs under the table.
- **The table** per script (`mutants-stats.mjs`): per family and in total, the mutants, how many were caught, missed, invisible, unreachable, load errors or timed out, the seeds that caught the fuzzed ones, and the median time to catch (a miss counts as slower than any catch).
  Worst case it is (scripts x mutants x seeds x budget): the default 7 x 30 x 2 x 30 s is 3.5 hours of hunting; `--file` runs one script.

**The fuzz grows by its score** (Chris, 2026-12-15, #1740): a pull request that adds or changes an action or a rule names, in its description, the mutants
or plants it newly catches, each replayed with `--plant <id>` missed before the change and caught after it. A change that catches none is a fix to the
harness or to a wrong rule, and says so. The measure behind the ruling is `docs/research/tooling/test-cost-1740.md`.

**The monthly score** (#1749, `.github/workflows/fuzz-score.yml`, the first of the month and by hand) runs the whole sweep, one job per script, and the planted bugs, in
four parts (`--shard`), all under `busy-start` with fixed seeds (723 for the mutants, 727 for the plants). `live/fuzz/score.mjs` puts the `--json` parts together, prints the
tables in the run's summary and compares with the last score: a lower caught share of the fuzzed mutants (caught and missed), or planted-bug catches under half of the hunts (the "below 30 of 60" of #1749),
files one `bug` and `needs-info` issue, "Fuzz score dropped", or comments on it while it is open. The history is the comments of the closed issue "Fuzz score history";
only the workflow's own are read. A part that did not finish records nothing and files "Fuzz score did not run". Dispatch it on `dev`: it records whatever ref it runs on.

## The daily watch

The daily watch (`live/watch.mjs`) runs the full live suite every night (#1026) on `dev`, where work lands (`watch.yml` tests its newest commit, #1531), so a SudokuPad update that breaks a script or a break only Firefox shows shows up as a bug and not when someone installs it. Its header comment is the full rule.
SudokuPad is recorded again for every run (`LIVE_REFRESH=1`), since `?v=` may not move when its assets do, and nothing is kept between nights.
A run with `XDG_CACHE_HOME` set moves the recording and Playwright's browser lookup alike, so `suiteEnv` pins `PLAYWRIGHT_BROWSERS_PATH` to `~/.cache/ms-playwright` for the suite (on Linux, unless it or npm's `playwright_browsers_path` is already set, which is how to point the watch at browsers installed under a moved `XDG_CACHE_HOME`).

- **Parts on machines of their own** (#2268): the job `live` runs each browser's live files in parts, `npm run watch:live -- --part <k>/<n>`, split as the live gate's are (§ The live gate): 2 for Chromium and 4 for Firefox
  (Playwright's Firefox, `LIVE_BROWSER=firefox`, § Running in Firefox). The Tampermonkey test has a job of its own beside them. A run takes 8 machines at once, of the 20 GitHub gives the organization; a pull request takes 6, and more for its repeat run.
- **One report a browser** (#1795): each part hands its result (test names and errors, nothing SudokuPad served) as an artifact to the job `watch`, named Chrome or Firefox, whose `npm run watch:live -- --parts <n>` joins them and
  files the issues below. Every title filed names its browser, and each browser's issue is deduped on its own.
- **A run writes its skips into the job summary**: the number of tests skipped, the whole suites skipped beside them (their tests are not in that
  number) and each skip line with its reason.
- **A file with a failed check runs once more** (#2253), as on a pull request (`runPart`). A check that fails again makes the night red. One that passes the second time leaves it green and is filed: one open issue a browser, titled "Live tests passed the second time in Chrome: checks of the nightly full suite that failed once"
  (or "in Firefox"), later nights as comments, with each check's first error and a link to the run, whose summary names it too. Read such a failure as a possible bug in a script, not only a shaky test. A file that did not load gets no second run; one with a failed `before` hook does.
- **A red night files one `bug` and `needs-info` issue** titled "Live tests fail in Chrome: the nightly full suite is red" (or "in Firefox"), naming every failing test and the SudokuPad version. A night that is red while that issue is still open (whatever the version) comments on it with that night's failing tests instead of filing another.
- **A night that cannot be called green** files one issue titled "Watch did not run in Chrome: the live suite could not be checked" (or "in Firefox") and exits 1, so the night is red in Actions too. It files no second one while one is open: a later cause is a comment on it. It does not claim SudokuPad broke. That is a run that cannot reach the checks (no Chromium, a failed recording, a version
  that could not be read); a part that passed having run no tests; and a **skipped night**: the run before this one (read with `gh run list`, which is why the workflow has `actions: read`) started more than 36 hours ago (`MISSED_NIGHT_MS`),
  so GitHub never started one. A run that never started cannot say so itself, so the next night's run does, and still reports the suite. A `gh run list` that fails or gives a time that does not parse is the same issue (a skipped night cannot be ruled out), and the suite is still reported. A part that gave no result (a failed `npm ci` or browser install, a lost machine) is this issue too, or, when another part has a check that failed twice, a line of the red one. A step before the report that fails files it from the workflow.

It runs nightly on GitHub Actions (`.github/workflows/watch.yml`, 06:17 UTC, though GitHub often starts it hours late), a part 60 minutes at most. By hand it is `gh workflow run watch.yml --ref dev`, with
`-f ref=<full sha>` to test that commit in place of the newest on `dev`; it files issues as a night does,
and each issue names the commit and the run. The recording never goes in the repo, an artifact or the Actions cache.

GitHub turns off a public repository's scheduled workflows after 60 days with no repository activity. To turn it
back on, open the Actions tab, pick "Watch SudokuPad" and press "Enable workflow" (or run
`gh workflow enable watch.yml`).

## The timing script (#1156)

`node live/time.mjs` (`live/time.mjs`) times the five steps Chris ruled on (2026-11-23), six metrics since the pen line is timed
on two boards, on the recorded SudokuPad. Each is timed from the user's action to the result showing, and the JSON `{
"<metric>": <seconds> }` goes to stdout (progress to stderr). It is a measurement tool, not a check: `live/**/*.live.mjs` skips
it, and `npm test` runs only its pure parts (`live/time.test.mjs`). Each metric is the median of 5 runs (`TIME_RUNS=<k>`), each
run on a page of its own with the seven scripts that run at `document-idle` (all but Dark Page and Puzzle History) injected as Tampermonkey does. The
result is read once per animation frame, so a time is good to about 16 ms: a baseline of 0.008 s or 0.036 s is mostly the round
trip from the browser to the script, and a change in it is a change in kind only when it is several frames.

| Metric | From | To |
| --- | --- | --- |
| `startup` | the click on Start Puzzle | all seven scripts ready (`ready` in `live/scripts.mjs`) |
| `pen-line-empty-board` | a diagonal drag with the pen on an empty board | the line is in the cells |
| `pen-line-full-board` | the same drag on attack 78's board: 200 notes and a line along every row and column | the line is in the cells |
| `undo-full-board` | a click on Undo on that board | the line is gone |
| `note-move-200-notes` | a drag of one note by a cell, among the 200 | the note is drawn somewhere else |
| `auto-color-cells-digit` | the key 5 in an empty cell | the cell shows a color (Auto Color Cells' On mode, saved before the page loads) |

Attack 78's board and its drags are `live/crowded-board.mjs`'s, which that attack uses too, so the two measure one board. The
drag's own time (the mouse's 8 steps) is in the two pen lines and the note move: they are what a player does. It leaves out the
handler timer the ruling also names: a handler's time is not the time to the result.

`perf-baseline.json` at the repo root holds the script (`node live/time.mjs`) and each metric's baseline seconds, in the format
the `performance` audit reads (`{"script": ..., "metrics": {name: seconds}}`; caneff/agent-skills#2012). The audit runs the
script and reports a metric over 1.25 times its baseline. The baseline was measured on the box a worker runs on, so a GitHub
runner's numbers read against it differ for that reason alone. A baseline is moved by hand, in the PR that changes what a step
does: run `node live/time.mjs` and copy the result in. `live/time.test.mjs` fails when the file and the script's `METRICS`
disagree.

No workflow runs it (the nightly's timing step was deleted, #2119: its 9x9 board could not show a large board's slowness, and nobody
compared its figures); the `performance` audit runs it. It is no gate and files no issue, and a run that fails (a page error, a board
that is not full) exits 1. The PR seam never runs it: it needs a live page and a quiet box.

This script times an ordinary board, headless. How fast a very large puzzle is comes from `live/large-puzzle-timing/run.mjs`, a visible Chrome on Windows: `docs/agents/large-puzzle-timing.md`.

## The Tampermonkey test

`npm run test:tampermonkey` (`live/tampermonkey/install.tampermonkey.mjs`) installs every published script (`publishedScriptFiles()` of
`script-registry.js`, so the Logic Masters scripts and Penpa+ Redirect too) into a real Tampermonkey in Playwright's Chromium,
the way a user does: open the script's URL, click Install. Each script's copy on main goes in first, from
`raw.githubusercontent.com`, then the checkout's copy, served from `127.0.0.1`, over it. Tampermonkey must offer the second as an
update and its dashboard must list each script once, at the checkout's `@version`, which is what a changed `@name` or `@namespace`
breaks. Then each SudokuPad script must start on the puzzle page, served from the recording, and its representative action from
`live/scripts.mjs` must work. The served copy
marks the page when it runs, so a script Tampermonkey never ran fails after 10 s saying so, apart from one that ran and did not
start (#1641). The scripts for other sites only install and update (#1079): no check requests logic-masters.de or Penpa+, so they
never start. The recipe and its caveats are `docs/research/tooling/tampermonkey-in-playwright.md`.

- The Megapack (`puzzle-megapack.user.js`) is installed apart from the separate scripts, in
  `live/tampermonkey/megapack.tampermonkey.mjs`: it installs, updates over an earlier copy, and each part works under its
  header; a second Tampermonkey there holds an older separate copy of each SudokuPad script and finds its settings entry.
- A file at `raw.githubusercontent.com` that answers 429 or 5xx, or whose connection drops, is asked for again after 1, 2, 4, 8 and 16 s
  (`fetch-retry.mjs`, #2189); past that the first test fails naming the outage and the host, and the tests that need GitHub or an
  installed script are skipped as "not run". A script that really does not install still fails.
- Tampermonkey is closed-source freeware: its CRX is fetched at run time from Google's update endpoint into
  `tampermonkey/` beside the recording, again once it is a day old, and never committed.
- It needs `tampermonkey.net`, `raw.githubusercontent.com` and Google's CRX endpoint (`clients2.google.com`), or
  `addons.mozilla.org` in Firefox, so it stays out of `npm test` and `npm run test:live`.
- `LIVE_BROWSER=firefox npm run test:tampermonkey` runs it in Playwright's Firefox (#1793). Tampermonkey is the signed xpi from
  addons.mozilla.org, fetched into the same folder and again once it is a day old, in a fresh profile. Playwright cannot reach a
  `moz-extension://` page, so the install page is clicked and the dashboard read over Firefox's remote debugging protocol
  (`live/tampermonkey/rdp.mjs`, `docs/adr/0014-firefox-tampermonkey-is-driven-over-remote-debugging.md`), as is the dashboard's
  "Check for updates".
- It runs when a change touches a `// ==UserScript==` header line other than `@version` or adds a script (`AGENTS.md` § End-to-end seam),
  and every night in the daily watch, beside the live files, so a new Tampermonkey shows up within a day. Chromium changes
  only when `package-lock.json`'s Playwright does. A red nightly run files one `bug` issue, and none while it is open.
- A script that answers 404 on `raw.githubusercontent.com` is looked up with git on `origin/main`. The watch checks out one
  commit, so its step fetches `origin/main` first (#1624).
- In a Tampermonkey of its own, it follows Auto Color Cells' move (#1620): the last copy main served from `color-by-digit.user.js`,
  fetched at its commit, installs; two clicks on the dashboard's "Check for updates" take it to the handover and then to
  the checkout's `auto-color-cells.user.js`, in the same row, under the new `@name`. Each copy is served from `127.0.0.1` with its
  raw GitHub addresses pointed there, so the updates fetch the checkout's files; `test/auto-color-cells-handover.test.js` holds the
  handover's real addresses.
- It does not cover the Chrome Web Store install, the browser's own prompts or Tampermonkey's scheduled update check.
