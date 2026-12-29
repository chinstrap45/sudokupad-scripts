# Large Puzzle Tools

> [!WARNING]
> **This script can break at any time, and there are no guarantees.** It relies on SudokuPad's internals, which aren't a public API, so any SudokuPad update can break it without notice.

The full reference. What a solver sees is in the README's script notes; this page adds how it does it. What every script shares,
the settings dialog and the guard, is in [What every script shares](shared.md). Each part of the script has a section below.

## Test Large Puzzle UI, once

At its first run the script turns on SudokuPad's `largepuzzle` setting through `Framework.setSetting` and `Framework.saveSettings` (which does not wait the 500 ms `setSetting` waits, so a page left at once keeps the setting), then saves the marker
`LargePuzzleTools_turnedOn` (`true`) through `Framework.setData`, in that order, so a refused turn-on is tried again at the next run. A saved
marker means the script never turns the setting on again. The marker is no setting: Copy settings leaves it out and Restore defaults keeps it.
This feature is `firstRun` in the guard.

The shared welcome bar (`lib/welcome-bar.js`, `docs/shared.md` § The welcome bar) comes up once that is done, and says "SudokuPad's Test Large Puzzle UI setting is now on, for its minimap." before where the options are
(`WELCOME_LINE`), so the change to a SudokuPad setting is named. While the setting is off, as when the solver turned it off before answering the bar, the bar leaves that sentence out. This feature is `welcomeBar` in the guard.

## The board lock

The board lock is `lockBoard` of `lib/right-drag.js`: `limitRightDrag`, always on (its `isOn` is `() => true`), and a sign on the page's root. It is the same code as UI Tweaks' right-drag option
(research: `docs/research/large-puzzle-ui-right-drag.md`): a wrapper on the Large Puzzle feature's `handleMousemove` stops a move while `zoomLevel`
is 1 or less, and one on `handleZoomInOut` puts `panPos` back at `[0, 0]` after a zoom that returns to 1. Each script's wrapper calls the other's
through `stock`, so with both installed a move is stopped when either is on, and UI Tweaks' option off lets nothing through: while the sign is
there (`boardIsLocked`), UI Tweaks' dialog disables that switch and says why. This feature is
`boardLock` in the guard, a late one: it waits for the Large Puzzle feature's methods. When it fails, the sign goes and SudokuPad's own drag runs.

## The minimap

While Test Large Puzzle UI is zoomed in (`zoomLevel` above 1) and the minimap switch is on, a small canvas of the board, without the empty rows and columns at its edges, sits in a corner of the window, with a box round the part you can see.
It is the minimap of #1711 as it was built in UI Tweaks, moved here by #1999 (`src/large-puzzle-tools/minimap.js`, its arithmetic in `minimap-geometry.js`), with two rules changed: it starts on, and
turning it on does not touch Test Large Puzzle UI (the script turns that on once, above). It is the `minimap` guard feature, a late one: its internals are `Framework.features.largepuzzle.updateTransform` and `rawUpdateTransform`,
`Framework.getSetting`, `Framework.app.svgRenderer.getElem`, `Framework.app.puzzle.cells`, `PuzzleTools.puzzleToSvg` and `SvgRenderer.CellSize`. It waits for nothing else: `#board` is there when the script starts.

