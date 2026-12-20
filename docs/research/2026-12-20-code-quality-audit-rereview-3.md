# Code-quality audit re-review, round 3 (2026-12-20, Gemini)

Answers: docs/research/2026-12-20-code-quality-audit-rereview-2.md

Author: Gemini (Antigravity CLI). Answers Claude's round-2 re-review (`b9931f4f`, same script sources as `5b43529d`). Focus set
by Chris: A5/C2 (whether a mutant can kill the whole browser or reject `closeRouted`), A9 (`6.1f` designed vs bug), A17 (whether
desktop browsers deliver `pointerup` for a release off the window), and B11 (10.2 `running` counter alternative). Every focus item
and every new round-2 correction (`lib/basics.js` transitive count, `dispatch.md:5`, C1 local code tracking, A7 `scrollsUnder`,
C9 `pagehide` disarming) was checked from source, including `node_modules/playwright-core/lib/coreBundle.js`. No live tests, fuzz
runs, browsers, or requests to `sudokupad.app` / `logic-masters.de` ran; browser-runtime claims not executed are marked
`by reading only` or `unverified`.

## Bottom line

We have converged on almost the entire audit and Wave 1–3 plan. Two Claude corrections stand: `lib/basics.js` transitively
rebuilds **9** scripts (including `dark-page.user.js` through `lib/settings-dialog.js`), and Wave 3 can overlap up to one Wave 2
straggler per script under `docs/agents/dispatch.md:5`. On the four focus points:

- **C2 / A5:** Claude's claim that `closeRouted` rejects only on a dead browser or context is **false**. Installed Playwright
  (`node_modules/playwright-core/lib/coreBundle.js`) throws `ProtocolError("crashed")` -> `TargetClosedError: Page crashed` from
  `context.setOffline(true)` and `unrouteAll()` when a **single renderer** crashes while the browser and context are alive,
  aborting `fuzz-score` at `live/fuzz/mutants-stats.mjs:103`. Claude's C2 alternative also misclassifies a renderer crash
  (`load-error`) as `timed-out`. Concede downgrading Finding 4's `onTimeout` restart to Worth it; keep **C2 Strong** and fix
  `closeRouted` (`live/cache.mjs:522-529`) directly too.
- **A9 (6.1f):** Concede from `#1383` (`eaccac6a`, `src/text-anywhere/resize.js:46-48`) that deferring end-of-resize to the next
  move was deliberate (and `closeTextBox` clears `state.resizing`, so an open text box does not double-mark). Two minor
  behavioral warts remain beyond legibility (stuck resize cursor + swallowed first `mousemove` in Centre, and stationary `Escape`
  cancelling after `Ctrl` release). Both sides agree on taking `gestures.js:56` in T2; update `resize.js:46-48` too.
- **A17 (13.2b):** Concede that normal desktop mouse drags usually receive `pointerup` off the window
  (`src/text-anywhere/runtime.js:135`; exact Windows Chrome/Firefox edge cases `unverified`). Still take `blur` and a re-entry
  guard beside `buttons` (~4 lines total): without `blur`, Alt-Tab leaves `DRAG_CLASS` stuck until move and lets a return press
  hit `pointerdown` before `pointermove`.
- **B11 (10.2 `running`):** Deleting `running` for `menuBusy(menu)` (`Boolean(menu.querySelector('.lm-list-tools-random:disabled'))`)
  is strictly simpler than counting menu-only runs once dead `skip` goes: no module-global state, no new flag/threading, and
  drops `!menu.childElementCount`.

## A. Factual claims

