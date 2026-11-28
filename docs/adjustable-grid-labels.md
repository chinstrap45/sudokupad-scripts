# Adjustable Grid Labels

> [!WARNING]
> **This script can break at any time, and there are no guarantees.** It relies on SudokuPad's internals, which aren't a public API, so any SudokuPad update can break it without notice.

The full reference. What a solver sees is in the README's script notes; this page adds how it does it. What every script shares,
the guard and its notice bar, is in [What every script shares](shared.md).

Adjustable Grid Labels draws a number beside every row and column of the grid, on all four sides, in a group of its own in the
board SVG. It never changes SudokuPad's own labels or their setting; it hides them while its labels show. Its settings dialog picks
the sides and the font size, or turns the labels off, and its **Pick r1c1** and **Reset** buttons move label 1 to a cell of the solver's choice (see "The pick").

## Where label 1 sits

The **r1c1 cell** is the first row and column of SudokuPad's `app.puzzle.getMinMaxRC()`, read at every redraw, so it is where
SudokuPad's own Show Row/Col Labels puts 1. That range is the smallest and largest row and column of any cage (regions included),
widened by a solution's non-blank digits (`docs/research/sudokupad-row-col-labels.md`):

- a plain grid: the top-left cell;
- an **outer ring** whose regions cover only the sudoku: the sudoku's first row and column;
- a cage or a solution digit in the ring: the row or column it reaches moves out to it.

Before a pick, and after Reset, that is the whole rule; a **pick** overrides it (see "The pick").

A row's label is its distance from the r1c1 row plus 1, and a column's likewise, so the rows and columns before label 1 read 0, -1
and so on, and those past the sudoku count on. Unlike SudokuPad's labels, which stop at the range, every row and column is labelled.

## How the labels are drawn

- **Where**: in `<g id="adjustable-grid-labels">`, the **label group**, the last child of the board SVG (`#svgrenderer`), on the
  sides the settings have on. Each label's ink is 0.08 of a cell (5.12 units) from the grid's edge on every side, and centred on its
  row or column. A digit's ink sits off-centre in its box, a "1" most, so a label placed by its box (as SudokuPad's are, by
  `text-anchor`) sits further out on one side than the other. The script measures each label's ink in its computed font with a canvas (`measureText`'s
  `actualBoundingBox*`) and draws it from its start on its baseline (`text-anchor: start`, `dominant-baseline: alphabetic`).
- **Outside the puzzle's art**: a side's labels sit just outside the furthest thing SudokuPad draws on that side, with the same
  0.08 of a cell between the two. The script reads the bounding box of each of SudokuPad's layers in the board SVG (`#underlay`,
  `#overlay`, the arrows, cages and the rest, never the solver's own marks (pen strokes, highlights, errors, pencil marks, candidates, values), its own label group or SudokuPad's hidden `#labels-rowcol`) at every redraw,
  and a side's whole line moves out together by how far the drawing goes past the grid's edge there. A side where nothing is drawn
  past the grid keeps its place, and so does a puzzle with nothing drawn outside the grid. There is no limit on how far a side moves.
- **Look**: the font size the settings give, a percent of SudokuPad's own label size, `0.9rem` (14.4 units on a cell of 64), in
  the board's font, and `fill: currentColor`, the board's text color, which is what SudokuPad's labels compute to. With Dark Page
  the board's box stays white, so the labels stay black on it.
- **Hover band**: while the pointer is over a cell, a rounded band sits behind that cell's row and column labels on every side that is on:
  `rgba(17, 24, 39, .20)`, or `rgba(255, 255, 255, .30)` while Dark Page's `--dark-page-color` is set on the page. A band is a cell long
  less 4% of a cell at each end, and as deep as its side's widest label's ink plus 6% of a cell each side. It is a `rect` in the label
  group, drawn before the numbers, so they keep their color and weight, and it takes no pointer. It follows the pointer only, never the
  selected cell, and shows in pick mode. It is cleared when the pointer is off the grid, off the board or leaves the page, and with Show
  labels off. Two window listeners in the capture phase, `pointermove` and `pointerout`, only read the pointer and stop nothing; they are
  on while the labels show and off otherwise.
