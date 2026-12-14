# SudokuPad's Show Row/Col Labels: what it draws and which cell is 1 (2026-11-28)

Read from `feature-labelrowscols.js` (93 lines, the same bytes with and without `?v=0.616.0`) and `script.js?v=0.616.0` on
sudokupad.app, for #1264 (Adjustable Grid Labels). Read, then run live for #1266: see "Run live" below.

- **The setting**: `Framework.addSetting({ group: 'visual', name: 'labelrowscols', content: 'Show Row/Col Labels', tag: 'toggle' })`.
  A global app setting.
- **What it draws**: numbers only, on the top and the left only. Letters for columns are in the source as a commented-out line.
  It inserts `<g id="labels-rowcol">` right after `#overlay` in the board SVG and fills it with `svgRenderer.renderText`:
  - a row label has class `rowcollabel rowlabel`, `center: [r + 0.5, -0.035]`, text `r - minRC[0] + 1`;
  - a column label has class `rowcollabel collabel`, `center: [-0.2, c + 0.5]`, text `c - minRC[1] + 1`.
  So the labels sit outside the whole grid's top and left edges (row and column 0 of the source grid), whichever row is 1.
- **Which rows and columns get a label**: only `minRC` to `maxRC` from `puzzle.getMinMaxRC()` (`script.js` line 2140). A row
  or column outside that range has no label.
- **Which cell is 1** (`getMinMaxRC`): the smallest row and column of any cell in `puzzle.cages`, and the largest for the far
  end. With no cages at all the range is the whole grid. When the puzzle has a solution whose length matches the grid, the
  range then widens to the first and last row and column that hold a non-blank solution character (`Puzzle.SolutionBlanks`).
  - Regions or cages over the 9x9 only, and a solution blank outside it: label 1 is the sudoku's first cell.
  - Any cage that reaches the outer ring (a killer cage, a cage that is not a region), or a solution digit there: label 1
    moves out to that cell.
  - There is no offset setting. The `norowcol` metadata turns off the row and column cages; it does not move the labels.
- **Styling**: one injected stylesheet, `#svgrenderer .rowcollabel { font-size: 0.9rem; }` and
  `#svgrenderer .rowlabel { text-anchor: end; }`. No colour is set, so it is what SVG text inherits.
- **When it redraws**: when the toggle turns on, and on `app.puzzle.on('progressloaded', …)`. `renderLabels` returns early
  when the labels exist and `currentPuzzle === this.labelledPuzzle`. No resize handler: the labels are in cell units.

## Run live (2026-11-28, SudokuPad 0.616.0)

Run for #1266 in headless Chromium on the recorded SudokuPad, on puzzles built with `puzzleData` (`live/puzzles.mjs`): the plain
9x9, an 11x11 whose regions cover only the inner 9x9 (an outer ring), and the same 11x11 with a cage on `[0, 3]` and `[0, 4]`.
Each finding below was run live; none contradicts spec #1264.

- **Which cell is 1** (run live): `getMinMaxRC()` gives `[[0, 0], [8, 8]]` on the 9x9, `[[1, 1], [9, 9]]` on the ring with
  regions only (label 1 on the sudoku's first row and column), and `[[0, 1], [9, 9]]` with the cage in the ring's top row: only
  the row moves out, since the cage's columns are inside the sudoku's. SudokuPad's labels then read rows 1-10 and columns 1-9.
- **The labels' colour** (run live): `fill` and `color` both compute to `rgb(0, 0, 0)`, the board SVG's own `color`. SVG text
  fills black by default rather than inheriting `color`, so a script's label takes `fill: currentColor` to follow the board's
  text colour. With Dark Page on, the board's box (`#svgrenderer`) keeps its white background and the labels stay black on it,
  so Dark Page needs no special case. Font size `0.9rem`, 14.4 board units at the page's 16px root, a cell being 64.
- **Where they sit** (run live): the board SVG's viewBox is the grid plus 16 units on every side (`-16 -16 608 608` on a 9x9),
  with `overflow: hidden`. A row label's `x` is -2.2 and its box runs from -10.2 to -2.2; a column label's box from -18.2 to
  -1.2 on y, so the top labels' boxes already reach 2 units past the margin. A label on the bottom or right fits in the same
  16-unit margin; a font much larger than SudokuPad's is clipped there.
- **The board's fit** (run live): `Framework.app.resize()` fits the board to what the board SVG draws, and grows the viewBox by 16
  units on a side whose column labels lie above or below the grid; row labels left and right of it, inside the margin, grow
  nothing. SudokuPad's own labels make it `-16 -32 608 624` on a 9x9, the board 654 px wide in place of 671 at the suite's
  1200x900; labels above and below make it `-16 -32 608 640`, 637 px. The fit runs only on SudokuPad's own resize (a window
  resize, a change of pixel ratio, and one after every puzzle load, a change in the tab included), so a group drawn after Start
  Puzzle with no load after it, as the live suite's after-start injection does, keeps the old size until the next one.
- **A script's own group in the board SVG** (run live): `svgRenderer.clearAllLayers()` leaves a `<g>` the script appended to
  the board SVG in place but removes its children, as it does `#labels-rowcol`'s. A puzzle loaded in the tab through the page's
  own loader (`loadInPlace`) keeps the group, and the puzzle triggers `reset`, `reset`, `loaded`, `progressloaded` in that
  order, so a redraw on `loaded` or `progressloaded` comes after the clear.