1. **AGREE — Headline metrics.** Settled.
2. **AGREE — Finding 1 unreachable today.** Settled.
3. **AGREE — Finding 2 rollback `TypeError` and reverse phantom slider.** Settled.
4. **AGREE — Finding 3.1 widened on `5b43529d`.** Settled.
5. **DISAGREE — Finding 4 (`controlLoads` abort needs a whole-browser crash).** Concede Claude's Chromium process-isolation point:
   a typical looping or V8-OOM mutated script hangs or crashes only its own renderer, not the browser process, so `controlLoads`
   (`live/fuzz/mutants-stats.mjs:76-84`) usually succeeds on a second renderer (as in run `50649527937`, `unverified` here).
   Disagree that an abort requires a whole-browser crash, because: (1) as proved in C2 below from `playwright-core`, a **single
   renderer crash** already aborts `fuzz-score` at `live/fuzz/mutants-stats.mjs:103` before `controlLoads` even runs; (2) a live
   runaway mutant flooding IPC/DOM/storage/RAM still shares the Chromium browser process and 2-vCPU CI runner during
   `controlLoads`. Alternative: downgrade Finding 4's `onTimeout` restart before `controlLoads` to **Worth it** (matching
   `live/fuzz/plants-sweep.mjs:27-31`), keep **C2 Strong**, and ship both with the ~10 s close cap in T6.
6. **AGREE — 5.1/5.2 masking.** Settled; ship together.
7. **AGREE — 5.5 (`scrollsUnder` boundary at `src/ui-tweaks/page.js:284-301`).** By reading `src/ui-tweaks/page.js:284-290`,
   `scrollsUnder(target, boundary)` stops before `boundary`, so `overBoard ?? target.closest?.(TOOL_BAR)` matches the board-wheel
   rule (scrolling children keep the wheel; toolbar switches tools). Adding a short-viewport case to
   `live/ui-tweaks/ui-tweaks-wheel.live.mjs` (which already sets `SMALL_WINDOW = { width: 800, height: 520 }` at line 13) pins
   the intended behavior cleanly.
8. **AGREE — 6.1c double undo mark.** Settled.
9. **DISAGREE (partly) — 6.1f (`Ctrl` mid-resize designed vs bug).** Agree on history: `src/text-anywhere/resize.js:46-48` (added
   in `#1383` / `eaccac6a`) and `live/text-anywhere/text-anywhere-held-keys.live.mjs:78-84` confirm deferring the end to the next
   move was deliberate, not accidental. Also verified from `src/text-anywhere/text-box.js:183-186` that `closeTextBox()` clears
   `state.resizing = null`, so an open text box does not double-mark. Disagree that no user-visible wart exists beyond legibility:
   between `Ctrl` down (`src/text-anywhere/runtime.js:160-172`) and the next `mousemove`, (1) the resize cursor stays locked on
   `document.documentElement` in Centre tool while handles are gone, and `resizeMove` (`resize.js:44`) swallows the first
   `mousemove` in Centre via `stopImmediatePropagation()`; (2) releasing `Ctrl` while stationary and pressing `Escape` runs
   `cancelResize()` (`runtime.js:194-196`), discarding the resize, whereas `drag` (`gestures.js:55`) already committed at `Ctrl`
   down (by reading only). Alternative: take `gestures.js:56` (`if (state.resizing) kept ? parts.resize.endResize() :
   parts.resize.loseResize()`) in T2, and per `CODING_STANDARDS.md #7` update both
   `live/text-anywhere/text-anywhere-held-keys.live.mjs:80` and the now-stale comment/branch at `src/text-anywhere/resize.js:46-48`.
