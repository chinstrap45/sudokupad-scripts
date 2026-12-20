# Code-quality audit re-review (2026-12-20, Gemini)

Author: Gemini (Antigravity CLI). First tracked `docs/research/` note in this re-review loop (no `Answers:` line because Claude's
verdicts note sits in `.scratch/thermo-nuclear-code-quality-review-20261220-150814/claude-review-verdicts.md`).

Target: `chinstrap45/sudokupad-scripts`, branch `dev`, audited commit `67f1d571f75859344715401447eacca6b6a0d282`. Current `dev`
HEAD is one commit ahead at `5b43529dbb39e3bfdaf0457d2986c8effe3eb7ce` (`Progress Backup: Logic Masters difficulty in the puzzle
list (#1845)`), which edits `src/progress-backup/*` and widens Finding 3.1; all other audited files match `67f1d571`
byte-for-byte. Inputs reviewed: `.scratch/thermo-nuclear-code-quality-review-20261220-150814/claude-review-prompt.md`,
`report.html`, and `claude-review-verdicts.md`.

Method: read-only source check against `AGENTS.md`, `CODING_STANDARDS.md`, `GLOSSARY.md`, `.audit-ignore.md`, ADRs 0006, 0008,
0009, 0010, 0012, 0013, and 0015, plus 7 Node pure-function probes in
`.scratch/thermo-nuclear-code-quality-review-20261220-150814/agy/verify-all.mjs` (all passed against `5b43529d`). No live tests,
fuzz runs, browsers, or network requests (`sudokupad.app`, `logic-masters.de`) ran. Claims not run are marked `by reading only`
or `unverified`.

## Bottom line

Claude's review gets the three proved bugs right (Findings 2, 6.1c, 7.2 — all independently re-derived below), disproves Finding
8's silent-break claim (0/88 adjacent `KINDS` swaps pass `npm test`), and confirms Finding 1's hang is unreachable today. However,
Claude is wrong on four rejections (`5.5`, `6.1f`, `7.3a cellUnder`, `13.2b`), downgrades Finding 4 too far, proposes flawed fixes
on five items (`3.2a`, `3.3`, `10.1`, `10.2`, `12.2`), undercounts bare `context.close()` by 12× (309 vs `~25`), and produces a
12-ticket plan with multi-script `lib/` version-bump collisions and double-listed work. Both the audit and Claude missed 6 real
issues in the cited files, including a `keyup` premature undo-mark flush in Text Anywhere and an uncaught `mutated.close()` abort
in `fuzz-score`.

## A. Factual claims

1. **AGREE — Headline metrics.** Independently verified via Probe 7 and reading: `src/text-anywhere/state.js` has 23 fields (9 in
   2 modules, 0 in 1), `parts.*` forms a 10-module cycle, all 6 stranded comments exist (`saved-looks.js:93-100`,
   `geometry.js:11, 209-210`, `markdown.js:186`, `drag.js:96`, `constants.js:138`), `src/text-anywhere/text-anywhere.js:66`
   re-exports 148 names, and 3 fuzz plants match built text (`live/fuzz/plants.mjs:58, 67, 76`).
2. **AGREE — Finding 1 (`chipInk` hang unreachable today).** Verified via Probe 1 against `src/auto-color-cells/chips.js:57, 101,
   107`: `chipInk` is private, its sole caller `renderChips` passes `opacity = CELL_COLOR_OPACITY = 0.6` when tinted or `#fff` at
   `opacity = 1` when untinted (where `'on'` blue reads `4.95:1` and `'off'` `#888` reads `3.54:1`). Any `style` outside
   `CHIP_LOOKS` (`'on'`/`'off'`) throws `TypeError` at line 101 before calling `chipInk` (prototype keys yield `inkOn = undefined`
   -> `parseColor` returns `null`). A fill like `rgba(0,0,0,0.01)` parses darker than rendered (`[0,0,0]`), but `clamp255` bounds
   the darkest parsed color to `[0,0,0]`, giving `minGround = [102, 102, 102]`, against which `[10, 10, 10]` reads `3.4481:1 >= 3`.
   Exact stall threshold on black is `opacity >= 0.635863`. (Missed migration costs are in C6.)
3. **AGREE — Finding 2 (Text Anywhere settings rollback `TypeError`).** Independently re-derived via Probe 2 in both directions
   (`src/text-anywhere/saved-looks.js:56-65`, `lib/sudokupad.js:414`, `src/text-anywhere/panel.js:92`): `sizeShown`/`opacityShown`
   (indices 2–3 in `LOOKS`) precede `outline`/`boxColor`/`frame`/`noteFont` (4–7), and `runInDialog` rethrows
   `QuotaExceededError`. Direction `true -> false` + later throw restores storage, sets `state.look.sizeShown = true`, and throws
   `TypeError: Cannot set properties of null (setting 'value')` at `panel.js:92`, skipping `showColors`, `refreshPickers`, and
   `showBoxes`. Reverse `false -> true` (uses `removeData`, which succeeds at 0 bytes free) + later throw rolls back without
   throwing and leaves a phantom slider in the DOM while `state.look.sizeShown === false`.
4. **DISAGREE — Finding 3.1 (`JSON.parse(copy.text)` reachability on `dev` HEAD `5b43529d`).** On `67f1d571`, `JSON.parse` ran
   only when `record?.link` was nullish. On current `dev` (`5b43529d`), `src/progress-backup/puzzle-list.js:27-33` runs
   `const { shortid } = JSON.parse(copy.text)` unconditionally for every row to look up Logic Masters difficulty, widening the
   blast radius of corrupt GM storage; line 33 still uses `shortid ?? puzzleId` (while line 28 guards `shortid && saved(shortid)`),
   so `shortid: ""` still resolves to `https://sudokupad.app/` (by reading). Correction: base the 3.1 fix on `5b43529d` and guard
   line 27 unconditionally.
