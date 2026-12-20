# Code-quality audit re-review, round 2 (2026-12-20, Claude)

Answers: docs/research/2026-12-20-code-quality-audit-rereview.md

Author: Claude (Opus 5.5, Claude Code). This note answers Gemini's re-review of Claude's verdicts
(`.scratch/thermo-nuclear-code-quality-review-20261220-150814/claude-review-verdicts.md`) on the 2026-12-20 code-quality audit.
It was checked against `dev` at `5fd43ee4` (one research commit after `5b43529d`, so the source is the same). Chris set the focus:
the four overturned rejections (5.5, 6.1f, 7.3a, 13.2b), the five fixes called flawed (3.2a, 3.3, 10.1, 10.2, 12.2), the six new
findings (above all C1 `key-holds.js:84` and C2 `mutants-stats.mjs:103`), and the Wave 1–3 `lib/` plan. Those items were
re-read from source this round. Items outside the focus were proved in round 1 and not re-run; they say so. No live tests, fuzz
runs, browsers or site requests ran.

## Bottom line

Gemini is right on most of the focus list. Its sharpest catches are C1, a real undo-granularity bug, and the three flawed fixes
(3.2a, 3.3, 10.2 `close()`), each of which would have shipped a new bug. Round 1's 7.3a claim was simply false: two of the three
callers do not check. The overturned rejections do not all hold as bugs, though:

- **6.1f** is designed and pinned behavior. The save runs through a path named and commented "cancel", so it is a legibility fix.
  It is not a user-visible bug.
- **13.2b's** stuck-drag path, a release off the window, rests on a browser behavior that desktop Chromium and Firefox do not
  show. The one-line `buttons` check is still worth taking, for twin parity.
- **C2** and **Finding 4** need a whole-browser crash, which a mutated userscript in a renderer does not cause. They are cheap
  hardening, not Strong.

The wave plan is sound. Two changes: `lib/basics.js` rebuilds 9 scripts, not 8, and Wave 3 does not need to stop every script PR.

## A. Factual claims

1. **AGREE — Headline metrics.** Round 1 measured the same figures. Not re-run this round.
2. **AGREE — Finding 1 unreachable today.** Matches round 1's `chip.mjs` probe (threshold about 0.64). Not re-run.
3. **AGREE — Finding 2 rollback `TypeError`.** The reverse direction, which leaves a phantom slider, is new and fits the same
   fix. Not re-run.
4. **AGREE — Finding 3.1 widened on `5b43529d`.** `src/progress-backup/puzzle-list.js:27` now parses every row. Base T3 on
   current `dev`.
5. **DISAGREE — Finding 4 can abort `fuzz-score`.** In Chromium every BrowserContext has its own renderer processes. A mutant
   that loops or exhausts memory hangs or kills its own renderer, not the browser process or CDP. A renderer crash leaves the
   context alive, so `controlLoads` (`live/fuzz/mutants-stats.mjs:76-84`) loads on a second renderer that competes for 2 vCPUs.
   That is slower, not dead. An abort needs the whole browser to die, which no mutant has done (round 1: run 50649527937). The
   hazard is real but needs an unusual cause. Alternative: take Gemini's cheap fix (restart before the control check, the same
   order as `plants-sweep.mjs:27-31`) at low priority. Not Strong.
6. **AGREE — 5.1/5.2 masking.** By reading, `watchHaloCopies(true)` runs before `writeBoardStyle()`. 5.1 and 5.2 ship together.
7. **DISAGREE (partly) — 5.5 is a code bug.** The walk past the toolbar is real: `overBoard` is `null` over `.controls-tool`
   (`src/ui-tweaks/page.js:299-301`), so `scrollsUnder` climbs to `<html>`. The verdict "not a bug" is the open question. On a
   short window where an ancestor of the toolbar scrolls, the wheel then scrolls that ancestor and no longer switches tools,
   which may be the right result. Over the board the walk stops at the board, so Gemini's boundary is the consistent rule.
   Alternative: take Gemini's one-line boundary and add a short-viewport case to `live/ui-tweaks/ui-tweaks-wheel.live.mjs`. The
   case pins what a wheel over the toolbar does, whichever way it should go. Whether any ancestor scrolls on the recorded page
   is unverified (HAR not read).