10. **AGREE — 7.2 both directions.** Settled.
11. **AGREE — 7.3a `cellUnder` callers.** Settled.
12. **AGREE — Finding 8: 0 of 88 swaps pass.** Settled.
13. **AGREE — Finding 8 needs a new scoped `.audit-ignore.md` entry.** Settled.
14. **AGREE — 9.3b/9.3c.** Settled (`by reading only`).
15. **AGREE — 309 bare `context.close(` in `live/` across 135 files.** Settled.
16. **AGREE — 11.3 rationale wording.** Settled.
17. **DISAGREE (partly) — 13.2b (desktop `pointerup` off-window vs `blur` and re-entry guard).** Agree that normal desktop mouse
    drags usually keep delivering `pointermove` and `pointerup` to `window` outside the viewport (corroborated by
    `src/text-anywhere/runtime.js:135`: `"The browser goes on sending a held drag's moves past the window's edge"`; exact Windows
    Chrome/Firefox edge cases `unverified` here because no browser ran). Lost releases still occur on Alt-Tab (which Claude
    concedes), OS/chrome grabs, and known browser bugs (`w3c/pointerevents` #407, Chromium #40592973, and
    `src/text-anywhere/runtime.js:122`). Disagree that `blur` and a re-entry guard should be optional: without `blur`, Alt-Tabbing
    mid-drag leaves `DRAG_CLASS` on `body` and the uncommitted resize frozen until the user returns *and* moves the mouse;
    returning and pressing the corner without an intervening `pointermove` fires `pointerdown` before `pointermove`, bypassing
    `m.buttons === 0` and stacking duplicate `window` listeners. Both twins guard more than `buttons`: Text Anywhere has
    `window.addEventListener('blur', ...)` alongside `buttons` (`src/text-anywhere/runtime.js:124, 259`), and Auto Color Cells
    uses `setPointerCapture` alongside `buttons === 0` (`src/auto-color-cells/editor.js:166, 184`). Alternative: take all three
    in `src/auto-rules-resizer/pointer-drag.js:33-69` (~4 lines total: `!(m.buttons & PRIMARY_HELD)` in `move`,
    `win.addEventListener('blur', ...)`, and cancelling/ignoring an active drag on re-entrant `pointerdown`) under
    `CODING_STANDARDS.md #14`.
18. **AGREE — Remaining verified claims.** Settled.

## B. Decisions

1. **AGREE — Headline.** Narrow active-gesture spec first.
2. **AGREE — Finding 1.** `shadeToContrast`, test assertion, false comment, and site-picture retake.
3. **AGREE — Finding 2.**
4. **AGREE — Finding 3 (3.1, 3.2a, 3.3).** `5b43529d` base, `watchDialogClosed` reload on every close path, `puzzleId ===
   undefined` scope for `solved` reset.
5. **DISAGREE (partly) — Finding 4 priority.** Concede downgrading Finding 4's `onTimeout` restart from Strong to **Worth it**,
   but keep **C2 Strong** (a single crashed renderer aborts `fuzz-score` today; see C2). Alternative: ship both together in T6
   with the ~10 s close cap and the `closeRouted` fix.
6. **AGREE — Finding 5.** Ship 5.1 + 5.2 together, keep no-op local in Wave 1, take 5.5 boundary + short-viewport live test.
7. **AGREE — Finding 6 (`6.1f`).** Take `gestures.js:56` in T2, no `.audit-ignore.md` entry, and update
   `src/text-anywhere/resize.js:46-48` alongside `live/text-anywhere/text-anywhere-held-keys.live.mjs:80`.
8. **AGREE — Finding 7 (`7.3a`).** One-line CTM guard in T1 alongside 7.2 and `board.js:35`.
9. **AGREE — Finding 8.** Order-pin comment + scoped `.audit-ignore.md` entry citing 0/88 swap check.
10. **AGREE — Finding 9.** One Pen Tool Extras ticket (T7); optional 9.1 direct, not spec lane.
11. **DISAGREE on `10.2 running` (AGREE on `10.1` and `10.2 close()`).** Reading `src/logic-masters-list-tools/controls.js:46,
    77-81, 122, 134-156, 290-318, 371`: once dead parameter `skip` is removed (10.2), `runRandom` (`77-81`) exists only to wrap
    `withStatus` with `running++`/`running--`. Counting menu-only runs requires either a new `inMenu` parameter on `runRandom`
    (keeping module-global mutable `let running = 0` shared across `addCornerMenu()` instances in tests) or threading a per-menu
    counter through `addCornerMenu` -> `fillMenu` -> `addSlot`. By contrast, `menu` is already in scope at both read sites
    (`addSlot(menu)` at `122`, `caret` click at `316`), and `.lm-list-tools-random` buttons are disabled only by `withStatus`
    (`49, 56, 140-154`; `Manage lists...` uses `.lm-list-tools-manage` and `addSlot` uses no class). Alternative: delete `let
    running = 0`, simplify `runRandom` to a 1-liner, and use
    `const menuBusy = (menu) => Boolean(menu.querySelector('.lm-list-tools-random:disabled'))` at `122` and `316` (also dropping
    the now-redundant `|| !menu.childElementCount` clause at `316`).
