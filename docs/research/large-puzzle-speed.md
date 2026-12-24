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
- **What did not help:** `will-change: transform` on the mark layers or on 10x10 tiles.
- **Opening an unplayed board** is quick: 1.4 s for the Quilt and 1.9 s for Sudokuvania 2.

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