5. **DISAGREE — Finding 4 (`controlLoads` cannot abort `fuzz-score` because "Each context has its own renderer").** By reading
   `live/fuzz/mutants-stats.mjs:85-115`, `live/fuzz/mutants-run.mjs:61-65`, `live/fuzz/fuzz.mjs:572-578`, and
   `.github/workflows/fuzz-score.yml:27-92`: all contexts of `held.browser` share one Chromium browser process (CDP/IPC, GPU,
   network) and one 2-vCPU GitHub Actions runner. When `openPage({ plant })` or `mutated.close()` times out (`87`, `103`), the
   stuck mutant context stays alive during `controlLoads` (`111`). If the mutant OOMs/crashes the browser or saturates CDP,
   `controlLoads` throws `harness failure`, exiting non-zero and triggering `Fuzz score did not run` (`fuzz-score.yml:88`). One
   surviving timeout in run `50649527937` (unverified here; no network access) does not prove immunity, and `mutated.close()`
   itself rejects uncaught on a crashed browser (see C2). Correction: treat this as a real job-abort hazard.
6. **AGREE — Finding 5.1/5.2/5.4 (UI Tweaks halo rebuilds & 11× `drawSample` — perf only on `67f1d571`).** Confirmed by reading
   `src/ui-tweaks/page.js:110-131`, `src/ui-tweaks/halo.js:18-45, 240-294`, `src/ui-tweaks/board-css.js:34-43`, and
   `lib/basics.js:38-46`. Crucial caveat: `watchHaloCopies(true)` runs before `writeBoardStyle()` (`page.js:120-121, 128-129`),
   freezing SudokuPad's white stroke inline onto `.ui-tweaks-halo-top` (`halo.js:24`); only Bug 5.1's immediate `<head>`-mutation
   re-clone hid that visible fault before paint (by reading).
7. **DISAGREE — Finding 5.5 (`scrollsUnder` at `src/ui-tweaks/page.js:299-301` is "not a bug").** Passing `overBoard` (`null`
   whenever wheeling over `.controls-tool`) as `scrollsUnder`'s `boundary` walks past `<html>` to `null` instead of stopping at
   `.controls-tool` (by reading). Claude's claim that recorded SudokuPad has `html { overflow: hidden }` and no scrolling ancestor
   of `.controls-tool` is unverified here (HAR not inspected), and any future SudokuPad CSS change or user style breaks
   wheel-over-toolbar switching. Correction: classify as a real code bug and fix directly with
   `const over = overBoard ?? target.closest?.(TOOL_BAR); if (!over || scrollsUnder(event.target, over)) return`.
8. **AGREE — Finding 6.1c (Text Anywhere double undo mark).** Independently re-derived via Probe 3 using real `createMarkTimeline`,
   `diffItems`, and `noteHold`: Mark A = `N1 -> N2` (drag), Mark B = `N0 -> N2` (held `+` release). Undo 1 pops B (`N2 -> N0`,
   undoing size and move together); Undo 2 pops A (`N2` absent in `[N0]` -> dead undo step); Redo 1 pushes A (dead redo step);
   Redo 2 pushes B (`N0 -> N2`).
9. **DISAGREE — Finding 6.1f (`Ctrl` mid-resize is "not a bug. Designed").** By reading `src/text-anywhere/gestures.js:45-57`,
   `src/text-anywhere/resize.js:42-84`, `src/text-anywhere/runtime.js:160-171`, and
   `live/text-anywhere/text-anywhere-held-keys.live.mjs:70-89`: saving a resize when `Ctrl` temporarily switches tools is
   intentional and pinned by lines 78–84 of that live test. However, `endGesture(true)` (`gestures.js:56`) skips `state.resizing`
   entirely (unlike `endDrag()` on line 55) while `handleToolExit()` clears `state.selected = []` (`runtime.js:168`), leaving
   `state.resizing` non-null and the resize cursor stuck on `document.documentElement`. It finishes only by accident on the next
   `mousemove` when `resizeMove` sees `resizedIndex() === null` and calls `loseResize()` (`resize.js:66-68`, documented to cancel),
   which skips `cancelResize()` only because `resizedIndex() === null` and falls into `endResize()`. Correction: change
   `gestures.js:56` to `if (state.resizing) kept ? parts.resize.endResize() : parts.resize.loseResize()`.