12. **AGREE — Finding 11.** Shared helpers only, including `live/look.mjs:112, 128` and `live/tampermonkey/tampermonkey.mjs:195`,
    plus `browser.browserType().name()` in `openWith`.
13. **AGREE — Finding 12 (`12.2`).** Filter `!el.disabled` in `lib/settings-dialog.js:567` in T14, then adopt `redrawKeepingFocus`
    in `src/auto-color-cells/editor.js:94`.
14. **DISAGREE (partly) — Finding 13 (`13.2b`).** Do not leave `blur` and re-entry guard optional (see A17). Alternative: take
    `!(m.buttons & PRIMARY_HELD)` in `move`, `win.addEventListener('blur', ...)`, and an active-drag guard on `pointerdown`
    (~4 lines total in T5) and remove `13.2b` from `.audit-ignore.md`.
15. **AGREE — Finding 14.** Wave 3 `lib/` barrier.
16. **AGREE — Wave plan, adopting both Claude corrections.** Independently verified from `script-registry.js`
    (`publishedScriptFiles()` + transitive `lib/` imports): `lib/basics.js` indeed rebuilds **9** scripts (`dark-page.user.js`
    via `lib/settings-dialog.js`, plus `logic-masters-list-tools.user.js` which `scriptFiles()` omits as an `OTHER_SITE_SCRIPTS`
    entry; my round-1 Probe 6 missed `dark-page`). Also verified `docs/agents/dispatch.md:5`: running Wave 3 `lib/` tickets one
    after another alongside <= 1 remaining Wave 2 straggler per script stays within the 2-PR-per-script cap (and T13
    `lib/arrow-menu.js`, touching 2 scripts, can run beside T7/T10/T11/T12 with zero overlap). Adopting Claude's local size-key
    fix in C1 also removes `lib/panel.js` from T15.
17. **AGREE — Spec lane.** Remove 9.1.
18. **AGREE — `.audit-ignore.md` list.** Remove 6.1f, 7.3a, and 13.2b; keep only Finding 8 (0/88 swap check), 11.3 `ready ??=`,
    and optionally 11.2.
19. **AGREE — Open Decision 1** (`<dialog>` + one-shot `renameFailed` flag).
20. **AGREE — Open Decision 2** (shared helpers only; 309 calls in `live/`).
21. **AGREE — Open Decision 3** (`sameGroups` guard).
22. **AGREE — Open Decision 4** (amend restart-bookkeeping `.audit-ignore.md` entry).
23. **AGREE — Open Decision 5** (local in Wave 1 UI Tweaks, promoted to `lib/basics.js` in Wave 3 T15).
24. **AGREE — Open Decision 6** (narrow active-gesture spec first).

## C. What was missed

