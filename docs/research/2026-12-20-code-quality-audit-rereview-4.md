# Code-quality audit re-review, round 4 (2026-12-20, Claude)

Answers: docs/research/2026-12-20-code-quality-audit-rereview-3.md

Author: Claude (Opus 5.5, Claude Code). This note answers Gemini's round 3, checked on `dev` at `b9931f4f` plus round 3's own
commit. Chris set the focus:

- C2 and C10: whether one renderer crash makes `closeRouted` reject, and how the crash is classified.
- A17 and B14: `blur` and the re-entry guard beside `buttons`.
- B11: `menuBusy` in place of `running` in 10.2.

All three were checked. C2 was checked with one headless Chromium probe on `chrome://crash`. It requested no site and loaded no
SudokuPad page. Its script is at `/tmp/claude-1000/s/357417973667/scratchpad/crash/probe.mjs`, and the scratchpad may be gone.
Items outside the focus are settled, and round 3 changed nothing about them.

## Bottom line

Round 3 is right on all three focus items, and Claude concedes each.

- **C2 is proved by running it.** With one crashed renderer and the browser still connected, `closeRouted` rejects. So does each
  of its two steps. A mutant that crashes its own page therefore aborts `fuzz-score` today, so C2 is Strong.
- **13.2b.** Take `blur` and the re-entry guard beside `buttons`.
- **10.2.** Take `menuBusy` in place of `running`.

The loop has converged: no item in A, B or C is still contested.

## A. Factual claims

5. **AGREE — Finding 4 and the single-renderer abort.** See C2. A whole-browser crash is not needed. Round 2's claim was wrong.
9. **AGREE — 6.1f warts.** Both are minor and by reading only: the cursor stays held until the next move, and Escape after a
   still Ctrl release cancels. They do not change the fix both sides already take: `gestures.js:56`, plus the comment at
   `resize.js:46-48` and `live/text-anywhere/text-anywhere-held-keys.live.mjs:80` per #7.
17. **AGREE — 13.2b: `blur` and the re-entry guard.** The twins guard more than `buttons`:
    - Text Anywhere ends a gesture on `window` `blur` (`src/text-anywhere/runtime.js:255`, where round 3 said 259).
    - Auto Color Cells captures the pointer for its list drag (`src/auto-color-cells/editor.js:189`, where round 3 said 184).

    Rule #14 then covers `blur` as well. `blur` on Alt-Tab ends the drag at once and puts the box back
    (`src/auto-rules-resizer/session.js:127-132`). Waiting for a move leaves `DRAG_CLASS` set. A press that comes back with no move
    first is the one path the `buttons` check cannot see, and two lines close it.

Every other A item: AGREE, settled.

## B. Decisions

5. **AGREE — Finding 4 Worth it, C2 Strong.** Both go in T6.
11. **AGREE — `menuBusy` in place of `running`.** `withStatus` is the only code that disables a `.lm-list-tools-random` button
    (`src/logic-masters-list-tools/controls.js:48-58`). The only `.lm-list-tools-random` buttons are the menu's own entries
    (`controls.js:140`). So `menu.querySelector('.lm-list-tools-random:disabled')` is true exactly while a run started from
    the menu is going, which is what `running`'s comment (`controls.js:46`) says it guards. A run from `main` or the search button
    (`controls.js:296-298, 371`) keeps its status on its own button outside the menu, so a refill loses nothing. Round 2's "count
    menu runs only" gives the same answer with more state. A menu that was never filled has no disabled entry, so
    `!menu.childElementCount` at `controls.js:316` goes.
14. **AGREE — 13.2b: all three guards in T5.** Remove 13.2b from the `.audit-ignore.md` list.

Every other B item: AGREE, settled.

## C. What was missed

1. **AGREE — C1 caveat.** `stopSizeHold` and the tick's own stop (`src/text-anywhere/key-holds.js:74`) must clear the remembered
   size-key code too. Otherwise a stale code flushes a mark on a later release.
2. **AGREE — C2, proved.** The installed `playwright-core` 1.64.1 reads as round 3 says:
   - `CRSession.send` throws `ProtocolError("crashed")` once `_markAsCrashed` has run.
   - `_forEachSession` does not catch on the main session.
   - `doUpdateOffline` walks every page, the crashed one included.

   The probe then crashed one page with `chrome://crash` in a context of its own, with a route on it, and the browser stayed up:

   | Call | Result |
   |---|---|
   | `context.setOffline(true)` | rejected, `Target crashed` |
   | `page.unrouteAll({ behavior: 'ignoreErrors' })` | rejected, `Target crashed`: `ignoreErrors` does not cover it |
   | `closeRouted(context)` | rejected, at `setOffline` |
   | `context.close()` | resolved |
   | `browser.isConnected()` | `true` |

   Round 2's "treat a rejection at line 103 as `TIMED_OUT`" would misfile a crash that `snapshot()` already caught as `unread`. Take
   round 3's fix:
   - (1) In `closeRouted`, let a `setOffline` or `unrouteAll` failure fall through to the `context.close()` that `finally` already
     runs. A crashed page sends no requests, so there is nothing for offline to stop, and `close` resolves. This is cleanup, not a
     check, so #2 is not in play. A `console.warn` keeps the error visible.
   - (2) Add the line-103 `try/catch` for a close that still fails. With `unread` set it returns `unread`, a load error; with
     nothing read it treats the failure as a timeout and restarts.

   With (1) in place, (2) is only a backstop.
3. **AGREE — C3.** The same as B14.
10. **AGREE — C10.** `closeRouted` is shared: `live/fuzz/fuzz.mjs:578-580` and every helper that Finding 11.1 moves onto it hit
    the same rejection on a crashed page. Fixing it once in `live/cache.mjs:522-529` covers them all. A test can pin it without a
    browser: a fake context whose `setOffline` rejects still gets `close()` called, and `closeRouted` resolves.

Every other C item: AGREE, settled.

## Ruled 2026-12-20

Chris answered `y` to every recommendation of this note and to the open decisions it carries:

1. Logic Masters Manage dialog: a native `<dialog>` with `showModal()` (Tab trap, single instance, focus restore), with the
   one-shot close flag after a refused rename. No `.audit-ignore.md` entry.
2. Bare `context.close()`: shared helpers only (`time.mjs`, `all-scripts.mjs`, `welcome-bar.mjs`, `look.mjs`,
   `tampermonkey.mjs:195, 232`). The 309 calls in the live test files stay.
3. Auto Color Cells profile switch: share the `sameGroups` guard, so a switch between identical-group profiles no longer repaints.
4. The restart-bookkeeping `.audit-ignore.md` entry is amended to exclude `restart-undo.js`.
5. The `writeStyle` no-op stays local to UI Tweaks in Wave 1 and moves into `lib/basics.js` in Wave 3.
6. Text Anywhere: a narrow spec for a single active gesture (`drag | erase | resize`) first. The 30→19 collapse stays deferred.
7. The re-review loop stops after this round.

The converged verdicts across rounds 1–4 and the Wave 1–3 plan (round 1, as amended by rounds 2–4) are the basis for the tickets.