- **SudokuPad's labels**: one style rule, `#labels-rowcol { display: none !important; }`, in `<style id="adjustable-grid-labels-style">`.
- **When**: at startup once a puzzle is loaded, and on the puzzle's `progressloaded` event, which ends every load, so a puzzle opened or
  changed in the tab is labelled again. SudokuPad's `clearAllLayers` on a load empties the group and the redraw fills it. The labels
  are in cell units, so a window resize needs no redraw.
- **The board's size**: SudokuPad fits the board to what it draws, in steps of a quarter cell (16 units), as it makes room above
  for its own labels. With all four sides at the default size the viewBox grows a step on every side (`-32 -32 640 640` on a 9x9
  in place of `-16 -16 608 608`), so the grid is about 5% smaller than with no labels; at 200% it grows another step above and
  below (`-32 -48 640 672`), and no label is clipped at any size the slider offers. A side with no labels gets no step. SudokuPad
  fits on its own resize, which follows every puzzle load; a Save sends a window `resize` so the board refits at once.
  A redraw that changes the labels' extent sends a `resize` too when they now reach past the viewBox, as they do when SudokuPad's
  last fit came before the labels were drawn out past the puzzle's art, or when they take less room than before. A redraw that
  changes nothing, and a puzzle with nothing outside the grid, send none.

## Settings

The entry **Adjustable Grid Labels** in the Experimental group of SudokuPad's settings opens the script's dialog, the shared
settings dialog (Copy and Paste settings, Save, Cancel, Restore defaults, the error log). It has:

| Setting | Key | Default | Values |
| --- | --- | --- | --- |
| Show labels | `AdjustableGridLabels_show` | on | on or off |
| Sides: Top, Bottom, Left, Right | `AdjustableGridLabels_top`, `_bottom`, `_left`, `_right` | all on | on or off each |
| Font size | `AdjustableGridLabels_fontSize` | 100 | 50 to 200, in steps of 10: a percent of SudokuPad's `0.9rem` |

- **Global**: one value for every puzzle, saved through SudokuPad's store in a `{ v, data }` envelope (ADR 0008). A value at its
  default is saved as no key, and Copy settings writes each one by its key, defaults included.
- **Applied on Save**: the dialog edits a draft; Save writes it, redraws the labels and refits the board. Cancel (or Escape) drops
  it, and Restore defaults puts the draft back to the defaults for Save to keep.
- **Show labels off** removes the label group and the rule that hides SudokuPad's labels, so SudokuPad's own show again if its
  Show Row/Col Labels is on, and a reader of the r1c1 attributes falls back to SudokuPad's rule. On again draws them and hides
  SudokuPad's.
