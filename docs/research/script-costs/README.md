# What each installed script costs on a big puzzle (#1678, 2026-12-15)

A V8 sampling profile (200 µs) of SudokuPad's main thread on Sudokuvania 2 (`sudokupad.app/sudokuvania/lineage-of-logic`, 2851 board texts, 300 cells
of center marks and 150 of corner marks), in Chris's Windows Chrome 158 run headless with GPU raster on a copy of his stream profile, every userscript he
has installed running, with his saved UI Tweaks settings (Halo 8 px at 70%, Digit 120%, Center 120%, Corner 110%; the blur halo, UI Tweaks 0.1.115).
Two rounds of one smoke pass each; the two rounds agree to within about 20%.

`script-costs-trace.mjs` takes the profiles in four steps: a load (until the board is drawn and Start Puzzle is pressed, then 3 s), 10 s idle, an entry
step (2 entries of a digit and their clears, 2 paints of a color over 80 cells and their clears: 8 board changes) and a zoom step (8 wheel notches, a
burst of 6 and 6 right-drag pan moves: 20 redraws). `script-costs-attribute.mjs` charges each sample to the nearest frame with a script URL, so a forced
layout or style read (`getBoundingClientRect`, `getBBox`, `getComputedStyle`) counts against the script function that made it. Rendering that is not a
JavaScript call (style, layout and paint SudokuPad's own redraw sets off) is not charged to anyone: the CPU profile cannot see it.

## Per script, ms of main-thread JavaScript (round 2)

| Script | Load | Idle 10 s | Entry step (8 changes) | Zoom step (20 redraws) |
| --- | --- | --- | --- | --- |
| UI Tweaks | 1980 | 0 | 209 | 133 |
| SudokuPad > Twitch Rules Scroller sync (another repo) | 678 | 21 | 89 | 97 |
| Adjustable Grid Labels | 113 | 109 | 71 | 59 |
| Text Anywhere | 77 | 0 | under 5 | 6 |
| Pen Tool Extras | under 5 | 23 | 24 | 12 |
| Auto Rules Resizer | under 5 | 0 | 22 | 15 |
| Auto Color Cells, Dark Page | under 5 | 0 | under 5 | under 5 |
| SudokuPad's own `script.js`, for scale | 2469 | 5 | 33 | 51 |

## Findings

- **UI Tweaks' halo copies are the largest cost**: about 26 ms per board change and 7 ms per zoom redraw, and 2 s at load, nearly all in the halo sync:
  `copyText` (clones each text and reads its computed style), `hideAs` and `isCovered` (a `getBBox` and `getCTM` per text). That is the code that keeps
  the copies in step, not the blur filter, so #1677's stroke halo leaves it as it was. The sync re-copies every text of a group when any text in it
  changes.
- **Adjustable Grid Labels burns about 1% of a core while idle**: `darkPageColor` (a `getComputedStyle(document.body)` read) runs from two
  MutationObservers on the whole document, so it runs on every DOM change, SudokuPad's timer ticking once a second included, and forces a style
  recalculation each time. It is 11 ms a second idle and about 9 ms per board change. Watching only the head and `<html>`'s style, where Dark Page writes,
  would end it.
- **The Twitch Rules Scroller sync stub** (`sudokupad-sync.user.js`, from the twitch-rules-scroller repo) costs 678 ms at load and about 11 ms per board
  change and 5 ms per zoom redraw, in `svgInkItems`, `inkRect` and `bodyHash`.
- **Pen Tool Extras** runs `removePanelParts` (a `querySelectorAll` over the document) from its whole-body observer on every DOM change, idle included:
  about 2 ms a second idle and 3 ms per board change. Small.
- **Auto Rules Resizer** costs about 3 ms per board change. Its fit search runs per `resize`, which this run did not time on its own.
- **Auto Color Cells, Dark Page and Text Anywhere** cost next to nothing on these steps. The static read's suspicions about Auto Color Cells' second
  color pass and Text Anywhere's zoom work did not show up in the profile.
- **The load's 39 s is wrong** (found 2026-12-23): it is this script's own time limit, because it waits for `window.Framework`, which never exists. The
  board draws in one to two seconds (`docs/research/large-puzzle-speed.md`).
