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
