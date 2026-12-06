# What the scripts change in SudokuPad

Every SudokuPad method a script replaces and every SudokuPad member it writes, one row each, so "what we change in SudokuPad" is one file
(#1579). `test/sudokupad-changes.test.js` fails when a script's `.wrap(owner, 'method'` call or a direct write to a member of the app, its puzzle or
a tool (`app.puzzle.inGroup = true`, `puzzle.undoStack.length = 0`) has no row here, or when a row names a change no script makes. A row is
one script and one member: a method wrapped twice in a script (Pen Tool Extras' `renderPen` and `actSend`) has one row.

A change the test cannot see is not listed: a call to a SudokuPad method that changes its state (`undoStack.pop()`, `replayStack.unshift()`), and
Pen Tool Extras' swap of `actSend` for the length of one `clickCell` (`withOwnProperty`). `types/sudokupad.d.ts` lists the members the scripts only read.
`draw-tool.user.js` is frozen and left out.

Each row is a candidate for reading SudokuPad's own state instead of replacing it.

| Script | Owner | Member | Kind | Why |
|---|---|---|---|---|
| `auto-rules-resizer.user.js` | `app` | `resize` | replaces | Measures the controls column with its fit off, so the taller rules pane does not shrink the column. |
| `color-by-digit.user.js` | `app` | `act` | replaces | Colors the cells an entry changed inside that action's undo step, and shows Undo past a Restart its empty stack. |
| `color-by-digit.user.js` | `app.puzzle` | `logReplayAct` | replaces | Holds the replay's selection entries back until a real action follows, so the opening color pass leaves no entry. |
| `color-by-digit.user.js` | `app.puzzle` | `replayPlay` | replaces | Puts the held selection entries back before SudokuPad plays a replay or saved progress. |
| `color-by-digit.user.js` | `app.puzzle` | `saveProgress` | replaces | Cuts a Restart's coloring back out of the replay at the forced save its undo makes. |
| `color-by-digit.user.js` | `app.puzzle` | `inGroup` | writes | Opens an undo group around the opening color pass, so SudokuPad records it as no step. |
| `color-by-digit.user.js` | `app.puzzle` | `stateStack` | writes | Empties the saved states, so the colored opening board is the first state, and clears a held opening when another puzzle loads. |
| `color-by-digit.user.js` | `app.puzzle` | `undoStack` | writes | Empties the undo stack after the opening color pass, so Undo cannot step back past the colored board. |
| `pen-tool-extras.user.js` | pen tool | `_actList` | writes | Empties the actions a probe click queued, so the probe sends nothing. |
| `pen-tool-extras.user.js` | pen tool | `actSend` | replaces | Rewrites the queued actions of a dragged line to its arrow-line character and groups a mark click into one undo step. |
| `pen-tool-extras.user.js` | pen tool | `clickCell` | replaces | Makes a corner click a mark and steps a mark on a right click, and drops the click of a press that was not over the grid. |
| `pen-tool-extras.user.js` | pen tool | `drawLineHint` | replaces | Moves the drag highlight to a layer of its own, so the pen layer's opacity and outline leave it alone. |
| `pen-tool-extras.user.js` | pen tool | `handleKeydown` | replaces | Takes a digit or Tab for a pen page before the pen tool's own digit handler sees it. |
| `pen-tool-extras.user.js` | pen tool | `handleKeydown` | writes | Gives a pen tool that has none a handler that answers false, so the wrap has a method to replace. |
| `pen-tool-extras.user.js` | pen tool | `handleToolEnter` | replaces | Shows the page of the pen the tool opens with. |
| `pen-tool-extras.user.js` | pen tool | `handleToolExit` | replaces | Cancels a pen erase in progress, and closes the page row when the tool is left. |
| `pen-tool-extras.user.js` | pen tool | `lineMode` | writes | Sets the line mode where SudokuPad saves it, so its hidden pulldown shows it when the pen tool is on. |
| `pen-tool-extras.user.js` | pen tool | `setSelectedColor` | replaces | Keeps SudokuPad's own pen-color look on the button holding the color, and puts `ToolPen_color` back to the color number. |
| `pen-tool-extras.user.js` | svg renderer prototype | `renderPen` | replaces | Draws the mark values and the arrow lines, which SudokuPad's `renderPen` has no case for. |
| `text-anywhere.user.js` | `app` | `getToolNames` | replaces | Adds the text tool to the tool list for the current event. |
| `ui-tweaks.user.js` | letter tool | `keyHandlers` | writes | Swaps the letter tool's Tab binding for the toggle, and puts the original back when the option goes off. |
| `ui-tweaks.user.js` | letter tool | `letterMode` | writes | Sets digit mode directly when the tool is not enabled, so there is no number pad to redraw. |
| `ui-tweaks.user.js` | letter tool | `prevMode` | writes | Records the mode a temporary switch leaves, so releasing Tab returns to it. |
| `ui-tweaks.user.js` | letter tool | `setLetterMode` | replaces | Keeps a temporary switch from sticking when the Tab option or the button-only option is on. |
| `ui-tweaks.user.js` | letter tool | `tempSwitch` | writes | Clears the temporary-switch flag, so the Tab option's own switch and the button's do not mix. |
