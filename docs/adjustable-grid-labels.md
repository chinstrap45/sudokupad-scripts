# Adjustable Grid Labels

> [!WARNING]
> **This script can break at any time, and there are no guarantees.** It relies on SudokuPad's internals, which aren't a public API, so any SudokuPad update can break it without notice.

The full reference. What a solver sees is in the README's script notes; this page adds how it does it. What every script shares,
the guard and its notice bar, is in [What every script shares](shared.md).

Adjustable Grid Labels draws a number beside every row and column of the grid, on all four sides, in a group of its own in the
board SVG. It never changes SudokuPad's own labels or their setting; it hides them while its labels show. It has no settings yet:
the settings dialog (#1267) and the pick of the r1c1 cell (#1268) are still to come.

## Where label 1 sits

The **r1c1 cell** is the first row and column of SudokuPad's `app.puzzle.getMinMaxRC()`, read at every redraw, so it is where
SudokuPad's own Show Row/Col Labels puts 1. That range is the smallest and largest row and column of any cage (regions included),
widened by a solution's non-blank digits (`docs/research/sudokupad-row-col-labels.md`):

- a plain grid: the top-left cell;
- an **outer ring** whose regions cover only the sudoku: the sudoku's first row and column;
- a cage or a solution digit in the ring: the row or column it reaches moves out to it.

A row's label is its distance from the r1c1 row plus 1, and a column's likewise, so the rows and columns before label 1 read 0, -1
and so on, and those past the sudoku count on. Unlike SudokuPad's labels, which stop at the range, every row and column is labelled.

## How the labels are drawn

- **Where**: in `<g id="adjustable-grid-labels">`, the **label group**, the last child of the board SVG (`#svgrenderer`). A row
  label ends 0.035 of a cell left of the grid (SudokuPad's own gap), or starts that far right of it; a column label is centred 0.15
  of a cell above or below it. All sit in the board's 16-unit margin, which `overflow: hidden` clips.
- **Look**: SudokuPad's own label size, `0.9rem` (14.4 units on a cell of 64), in the board's font, and `fill: currentColor`, the
  board's text color, which is what SudokuPad's labels compute to. With Dark Page the board's box stays white, so the labels stay
  black on it.
- **SudokuPad's labels**: one style rule, `#labels-rowcol { display: none !important; }`, in `<style id="adjustable-grid-labels-style">`.
- **When**: at startup once a puzzle is loaded, and on the puzzle's `progressloaded` event, which ends every load, so a puzzle opened or
  changed in the tab is labelled again. SudokuPad's `clearAllLayers` on a load empties the group and the redraw fills it. The labels
  are in cell units, so a window resize needs no redraw.
- **The board's size**: each draw ends with SudokuPad's own `app.resize()`. SudokuPad fits the board to what it draws and makes room
  for the column labels, a quarter cell above and below the grid, as it makes room above for its own labels: a 9x9 board is about
  5% smaller than with no labels (637 px wide in place of 671 at 1200x900), and takes that size at once, not at the next resize.

## The r1c1 attributes

Every redraw writes the r1c1 cell's row and column, counted from 0 at the grid's top-left cell, on the label group:

| Attribute | Value |
| --- | --- |
| `data-r1c1-row` | the r1c1 cell's row, from 0 |
| `data-r1c1-col` | the r1c1 cell's column, from 0 |

The stream rig's viewer highlights (caneff/twitch-rules-scroller#1563) read them, so the group's id (`adjustable-grid-labels`) and
the two attribute names are fixed: after release they change only with a note on that issue. A reader that finds no group falls
back to SudokuPad's own rule.

## When SudokuPad changes

One **feature**, `labels`, needs `Framework.app.svgRenderer.getElem`, `Framework.app.svgRenderer.constructor.CellSize`,
`app.puzzle.getMinMaxRC`, `app.puzzle.on` and `app.resize`. A missing one turns the labels off at startup with a skip line and the notice bar,
and the style rule never goes in, so SudokuPad's own labels show as its setting says. A throw while drawing turns the feature off
the same way and removes the group and the rule.