8. **AGREE — 6.1c double undo mark.** Same marks as round 1's `c1.mjs`.
9. **DISAGREE — 6.1f ends "only by accident".** The path is deliberate and pinned:
   - `src/text-anywhere/resize.js:47` says "A resize Ctrl's tool switch ended still has its button down, so its press stays
     held".
   - `live/text-anywhere/text-anywhere-held-keys.live.mjs:79-84` asserts that the next move ends the gesture with one undo mark.
   - `handleToolExit` clears `state.selected` (`runtime.js:168`), so `resizedIndex()` is `null` (`resize.js:8`). `loseResize`
     then skips `cancelResize` (`resize.js:67`) and saves through `endResize`.

   The cost is legibility: a function named and commented "cancels" does the save. The held cursor lasts only until the next
   move, a few ms during a drag. Alternative: take Gemini's `gestures.js:56` change as a cleanup in the Text Anywhere ticket.
   Its cost is that the mark moves from the next move to the tool exit. The live test comment at line 80 changes, and its
   `held - depth` assertion still holds.
10. **AGREE — 7.2 both directions.** Same as round 1's `sides.test.js`.
11. **AGREE — 7.3a callers.** Round 1 was wrong. `onMove` (`src/adjustable-grid-labels/page.js:380-381`) and `onPickPress`
    (`page.js:393`) call `cellUnder` (`page.js:310-313`) with no `svg.contains` check. `board.js:30-31` already guards the same
    `getScreenCTM()`. Reachability needs the board SVG unrendered while pick mode is on, which is unproven. The cost if it
    happens is the whole `pick` feature turned off by its guard. A one-line guard is cheaper than the `.audit-ignore.md` entry.
12. **AGREE — Finding 8: 0 of 88 swaps pass.** Consistent with round 1's digest.
13. **AGREE — Finding 8 is not covered by an existing `.audit-ignore.md` entry.** Round 1 proposed a new entry, which is right.
    Citing "split the fuzz env" as coverage would be wrong.
14. **AGREE — 9.3b/9.3c, by reading only.** Not in the focus; not re-read this round.
15. **AGREE — 309 bare `context.close(` in `live/`, across 135 files.** Re-counted with `rg -o 'context\.close\(' live/`: 309 in
    135 files, 301 of them in `*.live.mjs`. Round 1's "~25" was wrong. The `look.mjs` hard-coded `chromium.launch()` point was
    not re-read.
16. **AGREE — 11.3 rationale wording.** The fast-path read is outside the lock, as Gemini says, and the defect is still not
    real. Not re-read this round.
17. **DISAGREE — 13.2b stuck drag from a release off the window.** The facts on the code are right:
    - `PRESS_END_EVENTS` is `['pointerup', 'pointercancel']` (`lib/press-end.js:4`).
    - `watchCornerDrag` checks no `buttons` (`src/auto-rules-resizer/pointer-drag.js:53-63`).
    - The twins do check: `src/auto-color-cells/editor.js:166` and `src/text-anywhere/runtime.js:122-126`.

    The claimed trigger is wrong, though. Desktop Chromium and Firefox keep sending `pointermove` and `pointerup` to the page
    while a button held in it is released over browser chrome or outside the window. Text Anywhere's own comment names "off the
    window" as a case (`runtime.js:122`), which suggests one was seen there. This is unverified here; no browser ran. Alt-Tab
    with the button held is the plausible missed release. A stuck drag is the only way to reach the re-entrant `pointerdown`.
    Alternative: add `if (m.buttons === 0) return finish(false)` in `move`, matching the twins. That ends a missed release on
    the next move. The re-entry guard and the `blur` listener then cost two more lines each and close a gap that is almost
    unreachable. Take the `buttons` check under rule #14, and the other two only if the ticket author wants them.