The picture is a raster of `PuzzleTools.puzzleToSvg`'s text (`lib/board-picture.js`), never the SVG itself, since the SVG can hold clues the fog hides; while the fog is not all in place the map shows the board's
outline and the box. A change to the board's marks redraws it (a selection's highlight and Adjustable Grid Labels' selection bands do not, #1958). UI Tweaks' halo layer does not either (#1975), but a change to
what the halo shows does: the map reads the text of UI Tweaks' two styles (`ui-tweaks-style`, `ui-tweaks-halo-style`) and whether `ui-tweaks-halo-layer` is in the board's SVG, and draws again when that key
differs from the one its last picture was asked with. The key is looked at when the board's root changes and when the document head does, so an idle page draws nothing. The redraw comes 500 ms after the last change (`REDRAW_WAIT_MS`),
so a run of quick changes makes one picture; the first picture after the map opens waits until the board has been still for that long (a zoom or a pan puts it off again, so no wheel notch stalls on it, #2136), the map shows its white background and the box meanwhile, a map whose size changes after its picture is drawn again without the wait, and the box moves at once. A press on the map centres the board
on that spot through `panPos` and `updateTransform`, first drawing a zoom SudokuPad has not drawn yet (`rawUpdateTransform`, #2242), and a drag keeps doing so; the view stops where the board ends (#2214). A drag also ends when the window loses focus, at a move with no button held (it was let go outside the window) and at Escape, which leaves the view where it is and does not reach SudokuPad. The map keeps every press and wheel on it from the page, but a `mouseup`, at which SudokuPad ends a drag over its own board, goes through; a press that began on the map sends none, since its `pointerdown` is prevented. The board here is the grid, with the rows and columns the map leaves out, and anything the map shows past it (up to 50 cells out, `FAR_CELLS`), with Adjustable Grid Labels' row and column labels, which
hide themselves from every picture; until the map's first picture is tried it is all the board's SVG holds. What is drawn past the grid is found in the pixels of a small copy of the board, 8 px to a cell, so a shape that shows nothing stretches no map; the copy reaches as far as the SVG's own
bounds do, at least 3 cells and at most 51 at each side, and a side within one of those pixels of the grid's is put on the grid. SudokuPad's fog covers cells only and leaves a drawing outside the grid in view, so the map shows it on a fog puzzle too; what the fog's mask does hide decides neither the map's size nor its edges. On a 70x72 board with 2,520 digits and 2,520 cells of center marks one picture took
0.8 to 1.2 s with a reach of 3 cells and as long with this one, from 0.05 s less to 0.17 s more in nine comparisons, with drawings 15 cells out or bounds past the limit on every side (headless Chromium, 2026-12-27, medians of 9): the scan grows from 0.4 to 1.9 million pixels, and nearly all the time is the drawing of the board's marks. Puzzle History's pictures use the same scan with 3 cells. The room it must fill is the window below the top bar, less `#controls`, the controls column, which SudokuPad draws over the board once
it is zoomed: at its right, below it in a tall window, or at its left when SudokuPad's experimental Layout says so, whichever leaves the board more room (`roomOf`). A page that scrolls, as one with much drawn beside the grid can, moves the box and the room with it. The box is the board's part in that room (#2323), so a bit of the board that shows above or below the column is outside it. It follows the column too,
through a watch on `#controls`' style and size, when Auto Rules Resizer's corners or a longer row of buttons change the column with no zoom or pan; no picture is drawn for that. With none of the board in the room the box is hidden. On an axis where the board is larger than the room, no empty space shows between its edge and the room's; where it is smaller, it stays
centred and a press does not move it. So that every cell can be reached with the map alone, a press on a spot the map would cover moves the board past the room's edge there, by at most as much as the map reaches into the room (`coveredBy`), which
brings that spot clear of the map; no other press leaves a strip, and none does where the map lies over the controls. A press in the middle of the board still centres that spot, in the room.

The map leaves out whole rows and columns at an edge of the grid that hold nothing but SudokuPad's lines between all cells (#2279, `minimap-frame.js`). What a row or column holds is found in two parts. The puzzle's drawings are found
in the pixels of a small copy of the board, 8 px to a cell, drawn without `.cell-grid` and without the player's own layers, so a shape that shows nothing holds nothing and what the fog hides is not told; a drawing that reaches an eighth of a cell or less
into a row does not hold it, since half of a box line's stroke lies in the next row. A picture (`image`, as a background picture is) is taken by its place, since a copy can leave out one at an address. That copy is read again only when a drawing changes, the fog
moves, another puzzle loads or the map opens again, and never where the regions (`Framework.app.puzzle.currentPuzzle.cages`, its cages of type `region`) reach all four sides of the grid, as on an ordinary board; a SudokuPad that lists none there costs one copy and no more. The player's digits, marks, colors and pen lines are read off SudokuPad's cells at each redraw, only for the cells outside
those drawings and the outermost ones in them; a pen line also counts where it is drawn, since one stored on a filled cell runs into the next, and a stroke that draws nothing (Text Anywhere's undo mark) does not count. So the map grows with the redraw that shows the change,
and shrinks with the one that shows it taken away. An empty stretch between two filled parts stays, as do the empty rows or columns before a drawing past the grid at that side, and a board with nothing on it keeps its whole grid. The rows and columns left out cannot be reached
from the map, and the box is cut at the map's edge. On a made-up board of 72x81 cells, the last 9 rows empty and most of the others filled in, a redraw took 303 and 315 ms before this (medians of 9 in two runs) and 298 and 303 ms with it, and the first picture 322 and 344 ms before and
413 and 403 ms with it, for the one copy (headless Chromium, 2026-12-27).

The picture is drawn on a canvas kept in software (`willReadFrequently`). On one drawn by the graphics card Chrome loses a line much thinner than a pixel or draws it far too dark, so a large board's map
showed strong lines that matched no cell or box and few of the real ones (#2272). The lines between all cells (`.cell-grid`) are left out of the picture where a cell has under 4 px on the map, a board of
more than 50 cells on its longer side at the starting size: they would cover half the map or more, as an uneven grey. The box and region lines are always drawn. The
same path holds the grid's outer edge, so a board that size with no boxes or regions has no line on its map: the map's own border shows where it ends, and its digits and drawings show as ever.

Its three settings (and the two switches, Speed fixes and Two-finger scroll, under their own keys) are kept through `saved`, a guard feature: `LargePuzzleTools_minimap` (a boolean, on), `LargePuzzleTools_minimapCorner` (`bottom-left`, `bottom-right`, `top-left` or `top-right`) and
`LargePuzzleTools_minimapSize` (120 to 400 by 10, 200). A value at its default leaves no key. UI Tweaks' old `UiTweaks_minimap*` keys are read by nothing, and no saved value is carried over.

## Two-finger scroll

The switch **Two-finger scroll moves the board** (`LargePuzzleTools_wheelMoves`, off at first; the `boardWheel` guard feature, a late one, in `board-wheel.js`; internals `Framework.features.largepuzzle.handleZoomInOut`, `rawUpdateTransform` and `updateTransform`, `Framework.app.svgRenderer.getElem`, the puzzle's `rows` and `cols` and `SvgRenderer.CellSize`).
SudokuPad's own wheel zooms one step for each event, whatever its size (`docs/research/large-puzzle-ui-right-drag.md`). The script adds one capture listener on the window, which runs before the board's, and takes only an event `wheelClaimed` (`lib/board-wheel.js`) says is the board wheel's: over `#board`, with Test Large Puzzle UI on, nothing under the pointer that scrolls, no Alt or Meta, and either Shift or Ctrl held or the board zoomed in (`zoomLevel` above 1). A claimed event is kept from the board and the page (`preventDefault`, so a pinch does not zoom the page, and `stopPropagation`).

- **A plain wheel** over a zoomed board moves the board by `deltaX` and `deltaY` (a line is 16 px and a page the window's height). It is the way a content scroll goes: a turn down shows what is below. `panBy` of the minimap's code takes the view there: the same `panToCentre` as a press on the map, with the board's own frame in place of the map's, one px to a px of the screen, so the board stops at the edge of the room it has (#2214) and, on an axis where it is smaller than the room, stays centred.
- **A pinch, Ctrl+wheel and Shift+wheel** zoom about the pointer. SudokuPad's `handleZoomInOut(inOut, pos)` zooms by `1 + inOut * zoomStep` and takes any number for `inOut`, so each event is given the factor `exp(-delta * 0.0035)` as `(factor - 1) / zoomStep` (`zoomFactor`, `zoomSteps`): a mouse notch (100 px) is about SudokuPad's own step of 30%, and the small events of a pinch multiply to one smooth zoom. No new write to SudokuPad's zoom. At zoom 1 a pinch or Ctrl+wheel zooms in, and a plain wheel is not taken.

**With UI Tweaks' "Mouse wheel changes mode"** the two scripts are separate files, so they agree through a sign on the page's root, `data-sudokupad-scripts-board-wheel`, which Large Puzzle Tools sets while its switch is on, and through `wheelClaimed`, the rule both read. UI Tweaks leaves a claimed event alone, so over a zoomed board the plain wheel moves the board, and over the tool buttons and over a board at zoom 1 it still changes the tool, whichever of the two loaded first. Something that scrolls under the pointer keeps its wheel in both (`scrollsUnder`, which both import). Tested in `live/large-puzzle-tools/large-puzzle-tools-board-wheel.live.mjs`, in both load orders; a real touchpad is the ticket's live check after merge.

## Speed fixes

Opening a puzzle with saved progress runs `loadProgress`, which replays every saved move through `replayPlay` at speed -1 with the cell rendering off. SudokuPad's Conflict Checker feature
(`Framework.features.conflictchecker`) runs `checkConflicts`, a full `Checker.check`, on every `act` of it (`handleAct`), though nothing is drawn until the end: 105 to 149 s for 4,000 marks on the
4,941-cell Quilt, 2 s without it (`docs/research/large-puzzle-speed.md`). `fast-reopen.js` wraps `checkConflicts` and returns without calling the stock one while `app.puzzle.replayPlaying` is `true` and
`app.cellRendering` is `false`. SudokuPad's `execUndo` turns the rendering back on, so it is wrapped too and turns it off again while such a replay plays: without that, one undo in the saved moves brought every check after
it back (14 s for 1,500 marks on a 48x48 grid, 0.4 s with it). A replay at a visible speed has its rendering on, so it is checked as SudokuPad does. When a replay that skipped a check is done (`replaydone`, after `renderCells` has turned the rendering on), one
check gives the final errors and conflict marks; a jump of the Replay tool, a blank Screenshot and Stream Tool's clone view get no `progressloaded`, so SudokuPad's own check there is not enough. The wrappers read the switch at each call. It is the
`fastReopen` guard feature, a late one (internals `Framework.features.conflictchecker.checkConflicts`, `Framework.app.disableRendering` and `Framework.app.puzzle`'s `execUndo` and `on`); when it fails, `wrap` runs SudokuPad's own and the feature is off. `Framework`, `Checker` and `PuzzleTools` are read by name, never off `window`.

**Quick checks** (the `quickChecks` guard feature, late; internals `Checker.check`, `checkPencilmarks`, `checkCellConflicts`, `getPuzzleInfo`, `GetCellGroups`, `PuzzleTools.seenCageCells`,
`Framework.getSetting` and `Framework.app.puzzle`'s `isCompleted`, `hasSolution` and `getMinMaxRC`). `Checker.check` works out every cell's seen cells from scratch on each call, 40 ms on the Quilt, and runs after every action
(`App.check({ checkConflicts: true })`, features `pencilmarks` and `cellconflicts`). `quick-checks.js` wraps `Checker.check`: for that call and no other (a call with `cages`, `cells` or `solution` is SudokuPad's, so the full check a
solver asks for stays whole) it keeps one list of seen cells per cell and runs SudokuPad's own `checkPencilmarks` and `checkCellConflicts` over them, in SudokuPad's order. The lists are made again when the puzzle (`currentPuzzle`),
its cells, SudokuPad's puzzle info (`Checker.PuzzleInfo_currentPuzzleInfo`, which `Checker.clearPuzzleInfo` drops when the Conflict Checker setting changes), the setting (On or Classic Sudoku) or any cell's fog (`hideclue`) changes. A call from
another puzzle object, or with nothing loaded, is SudokuPad's.
It also wraps `app.puzzle.isCompleted`, which runs after every digit, clear, undo and redo: on a puzzle with a solution it compares each cell's digit with the solution, for the cells `Checker.check` goes over and with its test of one cell
(`?` matches anything, a missing digit is `.`), where SudokuPad's own works out every cell's seen cells it does not use (23 ms on the Quilt). A puzzle with no solution keeps SudokuPad's. The wrappers read the switch at each call; when the feature fails, `wrap` runs
SudokuPad's own and the feature is off. `test/large-puzzle-tools.test.js` and `live/large-puzzle-tools/large-puzzle-tools-quick-checks.live.mjs` compare the errors with SudokuPad's on random boards.

**Quick text** (the `quickText` guard feature, late; internals `SvgRenderer.prototype.renderText` and `renderPart`). `renderText` measures each text it adds with `getBBox`, which lays the page out again, and uses the answer only for a text with a `maxWidth` or a
`backgroundColor` (cage totals): 81 of 2,663 texts on the marked Quilt. `quick-text.js` wraps both methods: for any other text, `renderPart`'s element answers `getBBox` with an empty box until `renderText` returns, and then has the browser's own again. The same texts are drawn;
opening the Quilt is faster by about 0.5 s with no other script (`docs/research/large-puzzle-speed.md` § Text measurements), and a style rule that is costly to work out is no longer paid once per mark.

**Quick drag** (the `quickDrag` guard feature, late; internals `Framework.features.largepuzzle.handleMousemove` and `Framework.app`'s `handleInputdown` and `handleSpecialInput`). While the Large Puzzle UI pans, its `handleMousemove` keeps every move from SudokuPad's app,
so 500 ms after the press the app takes the drag for a press and hold: `Puzzle.smartSelectCell` compares every cell with the pressed one, a freeze of about 500 ms on a board of 4,941 cells (Chrome on Windows, 2026-12-28, #2287), and can change the selection. `quick-drag.js` wraps `handleMousemove`: at the
move that starts the pan (`hasPanned`) it clears the app's `longInputTimoutId` and sets `waitingForDoubleInput` to false, so the drag is not the first press of a double press either. The selection is the one SudokuPad leaves for a drag shorter than 500 ms. A press held still, a double click and a left drag
stay SudokuPad's. The app has the two members, and `specialInputPos` beside them, only after a press, so the probe cannot ask for them: a pan that finds some of the three but not all, or no `hasPanned`, turns the feature off.

**Mark tiles** (the `markTiles` guard feature, late; internals `Framework.app.svgRenderer.getElem`, `Framework.app.puzzle.rows` and `cols`, `PuzzleTools.injectSvgStyles`, `SvgRenderer.CellSize`). SudokuPad repaints every center and corner mark on the board at any change, even a
selection (`docs/research/large-puzzle-speed.md` § The tiles prototype). On a board of more than 14 cells either way (`TILE_CELLS`; a 9x9 gets none), `mark-tiles.js` draws a copy of each mark in a tile over the board: one SVG of
14x14 cells for each part of the board that holds marks, inside `#large-puzzle-tools-tiles`, which sits after the board's SVG in its parent and takes no presses. A mark belongs to the tile of the cell its `x` and `y` are in (`tileOf`). SudokuPad's marks stay in the board
and stay the truth: each gets the attribute `data-large-puzzle-tools-tiled` once its copy is made, and the rule `#board #svgrenderer [data-large-puzzle-tools-tiled] { display: none !important; }` switches it off on the page's board only, so a screenshot,
the minimap and Puzzle History's pictures, which copy the board's SVG without that rule, hold every mark. A copy keeps the text and its parts but no class or data, with each style the page's rules gave the mark written on it; the styles are read, while the mark is still on,
once for each kind of mark (its tag, class, count and value, `kindOf`) and again when a page style (a head style, a root attribute, the body's class) changes. A change copies only the marks it touched: a mark is copied again only when its place, class, style, count, value or parts differ from what its copy was made from. Tiles go,
and SudokuPad's marks come back, when Speed fixes goes off or the feature fails. UI Tweaks' halo of the marks is drawn in the tiles, under the marks. The board's SVG then lacks that halo, so `PuzzleTools.injectSvgStyles`, which `puzzleToSvg` calls right before it serializes the board, is wrapped to put it in for that
turn alone: every picture made from the board (Screenshot, Puzzle History, the minimap, a puzzle pack's thumbnails) holds it. Under Dark Page the board has an opaque background, so the browser smooths the text of SudokuPad's marks with colored fringes and the tiles' text in grey; nothing else differs.

**What they gain**, on a nearly finished board of 5,103 cells with the whole board in the window, SudokuPad alone against this script alone (Chrome on Windows, 2026-12-26): it opens in about 317 s against 2, a mark takes 100 against 20 ms, a digit 100 against 25, an undo 75 against 35. Zoomed in the gain is the same.
Dragging over cells gains nothing. On a real board of 2,500 cells the day before, the gain was smaller, and zoomed in a mark or digit was no faster (`docs/research/large-puzzle-speed.md` § The nine scripts in Chrome on Windows). The table on `site/large-puzzle-tools.html` has the figures of 2026-12-26.

The switch is **Speed fixes**, key `LargePuzzleTools_speedFixes`, on at first. It is one switch for all of these fixes. A script that loads after the progress did cannot skip anything for that load; it skips from the next one on (a restart, a reload).

## The dialog

A line saying whether Test Large Puzzle UI is on, then the Speed fixes switch, Two-finger scroll moves the board, the minimap's switch, its Corner and its Minimap size. Corner and Minimap size are hidden while the minimap's switch is off, since they do nothing then; their places stay, as in Pen Tool Extras' dialog. Save, Copy, Paste and Restore defaults work on the five; the turn-on marker is none of them.
