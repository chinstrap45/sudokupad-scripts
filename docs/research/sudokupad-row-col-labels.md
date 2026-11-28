# SudokuPad's Show Row/Col Labels: what it draws and which cell is 1 (2026-11-28)

Read from `feature-labelrowscols.js` (93 lines, the same bytes with and without `?v=0.616.0`) and `script.js?v=0.616.0` on
sudokupad.app, for #1264 (Adjustable Grid Labels). Read, not run: see "Not verified" below.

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

## Not verified

Nothing here was watched running. A live run on a puzzle with an outer ring would settle: the labels' computed colour, which
cell is 1 on a real such puzzle, whether `#labels-rowcol` survives `svgRenderer.clearAllLayers()` and a puzzle switch, and
whether an outside CSS rule on `#labels-rowcol` wins over the injected one.

## The Penpa UI's labels, the model Chris named

Read from `~/src/penpa-edit` at b40e6fe4. Two switches in the settings dialog, "Show board coordinates" and its sub-option
"Number the grid only" (`docs/ui/settings.js`), both saved globally in localStorage (`docs/ui/board-view.js`). With "Number
the grid only" on, labels go on all four sides and number only the rows and columns inside the thick frame; off, top and left
only, numbering every cell row and column. A square grid gets numbers on both axes. No numeric offset, and the font and
colour are fixed CSS (`.ui-grid-coordinate` in `docs/ui/desk.css`).