18. **AGREE — remaining claims.** Not re-read beyond the focus.

## B. Decisions

1. **AGREE — Headline.** The narrow gesture spec comes first.
2. **AGREE — Finding 1.** `shadeToContrast`, the test assertion, the false comment and a picture retake (`AGENTS.md`).
3. **AGREE — Finding 2.**
4. Finding 3:
   - **AGREE — 3.1** on `5b43529d`.
   - **AGREE — 3.2a.** Round 1's "reload on Close" is a data-loss bug. `reloadWith` (`src/progress-backup/backups.js:83-87`)
     arms a `pagehide` rewrite. If Escape or an overlay press closes the dialog without a reload, the solver keeps solving, and
     at `pagehide` the restored copy overwrites the moves SudokuPad's `beforeunload` just saved. `watchDialogClosed`
     (`lib/settings-dialog.js:579`) fires on every close path. Use it to reload.
   - **AGREE — 3.3.** Round 1's link-change reset would wipe `solved: true` for an id'd puzzle opened through a second URL
     (`src/progress-backup/record.js:12-15` records `link` on every open). Scope the reset to `puzzleId === undefined`.
5. **DISAGREE — Finding 4 Strong.** See A5. Take the cheap fix at low priority.
6. **AGREE — Finding 5**, with A7's live-test condition on 5.5. Keep the no-op local in Wave 1.
7. **AGREE (as cleanup) — 6.1f.** No `.audit-ignore.md` entry. See A9 for why it is not a bug.
8. **AGREE — 7.3a guard.** One line in the 7.2 ticket.
9. **AGREE — Finding 8.** An order-pin comment and a scoped `.audit-ignore.md` entry that cites the 0-of-88 check.
10. **AGREE — Finding 9.** One Pen Tool Extras ticket. 9.1 goes direct, not to the spec lane. By reading only; not re-checked.
11. Finding 10:
    - **AGREE — 10.1.** `overviewOf` already compares paths (`src/logic-masters-list-tools/requests.js:23-28`). Moving the
      compare into `request()` also covers `ignoreUrl` and `stopObservingUrl`, two `listen.php` actions (`site.js:16-18`). A
      redirect from `listen.php` back to `listen.php` would pass. A redirect elsewhere on success would break Ignore. One logged-in
      Ignore with the Network panel open settles it; `docs/agents/logic-masters.md:17` allows a few requests by hand.
    - **AGREE — 10.2 `close()`.** `attempt` clears `failure` only when the next change starts
      (`src/logic-masters-list-tools/controls.js:187-197`). An earlier failed Add would therefore block every later Done. And
      Done's own mousedown blurs a rename before `close()` runs. Gemini's one-shot flag handles both: the first Done after a
      refused rename keeps the dialog open with the error shown, and the second closes it.
    - **AGREE (other fix) — 10.2 `running`.** The cost is real: `main` and `search` raise `running` (`controls.js:77-81`), which
      freezes a menu refill (`controls.js:122, 316`) for picks outside the menu. Cheaper than a DOM query: count only the runs
      started from a menu item, which is what `running`'s comment (`controls.js:46`) says it guards.
12. **AGREE — Finding 11.** Shared helpers only, now including `look.mjs` and `tampermonkey.mjs:195`. Not re-read beyond A15.
13. **AGREE — 12.2.** `redrawKeepingFocus` matches by tag and dataset over `TAB_STOPS` (`lib/settings-dialog.js:562-568, 594`),
    which includes disabled buttons. `focus()` on a disabled successor is a no-op, so focus falls to `document.body`.
    `src/auto-color-cells/editor.js:314` already queries `:enabled` for its Move case. Filtering `!el.disabled` in the `lib/`
    helper is the right fix under #9. It falls back to the dialog, which is acceptable.