- **A malformed saved value** (a side that is not a boolean, a size off the slider's steps) reads as its default; the value is kept
  under `<key>_unreadable` and a console warning names it, as every script's settings do (ADR 0008). The other settings stand.

## The pick

**Pick r1c1** and **Reset** are buttons in the settings dialog, in a row of their own labelled r1c1 under Font size, apart from the Save row. They act at once, on the open puzzle, and are no part
of the dialog's draft: Save and Cancel do not touch a pick.

- **Pick r1c1** closes the dialog (as Cancel does, so unsaved choices in it are dropped) and turns **pick mode** on. The next primary
  press on a cell makes that cell the r1c1 cell and redraws the labels, and ends pick mode; the cell is found from the press's point, so
  a press on a cell picks it whatever element is on top of it (a Text Anywhere note). Escape ends it with nothing changed, and so does a
  press that is not on a cell (off the board, or on the grid's margin or a label) and a press with any other button than the primary, as
  any press ends edit mode in the scripts with a panel; that press does nothing else either. No other key ends it.
- **Off while Show labels is**: with the saved Show labels off, or the `pick` feature off, Pick r1c1 and Reset are disabled.
- **Reset** forgets the puzzle's pick, so label 1 returns to `getMinMaxRC()`'s rule, and removes its saved row.
- **Pick mode shows**: `crosshair` over the board (`html.adjustable-grid-labels-picking #svgrenderer`) and a line of text,
  `#adjustable-grid-labels-pick-line`, at the top of the page. Both are gone when pick mode ends.
- **The pick press only picks**: a capture-phase `pointerdown` on the window, stopped and default-prevented, which also stops its
  `mousedown` and `mouseup`, so no digit, selection, pen mark or line erase results. The `click` that follows that press is dropped
  too (Pen Tool Extras' panel buttons act on a click), and only that one: the drop ends once the press's release has been handled, so a
  click a key makes later is left alone. No right-button drag is involved.
- **Pen Tool Extras**: while pick mode is on the script holds the shared press marker (`lib/press-claim.js`,
  `data-sudokupad-scripts-press-claimed` on `<html>`), so Pen Tool Extras' window listeners stand down in any install order.
- **Saved** per puzzle under `AdjustableGridLabels_pick_<puzzle id>` as `{ row, col }`, the picked cell's own row and column in the grid,
  not a shift from SudokuPad's rule, in a `{ v, data }` envelope (ADR 0008). The index `AdjustableGridLabels_pickIndex` keeps the newest
  50 puzzles' picks (`lib/puzzle-index.js`): the 51st drops the oldest, and a puzzle opened moves to the newest end. A puzzle with no pick
  has no row, and Reset leaves no index entry for it. An index that is not a list of puzzle keys reads as none (kept under
  `<key>_unreadable`, with a console warning), so the next pick starts a new one. A saved pick that is not a row and column of whole numbers reads as no pick (kept
  under `<key>_unreadable`, with a console warning), and so does one outside the grid the puzzle has now.
- **The attributes** below follow the pick and Reset.

## The r1c1 attributes

Every redraw writes the r1c1 cell's row and column (the pick, else SudokuPad's rule), counted from 0 at the grid's top-left cell, on the label group:

| Attribute | Value |
| --- | --- |
| `data-r1c1-row` | the r1c1 cell's row, from 0 |
| `data-r1c1-col` | the r1c1 cell's column, from 0 |

The stream rig's viewer highlights (caneff/twitch-rules-scroller#1563) read them, so the group's id (`adjustable-grid-labels`) and
the two attribute names are fixed: after release they change only with a note on that issue. A reader that finds no group falls
back to SudokuPad's own rule.

## When SudokuPad changes

Five **features**, each turned off alone:

- `labels` needs `Framework.app.svgRenderer.getElem`, `Framework.app.svgRenderer.constructor.CellSize`, `app.puzzle.getMinMaxRC`
  and `app.puzzle.on`. A missing one turns the labels off at startup with a skip line and the notice bar, and the style rule never
  goes in, so SudokuPad's own labels show as its setting says. A throw while drawing turns the feature off the same way and removes
  the group and the rule.
- `saved settings` needs `Framework.getData`. Without it the labels draw with the defaults.
- `pick`, Pick r1c1, Reset, pick mode and the saved picks, needs `Framework.getData`, `Framework.setData`, `Framework.removeData`,
  `Framework.app.svgRenderer.getElem`, `Framework.app.svgRenderer.constructor.CellSize` and `app.puzzle.on`. A missing one, or a throw
  in picking or in reading a saved pick, turns the pick off alone: pick mode ends, and the labels go on drawing from SudokuPad's rule.
- `hover band` needs `Framework.app.svgRenderer.getElem` and `Framework.app.svgRenderer.constructor.CellSize`. A missing one, or a throw in the
  band, turns the band off alone: its listeners come off and the labels go on. The labels turning off takes the band's listeners with them.
- `settings`, the entry and the dialog, needs `Framework.addSetting`, `Framework.showDialog`, `Framework.closeDialog`,
  `Framework.setData` and `Framework.removeData`. Without one there is no entry, and the labels still draw with what was saved.