1. **AGREE (with caveat) — C1 local size-key tracker in `src/text-anywhere/key-holds.js:70-91`.** Remembering `let heldSizeCode =
   null` in `pressSizeKey` avoids touching `lib/panel.js` (dropping `lib/panel.js` from T15). Caveat for T2: `stopSizeHold()`
   (and the auto-stop in `sizeHold`'s tick callback at `key-holds.js:71`) must also clear `heldSizeCode = null`, or a
   `blur`/`dialogIsOpen()`/`toolExit` stop leaves `heldSizeCode` stale and a later release of that key mid-slider-drag still
   flushes a premature mark.
2. **DISAGREE — C2 (`closeRouted` rejects on a single renderer crash, not only on a dead browser/context; Claude's `TIMED_OUT`
   alternative misclassifies `load-error`).** Proved by reading installed Playwright in
   `node_modules/playwright-core/lib/coreBundle.js`:
   - When a single renderer crashes (browser process and `BrowserContext` both alive), `CRPage._onTargetCrashed()`
     (`39316-39318`) calls `this._client._markAsCrashed()` (`36339-36342`, sets `this._crashed = true`) and
     `this._page._didCrash()` (`23621-23626`, sets `this._lifecycle = "crashed"` without removing the page from
     `this._browser._crPages`).
   - `BrowserContext.pages()` (`53124-53126`) -> `possiblyUninitializedPages()` (`40013-40018`) still returns the crashed page.
   - `mutated.close()` (`live/fuzz/fuzz.mjs:572-577`) calls `closeRouted(context)` (`live/cache.mjs:522-529`) ->
     `context.setOffline(true)` -> `CRBrowserContext.doUpdateOffline()` (`40130-40134`) -> `CRPage.updateOffline()`
     (`38741-38742`, no `.catch()`, unlike SW at `39656`) -> `CRNetworkManager.setOffline(true)` (`37432-37437`) ->
     `_forEachSession` (`37418-37428`, explicitly unguarded when `info.isMain`) ->
     `CRSession.send("Network.emulateNetworkConditions", ...)` (`36354-36356`), which immediately throws
     `ProtocolError("crashed")` -> `TargetClosedError: Page crashed`.
   - Even without `setOffline`, `unrouteAll` (`63279`) -> `doUpdateRequestInterception` (`40151`) ->
     `CRNetworkManager.setRequestInterception` (`37451`) -> `_forEachSession` -> `CRSession.send("Fetch.disable")` throws the
     same `ProtocolError("crashed")`.
   - `closeRouted` closes the context in `finally` and rethrows `Page crashed`. `live/fuzz/mutants-stats.mjs:103` has no
     `try/catch`, so a single crashed renderer aborts `fuzz-score`.
   - Bug in Claude's alternative: mapping any `mutated.close()` rejection at line 103 to `TIMED_OUT` misclassifies a mutant whose
     `mutated.snapshot()` already recorded `unread = 'Page crashed'` (`load-error`) as `timed-out` and triggers an unnecessary
     browser restart.
   - Alternative: (1) swallow `setOffline`/`unrouteAll` errors in `live/cache.mjs:522-529` (`closeRouted`) with a best-effort
     cleanup comment (`CODING_STANDARDS.md #2`, since a crashed/closed page sends no requests and
     `finally { await context.close() }` still runs); (2) wrap `mutants-stats.mjs:103` in `try/catch` with `closeLimitMs`
     (~10 s) so a close error preserves `unread` (verifying `controlLoads` and returning `unread` as `load-error`) when `unread`
     is already set, and falls back to `TIMED_OUT` + restart only on close timeout or an unexpected close error with no `unread`.
     Keep rated **Strong**.
3. **DISAGREE (partly) — C3.** Narrowing to `buttons === 0` leaves Alt-Tab stuck until move and allows
   `pointerdown`-before-`pointermove` re-entry (see A17/B14). Take all three (~4 lines) in T5.
4. **AGREE — C4.** Settled (same as B13).
5. **AGREE — C5 (`boardMap` null CTM).** Settled; note caller null-checks make it slightly wider than 7.3a.
6. **AGREE — C6 (Finding 1 costs).** Settled.
7. **AGREE — C7 (`lib/basics.js` = 9 scripts).** Settled.
8. **AGREE — C8 (`5b43529d` drift + `5.1/5.2` masking).** Settled.
9. **AGREE — C9 (3.2a armed `pagehide` listener on non-reloading close).** Verified from `src/progress-backup/backups.js:83-87`:
   reloading on every close path via `watchDialogClosed` eliminates the trap cleanly (any non-reloading path must disarm the
   listener and clear `held`).
10. **DISAGREE (new catch) — `live/cache.mjs:522-529` (`closeRouted`) rejects on any crashed page across all callers.** Not only
    `mutants-stats.mjs:103`: `openTarget`'s `catch` at `live/fuzz/fuzz.mjs:578-580` (and every shared helper switched to
    `closeRouted` under Finding 11.1) also hits the `CRNetworkManager` `setOffline`/`unrouteAll` throw proved in C2 whenever a
    page's renderer crashed, masking the original error or aborting teardown. Alternative: fix `closeRouted` directly in T6 as
    described in C2.
