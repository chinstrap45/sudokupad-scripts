# Auto Color Cells paints in a layer of its own, not on the cells

Status: accepted, 2026-12-27 (Chris, 2026-12-27, #2283).

Auto Color Cells draws its colors in `#auto-color-cells-layer`, the first group inside SudokuPad's own `#cell-colors`
(`src/auto-color-cells/color-layer.js`), and sends no action to SudokuPad for them. The colors shown are worked out afresh from
the cells, the mode and the active profile after each action (`shownColors`); a cell with a visible color of the
player's shows only the player's, and a transparent one counts as none (Chris, 2026-12-29, #2339).

Why: colors put on the cells with SudokuPad's color actions were the player's as far as SudokuPad could tell. Each one was an undo step, went into the
replay and the saved progress, and could not be told from a color given by hand, so turning coloring off took shading away with
it (#2282). Keeping the button in step with Undo, Restart, reloads and opened puzzles took a history of its own, and each part of it had
bugs of its own.

Inside `#cell-colors`, not beside it, because SudokuPad and the other scripts treat that element as the colors of the board: its opacity, the stream
effects, the Screenshot, and the minimap's rule that a change there asks for no new scan (`src/large-puzzle-tools/minimap-frame.js`) all hold with no code for the layer.

Costs, accepted:

- The colors show only where the script runs: a shared replay or a page without the script has none.
- SudokuPad's select by color finds only the player's.
- A group's color cannot be taken off one cell with the color tool.
- Progress saved by an earlier version has the script's colors as the player's. `src/auto-color-cells/old-colors.js` takes them off
  once for each puzzle, only from progress saved before the first run of this version, and only the color that a cell's digit or center marks
  ask for under the saved profile the board fits.
