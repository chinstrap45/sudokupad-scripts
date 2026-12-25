# What makes SudokuPad slow on very large puzzles (2026-12-23)

Question: why do big boards slow down, and can a script fix it? Verdict: yes. Most of SudokuPad's own cost is one conflict check
that can be made cheap with the same result, and our own scripts add costs of their own.

Measured by one-off probes in headless Chromium with software drawing, on a busy machine, on Sudokuvania 2 (2,500 cells) and the
SudokuCon 2025 Quilt (4,941 cells). Compare the figures with each other; they are not limits. A wait includes about 33 ms that the
timing method itself needs (two frames).

## SudokuPad by itself

- **Reopening a puzzle with saved progress** replays every saved move and runs the whole conflict check after each value or mark, though
  nothing is drawn until the end. The Quilt with 4,000 saved marks took 105 s in one run and 149 s in another. With the check skipped while
  `replayPlaying` is on and rendering is off, it took 2 s, and the cells, undo stack, replay, errors and conflict marks were the same.
- **The conflict check** (`Checker.check`) works out the cells every cell sees from scratch each time. Kept until the fog changes, the lists
  give the same errors in the same order on 44 random boards (marks, digits, fog, knight and king rules, the Classic Sudoku setting):
  40 ms down to 2.4 ms on the Quilt, 4.2 to 1.0 ms on Sudokuvania 2, and 7.8 and 2.8 ms for a check after the fog changes.
- **Painting** repaints every mark when one changes: about 3 ms of paint on an empty board and 35 to 40 ms with 2,500 to 3,000 cells marked. With
  the marks outside the window hidden while zoomed in, a mark on the Quilt went from 68 to 35 ms of wait. On Sudokuvania 2 paint fell from
  30 to 18 ms, but the waits for undo and select did not fall in that noisy run.
- **The finished check** (`isCompleted`) runs after every digit, clear, undo and redo. On a puzzle with a solution it goes over the whole board and works out
  every cell's seen cells, which it does not use: 23 ms on the Quilt, about 1 ms on Sudokuvania 2. Comparing the digits with the solution takes under
  0.1 ms and gave the same answer on 10 boards.
- **Marks on drawing layers of their own**, with the whole Quilt on screen and 2,400 cells marked. Any change repaints every mark: 25 to 28 ms of paint for
  a selection, a drag step, a mark or a color. With the two mark groups moved into an SVG of their own beside the board, 3 ms for all but a mark (24).
  With the marks split into tiles of 14x14 cells, each an SVG of its own, 3 to 5 ms for all four. Styles alone on the groups (`will-change` with
  transform, opacity or filter, a 3D transform, an animation) did nothing. The move was a probe only: whether the board then looks the same, and what it
  does to stacking, fog, screenshots and the scripts that look for the marks in the board, was not checked.
- **A page resize** (`app.resize`) measures every element of the board: 11 to 13 ms of script time. On a puzzle with rules per grid (Sudokuvania 2) SudokuPad runs one
  each time the selection moves to another grid.
- **A fog change** redraws in about 21 ms on Sudokuvania 2.
- **Saving** takes 1 to 5 ms with 12,000 to 13,000 actions, at most once a second.
- **Opening an unplayed board** is quick: 1.4 s for the Quilt and 1.9 s for Sudokuvania 2.

## The tiles prototype

Question: can the marks be drawn in tiles without moving anything of SudokuPad's? Verdict: yes in Chromium. UI Tweaks' halo needs work of its own.

- **How:** copies of the marks in tiles of 14x14 cells, each an SVG placed over the board, with SudokuPad's own marks left in place and switched off. In the board only
  `#cell-values` comes after the marks, and a cell with a digit shows no marks, so drawing the copies above the board changes no overlap.
- **Paint** per change, whole Quilt on screen, 2,400 cells marked: 27 to 29 ms as it is, 3 to 5 ms with tiles, for a selection, a drag step, a mark and a color. A graphics
  layer per tile (`will-change`) added nothing.
