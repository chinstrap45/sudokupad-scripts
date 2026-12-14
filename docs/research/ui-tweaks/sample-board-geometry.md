# Where SudokuPad draws its board text and cages (#1668, 2026-12-14)

Read from SudokuPad 0.620.0's `script.js` (`SvgRenderer`), `style.css` and `sudokupad-colors.css` in the live recording. UI Tweaks'
sample board (`sampleBoardSvg` in `ui-tweaks.user.js`) is drawn from these, and `live/ui-tweaks/ui-tweaks-marks.live.mjs` compares
the two within 1 board unit. A cell is 64 units.

- **Text in a cell** (given, entered digit, center mark, corner mark): `renderText` puts it at the cell's middle across and
  `0.06` of a cell below the middle down (`y = 0.56 * 64`), with `text-anchor: middle` and `dominant-baseline: middle`.
- **Corner marks**: every mark is that same text, moved by the CSS class `pm-<i>` of its place in the cell (`.pm-0 { transform:
  translate(-15px, -15px) }`, and 20 px under Large digits). The sample's marks take the same classes, so SudokuPad's own rules place
  them. SudokuPad's "altmarks" setting places a mark by its value instead; the sample does not follow it.
- **Killer cage**: a path inset `0.08` of a cell (5.12), from the top left clockwise, `stroke-width: 1.5px`,
  `stroke-dasharray: 5 3`, `shape-rendering: geometricprecision`.
- **Cage total**: text at `(0.035, 0.15 + 0.06 * 0.2)` of a cell from its top left corner (2.24, 10.368), 13 px,
  `text-anchor: start`. The box behind it is sized from the text's `getBBox()`: same x and width, 2 lower at the top, 3 shorter,
  filled `rgba(255,255,255,0.9)`.
