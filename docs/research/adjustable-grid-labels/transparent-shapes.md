# A shape that paints nothing and the label placement (#2170, 2026-12-26)

**Question.** On a puzzle wider than tall, the column labels sat several empty rows from the grid. What added the shape that pushed them out, and what does judging each shape cost?

**Evidence from the ticket.** A puzzle 18 columns by 15 rows had one shape in `#underlay`: `<rect class="board-position" width="1152" height="1152" fill="#FFFFFF00" stroke="none" y="-192">`, transparent and three rows taller than the grid at the top. `drawnBoxes` took its box, so the top labels went above it and `pairedReach` gave the bottom the same distance.

**What adds it: not found.** The recording of SudokuPad 0.621.1 (`script.js`, `puzpatcher.bundle.js`, `style.css`) holds neither the string `board-position` nor `FFFFFF00`. A made-up 18 by 15 puzzle opened on that recording has no child in `#underlay` at all, so the rect is not drawn for every non-square puzzle. `docs/research/sudokupad-theme-colors.md` saw an `underlay board-position` rect of `rgba(255, 255, 255, 0)` on the sample puzzle in 0.611.0 too. So it is not tied to a shape of puzzle: the one in the ticket is the only puzzle seen with it, and what adds it (SudokuPad's loader or that puzzle's own data) is unverified.

**Fix.** `drawnBoxes` judges a layer shape by shape, only when the layer reaches past the grid. A color or a stroke's width is the one written on the shape, else its computed one; opacity, `display` and `visibility` count only as the puzzle wrote them.

**Why not computed style alone (2026-12-27).** It also carries SudokuPad's own settings: Hide Colours sets the `fill-opacity` of colored cells in `#underlay` to 0 (`.setting-hidecolours` in `style.css`), so labels drawn while it was on moved in and were over the cells once the colors came back. What is written on the shape alone is not enough either: SudokuPad writes an arrow's color on its `<g>`, and no stroke on a text, which `style.css` gives a white one 0 px wide.

**Cost, measured** (2026-12-27). Headless Chromium on the recording, a made-up 70 by 70 puzzle (4,900 cells) with 5,000 extra shapes in `#underlay` reaching past the grid, the time of one `progressloaded` redraw (the labels' draw, not a page open), 6 runs each, two repeats:

| | redraw |
| --- | --- |
| released version, no judging | 28 to 40 ms (first run 65 to 71) |
| this rule | 73 to 80 ms (first run 108 to 109) |

A layer inside the grid is taken whole and costs nothing more. The large puzzle timing of `docs/agents/large-puzzle-timing.md` (Chris's Chrome) was not run.

**With strokes counted (#2230, 2026-12-27).** A shape's box now takes half its stroke, so a layer inside the grid is also searched for strokes that may pass the edge, and in a layer that reaches past the grid a shape further inside than the widest stroke is no longer judged. One `progressloaded` redraw on a made-up 70 by 72 puzzle, headless Chromium, 80 runs each in turn, on a loaded machine (load 15 to 35), median and lowest:

| 5,040 shapes in `#underlay` | before | with strokes |
| --- | --- | --- |
| none | 55 ms, 42 | 55 ms, 40 |
| a color in every cell | 61 ms, 41 | 61 ms, 42 |
| the same, one shape with a border | 76 ms, 53 | 76 ms, 60 |
| a bordered shape in every cell | 74 ms, 59 | 75 ms, 59 |
| the same, moved one row up past the grid | 148 ms, 126 | 139 ms, 88 |
