# How other UIs highlight a row or column header (2026-11-29)

Question: Adjustable Grid Labels tints the band cell of the row and column under the mouse (10% light, 20% under Dark Page, instant).
Chris finds it slightly motion sickening; a delay before showing was tried on penpa-edit and felt bugged. What do established UIs do?

Web research by a subagent, about a dozen pages read. Nothing here was tried by hand in the products.

| Product | Trigger | Look | Transition |
|---|---|---|---|
| Excel, default | Selection only: the selected cell's headers change colour | Tint not verified | Not stated |
| Excel "Focus Cell" (2024) | Active cell; off by default | Row and column bands in a fainter shade of a chosen colour | Not stated |
| Handsontable | Selection (`currentHeaderClassName`, default `ht__highlight`; row and column classes default to none) | Flat `#E7E8EF` row, `#F9F9FB` column in the docs' example | None stated |
| AG Grid | Hover. Row highlight on by default; column highlight (`columnHoverHighlight`) off by default | Theme colours | None stated; a class is added by script |
| DataTables | Hover (rows by class; the column example on `mouseenter`) | About 5% flat tint | None: the class is swapped at once |
| Nonogram Revisited | Hover, an optional setting ("Highlight row & column") | Tint | Not stated |
| logic-puzzles-online nonogram | Hover (last tap on touch): row and column tinted along with their clues | Tint | Not stated |

Sources: <https://techcommunity.microsoft.com/blog/excelblog/focus-cell-is-now-generally-available-everywhere/4303454>,
<https://handsontable.com/docs/javascript-data-grid/api/options/>, <https://www.ag-grid.com/javascript-data-grid/row-styles/>,
<https://datatables.net/examples/core/api/highlight.html>, <https://nonogramrevisited.com/manual/>, <https://logic-puzzles-online.com/nonogram/>.

## Patterns, most common first

1. The header highlight follows the selected cell, not the mouse (Excel, Handsontable; Excel's Focus Cell is opt-in on top).
2. A hover highlight is a very faint flat tint applied at once (DataTables about 5%; AG Grid rows).
3. A hover highlight of a column, or of row and column together, is an opt-in setting (AG Grid, Nonogram Revisited, Excel Focus Cell).
4. Puzzle sites that do follow the mouse tint the clues along with the row and column (two nonogram sites).
5. Material Design: hover overlays are low opacity (4%, 8%, 12% in Material 2; 8% in Material 3) and fade in and out
   (<https://m2.material.io/design/interaction/states.html>, <https://m3.material.io/foundations/interaction/states/state-layers>).
   No official figure for the fade was found; one secondary page uses 100 ms.

## Guidance

WCAG 2.3.3 (Animation from Interactions) covers motion animation. By its definition a colour or opacity change with no change of size,
shape or position is not motion animation, so an instant tint is outside it (our reading; the page does not mention hover).
No source was found that recommends anything specific for a highlight that tracks the pointer.

## Not checked

lichess, chess.com, NYT games, sudoku.com, f-puzzles, SudokuPad, Penpa+, puzz.link, Simon Tatham's puzzles, nonograms.org, Pixelogic;
Google Sheets, LibreOffice Calc and Apple Numbers from a primary source; MUI DataGrid, Tabulator, Carbon, Fluent, Apple HIG, Nielsen Norman Group.

## What it suggests for us

Our 10% and 20% are two to four times the strength the hover examples use (about 5% to 8%). The two best-supported moves are a fainter
tint, and tying the highlight to the selected cell instead of the mouse.
