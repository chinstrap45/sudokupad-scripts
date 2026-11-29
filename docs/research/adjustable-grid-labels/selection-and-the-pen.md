# Following the selection, and where the pen puts a press (#1326)

Read from sudokupad.app source at v0.616.0 on 2026-11-29 (`script.js`, `tool-pen.js`, `feature-showseencells.js`), and run on the
recorded page the same day (headless Chromium, Adjustable Grid Labels alone). Nothing of SudokuPad's is quoted past names.

## The selection's events

- `Puzzle.act` runs the action, then `trigger('act', act, action)`, so a handler of `app.puzzle.on('act', ...)` sees `selectedCells`
  already changed. `action.type` is `select`, `deselect`, `undo`, `redo` and the rest.
- SudokuPad's own Show Seen Cells follows the selection exactly so: it repaints on an `act` of `select`, `deselect`, `undo` or `redo`,
  and on `progressloaded`, and removes itself with `app.puzzle.off`.
- `Puzzle.select` and `Puzzle.deselect` both go through `act`. `clearSelection` runs without one only inside `clearPuzzle`, which a
  restart reaches after its own `deselect` act, and a puzzle load (`applyState`), which ends with `progressloaded`.
- A tool change runs `toolExecHandler('handleToolEnter')` after setting `app.tool`, which triggers `tool-handleToolEnter` on the app.

## The pen and the selection (run)

- Turning the pen on keeps an earlier selection. Every pen mark is one group: `groupstart`, `deselect`, `select` of the marked cells,
  `pen` with the value, `deselect`, `groupend`. So after any pen mark nothing is selected.
- Escape under the pen sends a `deselect`; Ctrl+A under the pen selects every cell, and that selection stays until the next mark.

## Where the pen put a press

- A click: `clickCell` runs on release and marks the cell middle (`5`, `6`) or one edge X (`3` right, `4` bottom, `b` left border,
  `c` top border; see `docs/research/sudokupad-pen-edge-marks.md`). The `select` before the `pen` act names the cell the mark is
  stored on, so the cell and the value give the snapped spot. Run: a click at the right edge of r4c5 sent `sl:r4c5` then `pe:3`; a
  click at the left border of row 4 sent `pe:b` on r4c1; a click exactly on a corner is an edge X (`pe:3`).
- A line: `handleDragMove` keeps the snapped start as `currentPath[0]`, a cell middle (`.5` in both) for a centre line or a grid
  point (whole numbers) for an edge line, in cell units from the grid's top left. `handleDragEnd` sends the line's acts and only then
  calls `lineReset`, so an `act` handler reads `app.tools.pen.currentPath[0]` while it is still set. Run: a drag from grid point
  (2, 2) to (2, 4) drew an edge line (`pe:8` on r2c3 and r2c4), and the mark went on the corner's two rows and two columns.
- Pen Tool Extras' own corner and edge values are not in SudokuPad's table; both scripts read where they sit from `lib/pen-marks.js`.
- A held Ctrl, Shift or Alt puts the corner, centre or colour tool on for the moment (`changeTool(tool, true)`): `prevTool` holds the
  own tool until the key is let go, and both the switch and the way back fire `tool-handleToolEnter`.
- A pen mark's acts run inside `groupstart` and `groupend`, which set and clear `Puzzle.inGroup`, so a select there is the pen's and a
  select with `inGroup` false is the solver's.