- **Hiding SudokuPad's labels** (run live): a stylesheet added after SudokuPad's with `#labels-rowcol { display: none; }` hides
  the group (computed `display: none`, its labels 0 wide). SudokuPad's own stylesheet sets only `font-size` and `text-anchor`,
  so nothing of SudokuPad's competes for `display`.

## Run live for #1267 (2026-11-28, SudokuPad 0.616.0)

Run in headless Chromium on the recorded SudokuPad (`npm run look`), with Adjustable Grid Labels' settings planted.

- **Why one side's labels sat further out** (run live): the script's labels' boxes were placed symmetrically (a left "1" from
  -10.2 to -2.2, a right one from 578.2 to 586.2 on a grid 576 wide), but a digit's ink sits off-centre in its advance, so
  `text-anchor: end` on the left and `start` on the right left different visible gaps (about 8 px and 3 px on the slides). The
  board font is `Tahoma, Roboto, Arial, sans-serif`. A canvas's `measureText` in the label's computed font gives the ink
  (`actualBoundingBoxLeft`, `Right`, `Ascent`, `Descent`) in board units, since the board SVG's user unit is its CSS pixel; placed
  by it, every side's ink gap read 5.12 units at 100%, 150% and 200%, and 3 px on the slide's pixels on all four sides.
- **The fit and a larger font** (run live): after a window `resize`, SudokuPad's fit gave `-32 -32 640 640` on the 9x9 with labels on
  all four sides at 100% and 150%, and `-32 -48 640 672` at 200%: it grows the viewBox in 16-unit steps to hold what is drawn, on
  the left and right as well as above and below. No label's ink was outside the viewBox at any of the three sizes.
- **SudokuPad's labels shown again** (run live): with the hiding rule removed, `#labels-rowcol` computes `display: inline`, an SVG
  `<g>`'s own, not `block`.

## Run live for #1285 (2026-11-28, SudokuPad 0.616.0, script at 0.2.3)

Chris's example, https://sudokupad.app/hba1a9t660 (a 9x9, 576 units, with an art frame): bounding boxes of the board SVG's layers in board units.

| Layer | x | y |
| --- | --- | --- |
| `#underlay` | -28 to 605 | -31 to 607 |
| `#overlay` | -32 to 608 | -32 to 608 |
| the script's label group | -13 to 589 | -18 to 595 |

The labels sat about 5 units outside the grid, as designed (`LABEL_GAP`), while the art reached 32 units outside it, so the numbers were drawn on the frame.
The labels' offset from the grid is now the drawing's reach on that side plus the gap; `getBBox()` of each child of the board SVG, mapped to board units through
`getScreenCTM()`, gives the reach. With a rect planted in `#overlay` 32 units above the grid (live test `adjustable-grid-labels-reach.live.mjs`) the top labels sit
32 units further up and no label is outside the board's box at 100% or 200% font size after SudokuPad's resize refit.

## Run live for #1291 (2026-11-28, SudokuPad 0.616.0, script at 0.2.4)

Chris's example, https://sudokupad.app/hba1a9t660 under Dark Page: the labels were cut at the white box's edge. Reproduced with `openWith` of
`dark-page.user.js` and
`adjustable-grid-labels.user.js` at each install timing:

| mode | board SVG viewBox | label group extent (left, top, right, bottom) |
| --- | --- | --- |
| document-idle | -64 -64 704 704 | -45 -50 621 627 |
| before-start | -48 -48 672 672 | -45 -50 621 627 |
| after-start | -48 -48 672 672 | -45 -50 621 627 |

At the last two, SudokuPad's fit came before the labels were drawn out past the art, so the box (-48) stopped short of the labels (-50) and nothing asked
for a new fit. The SVG's box clips what is drawn on any page, and Dark Page's white box only shows the edge. The script now sends a window `resize` when a
draw changes the group's extent and the labels reach past the viewBox or take less room than before (live test `adjustable-grid-labels-refit.live.mjs`).

## The Penpa UI's labels, the model Chris named

Read from `~/src/penpa-edit` at b40e6fe4. Two switches in the settings dialog, "Show board coordinates" and its sub-option
"Number the grid only" (`docs/ui/settings.js`), both saved globally in localStorage (`docs/ui/board-view.js`). With "Number
the grid only" on, labels go on all four sides and number only the rows and columns inside the thick frame; off, top and left
only, numbering every cell row and column. A square grid gets numbers on both axes. No numeric offset, and the font and
colour are fixed CSS (`.ui-grid-coordinate` in `docs/ui/desk.css`).

## `getElem` on a puzzle with no fog (#1660, 2026-12-13, SudokuPad 0.620.0)

Read from `feature-fog.js`. Fog listens to `progressloaded` (and `start`, `loaded`, `replaydone`) on every puzzle, and its
`renderFog` calls `initFog`, which now calls `svgRenderer.getElem()` before it asks whether the puzzle has fog. In 0.611.0 (the newest
earlier copy at hand, in sudokupad-art's recording) it asked first, so a fog-less puzzle never reached `getElem` there. A test that replaces `getElem` with a throwing function during a
redraw therefore has to let SudokuPad's own callers through (`live/adjustable-grid-labels/adjustable-grid-labels-off-button.live.mjs`).