- **How the originals are hidden decides the gain:** `visibility: hidden` on the groups leaves 13 to 18 ms, an empty clip leaves it all, `display: none` on each mark
  gives the figures above. SudokuPad measures a new mark as it adds it, so a mark is switched off only after that.
- **Looks:** compared by picture through marks, digits, conflicts, undo and zoom. At full zoom the Quilt was identical and Sudokuvania 2 differed in 3 pixels by 1 step
  of 255. Zoomed out, edge shading differed by at most 15 steps. On a 9x9 the marks matched; what differed was the smoothing of text beside the board, by up to 98
  steps, cause not found. It held with UI Tweaks' larger marks, Dark Page and Adjustable Grid Labels on.
- **SudokuPad's picture of the board** (`puzzleToSvg`) was the same but for the added attribute.
- **Traps:** a mark's size depends on the count of marks in its cell, and a corner mark's place is a CSS transform, which the browser reports as none for a mark
  that is switched off.
- **Not covered:** UI Tweaks' halo, which lost its copies; Firefox; the cost of copying thousands of marks at once; a change of page style while the tiles are up.

## Mark tiles in Large Puzzle Tools (2026-12-24)

The script's tiles (`src/large-puzzle-tools/mark-tiles.js`, #2002) measured by `docs/research/large-puzzle-tools/mark-tiles-paint.mjs`: a made-up 48x48 grid (16 tiles) with about 1,800 cells marked, headless Chromium with software drawing,
median of 15 for each action, Speed fixes on against off. Paint is the summed `Paint` events of a trace from the action to two frames later; wait is the time to those two frames.

| Action | Paint, off | Paint, on | Wait, off | Wait, on |
|---|---|---|---|---|
| a selection | 11.0 ms | 1.3 ms | 32.6 ms | 29.1 ms |
| a mark | 10.2 ms | 2.2 ms | 37.0 ms | 29.0 ms |
| an undo | 10.5 ms | 2.4 ms | 38.3 ms | 29.9 ms |

The pictures of a made-up 24x24 plain grid and fog grid match with the switch on and off (a few pixels of edge shading at most) in Chromium and Firefox, through marks, digits, conflicts, given marks, undo, redo, saved progress opened again, zoom, pan and a window resize, and with UI Tweaks' larger marks.
One difference was found: with Dark Page the board's SVG has an opaque background, so the browser smooths the text of SudokuPad's own marks with colored fringes (LCD text) and the tiles' text, which lies over nothing opaque of its own, in grey. Compared by brightness the pictures match.

## An ordinary 9x9

There is nothing worth fixing. On a made-up 9x9 with marks in every open cell, a mark, digit, undo or color takes 0.5 to 0.9 ms of script time, the conflict check
0.7 ms and a save 0.3 ms. With all our scripts on, each action takes at most 1 ms, and opening the puzzle went from about 0.63 to 0.78 s in one run each.

## Our scripts

- **Two `:has()` rules** make the browser work out styles again each time SudokuPad measures a new mark. For two marks in 1,000 cells: 0.2 s with no
  scripts, 9 s with Dark Page (`OFF_CHIPS`, #1924), 1.5 s with Auto Rules Resizer (`SHOW_WHEN`, #1925). Every other `:has()` rule on the page
  with default settings was cheap when timed alone.
- **Text Anywhere with Dark Page** reads every pen color again on each zoom or pan step: 46 ms of a step's 51 ms of script time (#1926).
- **Pen Tool Extras** searches the whole page after every change while the pen tool is off: 2 to 3 ms (#1927).
- **UI Tweaks' halo** costs 34 to 42 ms of script time per mark or digit with 2,000 cells marked (#1928).
- With those rules out and default settings, no script alone made a single mark, digit, undo, selection, color or zoom measurably slower. Larger
  digits and marks cost nothing measurable.

Not covered: rules that load only with an option on, and the open pen, text and settings panels.

## A probe mistake to avoid

`Framework` is not on `window`, so a wait for `window.Framework` never ends. `docs/research/script-costs/script-costs-trace.mjs` waits
that way, and the 39 s load in its results is its own time limit.
