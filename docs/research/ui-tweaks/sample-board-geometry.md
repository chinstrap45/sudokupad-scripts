# Where SudokuPad draws its board text and cages (#1668, 2026-12-14)

Read from SudokuPad 0.620.0's `script.js` (`SvgRenderer`), `style.css` and `sudokupad-colors.css` in the live recording. UI Tweaks'
sample board (`sampleBoardSvg` in `ui-tweaks.user.js`) is drawn from these, and `live/ui-tweaks/ui-tweaks-marks.live.mjs` compares
the two within 1 board unit. A cell is 64 units.

- **Text in a cell** (given, entered digit, center mark, corner mark): `renderText` puts it at the cell's middle across and
  `0.06` of a cell below the middle down (`y = 0.56 * 64`), with `text-anchor: middle` and `dominant-baseline: middle`.
- **Corner marks**: every mark is that same text, moved by the CSS class `pm-<i>` of its place in the cell (`.pm-0 { transform:
  translate(-15px, -15px) }`, and 20 px under Large digits). The sample's marks take the same classes, so SudokuPad's own rules place
  them.
- **Alt marks** (`app-settings.js`, `altmarks`): `.setting-altmarks .cell-pencilmark[data-val="N"]` places a corner mark by its value
  (20 px apart under Large digits). The sample's marks take `cell-pencilmark` and `data-val`, so the same rules place them (#1670).
- **Compact marks** (`feature-compactmarks.js`, `compactmarks`): a run of 5 or more center marks is written as a range and
  `data-count` counts the range's characters, so the sample's `123456789` becomes `1-9` with `data-count="3"`.
- **Killer cage**: a path inset `0.08` of a cell (5.12), from the top left clockwise, `stroke-width: 1.5px`,
  `stroke-dasharray: 5 3`, `shape-rendering: geometricprecision`.
- **Cage total**: text at `(0.035, 0.15 + 0.06 * 0.2)` of a cell from its top left corner (2.24, 10.368), 13 px,
  `text-anchor: start`. The text and the box behind it both have the class `cage-label`. The box is sized from the text's `getBBox()`: same x and width, 2 lower at the top, 3 shorter,
  filled `rgba(255,255,255,0.9)`.

## The offset reported in #1670 (2026-12-14)

#1670 reported the sample's center mark a tenth of a cell higher than the board's in Chris's Windows Chrome, its corner marks higher
and larger, and a straight cut along the bottom of its corner `2`. None of the first two is there, and the third is the board's own
drawing.

- **Version captured.** The captured dialog has the Digit size select, which #1669 added, so Chris's copy was 0.1.113, not a stale
  install.
- **Positions and sizes.** The screen captures the ticket was written from were measured again as ink in each whole cell (sample
  cell 79 px, board cell 109 px): the corner marks' middles are 0.215 (sample) and 0.211 (board) of the cell's height, and the
  center marks' 0.519 and 0.538, not the reported 0.48 and 0.58. In Playwright's Chromium 156 on Windows, at the same settings and
  SudokuPad 0.620.0, each sample text's rectangle is within 0.1 board unit of the board's (`middle` baseline on both), and at
  device scale 1.25 the ink is within 0.015 of a cell.
- **What is left.** The center marks' 0.019 is 1.5 to 2 device pixels. Layout puts the two texts in the same place, so this is
  likely glyphs snapping to whole pixels at two different cell sizes. That was not proven.
- **The cut `2`** is the center mark's halo lying over the corner mark. SudokuPad draws `#cell-candidates` after
  `#cell-pencilmarks`, so the board does the same. The sample's center mark is `4567`, wide enough to reach under the `2`; the board
  cell it was compared with held `123`, which is not.
- **Ruled out**: `dominant-baseline` (`middle` on both since #1669; `central` was the sample before it) and the dialog's scaling of
  the SVG (`max-width: 100%` scales position and font alike).
