# What the scripts change in SudokuPad

Every SudokuPad method a script replaces and every SudokuPad member it writes, one row each, so "what we change in SudokuPad" is one
file (#1579). `test/sudokupad-changes.test.js` fails when a script's code has a change with no row here, or a row names a change no
script makes. A row is one script, one member and one kind; the owner and the reason are for the reader, and the test checks only that
they are filled. The kinds:

- `replaces`: a `.wrap(owner, 'method', ...)` call, or Pen Tool Extras' `withOwnProperty(owner, 'name', ...)`, which puts a value or
  method on the tool for the length of one call. A member changed both ways in a script has one row.
- `writes`: an assignment to a member of the app, its puzzle, a tool or the large puzzle feature, read off the receivers named in the
  test (`app`, `app.puzzle`, `puzzle`, `tool`, `ToolLetter.tool`, `ToolPen.tool`, `feature`) with `=`, `+=`, `||=`, `&&=` or `??=`
  (`app.puzzle.inGroup = true`, or `puzzle.undoStack.length = 0` for a stack emptied in place). A method assigned this way is a write.

A change the test cannot see is not listed: a write through another name for the same object (`const p = app.puzzle; p.x = 1`) or by
`obj['x'] = ...`, and a call to a SudokuPad method that changes its state (`undoStack.pop()`, `replayStack.unshift()`). A `.wrap(` or
`withOwnProperty(` call whose member is not a quoted name makes the test throw. `types/sudokupad.d.ts` lists the members the scripts
only read. `color-by-digit.user.js` is frozen and left out.
Puzzle History's restore dialog stops the save SudokuPad still waits to make (`throttledSaveProgress.stop()`), and to read what the fog of a
board it draws has lifted from it puts that board in `Framework.app` for the length of one call. The moves are played on a grid and puzzle of its own, made
with SudokuPad's classes, so what it writes there is not SudokuPad's board. Its pictures call `PuzzleTools.puzzleToSvg`, which changes the board SVG's attributes and puts
them back before anything is painted. Large Puzzle Tools' minimap calls it too, and watches the board's SVG for changes other than that one's.
Large Puzzle Tools' mark tiles put the attribute `data-large-puzzle-tools-tiled` on SudokuPad's own center and corner marks (`#cell-pencilmarks`, `#cell-candidates`) once a copy is drawn in a tile over the board, which a rule scoped to `#board #svgrenderer` switches off; the marks are neither replaced nor written to.
Adjustable Grid Labels sets the size of SudokuPad's own background picture (its `x`, `y`, `width` and `height`) to the board's box without labels, when SudokuPad put it back as big as the board with them (#2230).
Every SudokuPad script that runs, on its own or as a Megapack part that is on, through `onSudokuPad` (`lib/boot.js`), turns SudokuPad's snow off (Chris, 2026-12-25): it calls SudokuPad's own `Framework.features.seasonal.removeSnow` and hides the snow button with a style. No setting is saved, so the snow is back without the scripts.
Auto Color Cells puts a group of its own, `#auto-color-cells-layer`, first inside SudokuPad's layer of cell colors (`#cell-colors`), and draws its colors there with SudokuPad's `renderCellWedge`. The only colors it changes on the cells are those its earlier versions put there: it takes them off a puzzle once, with SudokuPad's own actions, and then has SudokuPad save the progress (`saveProgress(true)`) (#2283).
Pen Tool Extras puts one color action (`pc`) before the first pen stroke of a solve that has none before it, in SudokuPad's undo, redo and replay stacks (`undoStack.splice()` and the others), and raises the action count of the saved states after it (`stateStack`); the replay stack is what SudokuPad saves, so the action stays in the saved solve (#2345). It puts none when the color SudokuPad's replay shows at that stroke is not the one on the board, since an Undo has changed it (#2356). It also removes SudokuPad's line preview (`.penhint`) of a drag a key cut short, and calls the pen tool's `handleDragEnd` where a held key kept the release from it (#2346).
Large Puzzle Tools switches SudokuPad's own `largepuzzle` setting on through `Framework.setSetting`, once, the first time it runs.

The Puzzle Megapack (`puzzle-megapack.user.js`) holds the other scripts' code, so their rows below are its rows too; its own
code replaces and writes nothing in SudokuPad, except that its Paste adds UI Tweaks' color pages to SudokuPad's saved palette (`ToolColor_palette`).

Each row is a candidate for reading SudokuPad's own state instead of replacing it.

| Script | Owner | Member | Kind | Why |
|---|---|---|---|---|
| `adjustable-grid-labels.user.js` | `app.svgRenderer` | `getContentBounds` | replaces | Leaves the script's labels and frame, and the labels of SudokuPad's own that the script hides, out of the bounds while the script's are hidden (in a copy of the board), so the Screenshot's Trim Whitespace leaves no strip where the labels stand; on the page, where they show, it answers as before. |
| `adjustable-grid-labels.user.js` | `Framework.features.screenshot` | `setOption` | replaces | With Trim Whitespace on, hides the labels while SudokuPad takes the picture's shape from the board, and has it take the shape again when Trim is switched, so a grid that is not square gets no strips. |
| `auto-rules-resizer.user.js` | `app` | `resize` | replaces | Measures the controls column with its fit off, so the taller rules pane does not shrink the column, and with the pane at the size it had when it was fitted, so rules that change do not rescale the column. A new fit has every set of a puzzle's rules (`metadata.grids`) in the pane while SudokuPad measures it, and takes them out before the page is drawn. |
| `large-puzzle-tools.user.js` | large puzzle feature | `handleMousemove` | replaces | Drops the feature's right-button move at zoom 1, so the board cannot be panned off centre (the same wrap as UI Tweaks', from `lib/right-drag.js`); a second wrap ends the app's wait for a press and hold (`clearTimeout(app.longInputTimoutId)`) once a drag pans. |
| `large-puzzle-tools.user.js` | `app` | `waitingForDoubleInput` | writes | Set to false once a right-drag pans the board, so the drag is not the first press of a double press. |
| `large-puzzle-tools.user.js` | large puzzle feature | `handleZoomInOut` | replaces | Puts the board back at the centre when a zoom returns to 1. |
| `large-puzzle-tools.user.js` | large puzzle feature | `panPos` | writes | Sets the pan to the centre when the board lock is in force, to the spot a press on the minimap centres, and to where a two-finger scroll moves the board. |
| `large-puzzle-tools.user.js` | `Framework.features.conflictchecker` | `checkConflicts` | replaces | Skips the full conflict check while a replay plays with the cell rendering off (saved progress loading), so a puzzle with a lot of saved progress reopens in seconds; the script's own check on `replaydone` gives the final errors. |
| `large-puzzle-tools.user.js` | `Checker` | `check` | replaces | Answers the check made after each action (marks and conflicts only) from the lists of cells each cell sees, kept until the puzzle, fog or Conflict Checker setting changes; every other check is SudokuPad's. |
| `large-puzzle-tools.user.js` | `SvgRenderer.prototype` | `renderText` | replaces | Marks the texts SudokuPad measures and never uses the size of (no maximum width, no background color), so `renderPart` answers for them. |
| `large-puzzle-tools.user.js` | `SvgRenderer.prototype` | `renderPart` | replaces | Gives such a text an empty `getBBox` for the length of that `renderText`, so the page is not laid out again for each mark. |
| `large-puzzle-tools.user.js` | `app.puzzle` | `isCompleted` | replaces | On a puzzle with a solution, compares the digits with the solution directly for the same cells; a puzzle with no solution keeps SudokuPad's. |
| `large-puzzle-tools.user.js` | `app.puzzle` | `execUndo` | replaces | Turns the cell rendering off again after an undo inside a replay that plays with it off, so the conflict check stays skipped to the replay's end. |
| `large-puzzle-tools.user.js` | `PuzzleTools` | `injectSvgStyles` | replaces | Puts UI Tweaks' halo of the marks, which the mark tiles draw outside the board's SVG, in the SVG while `puzzleToSvg` serializes it, and takes it out before anything is painted. |
| `pen-tool-extras.user.js` | pen tool | `_actList` | writes | Empties the actions a probe click queued, so the probe sends nothing. |
| `pen-tool-extras.user.js` | pen tool | `actSend` | replaces | Takes off the other-type segments a drag draws over, rewrites the queued actions of a dragged line to its arrow-line character, sends a drag from a line in its pen, for one click holds them back to see what a mark click queued, and clears `stateColor` before each send that holds an action. |
| `pen-tool-extras.user.js` | pen tool | `cellHasPen` | replaces | Asks for the drag's line type as well as the value, for the length of one `getEraseMode` or `handleDragEnd`. |
| `pen-tool-extras.user.js` | pen tool | `getEraseMode` | replaces | Erases only when the drag's first segment holds a line of the drag's own line type. |
| `pen-tool-extras.user.js` | pen tool | `handleDragEnd` | replaces | Skips only the segments already holding a line of the drag's own line type. |
| `pen-tool-extras.user.js` | pen tool | `clickCell` | replaces | Makes a corner click a mark and steps a mark on a right click, drops the click of a press that was not over the grid, and keeps a click in the selected pen after a press on a line. |
| `pen-tool-extras.user.js` | pen tool | `currentPath` | replaces | Empties the tool's path for the length of one erase send, so the arrow lines' send does not split the erase along it. |
| `pen-tool-extras.user.js` | pen tool | `getInputRc` | replaces | Answers the cell a press began on for the length of one `clickCell`, in place of SudokuPad's cached pointer position. |
| `pen-tool-extras.user.js` | pen tool | `drawLineHint` | replaces | Moves the drag highlight to a layer of its own, so the pen layer's opacity and outline leave it alone, and draws it in the pen of the line the drag started on. |
| `pen-tool-extras.user.js` | pen tool | `handleKeydown` | replaces | Takes a digit or Tab for a pen page before the pen tool's own digit handler sees it, and Undo's key during a drag, which then cancels the line instead. |
| `pen-tool-extras.user.js` | pen tool | `handleKeydown` | writes | Gives a pen tool that has none a handler that answers false, so the wrap has a method to replace. |
| `pen-tool-extras.user.js` | pen tool | `handleToolEnter` | replaces | Reads the saved pen before SudokuPad's own enter replaces it, then shows that pen's page. |
| `pen-tool-extras.user.js` | pen tool | `handleToolExit` | replaces | Cancels a pen erase in progress, and returns the pen pad to its first page when the tool is left. |
| `pen-tool-extras.user.js` | `Framework.app` | `isDragging` | writes | Ends the drag whose line Undo's key cancelled, so a move with the button still down starts no line, and at each press the drag whose release the page never heard. |
| `pen-tool-extras.user.js` | pen tool | `dragStartPos` | writes | Ends a drag whose release SudokuPad gave to another tool, so the next press starts a line of its own. |
| `pen-tool-extras.user.js` | pen tool | `linePart` | writes | Lets go of the preview of such a drag, which is taken off the board. |
| `pen-tool-extras.user.js` | pen tool | `inputIsDown` | writes | Ends the press of such a drag, so a later release in the pen tool is not read as its click. |
| `pen-tool-extras.user.js` | pen tool | `lineMode` | writes | Sets the line mode where SudokuPad saves it, so its hidden pulldown shows it when the pen tool is on. |
| `pen-tool-extras.user.js` | pen tool | `stateColor` | writes | Clears the color the tool believes the board is in before each send, so every stroke records its color and an Undo cannot turn a redrawn line the color of the stroke undone after it. |
| `pen-tool-extras.user.js` | pen tool | `selectedColor` | replaces | Lends the tool the pen of the line a drag started on, for the length of the drag's preview and send. |
| `pen-tool-extras.user.js` | pen tool | `setSelectedColor` | replaces | Shows the pad page of the chosen pen, and saves the pen and, as the color number, `ToolPen_color`. |
| `pen-tool-extras.user.js` | svg renderer prototype | `renderPen` | replaces | Draws the mark values and the arrow lines, which SudokuPad's `renderPen` has no case for. |
| `puzzle-history.user.js` | `puzzle` | `saveProgress` | replaces | Saves nothing while the restore dialog waits for its answer, so leaving the page neither overwrites the save nor removes it. Otherwise it only notes that a save is waiting, so opening the list can have SudokuPad make it (`saveProgress(true)`) (#2310). |
| `text-anywhere.user.js` | `app` | `getToolNames` | replaces | Adds the text tool to the tool list for the current event. |
| `ui-tweaks.user.js` | color tool | `setPalette` | replaces | Renames a key SudokuPad cannot paint with, and writes the stylesheet rules for keys past its thirty after each palette change. |
| `ui-tweaks.user.js` | large puzzle feature | `handleMousemove` | replaces | Drops the feature's right-button move at zoom 1, so the board cannot be panned off centre. |
| `ui-tweaks.user.js` | large puzzle feature | `handleZoomInOut` | replaces | Puts the board back at the centre when a zoom returns to 1. |
| `ui-tweaks.user.js` | large puzzle feature | `panPos` | writes | Sets the pan to the centre when the right-drag limit is in force. |
| `ui-tweaks.user.js` | letter tool | `keyHandlers` | writes | Swaps the letter tool's Tab binding for the toggle, and puts the original back when the option goes off. |
| `ui-tweaks.user.js` | letter tool | `letterMode` | writes | Sets digit mode directly when the tool is not enabled, so there is no number pad to redraw. |
| `ui-tweaks.user.js` | letter tool | `prevMode` | writes | Records the mode a temporary switch leaves, so releasing Tab returns to it. |
| `ui-tweaks.user.js` | letter tool | `setLetterMode` | replaces | Keeps a temporary switch from sticking when the Tab option or the button-only option is on. |
| `ui-tweaks.user.js` | letter tool | `tempSwitch` | writes | Clears the temporary-switch flag, so the Tab option's own switch and the button's do not mix. |
