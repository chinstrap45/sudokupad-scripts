# A shape that paints nothing and the label placement (#2170, 2026-12-26)

**Question.** On a puzzle wider than tall, the column labels sat several empty rows from the grid. What added the shape that pushed them out, and what does judging each shape cost?

**Evidence from the ticket.** A puzzle 18 columns by 15 rows had one shape in `#underlay`: `<rect class="board-position" width="1152" height="1152" fill="#FFFFFF00" stroke="none" y="-192">`, transparent and three rows taller than the grid at the top. `drawnBoxes` took its box, so the top labels went above it and `pairedReach` gave the bottom the same distance.

**What adds it: not found.** The recording of SudokuPad 0.621.1 (`script.js`, `puzpatcher.bundle.js`, `style.css`) holds neither the string `board-position` nor `FFFFFF00`. A made-up 18 by 15 puzzle opened on that recording has no child in `#underlay` at all, so the rect is not drawn for every non-square puzzle. `docs/research/sudokupad-theme-colors.md` saw an `underlay board-position` rect of `rgba(255, 255, 255, 0)` on the sample puzzle in 0.611.0 too. So it is not tied to a shape of puzzle: the one in the ticket is the only puzzle seen with it, and what adds it (SudokuPad's loader or that puzzle's own data) is unverified.

**Fix.** `drawnBoxes` judges a layer shape by shape, by computed style, only when the layer reaches past the grid.

**Changed 2026-12-27.** Computed style also carries SudokuPad's own settings: Hide Colours sets the `fill-opacity` of colored cells in `#underlay` to 0 (`.setting-hidecolours` in `style.css`), so labels drawn while it was on moved in and were over the cells once the colors came back. A shape is now judged by what the puzzle wrote on it and on the groups around it, its attributes and inline style. SudokuPad writes `stroke="none"` itself on a shape with no border.

**Cost, measured** (for the computed style; the written values were not measured). Headless Chromium on the recording, a made-up 70 by 70 puzzle (4,900 cells) with 5,000 extra shapes in `#underlay` reaching past the grid, the time of one `progressloaded` redraw (the labels' draw, not a page open), 5 runs each, two repeats:

| | redraw |
| --- | --- |
| before | 14 to 26 ms (first run 41 to 61) |
| after | 34 to 52 ms (first run 62 to 86) |

About 20 to 30 ms more at worst. A layer inside the grid is taken whole and costs nothing more. The large puzzle timing of `docs/agents/large-puzzle-timing.md` (Chris's Chrome) was not run.