10. **AGREE — Finding 7.2 (`migrateSides` / `upgradeSaved` data loss in both directions).** Independently proved across 4 cases
    via Probe 4 using real `upgradeSaved`, `readSettings`, and `createGuard` (`src/adjustable-grid-labels/saved.js:128`,
    `lib/settings-table.js:79`): Dir 1a (4-sides only, full load 1 -> loads 2), Dir 1b (4-sides + other keys, deleting
    `OLD_SIDE_KEYS` frees room for `LOOK_KEY` -> permanently 2), Dir 2 (2-sides, `bold` fails -> load 2 writes
    `EARLIER_LOOK.sides = 4`), and Dir 2b (2-sides, only `LOOK_KEY` fails -> load 2 still writes 4). Confirms `OLD_SIDE_KEYS`
    must stay until both `SIDES_KEY` (when `chosen !== fallback`) and `LOOK_KEY` read back (`report.html`'s snippet still fails
    Dir 2 and Dir 2b; Claude's fix description handles all four).
11. **DISAGREE — Finding 7.3a (`cellUnder` null CTM "not real — every caller checks `svg.contains(target)` first").** False by
    reading `src/adjustable-grid-labels/page.js:211-212, 310-313, 380-398` and `src/adjustable-grid-labels/board.js:30-31`:
    `cellUnder` has three callers, not one — `onMove` (`page.js:381`, window-capture `pointermove`) and `onPickPress`
    (`page.js:393`, window-capture `pointerdown`) do NOT check `svg.contains(target)`. `svg.getScreenCTM()` returns `null` when
    `#svgrenderer` is unrendered/`display: none` (`board.js:30` already guards it), throwing `TypeError` inside `pick.bind` and
    turning off `pick`. Correction: add `const ctm = svg.getScreenCTM(); if (!ctm) return null` at `page.js:311`.
12. **AGREE — Finding 8 (reordering `KINDS` in `live/fuzz/actions.mjs` turns `npm test` red).** Verified via Probe 5 across all
    88 adjacent swaps of the 89 `KINDS` against `live/fuzz/actions.test.mjs:1446-1454` (seed 936 plain `8936ce43...`, busyStart
    `7cff4c3c...`, shrink path `0:0:1:0:0:1:1:1:1:1:3:4`): **0 / 88** swaps pass silently (88 of 89 kinds are drawn in seed 936
    alone; Claude's swap digests `ebf29453...` and `521f9daf...` reproduced identically).
13. **DISAGREE — Finding 8 (`.audit-ignore.md` already covers `actions.mjs`).** False by reading `.audit-ignore.md`: `"split the
    fuzz env"` covers `envFor` in `live/fuzz/fuzz.mjs` and `live/fuzz/fake-target.mjs` (339 lines), and `"CRAP hotspots in the
    test harness itself"` rejects adding unit tests for harness files (whereas `actions.mjs` already has a 1,481-line unit test
    suite `live/fuzz/actions.test.mjs`). Correction: justify rejecting the 4-file split via the 0/88 swap digest check in a new
    scoped `.audit-ignore.md` entry, without claiming prior coverage.
14. **DISAGREE — Finding 9.3b ("mostly not real: the listeners only reach guarded code") and 9.3c ("negligible: ~0.1 ms per
    mutation batch").** By reading `src/pen-tool-extras/pen-panel.js:119-122, 149-162, 167-170` and
    `src/pen-tool-extras/effects.js:53-59`: `input` (`119-122`) calls `saveSlider` -> `onSave` (`saveSettings`) ->
    `adoptOpacity()` + `applyStyle()` outside `steps.penPanel.run`; `mousedown`/`touchstart`/`click` (`149-162`) call
    `event.target.closest(...)` unguarded (throws on non-Element targets such as `document` on `window` `touchstart`). For 9.3c,
    when `steps.penPanel.off === true`, `watchControls`'s non-disconnecting `document.body` `{ childList: true, subtree: true }`
    observer fires on every DOM mutation forever and calls the fallback `removePanelParts()` (two `document.querySelectorAll`
    calls) on every mutation; while on, every board mutation runs `savedData.getData(LINE_MODE_KEY)` (`localStorage.getItem` +
    `JSON.parse`). Correction: wrap the four listeners in `steps.penPanel.bind`, disconnect `watchControls` on skip, and cache
    `lineMode`.
15. **DISAGREE — Finding 11.1 (`BROWSER` vs launched name "not real in practice") and Open Decision 2 ("~25 bare `context.close()`
    calls in live test files").** By reading `live/look.mjs:110-112, 128`, `live/session.mjs:175-179`, `live/page.mjs:153, 224`,
    `live/tampermonkey/tampermonkey.mjs:195`, and running `rg -o 'context\.close\(' live/`: (1) `live/look.mjs:110` hardcodes
    `chromium.launch()` and calls `openWith(...)` (`112`), so `LIVE_BROWSER=firefox` passes `BROWSER = 'firefox'` to
    `contextOptionsFor` for Chromium; (2) `live/tampermonkey/tampermonkey.mjs:195` (`launchFirefox`'s `context?.close()`) and
    `live/look.mjs:128` (`browser.close()` without `closeRouted(context)`) were missed from the shared-helper list; (3) actual
    bare `context.close(` count in `live/` is **309 occurrences across 135 files** (45 in `auto-rules-resizer.live.mjs` alone),
    12× higher than `~25`. Correction: derive the name via `browser.browserType().name()` in `openWith`, include `look.mjs` and
    `tampermonkey.mjs:195`, and record the real 309/135 count.
16. **DISAGREE — Finding 11.3 (recording markers "written under the lock, re-read inside it").** By reading
    `live/cache.mjs:425-451`: `ensureRecording` calls `mode()` -> `markedBy()` at line 429 **outside** `withLock` on the fast
    path. (A truncated read outside the lock can only return `false`, safely falling into `withLock` where `mode()` re-reads under
    the lock, and a 5-byte PID write on Linux is one `write(2)` syscall, so rejecting the defect still holds — only the factual
    claim is wrong.) Correction: fix the rationale, or spend 2 lines using `writeAtomic` on lines 438 and 450 as a rider.
17. **DISAGREE — Finding 13.2b (Auto Rules Resizer re-entrant `pointerdown` "not real: a second mouse button fires `pointermove`,
    not `pointerdown`").** By reading `src/auto-rules-resizer/pointer-drag.js:1, 33-69`, `lib/pointer-session.js:10-22`,
    `lib/press-end.js:4`, and `src/auto-rules-resizer/session.js:123-132`: `PRESS_END_EVENTS` is only `['pointerup',
    'pointercancel']` (no `'blur'`), `watchCornerDrag` never calls `setPointerCapture`, and `move` (`pointer-drag.js:53-63`) never
    checks `m.buttons === 0` (unlike `src/auto-color-cells/editor.js:166`, `src/text-anywhere/runtime.js:124`, and
    `src/text-anywhere/resize.js:45`). Releasing outside the viewport over browser chrome or Alt-Tabbing leaves the drag stuck
    active forever; pressing the corner again fires a real re-entrant `pointerdown` that stacks duplicate `window` listeners,
    doubles `onMove`, and overwrites `pressed` (`session.js:127`). (A desktop laptop with mouse + stylus/touchscreen can also
    fire a second `pointerdown` with a distinct `pointerId`.) Correction: fix both stuck drag and re-entrancy (~4 lines).
18. **AGREE — Remaining verified factual claims.** Confirmed by reading the cited files: Findings 6.1a–b, 6.1d–e, 6.2–6.4, 7.1,
    7.3b, 9.1–9.2, 9.3a, 10.1–10.3, 11.1 `openWith` leak, 11.2, 11.3 `ready ??=` and stale lock, 12.1–12.3, 13.1, 13.2a, 13.2c,
    13.3, and 14 (marking 10.1 `/Anmelden/login.php` and `listen.php` redirect behavior and 11.2's 7–12 ms HAR timing as
    `unverified`).

## B. Decisions

1. **AGREE — Headline (★).** Take the narrow active-gesture spec (`drag | erase | resize`) after the bug tickets; keep the full
   30→19 collapse deferred until that spec weighs test, fuzz-plant (`live/fuzz/plants.mjs:58, 67, 76`), and live-suite costs.
2. **AGREE — Finding 1 (`chipInk`).** Downgrade to Worth it and replace with `shadeToContrast` (`lib/oklab.js`), accounting for
   `test/auto-color-cells.test.js:1608-1609`, the 4 shifted preload colors (site-picture retake required per `AGENTS.md`), and
   `auto-color-cells.user.js` newly bundling `lib/oklab.js`.
3. **AGREE — Finding 2 (Text Anywhere rollback).** Take as proposed (`parts.panel.showSliderRows()` before `showPanelValues()` in
   `src/text-anywhere/dialog.js:24`).
4. **DISAGREE — Finding 3 (Progress Backup 3.1–3.3).** Agree to take 3.1–3.3 (and agree on 3.2b's `puzzleSavedKeys` +
   `NOTES_INDEX_KEY` `pagehide` scope), but reject two flawed proposed fixes and adjust 3.1 for `5b43529d`:
   - `3.1`: Guard `JSON.parse(copy.text)` unconditionally at `src/progress-backup/puzzle-list.js:27` and change `shortid ??
     puzzleId` (`33`) to `shortid || puzzleId`.
   - `3.2a`: Wiring reload only to the Close button (`src/progress-backup/dialog.js:79-83`) misses Escape and clicking
     `.dialog-overlay`, leaving SudokuPad's stale board in memory while `held` suppresses backups and `pagehide`
     (`backups.js:85`) later overwrites new moves with the restored copy. Alternative: use `watchDialogClosed`
     (`lib/settings-dialog.js:579`) so any close reloads (or add an explicit Reload action and clear `held` if not reloading).
   - `3.3`: Resetting `solved` in `opened()` (`src/progress-backup/record.js:12-15`) whenever stored `link !== location.href`
     wipes `solved: true` on normal solved puzzles reopened via a different URL form (short link vs full URL or query params).
     Alternative: scope the link-change reset strictly to id-less puzzles (`!app.puzzle.puzzleId`).
5. **DISAGREE — Finding 4 (`mutantLoadProblem`).** Do not downgrade to low priority; keep **Strong**. Alternative: add
   `onTimeout` (`() => held.restart()`) awaited before `controlLoads` (`live/fuzz/mutants-stats.mjs:110-112`), wrap
   `mutated.close()` (`103`) in `try/catch` with a ~10 s `closeLimitMs`, and restart `held.browser` before `controlLoads` at lines
   90 and 106 when `openPage` or `close` failed on a dead browser.
6. **DISAGREE — Finding 5 (UI Tweaks halo 5.1–5.5).** Agree with perf-only downgrade on 5.1/5.2/5.4 and optional 5.3, but:
   - Do not reject `5.5`: fix `src/ui-tweaks/page.js:299-301` directly with `const over = overBoard ?? target.closest?.(TOOL_BAR);
     if (!over || scrollsUnder(event.target, over)) return`.
   - Ship `5.1` and `5.2` together: fixing 5.1 without 5.2 exposes 5.2's stale white stroke on `.ui-tweaks-halo-top`
     (`page.js:120-121, 128-129`, `halo.js:24`).
   - Make the `STYLE_ID` no-op check mandatory for 5.1 (otherwise rewriting unchanged `STYLE_ID` still rebuilds on Halo drags),
     keep it local to UI Tweaks in Wave 1 (do not edit `lib/basics.js` here; see B24), and either update `test/ui-tweaks.test.js`
     or keep `buildCss` as the combined helper while `page.js` writes two tags.
7. **DISAGREE — Finding 6 (Text Anywhere 6.1–6.4).** Agree on 6.1a–e, 6.2, 6.3, and 6.4, but do not reject `6.1f` or add it to
   `.audit-ignore.md`. Alternative: change `src/text-anywhere/gestures.js:56` to
   `if (state.resizing) kept ? parts.resize.endResize() : parts.resize.loseResize()`, keeping
   `live/text-anywhere/text-anywhere-held-keys.live.mjs:78-84` green while ending the resize cleanly on `Ctrl` without a dangling
   cursor or accidental `loseResize()` save.
8. **DISAGREE — Finding 7 (Adjustable Grid Labels 7.1–7.3).** Agree on 7.1 (spec lane), 7.2 (top priority — Claude's requirement
   that both `SIDES_KEY` when `chosen !== fallback` and `LOOK_KEY` read back before deleting `OLD_SIDE_KEYS` beats `report.html`),
   `board.js:35`, menu preview `closed` hook, and `darkPage()` per click. Do not reject `7.3a cellUnder` or add it to
   `.audit-ignore.md`. Alternative: guard `svg.getScreenCTM()` in `src/adjustable-grid-labels/page.js:311` alongside 7.2 and
   `board.js:35`.
9. **DISAGREE — Finding 8 (split `live/fuzz/actions.mjs`).** Agree to reject the 4-file split + `KIND_ORDER` manifest (0/88
   adjacent swaps stay green), but apply a second pass to the underlying cost (`actions.mjs` is 1,345 lines / ~58 KB, had 15
   commits `#1214`–`#1831`, repeats action shells at lines `476`/`828`, `1122`/`1133`, `1162`/`1173`, and lacks any comment naming
   the digest pin). Alternative: add a 1-line order-pin comment above `buildKinds()` citing `live/fuzz/actions.test.mjs:1446`,
   record a scoped `.audit-ignore.md` entry for the 4-file split citing the 0/88 swap check (not `"split the fuzz env"` or `"CRAP
   hotspots"`), and extract small in-file helpers (`colorEditKind`, `defaultsKind`) opportunistically without reordering `KINDS`.
10. **DISAGREE — Finding 9 (Pen Tool Extras 9.1–9.3).** Agree on 9.2 and 9.3a, but do not dismiss 9.3b, downplay 9.3c, or send
    9.1 to the spec lane. Alternative: bundle 9.2 + 9.3a/b/c in one Pen Tool Extras ticket (wrap the four panel listeners at
    `src/pen-tool-extras/pen-panel.js:119, 149-162` in `steps.penPanel.bind`, disconnect `watchControls` on skip, cache
    `lineMode`); reclassify optional `9.1` (80 refs across 12 files + `test/src-structure.test.js:121-124`, zero design choices
    because `createRuntime` already exists) as a single mechanical direct ticket.
11. **DISAGREE — Finding 10 (Logic Masters 10.1–10.3).** Agree to take 10.1–10.3 (native `<dialog>`, drop `skip`, guarded
    `openedPuzzle`, Puzzle Preview IDB), but reject three proposed fixes in 10.1 and 10.2:
    - `10.1`: Checking `new URL(response.url).pathname !== wanted` inside `src/logic-masters-list-tools/requests.js:16-20` risks
      breaking logged-in `Ignore` / `Unobserve all solveds` if `listen.php` redirects on success (unverified;
      `docs/research/logic-masters-list-tools/observation-list-page.md:91` notes links were never followed). Alternative: check
      for `/Anmelden/` or verify `listen.php`'s real response with one manual check per `docs/agents/logic-masters.md` first.
    - `10.2 close()`: Blocking `close()` whenever `failure.textContent` is non-empty traps the user in the Manage dialog after
      any failed Add (and clicking `Done` blurs the rename input on `mousedown` before `click` calls `close()`). Alternative:
      gate `close()` only on a one-shot `renameFailed` flag set during that blur/close transition and cleared on next input or
      next close press.
    - `10.2 running`: Keeping `running` lets outside `main` (`controls.js:296-298`) and `search` (`371`) buttons freeze menu
      rebuilds for up to 20 s. Alternative: drop `running` and check `Boolean(menu.querySelector('.lm-list-tools-random:disabled'))`
      in `addSlot`/`caret`.
12. **DISAGREE — Finding 11 (live harness 11.1–11.3).** Agree on `openWith` leak, `ready ??=`, HAR memo rider, and stale-lock
    rename, but do not dismiss `BROWSER` vs launched name or omit `look.mjs` and `tampermonkey.mjs:195`. Alternative: derive
    browser name via `browser.browserType().name()` in `openWith` (`live/session.mjs:175-179`), switch `live/look.mjs:128` and
    `live/tampermonkey/tampermonkey.mjs:195` to `closeRouted` along with the other shared helpers, and optionally use
    `writeAtomic` on run markers (`live/cache.mjs:438, 450`).
13. **DISAGREE — Finding 12 (Auto Color Cells 12.1–12.3).** Agree to take 12.1–12.3, but Claude's 12.2 fix is incomplete because
    `redrawKeepingFocus` (`lib/settings-dialog.js:567`) does not filter `!el.disabled`: deleting profile 0 of 2 (leaving a
    disabled Delete button) or Move at top/bottom calls `.focus()` on a disabled control and still drops focus to `document.body`
    (`src/auto-color-cells/editor.js:314` explicitly queries `:enabled` for this reason). Alternative: filter `!el.disabled` in
    `lib/settings-dialog.js:567` in a serialized Wave 3 `lib/` ticket, then adopt `redrawKeepingFocus` in `editor.js:94`.
14. **DISAGREE — Finding 13 (Auto Rules Resizer 13.1–13.3).** Agree on 13.1, 13.2a, 13.2c, and 13.3, but do not reject 13.2b or
    add it to `.audit-ignore.md`. Alternative: fix both the stuck-drag bug and re-entrant `pointerdown` in
    `src/auto-rules-resizer/pointer-drag.js:33-69` (active-drag guard, `!(m.buttons & PRIMARY_HELD)` check in `move` ->
    `finish(false)`, and `win.addEventListener('blur', ...)`).
15. **AGREE — Finding 14 (`lib/` duplicates).** Take all six duplicates in a serialized `lib/` barrier pass after single-script
    tickets, updating `test/cross-script-names.test.js:55-63` and checking `darkPageColor` in
    `live/adjustable-grid-labels/adjustable-grid-labels-button.live.mjs:221`.
16. **DISAGREE — Plan (Claude's 12-ticket grouping and order).** Seven defects cause multi-script `lib/` version-bump collisions
    (`Probe 6`: `lib/basics.js` rebuilds 8 scripts, `lib/settings-dialog.js` 8, `lib/store.js` 5, `lib/arrow-menu.js` 2,
    `lib/page-style-watch.js` 2–3, `lib/panel.js` 2), break `docs/agents/dispatch.md`'s 2-PR-per-script cap, and double-list work:
    (1) Ticket 5 + Open Decision 5 (`lib/basics.js`) bumps 8 of 10 scripts mid-queue;
    (2) Ticket 6 ("Guard gaps") bundles 3 unrelated scripts (`pen-tool-extras`, `auto-color-cells`, `adjustable-grid-labels`);
    (3) Ticket 12 mashes Pen Tool Extras + 7-script `lib/` sweep + site-screenshot `chipInk` and double-lists `MIN_TARGET_PX`
    with Ticket 9;
    (4) Tickets 2 & 3 overlap on `src/text-anywhere/` (`note-list.js`, `state.js`) and double-list `nudged` and
    `cancelInput`/`returnTool`;
    (5) Ticket 8 (`lib/arrow-menu.js`) silently bumps `auto-color-cells.user.js`, colliding with Tickets 6/7;
    (6) Ticket 10 couples two independent Logic Masters scripts (blocking Puzzle Preview's clean IDB fix behind List Tools'
    `<dialog>` and `listen.php` check);
    (7) Spec lane mis-sizes Pen Tool Extras `9.1`.
    Alternative: use the revised 15-ticket, 3-wave conflict-free plan below.
17. **DISAGREE — Spec lane selection.** Agree on Text Anywhere narrow active-gesture headline and Adjustable Grid Labels
    `page.js` split (`7.1`), but remove Pen Tool Extras `9.1` (zero design choices; optional direct ticket).
18. **DISAGREE — Proposed `.audit-ignore.md` list.** Remove `6.1f`, `7.3a cellUnder`, and `13.2b` (all three are real bugs to
    fix). Keep only 2–3 entries: Finding 8 (4-file split of `live/fuzz/actions.mjs` citing the 0/88 swap digest check), Finding
    11.3 (`ready ??=` caching recording rejections), and optionally 11.2 if HAR memoisation is skipped.
19. **AGREE — Open Decision 1 (Logic Masters Manage `<dialog>`).** Take native `<dialog>` with `showModal()`, paired with the
    one-shot `renameFailed` close guard (not `failure.textContent`).
20. **AGREE — Open Decision 2 (bare `context.close()` in live test files).** Keep "shared helpers only" — strongly reinforced by
    the actual count of **309 occurrences across 135 files** (not `~25`), adding `live/look.mjs:128` and
    `live/tampermonkey/tampermonkey.mjs:195` to the shared helpers.
21. **AGREE — Open Decision 3 (Auto Color Cells `sameGroups` guard).** Share the `sameGroups` guard and stop repainting
    identical-group profile switches.
22. **AGREE — Open Decision 4 (amend restart-bookkeeping `.audit-ignore.md` entry).** Amend it to exclude `restart-undo.js` (the
    test fake exists and `onRestartUndo` has zero production callers).
23. **DISAGREE — Open Decision 5 (`writeStyle` no-op in `lib/basics.js` vs local).** Putting the no-op in `lib/basics.js` inside
    UI Tweaks rebuilds 8 of 10 scripts mid-queue and collides with almost every other ticket. Alternative: keep the no-op check
    local in Wave 1 UI Tweaks (T4), then promote `writeStyle` no-op into `lib/basics.js` during the Wave 3 `lib/` barrier (T15).
24. **AGREE — Open Decision 6 (Text Anywhere narrow active-gesture spec vs 30→19 collapse).** Take the narrow active-gesture
    spec first.

### Revised conflict-free execution order (alternative for B16)

**Wave 1 — parallel, zero overlapping `*.user.js` (`docs/agents/dispatch.md` cap: 6 workers, <= 2 per script):**
- **T1 (Adjustable Grid Labels):** `7.2` atomic `migrateSides`/`upgradeSaved` (test per direction + `LOOK_KEY` failure) +
  `7.3a` null CTM guards in both `board.js:35` and `page.js:311` (`cellUnder`).
- **T2 (Text Anywhere — bugs):** `6.1a–d`, `6.1f` (`endResize` in `endGesture(true)`), `6.2` (`pressIsClaimed`), `2` (rollback
  `showSliderRows`), `note-list.js` `returnTool`/delete `nudged`, new `key-holds.js:84` `releaseKey` guard (local check until
  Wave 3 `lib/panel.js`), and `page.js:46` CTM guard, with live tests.
- **T3 (Progress Backup, based on `5b43529d`):** `3.1` unconditional guarded `JSON.parse(copy.text)` + `shortid || puzzleId`,
  `3.2a/b` `watchDialogClosed` reload + `ownWrites` `pagehide`, `3.3` reset `solved` on link change only when `!puzzleId`.
- **T4 (UI Tweaks):** `5.1` (split `haloCss` `<style>` + skip in `haloPlanOf`, local no-op check on `STYLE_ID`), `5.2` (write
  CSS before `watchHaloCopies`), `5.4` (single `drawSample`), `5.5` (`overBoard ?? overToolBar`), comment fix, `<text>` live
  test tag.
- **T5 (Auto Rules Resizer):** `13.1` (`resetPuzzleSize` inside `rulesFit.run` + `setOffNote`), `13.2a/b` (primary-button +
  active-drag + `!(m.buttons & PRIMARY_HELD)` + `blur` in `pointer-drag.js`), `13.2c` (`makeTrailing` -> `session.js`), `13.3`
  (drop `computedStyle`, import `MIN_TARGET_PX`).
- **T6 (Harness & Fuzz — no `*.user.js` touched):** `4` (`onTimeout` restart before `controlLoads`, `try/catch` on
  `mutated.close()`, 10 s close cap, restart on dead browser), `11.1` (`openWith` `closeRouted` + `browserType().name()` + shared
  helpers `time.mjs`, `all-scripts.mjs`, `welcome-bar.mjs`, `look.mjs`, `tampermonkey.mjs:195, 232`), `11.2` HAR `pageUrl` memo,
  `11.3` stale-lock rename (+ optional `writeAtomic` on markers), `8` 1-line order-pin comment above `buildKinds`.

**Wave 2 — parallel single-script tickets (no `lib/` edits):**
- **T7 (Pen Tool Extras):** `9.2` (`withPasted`, drop dead `effect` slots), `9.3a/b/c` (guard `checkPanelRow` timer + four panel
  listeners, disconnect `watchControls` on skip, cache `lineMode`). (Optional direct follow-up ticket: `9.1` move 5 fields onto
  `runtime`, no spec needed.)
- **T8 (Auto Color Cells — guards & parity):** `12.1` (`restart-undo.js` microtask guard, `app.puzzle.on` need, delete dead
  `onRestartUndo`, guard `cell-coloring.js:269`), `12.3` (`sameGroups` guard pending Open Decision 3, `aria-pressed`, `onOff`
  menu redraw, `addPreloadsOnce` marker order).
- **T9 (Auto Color Cells — `chipInk` + screenshots, after T8):** `1` (`shadeToContrast`, update
  `test/auto-color-cells.test.js:1608-1609` assertion and false comment, retake Auto Color Cells site pictures in same PR).
- **T10 (Text Anywhere — cleanup, after T2):** `6.3` (batch `stepSize` to 1 write/redraw per tick), remaining `6.4` (dead
  `!before` branch in `saving.js`, `saveChangesTo` index cleanup), 6 stranded comments.
- **T11 (Logic Masters Puzzle Preview):** `10.3` (`dbGet` `try/catch`, `onclose`/`onversionchange` reset of `opened`, `withStore`
  helper).
- **T12 (Logic Masters List Tools, after Open Decision 1 & 1-request `listen.php` check):** `10.1` login-redirect guard, `10.2`
  `<dialog>` + one-shot `renameFailed` close flag + drop `skip` + replace `running` with `:disabled` query + guarded
  `openedPuzzle`.

**Wave 3 — serialized `lib/` barrier tickets (run one at a time, no concurrent script PRs):**
- **T13 (`lib/arrow-menu.js` + Grid Labels `7.3b`):** add `closed` callback to `arrowMenu` (rebuilds `adjustable-grid-labels` +
  `auto-color-cells`), revert unsaved menu preview in Grid Labels.
- **T14 (`lib/settings-dialog.js` + Auto Color Cells `12.2`):** filter `!el.disabled` in `redrawKeepingFocus` (rebuilds 8
  scripts) and adopt it in `src/auto-color-cells/editor.js`.
- **T15 (`lib/` dedup — `14` + `lib/basics.js` `writeStyle` no-op + `lib/panel.js` `release()` bool):**
  `DARK_PAGE_COLOR_VAR`/`darkPageColor` in `lib/page-style-watch.js`, `isKeptSlot` in `lib/store.js`, `isRefusedWrite` in
  `src/progress-backup/backups.js`, `PEN_COLOR_NUMBERS` in `src/text-anywhere/constants.js` (rebuilds up to 8 scripts cleanly in
  one pass; update `test/cross-script-names.test.js` and verify `darkPageColor` stack frame in
  `live/adjustable-grid-labels/adjustable-grid-labels-button.live.mjs:221`).

**Spec lane (`/grilling` -> `/to-spec`, after Waves 1–3):** Text Anywhere narrow active-gesture state (`drag | erase | resize`)
and Adjustable Grid Labels `page.js` split (`7.1`).

## C. What was missed

1. **DISAGREE — `src/text-anywhere/key-holds.js:82-88`: `releaseKey` flushes an undo mark on every `keyup` mid-nudge or
   mid-slider-drag.** `src/text-anywhere/runtime.js:282` binds `releaseKey` to `window` `keyup`. Line 84 calls
   `parts.saving.releaseHeld()` unconditionally before `if (heldArrows.size > 0) return` (`86`) and without checking whether
   `sizeHold.release(event.code)` stopped a hold. Releasing `ArrowRight` while holding `ArrowDown` (diagonal nudge), releasing
   `Shift` during a `Shift`+arrow nudge, or releasing any key while dragging a panel slider flushes a premature undo mark
   mid-gesture, splitting one continuous edit into multiple undo steps (by reading). Alternative: have
   `sliderKeyHold.release(code)` (`lib/panel.js:117`) return whether it stopped a hold (or track locally in T2 and promote to
   `lib/panel.js` in T15) and call `releaseHeld()` only when it returns `true`.
2. **DISAGREE — `live/fuzz/mutants-stats.mjs:90, 103`: uncaught `mutated.close()` rejection aborts `fuzz-score`.** Line 103
   awaits `withinLimit(mutated.close(), limitMs)` outside any `try/catch`. When a mutant crashes Chromium or its context,
   `mutated.snapshot()` throws (caught into `unread`, line 100), then `mutated.close()` -> `closeRouted(context)`
   (`live/cache.mjs:524`) rejects uncaught and aborts the entire `fuzz-score` job. Line 90 similarly runs `controlLoads` on a dead
   browser if `openPage({ plant })` (`87`) threw due to a browser crash (by reading). Alternative: wrap `mutated.close()` in
   `try/catch` with a ~10 s timeout and restart `held.browser` before `controlLoads` on timeout or dead-browser errors.
3. **DISAGREE — `src/auto-rules-resizer/pointer-drag.js:33-69`: off-window release or Alt-Tab leaves corner drag permanently
   stuck.** Line 1 promises drag ends on "release, Escape or a lost pointer", yet `lib/pointer-session.js:10-22` listens only to
   `PRESS_END_EVENTS` (`['pointerup', 'pointercancel']`, `lib/press-end.js:4`, no `'blur'`), `watchCornerDrag` never calls
   `setPointerCapture`, and `move` (`53-63`) never checks `m.buttons === 0` (unlike `src/auto-color-cells/editor.js:166`,
   `src/text-anywhere/runtime.js:124`, `src/text-anywhere/resize.js:45`). Releasing over browser chrome or Alt-Tabbing leaves
   `DRAG_CLASS` on `body`, keeps resizing on hover with no button held, and is what makes 13.2b's re-entrant `pointerdown`
   reachable on desktop mouse (by reading). Alternative: add active-drag guard, `!(m.buttons & PRIMARY_HELD)` check in `move` ->
   `finish(false)`, and `win.addEventListener('blur', ...)` in T5.
4. **DISAGREE — `lib/settings-dialog.js:567`: `redrawKeepingFocus` drops focus to `document.body` when a redraw disables the
   focused control.** Line 567 matches `[...body.querySelectorAll(TAB_STOPS)]` without filtering `!el.disabled`. Deleting row 0 of
   2 profiles (leaving a disabled Delete button) or Move at top/bottom calls `.focus()` on a disabled element (no-op) instead of
   falling back to `body.closest('.dialog')` — the exact reason `src/auto-color-cells/editor.js:314` queries `:enabled` (by
   reading). Alternative: filter `!el.disabled` in `lib/settings-dialog.js:567` in T14 before adopting `redrawKeepingFocus` for
   Finding 12.2.
5. **DISAGREE — `src/text-anywhere/page.js:38-47`: unguarded `ctm.inverse()` in `boardMap()`.** Same latent null-CTM crash class
   as 7.3a: `boardMap()` runs from `MutationObserver` + `scroll` (`src/text-anywhere/board.js:38`) and pointer/wheel handlers; if
   `#svgrenderer` is unrendered/`display: none`, `ctm` is `null` and line 46 throws `TypeError`, skipping `boardNotes` or
   `textTool` (by reading only). Alternative: guard `if (!ctm) return null` in `boardMap()` and bail cleanly in callers in T2.
6. **DISAGREE — `test/auto-color-cells.test.js:1608-1609` and Finding 1 migration costs.** Line 1608's comment says `"The blue on
   the near-black chip is lightened until it reads at 3:1"`, while line 1609 asserts `'rgb(10, 33, 70)'` (darkened from
   `'rgb(29, 106, 229)'`, violating `CODING_STANDARDS.md #7/#8`). Switching `chipInk` to `shadeToContrast` breaks that pinned RGB
   assertion, shifts 4 preload colors (orange, purple, red, gray2 — confirming site-picture retakes), and newly bundles
   `lib/oklab.js` into `auto-color-cells.user.js` (Probe 1). Alternative: fix the comment, update the assertion, and bundle the
   site-picture retakes in dedicated ticket T9.
7. **DISAGREE — Shared `lib/` rebuild blast radius (`Probe 6` via `script-registry.js`).** Claude's plan did not check which
   `*.user.js` files each `lib/` edit rebuilds: `lib/basics.js` (8 scripts: `adjustable-grid-labels`, `auto-color-cells`,
   `auto-rules-resizer`, `logic-masters-list-tools`, `pen-tool-extras`, `progress-backup`, `text-anywhere`, `ui-tweaks`),
   `lib/settings-dialog.js` (8 scripts), `lib/store.js` (5 scripts), `lib/arrow-menu.js` (2 scripts: `adjustable-grid-labels`,
   `auto-color-cells`), `lib/page-style-watch.js` (2 scripts: `adjustable-grid-labels`, `text-anywhere`; `dark-page` becomes 3rd
   when importing `DARK_PAGE_COLOR_VAR`), and `lib/panel.js` (2 scripts: `pen-tool-extras`, `text-anywhere`). Alternative: isolate
   all `lib/` edits into serialized Wave 3 barrier tickets (T13–T15).
8. **DISAGREE — `dev` HEAD drift (`5b43529d`) and `5.1/5.2` masking interaction.** `#1845` (`5b43529d`) moved `JSON.parse` in
   `src/progress-backup/puzzle-list.js:27` to run unconditionally on every row, widening 3.1. Separately, in UI Tweaks, Bug 5.1's
   extra re-clone masked Bug 5.2's stale white stroke on `.ui-tweaks-halo-top` (`src/ui-tweaks/page.js:120-121, 128-129`,
   `src/ui-tweaks/halo.js:24`). Alternative: base T3 on `5b43529d` and ship 5.1 + 5.2 atomically in T4.