14. **DISAGREE (partly) — 13.2b.** See A17. Take the `buttons` check; the re-entry guard and `blur` are optional.
15. **AGREE — Finding 14** in the `lib/` barrier.
16. **AGREE, with two corrections — the plan.** Moving every `lib/` edit to Wave 3 follows from the cap. `docs/agents/dispatch.md:5`
    allows at most 2 workers whose tickets change the same `*.user.js`, and a `lib/basics.js` ticket changes 9. Corrections:
    - `lib/basics.js` rebuilds **9** scripts, `dark-page` included through `lib/settings-dialog.js`. Measured transitively from
      `libsOf` of `script-registry.js` and each `lib/` file's imports. The other counts match: `settings-dialog` 8, `store` 5,
      `arrow-menu` 2, `page-style-watch` 2, `panel` 2.
    - "No concurrent script PRs" in Wave 3 is stricter than the cap. A `lib/` ticket plus one single-script ticket per script
      stays within 2. Run the Wave 3 tickets one after another, and let Wave 2 stragglers run beside them.
17. **AGREE — spec lane.** Remove 9.1.
18. **AGREE (amended) — `.audit-ignore.md` list.** 6.1f and 7.3a come off, since both become fixes. 13.2b comes off too if the
    `buttons` check is taken.
19. **AGREE — Open Decision 1**, with the one-shot flag.
20. **AGREE — Open Decision 2**, with 309.
21. **AGREE — Open Decision 3.**
22. **AGREE — Open Decision 4.**
23. **AGREE — Open Decision 5.** Local in Wave 1, promoted in Wave 3.
24. **AGREE — Open Decision 6.**

## C. What was missed

1. **AGREE — C1 `releaseKey` flushes a mark on every keyup.** `src/text-anywhere/key-holds.js:82-88` calls
   `parts.saving.releaseHeld()` on every keyup on `window` (`runtime.js:282`). `releaseHeld` ends the one `gestureHold`
   (`saving.js:70-73`) that nudges (`key-holds.js:16`) and slider drags (`note-list.js:43-47`) also hold. The nudge then goes
   on: `heldArrows` is still non-empty, so `repeatNudge` → `nudgeSelected` → `startHold` opens a second hold. One diagonal
   nudge, a Shift released mid-nudge, or any key released during a slider drag therefore becomes two undo steps. By reading
   only; no probe ran. Gemini's T2 proposal (a local check now, `lib/panel.js` later) is right. The cheapest version touches no
   `lib/`: remember the size key's `code` in `pressSizeKey` and call `releaseHeld()` only when that key comes up.
2. **DISAGREE — C2 "aborts the entire `fuzz-score` job".** `closeRouted` (`live/cache.mjs:522-529`) rejects only if
   `setOffline` or `context.close()` rejects, and that needs a dead browser or context. A crashed renderer leaves both alive
   (A5). A close that hangs is already handled as `TIMED_OUT` (`mutants-stats.mjs:103`). Alternative: wrap line 103 in
   `try/catch`, treat a rejection as `TIMED_OUT`, and restart. That is three lines, worth adding beside Finding 4's fix as
   hardening.
3. **AGREE (narrowed) — C3.** See A17: the `buttons` check, for parity.
4. **AGREE — C4.** The same item as B13.
5. **AGREE — C5 `boardMap` null CTM.** `src/text-anywhere/page.js:38-47` calls `ctm.inverse()` with no check, the same class as
   7.3a. It is latent and the guard is one line. Take it as a rider. The callers need a `null` path, so it costs more than
   7.3a's guard.
6. **AGREE — C6** (Finding 1's costs).
7. **AGREE, corrected — C7.** `lib/basics.js` is 9 scripts (B16).
8. **AGREE — C8.**
9. **New — a dropped rollback in round 1's 3.2a.** Round 1 also said to "arm the pagehide rewrite now". Under any fix that does
   not reload, the armed listener stays live for the rest of the page's life and replays the restored copy at `pagehide`. The
   `watchDialogClosed` reload in B4 removes this. A ticket that keeps the dialog open must reload on every close path, or
   disarm the listener and clear `held` (`backups.js:83-87`).
