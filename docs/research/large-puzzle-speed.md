# What makes SudokuPad slow on very large puzzles (2026-12-23)

Question: why do big boards slow down, and can a script fix it? Verdict: yes. Most of SudokuPad's own cost is one conflict check
that can be made cheap with the same result, and our own scripts add costs of their own.

Measured by one-off probes in headless Chromium with software drawing, on a busy machine, on Sudokuvania 2 (2,500 cells) and the
SudokuCon 2025 Quilt (4,941 cells). Compare the figures with each other; they are not limits. A wait includes about 33 ms that the
timing method itself needs (two frames).

## SudokuPad by itself

- **Reopening a puzzle with saved progress** replays every saved move and runs the whole conflict check after each value or mark, though
  nothing is drawn until the end. The Quilt with 4,000 saved marks took 105 s in one run and 149 s in another. With the check skipped while
  `replayPlaying` is on and rendering is off, it took 2 s, and the cells, undo stack, replay, errors and conflict marks were the same.
- **The conflict check** (`Checker.check`) works out the cells every cell sees from scratch each time. Kept until the fog changes, the lists
  give the same errors in the same order on 44 random boards (marks, digits, fog, knight and king rules, the Classic Sudoku setting):
  40 ms down to 2.4 ms on the Quilt, 4.2 to 1.0 ms on Sudokuvania 2, and 7.8 and 2.8 ms for a check after the fog changes.
- **Painting** repaints every mark when one changes: about 3 ms of paint on an empty board and 35 to 40 ms with 2,500 to 3,000 cells marked. With
  the marks outside the window hidden while zoomed in, a mark on the Quilt went from 68 to 35 ms of wait. On Sudokuvania 2 paint fell from
  30 to 18 ms, but the waits for undo and select did not fall in that noisy run.
- **The finished check** (`isCompleted`) runs after every digit, clear, undo and redo. On a puzzle with a solution it goes over the whole board and works out
  every cell's seen cells, which it does not use: 23 ms on the Quilt, about 1 ms on Sudokuvania 2. Comparing the digits with the solution takes under
  0.1 ms and gave the same answer on 10 boards.
- **Marks on drawing layers of their own**, with the whole Quilt on screen and 2,400 cells marked. Any change repaints every mark: 25 to 28 ms of paint for
  a selection, a drag step, a mark or a color. With the two mark groups moved into an SVG of their own beside the board, 3 ms for all but a mark (24).
  With the marks split into tiles of 14x14 cells, each an SVG of its own, 3 to 5 ms for all four. Styles alone on the groups (`will-change` with
  transform, opacity or filter, a 3D transform, an animation) did nothing. The move was a probe only: whether the board then looks the same, and what it
  does to stacking, fog, screenshots and the scripts that look for the marks in the board, was not checked.
- **A page resize** (`app.resize`) measures every element of the board: 11 to 13 ms of script time. On a puzzle with rules per grid (Sudokuvania 2) SudokuPad runs one
  each time the selection moves to another grid.
- **A fog change** redraws in about 21 ms on Sudokuvania 2.
- **Saving** takes 1 to 5 ms with 12,000 to 13,000 actions, at most once a second.
- **Opening an unplayed board** is quick: 1.4 s for the Quilt and 1.9 s for Sudokuvania 2.

## The tiles prototype

Question: can the marks be drawn in tiles without moving anything of SudokuPad's? Verdict: yes in Chromium. UI Tweaks' halo needs work of its own.

- **How:** copies of the marks in tiles of 14x14 cells, each an SVG placed over the board, with SudokuPad's own marks left in place and switched off. In the board only
  `#cell-values` comes after the marks, and a cell with a digit shows no marks, so drawing the copies above the board changes no overlap.
- **Paint** per change, whole Quilt on screen, 2,400 cells marked: 27 to 29 ms as it is, 3 to 5 ms with tiles, for a selection, a drag step, a mark and a color. A graphics
  layer per tile (`will-change`) added nothing.
- **How the originals are hidden decides the gain:** `visibility: hidden` on the groups leaves 13 to 18 ms, an empty clip leaves it all, `display: none` on each mark
  gives the figures above. SudokuPad measures a new mark as it adds it, so a mark is switched off only after that.
- **Looks:** compared by picture through marks, digits, conflicts, undo and zoom. At full zoom the Quilt was identical and Sudokuvania 2 differed in 3 pixels by 1 step
  of 255. Zoomed out, edge shading differed by at most 15 steps. On a 9x9 the marks matched; what differed was the smoothing of text beside the board, by up to 98
  steps, cause not found. It held with UI Tweaks' larger marks, Dark Page and Adjustable Grid Labels on.
- **SudokuPad's picture of the board** (`puzzleToSvg`) was the same but for the added attribute.
- **Traps:** a mark's size depends on the count of marks in its cell, and a corner mark's place is a CSS transform, which the browser reports as none for a mark
  that is switched off.
- **Not covered:** UI Tweaks' halo, which lost its copies (done in #2003, below); Firefox; the cost of copying thousands of marks at once; a change of page style while the tiles are up.

## Mark tiles in Large Puzzle Tools (2026-12-24)

The script's tiles (`src/large-puzzle-tools/mark-tiles.js`, #2002) measured by `docs/research/large-puzzle-tools/mark-tiles-paint.mjs`: a made-up 48x48 grid (16 tiles) with about 1,800 cells marked, headless Chromium with software drawing,
median of 15 for each action, Speed fixes on against off. Paint is the summed `Paint` events of a trace from the action to two frames later; wait is the time to those two frames.

| Action | Paint, off | Paint, on | Wait, off | Wait, on |
|---|---|---|---|---|
| a selection | 11.0 ms | 1.3 ms | 32.6 ms | 29.1 ms |
| a mark | 10.2 ms | 2.2 ms | 37.0 ms | 29.0 ms |
| an undo | 10.5 ms | 2.4 ms | 38.3 ms | 29.9 ms |

The pictures of a made-up 24x24 plain grid and fog grid match with the switch on and off (a few pixels of edge shading at most) in Chromium and Firefox, through marks, digits, conflicts, given marks, undo, redo, saved progress opened again, zoom, pan and a window resize, and with UI Tweaks' larger marks.
One difference was found: with Dark Page the board's SVG has an opaque background, so the browser smooths the text of SudokuPad's own marks with colored fringes (LCD text) and the tiles' text, which lies over nothing opaque of its own, in grey. Compared by brightness the pictures match.

## An ordinary 9x9

There is nothing worth fixing. On a made-up 9x9 with marks in every open cell, a mark, digit, undo or color takes 0.5 to 0.9 ms of script time, the conflict check
0.7 ms and a save 0.3 ms. With all our scripts on, each action takes at most 1 ms, and opening the puzzle went from about 0.63 to 0.78 s in one run each.

## Our scripts

- **Two `:has()` rules** make the browser work out styles again each time SudokuPad measures a new mark. For two marks in 1,000 cells: 0.2 s with no
  scripts, 9 s with Dark Page (`OFF_CHIPS`, #1924), 1.5 s with Auto Rules Resizer (`SHOW_WHEN`, #1925). Every other `:has()` rule on the page
  with default settings was cheap when timed alone.
- **Text Anywhere with Dark Page** reads every pen color again on each zoom or pan step: 46 ms of a step's 51 ms of script time (#1926).
- **Pen Tool Extras** searches the whole page after every change while the pen tool is off: 2 to 3 ms (#1927).
- **UI Tweaks' halo** costs 34 to 42 ms of script time per mark or digit with 2,000 cells marked (#1928; less since #2099, below).
- With those rules out and default settings, no script alone made a single mark, digit, undo, selection, color or zoom measurably slower. Larger
  digits and marks cost nothing measurable.

Not covered: rules that load only with an option on, and the open pen, text and settings panels.

## UI Tweaks' halo in the tiles (2026-12-25)

Large Puzzle Tools (#2003) draws UI Tweaks' halo of the marks in the tiles, so the tiles stay on while the halo is on (before, the tiles went off while the halo was).

- **How:** each tile holds, under its marks, a copy of every mark painted as the halo is. The paint is read from a text put for the read in UI Tweaks' halo layer, where the page's
  own rules reach it (fill, stroke and its width, which UI Tweaks' mark weight changes, join, cap), and the opacity is the layer's, which is the halo strength. A change to the halo
  (size, strength, off, on) is seen as a change of page style or of the board's children, and every halo copy is made again. UI Tweaks needs no change: a mark of SudokuPad's that is
  switched off has no client rects, so it makes no halo copy of it.
- **Pictures:** every picture of the board (the minimap, SudokuPad's Screenshot, Puzzle History, a pack's thumbnails) is SudokuPad's SVG of the board, which has no halo of the marks while
  the tiles draw it. The tiles' halo copies are put in the board's SVG while a picture is serialized (a wrap of `PuzzleTools.injectSvgStyles`) and are out again before the page
  paints. An idle page draws no new picture (checked with both scripts and the map on).
- **Looks:** by picture against Speed fixes off, at halo size 1 at 100%, 3 at 70% and 10 at 100%, through marks, digits, conflicts, given marks, reload, undo, redo, zoom and a changed
  halo setting; the tiles' halo opacity is read at strength 20 and 100. A pixel counts at 96 of 255 in brightness: with a halo the tiles' text edges differ from the board's by
  up to 64 (grey smoothing against colored), so the small halos at 20% are not told apart by picture. In Firefox the same pictures match but for the zoom step, whose two pictures are one pixel apart in size there (they look alike), so that step is Chromium's only.
- **Paint** of a mark with the halo (size 4) on, a made-up 36x36 grid with 1,667 marks, headless with software drawing, median of 12 actions, to two frames later (33 ms is two frames, the floor of this
  measure): Chromium 62 ms before (tiles off), 33 ms now; Firefox 65 ms before, 33 ms now.
- **Not exact:** where a mark's halo overlaps another halo of the layer (a cage total, an overlay text) the layer shows one even shade and the tiles' halo is its own translucent group.

## The halo copies only what changed (2026-12-25, #2099)

UI Tweaks' halo used to copy every mark SudokuPad wrote again at an entry, and every text of the board at any class or style change of the page.

- **Now** a mark written again with the same markup keeps its copies. Styles are read once for each kind of part (its attributes but its place, and those of what it is in up to its group; two parts of one kind that a rule by position, `:nth-child`, tells apart are read as one). A page change is held
  against the looks the copies were made with, and copies everything again only when one differs.
- **A trap:** SudokuPad's conflict check takes the class `conflict` off every element of the board that has it, and puts it back on the marks alone. A copy made with the class would lose it, and with it the size or weight of a
  rule on `.conflict`. So a copy never has the class, and gets such a size or weight written on it (since #2151; before, a kept copy got its class back after each check).
- **A second trap:** the picture the minimap and Screenshot draw adds a style to the board and takes it out in one turn. Holding the looks against the page after each one took a picture of the board below from about
  60 to 300 ms, because the browser works out every style again, so those records are still passed over (#2066).
- **Script time**, median of 11, headless Chromium on a loaded box, no conflicts on the board, before and after: a made-up 9x9 with 8 marks in every empty cell, a mark 10 and 5 ms, a digit 11 and 6 ms, a body class that restyles nothing
  39 and 7 ms; a made-up 36x36 with 3,232 texts and no tiles, 44 and 14 ms, 52 and 22 ms, 322 and 30 ms. A change that does restyle the texts costs what it did.

## The see-through halo (2026-12-25, #2110)

Question: why does every action, a plain selection too, wait on Chromium's `Layerize` step on a nearly finished large board with the halo on? Because the halo's strength is the opacity of a whole
group, and Chromium could not keep that group in one drawing layer.

- **How Chromium does it** (`paint_artifact_compositor.cc` and `pending_layer.cc`): each part with a CSS transform is a piece of its own, and SudokuPad's corner marks and turned texts have one, so a board
  has thousands. Two pieces join one layer only when the box round both holds little empty space (10,000 square units more than the two boxes, counted in the board's units, where a cell is 64). A see-through
  group is joined to the board under it only when all its pieces made one layer. One left in several layers stays apart, and so does what is drawn over it, and each later piece is held against the layers before it.
- **The fix** is one clear rect behind the pieces, as large as the group (`lib/one-layer.js`), in UI Tweaks' halo group and in the halo of each of Large Puzzle Tools' tiles. Every piece then lies inside the first one, so
  the group is one layer. The strength is still one opacity for the group, so overlapping halos do not add up.
- **Two traps.** The box round the texts is not enough: a halo reaches a few units past it, and a strip that thin along a 48-cell side is already too much empty space. And a rect past the board's content makes SudokuPad
  fit the board wider, so the reach past the texts is a stroke, which Chromium's `getBBox` leaves out. Firefox's counts it, and Firefox has no such step, so UI Tweaks draws no rect there.
- **Layers and time**, a made-up 70x72 board with 2,450 digits and 11,225 marks, halo 8 at 70%, headless Chromium on a loaded box, one page each, median of 7, main-thread time of a selection; `Layerize` is one trace:

| Scripts | Layers, before and after | `Layerize`, before and after | Selection, before and after |
| --- | --- | --- | --- |
| only Large Puzzle Tools | 55, 55 | 3, 3 ms | 38, 37 ms |
| all nine | 518, 66 | 48, 15 ms | 82, 52 ms |
| all but Large Puzzle Tools | 113, 36 | 942, 35 ms | 1,073, 165 ms |
| all nine, a full 9x9 | 36, 36 | 1, 2 ms | 7, 5 ms |

- **The drawn board** (the timing's made-up 5,103 cells with artwork, 3,402 cells marked, 2,552 digits, #2113; all nine scripts, one headless run each, old and new side by side) shows the ticket's slowdown, which the
  70x72 above does not: selecting a cell took 4,571 ms before and 63 after, a cell of a drag 2,239 and 19, a mark 2,399 and 63. The puzzle opened in 6.1 s before and 3.4 after.
- **In Chrome on Windows** the ticket has the times before (a selection 786 ms with all nine, 46 with only Large Puzzle Tools). The times after are owed, by the timing of #2113, and so is its Start button, which took 18.5 s
  to answer with all nine against 2.3 to 2.9 s with only Large Puzzle Tools.
- **Not held on a smaller board:** a selection with all nine is 1.4 times one with only Large Puzzle Tools on the 70x72, and 2.4 times on the 48x48 below (17 and 7 ms).
- **Each script's part:** before the fix, all but Dark Page made 518 layers, all but Adjustable Grid Labels 515, all but UI Tweaks 66. So the halo makes the layers, and the other two add few of their own. The larger part they had on
  the real board of the ticket (a selection of 211 to 241 ms with all nine, 68 without Dark Page, 99 without the labels) did not show on this board, and why was not known. § Dark Page with the grid labels names a fault of that pair found later; that it made these figures is likely, not checked.
- **The picture** (a made-up 24x24 with colored cells, halo 10, light and Dark Page, with and without Large Puzzle Tools, zoomed in and out): the old layers were each drawn a fraction of a pixel off, which softened all of the board's
  text a little (seen at 70 and 35%). So with a see-through halo the text is now a little sharper than before. Now the row and column numbers of the light page are the same pixels as with the halo off. A halo at 70% is the halo-off picture and the one at 100% mixed 30 to 70, overlaps too, but for up to 36 pixels.
  With Dark Page zoomed in, the halo still softens the text as before. At strength 100 no pixel moved by more than 16 of 255, and SudokuPad's Screenshot with UI Tweaks alone is the same to the pixel.
- **Zoomed in**, the same 70x72 board at 1.29: 525 layers before and 75 after without Dark Page, 522 and 72 without the labels, 117 and 42 without Large Puzzle Tools.
- **A less crowded board** (48x48, 1,440 digits, 2,592 marks, no conflicts, old and new taken in turn, median of 9): `Layerize` is only 6 to 11 ms without Large Puzzle Tools, before and after. With all nine a selection's went from
  9 to 4 ms and the selection from 23 to 17 ms. Reading the box round the copies takes 0.5 to 0.8 ms at each entry, and the time for styles and layout is the same.
- **A digit** still takes 1.6 s of script time with all nine on this made-up board, before and after. Its digits break the rules nearly everywhere, which no real solve does and which is the likely cause (not checked): on the 48x48 above, with no conflict, a digit takes about 0.3 s.

## A probe mistake to avoid

`Framework` is not on `window`, so a wait for `window.Framework` never ends. `docs/research/script-costs/script-costs-trace.mjs` waits
that way, and the 39 s load in its results is its own time limit.

## Opening saved progress on a page load (2026-12-25)

SudokuPad replays saved progress while the page loads, before Start Puzzle is pressed, so a fix that is not in place by then does nothing for that opening. Measured on the recording (0.621.1), a
made-up 48x48 board with 1,500 marks and digits and undos among them, Conflict Checker and its pencil mark check on, one load each:

| Script run at | Replay | Full checks in the replay |
|---|---|---|
| no script | 21.5 s | 1,589 |
| `DOMContentLoaded`, Speed fixes on | 0.42 s | 1 |
| `DOMContentLoaded`, Speed fixes off | 20.7 s | 1,589 |
| `load`, Speed fixes on | 0.42 s | 1 |
| 50 ms after `load`, Speed fixes on | 20.6 s | 1,589 |

- **When the replay starts:** about 85 to 100 ms after the later of `DOMContentLoaded` and `load` (with a picture held back 1.5 s it started after `load`, not before). The 50 ms run was already too late:
  SudokuPad kept the page busy from before that timer until the replay's end.
- **A real Tampermonkey** (Playwright's Chromium, 10 loads a value, 3 of them with that held-back picture) runs a `document-idle` script 3 to 5 ms after `DOMContentLoaded` or `load`, and the fixes were in place
  before every replay. `document-end` and `document-start` did the same, so the header keeps `document-idle`. Not run: Firefox, and the live site.
- **Mark tiles** were the one fix that a page load missed: the script starts on SudokuPad's empty 9x9 board, and the puzzle that then loads need not change the board's children, which was all that
  started the tiles later. They now also start on a change of the board's size.
- **A page that scrolled:** the last tiles used to reach past the grid (28 cells on a 24-cell board), so the page was a few pixels taller with the tiles up and could scroll. A tile now ends with the grid.

## Text measurements (2026-12-25)

SudokuPad's `renderText` measures every text it adds with `getBBox`, which lays the page out again, and uses the answer only for a text with a maximum width or a background color: 81 of 2,663 texts on the
Quilt with 1,500 cells marked. #1924 and #1925 had found the same call slow and fixed the style rules that made it so; `quick-text.js` (#2095) skips the call. Opening the Quilt, headless Chromium, two loads each:

| Scripts | Before | After |
| --- | --- | --- |
| Large Puzzle Tools alone | 2.6, 2.3 s | 2.0, 1.9 s |
| All nine, welcome bars dismissed | 3.5, 3.3 s | 3.0, 3.0 s |
| All nine, a welcome bar up (#2094) | 6.5, 6.1 s | 3.4, 3.1 s |

## Audit of every script, action by action (2026-12-25)

Each script beside Large Puzzle Tools on the marked Quilt, then all nine together, and the same on a made-up 9x9 with four center and four corner marks in every empty cell. Halo size 8, welcome bars
dismissed, headless Chromium, one run each. Main-thread time, with what the time was spent in from a CPU profile, and the elements restyled from a trace.

- **With the halo off, all nine scripts cost nothing measurable on a 9x9**: a mark took 22 to 29 ms, against 21 ms with no script.
- **The halo made every entry on a full 9x9 cost 77 to 154 ms** until #2099, against 22 to 49 ms with it off. SudokuPad draws all the marks again at each entry, and `copyText` and `fitCopies` read 22 styles of each
  mark and 11 of its copy, though marks of one kind have the same styles. Large Puzzle Tools' tiles read one of each kind (`kindOf`).
- **The halo redrew the whole board when the page's `<body>` changed a class or a style element joined the head**, whether or not a text looked different, until #2099. On the Quilt that was 1.2 to 1.4 s each time, most of it in
  `isCovered` (#2093). What set it off: the pointer entering or leaving the rules pane (Auto Rules Resizer flips a class on `<body>`; 3.1 s for one pass over the controls, 0.1 s with no other script), closing the
  settings dialog (1.4 s), and the minimap appearing (its style element).
- **A picture of the board also redrew every halo** until #2066's change: four notches of zoom took 4.7 s and 3.0 s after it, a window resize 1.5 s and 0.2 s.
- **Text Anywhere asked what is under the pointer at every mouse move** (`overControl`, `elementsFromPoint`), with its tool off too, until #2100: 2 to 4 ms a move over the controls on the Quilt, 0.1 to 0.2 ms on a 9x9.
- Nothing else stood out: idle, selecting, digits, colors, undo, redo, dragging and panning were within noise of Large Puzzle Tools alone.

Not covered: Firefox, the pen tool's own strokes with its panel open, an open Text Anywhere or Auto Color Cells panel, and the other two sites' scripts.

## The nine scripts in Chrome on Windows (2026-12-25)

Question: how slow is a large, well filled board on Chris's screen, and what do the scripts change? Verdict: with Large Puzzle Tools alone a saved puzzle opens in 2 to 3 s, where SudokuPad alone takes 6 minutes
for the nearly finished Quilt, and on that board a mark, a digit and an undo take less time. With all nine scripts the nearly finished Quilt is slower than SudokuPad alone at every step but opening (#2110).

A visible Chrome 159 with a throwaway profile, real mouse and key input, UI Tweaks' halo at size 8 and strength 70. A cell holds the median of each of the two rounds, first / second, and "–" is not timed. A wait
runs from the event to two frames later; opening, to Start Puzzle being pressable and the marks being in. How to take figures like these: `docs/agents/large-puzzle-timing.md`.

**Compare the four sets inside one table.** The two stages were taken with different scripts: half solved (13:52 to 14:52 UTC) with those from before that day's speed fixes, nearly finished (17:06 to 17:43 UTC) with
the fixes of #2099's branch and before.

### Half solved

The Quilt, 4,941 cells, 1,500 of them marked:

| Step | No scripts | Only Large Puzzle Tools | All but Large Puzzle Tools | All |
| --- | --- | --- | --- | --- |
| opening, s | 84.5 / 95.2 | 1.6 / 1.9 | 126.3 / 137.6 | 25.7 / 29.6 |
| select, whole board, ms | 27 / 34 | 28 / 28 | 427 / 403 | 109 / 150 |
| drag, whole board, ms | 13 / 19 | 9 / 9 | 361 / 362 | 44 / 47 |
| mark, whole board, ms | 57 / 64 | 8 / 9 | 457 / 447 | 156 / 177 |
| digit, whole board, ms | 61 / 64 | 14 / 17 | 438 / 501 | 136 / 152 |
| undo, whole board, ms | 55 / 58 | 17 / 20 | 461 / 556 | 136 / 160 |
| select, zoomed in, ms | 27 / 33 | 30 / 32 | 457 / 445 | 99 / 171 |
| drag, zoomed in, ms | 12 / 13 | 6 / 7 | 366 / 356 | 41 / 53 |
| mark, zoomed in, ms | 53 / 60 | 9 / 10 | 490 / 515 | 139 / 189 |
| digit, zoomed in, ms | 55 / 67 | 15 / 14 | 477 / 505 | 98 / 114 |
| undo, zoomed in, ms | 51 / 69 | 24 / 25 | 488 / 514 | 115 / 170 |
| zoom in, a notch, ms | 8 / 8 | 7 / 7 | 45 / 62 | 7 / 7 |
| zoom in, the slowest notch, ms | 22 / 11 | 3137 / 23 | 98 / 128 | 65212 / 73150 |
| pan, ms | 3 / 4 | 4 / 5 | 56 / 71 | 4 / 5 |
| zoom out, a notch, ms | 7 / 8 | 8 / 8 | 48 / 242 | 6 / 7 |

Sudokuvania 2, 2,500 cells, 1,500 of them marked:

| Step | No scripts | Only Large Puzzle Tools | All but Large Puzzle Tools | All |
| --- | --- | --- | --- | --- |
| opening, s | 5.1 / 4.7 | 2.0 / 2.3 | 90.8 / 91.6 | 62.4 / 60.9 |
| select, whole board, ms | 23 / 26 | 23 / 20 | – / – | 101 / 100 |
| drag, whole board, ms | 14 / 13 | 11 / 10 | – / – | 49 / 48 |
| mark, whole board, ms | 27 / 29 | 15 / 12 | – / – | 183 / 186 |
| digit, whole board, ms | 31 / 31 | 25 / 18 | – / – | 177 / 188 |
| undo, whole board, ms | 26 / 27 | 18 / 23 | – / – | 172 / 178 |
| select, zoomed in, ms | 17 / 20 | 19 / 19 | – / – | 118 / 109 |
| drag, zoomed in, ms | 11 / 16 | 10 / 10 | – / – | 51 / 51 |
| mark, zoomed in, ms | 15 / 26 | 9 / 20 | – / – | 218 / 153 |
| digit, zoomed in, ms | 15 / 31 | 23 / 26 | – / – | 678 / 643 |
| undo, zoomed in, ms | 22 / 24 | 22 / 22 | – / – | 240 / 172 |
| zoom in, a notch, ms | 8 / 8 | 8 / 8 | – / – | 47 / 31 |
| zoom in, the slowest notch, ms | 51 / 37 | 157 / 218 | – / – | 1125 / 955 |
| pan, ms | 3 / 4 | 5 / 5 | – / – | 7 / 8 |
| zoom out, a notch, ms | 7 / 8 | 7 / 8 | – / – | 33 / 28 |

### Nearly finished

The Quilt, 4,941 cells, 3,240 marked, 2,430 digits entered:

| Step | No scripts | Only Large Puzzle Tools | All |
| --- | --- | --- | --- |
| opening, s | 357.4 / 369.3 | 2.3 / 2.9 | 18.5 / 18.8 |
| select, whole board, ms | 45 / 44 | 46 / 50 | 784 / 836 |
| drag, whole board, ms | 30 / 27 | 23 / 25 | 641 / 748 |
| mark, whole board, ms | 138 / 114 | 37 / 43 | 732 / 767 |
| digit, whole board, ms | 127 / 115 | 46 / 52 | 808 / 744 |
| undo, whole board, ms | 114 / 70 | 53 / 63 | 757 / 760 |
| select, zoomed in, ms | 50 / 35 | 48 / 50 | 664 / 734 |
| drag, zoomed in, ms | 19 / 16 | 16 / 20 | 604 / 681 |
| mark, zoomed in, ms | 115 / 96 | 37 / 54 | 706 / 677 |
| digit, zoomed in, ms | 122 / 108 | 90 / 58 | 808 / 806 |
| undo, zoomed in, ms | 117 / 92 | 54 / 52 | 913 / 968 |
| zoom in, a notch, ms | 9 / 7 | 8 / 8 | 32 / 47 |
| zoom in, the slowest notch, ms | 73 / 8 | 167 / 230 | 554 / 673 |
| pan, ms | 6 / 4 | 5 / 4 | 19 / 20 |
| zoom out, a notch, ms | 9 / 8 | 8 / 8 | 59 / 47 |

Sudokuvania 2, 2,500 cells, 1,376 marked, 1,032 digits entered:

| Step | No scripts | Only Large Puzzle Tools | All but Large Puzzle Tools | All |
| --- | --- | --- | --- | --- |
| opening, s | 7.0 / 6.5 | 1.7 / 2.3 | 27.0 / 18.6 | 9.6 / 8.7 |
| select, whole board, ms | 21 / 18 | 19 / 19 | 41 / 27 | 30 / 24 |
| drag, whole board, ms | 10 / 10 | 9 / 9 | 20 / 16 | 18 / 13 |
| mark, whole board, ms | 38 / 36 | 22 / 21 | 89 / 84 | 25 / 34 |
| digit, whole board, ms | 39 / 38 | 28 / 26 | 100 / 83 | 48 / 46 |
| undo, whole board, ms | 32 / 33 | 22 / 20 | 74 / 56 | 33 / 34 |
| select, zoomed in, ms | 18 / 14 | 27 / 15 | 91 / 42 | 89 / 59 |
| drag, zoomed in, ms | 14 / 11 | 29 / 10 | 60 / 46 | 75 / 37 |
| mark, zoomed in, ms | 39 / 35 | 46 / 37 | 83 / 73 | 125 / 72 |
| digit, zoomed in, ms | 43 / 38 | 56 / 56 | 100 / 94 | 108 / 97 |
| undo, zoomed in, ms | 42 / 29 | 27 / 28 | 82 / 73 | 91 / 57 |
| zoom in, a notch, ms | 9 / 8 | 10 / 15 | 67 / 42 | 51 / 50 |
| zoom in, the slowest notch, ms | 79 / 58 | 226 / 181 | 159 / 56 | 429 / 388 |
| pan, ms | 4 / 4 | 4 / 4 | 41 / 18 | 57 / 29 |
| zoom out, a notch, ms | 9 / 7 | 14 / 8 | 34 / 30 | 55 / 45 |

### What to know about these figures

- **Not timed:** all but Large Puzzle Tools on the nearly finished Quilt, where the page stopped answering for 13 minutes (in an earlier run, at 16:42 to 16:55 UTC); and that set's steps on the half solved Sudokuvania 2, where clicks did not register in either
  round (no `mousedown` within 30 s).
- **Another program ran on the machine** from 17:12:58 to 17:22:46 and from 17:28:12 to 17:31:15 UTC, all of it during the nearly finished Quilt. It covers both rounds of Large Puzzle Tools alone, round 1 of all nine, the first 99 s of
  round 2 of all nine (its opening and first steps), the last 16 s of round 1 of no scripts, and 183 s of the opening in round 2 of no scripts. Nothing on Sudokuvania 2 is covered.
- **Left out of the table:** the one round of that earlier run (16:34 to 16:42 UTC) on the nearly finished Quilt, taken before two of the day's fixes to the timing script. No scripts: opening 349.9 s, a mark 102 ms, a digit 150, an undo 139.
  Only Large Puzzle Tools: 2.4 s, 42, 43, 38. It says the same as the table.
- **Zoomed in, Large Puzzle Tools does not help on the nearly finished Sudokuvania 2:** a digit took 56 ms in both rounds against 43 and 38 with no scripts, a mark 46 and 37 against 39 and 35. Cause not looked for.
- **One early notch of zooming in is slow with Large Puzzle Tools:** 157 to 230 ms in most rounds, 3.1 s once, and 65 and 73 s with all nine on the half solved Quilt, before the halo fixes. Probably the map being drawn; not checked.
- **All nine opened the half solved Sudokuvania 2 more slowly (61 s) than the Quilt (26 and 30 s)**, though it has half the cells. Cause not looked for.

### What the made-up board copies

Question: what must a made-up board hold to be as slow as a real one of its size? Verdict: its rows and columns as cages that count, and its artwork. The made-up board of `live/large-puzzle-timing/board.mjs` first had neither, and
in Chrome on Windows (2026-12-25, nearly finished) it opened in 105 to 118 s with no scripts, where the Quilt takes about 360, and a digit with all nine scripts took 30 ms, where the Quilt takes about 780.

- **The cages are most of a move with no scripts.** After every mark and digit SudokuPad checks each cage for repeats (`check`, `seenCageCells`). The Quilt has 1,168 cages: 720 rows and columns, 360 boxes and 88 with a total.
  The made-up board now has 1,222: 756, 378 and 88. **SudokuPad drops a row or column written as a range** (`r1c1-r1c9`) without a word, so the first version had 466. Written as a list of cells it counts.
- **The artwork, in elements of the board's SVG:** 1,382 for lines and arrows, 947 for shapes, letters and lines on top, 45 underneath, and 250 for the cages with totals. The made-up board has the same, with 264 for the cages, and
  379 more for its grid and box lines, which the Quilt's own link turns off.
- **Side by side**, headless on a busy machine, an almost empty board and no scripts, the made-up board against the Quilt: a mark 45 and 37 ms, a digit 92 and 72 ms.

## The second halo audit (2026-12-25)

Question: after #2093, #2094, #2099 and #2110, what does UI Tweaks' halo still cost, on a 9x9 and on a very large board, and what is worth removing? Verdict: nothing on a 9x9. On a large board, four things in
the script's own code are worth it: a settings Save, the look over the page after a style change, a check that puts every conflict back, and the attribute objects the script leaves in memory. The rest is paint.

**How.** `docs/research/script-costs/halo-audit.mjs` on 6f755209, headless Chromium with software drawing, on the recording, halo 8 at 70 against halo off. Made-up boards: a 9x9 with 51 marked cells, the drawn 5,103-cell
board of #2113 (851 marked cells, 2,551 digits, no conflicts, and a second fill where 4,206 texts conflict), a 48x48 (6,048 texts conflict), and the 9x9 and the drawn board with fog. Fixes were tried by changing
the built text (`docs/research/script-costs/halo-audit-what-if.mjs`); no script was changed. **Counts** (calls, elements, bytes) are of single runs with 2 or 3 repeats and depend on the cell. **Times** are main-thread ms,
median of 2 to 9 (one Save, one dialog and one Puzzle History picture a run), one run each unless it says otherwise, on a machine with a load of 12 to 33 on 32 cores: the same step gave 340 and 381 ms in two runs, so a difference under a third is not a finding.

**Times, halo off → on**

| Action | 9x9, all nine | Drawn, all nine | Drawn, UI Tweaks alone |
| --- | --- | --- | --- |
| Select | 6.5 → 8.0 | 109 → 156 | 140 → 223 |
| Drag over 6 cells | 20 → 24 | 244 → 381 | 442 → 651 |
| Center mark | 5.1 → 8.7 | 52 → 68 | 121 → 144 |
| Digit | 7.5 → 12.5 | 65 → 97 | 149 → 193 |
| Undo of a digit | 8.9 → 14.5 | 76 → 94 | 194 → 219 |
| Color | 4.7 → 8.2 | 34 → 52 | 109 → 133 |
| Pen line | 30 → 38 | 281 → 464 | not measured |
| Pan, 6 moves | no zoom | 212 → 346 | 312 → 464 |
| Window resize | 15 → 19 | 162 → 206 | 207 → 299 |
| Save of another option | 15 → 50 | 237 → 572 | 100 → 687 |
| Settings dialogs opened | 62 → 70 | 295 → 476 | 225 → 401 |
| Dark Page's style off or on | 15 → 23 | 252 → 447 | no Dark Page |
| Picture of the board, 96 px | 15.5 → 24 | 387 → 681 | 259 → 430 |
| Puzzle History's picture | 63 → 102 | 1,200 → 2,128 | no Puzzle History |

- **Fog:** a digit that may lift fog took 20 → 30 ms on the 9x9 and 72 → 129 on the drawn board, its undo 17 → 39 and 127 → 188 (all nine).
- **Idle:** nothing to remove. The observers wake about 41 times in 10 s, 2 to 4 ms in all. With the halo off they are not there: 0 wakes. Size 0 is off, and strength starts at 20, so there is no strength 0.
- **Held** on the drawn board, all nine (counts): elements 21,638 → 28,611, DOM nodes 40,117 → 79,362, script heap 16 → 17.5 MB, 1.02 MB of HTML in the halo layer. On the 9x9: 423 halo elements. Drawing layers are the same
  with the halo on and off: 26, 52 or 66 by board and script set.
- **Most of the extra time of a selection, a drag, a pen line or a pan is paint**: the halo's texts are painted again with every change of the board's SVG (drag 268 → 343 ms of paint, pen line 220 → 385). UI Tweaks' own script
  takes 1.4 to 4.8 ms of an entry without conflicts.

**Work that changes nothing**

- **A Save remakes every copy, whatever was saved**: `applyOptions` (`src/ui-tweaks/page.js`) calls `watchHaloCopies`, 10,203 elements on the drawn board and 20,948 with UI Tweaks alone. A Save that leaves the halo on or off as it
  was needs none. Fixed in #2145 (§ The halo no longer redoes the board on a Save).
- **A look over the page reads every text**: `isRestyled` (`src/ui-tweaks/halo.js`) makes 5,213 `getClientRects` calls for one class on `<body>`, twice after a Save, three times for the opened dialogs. One text of each kind
  (`kindOf`) needs 44. Fixed in #2145 (§ The halo no longer redoes the board on a Save).
- **A conflict check makes the halo read every mark again.** SudokuPad's check takes `conflict` off every text and puts it back. For one digit that is 39,774 attribute writes on the drawn board, 27,168 of them ending where they
  began. `haloPlanOf` leaves out such a write only for the board's root (`rootPutBack`), so it reads 2,953 marks and draws 1 copy. With every attribute that is back at its old value left out, it reads 1.
- **`kindOf` seems to leave an `Attr` object on every attribute it reads** (`part.attributes`). With `getAttributeNames` instead, nodes fell from 79,362 to 53,198, in one run with the Save, look and shorter-style fixes; the elements stayed 28,611, so
  the drop is put down to this change, which was not measured by itself. Fixed in #2145 (§ The halo no longer redoes the board on a Save).
- An entry with mark tiles draws the halo twice (UI Tweaks copies the new mark, Large Puzzle Tools' tile then replaces it): about 1.5 ms, left alone.

**Tried fixes**, drawn board or 48x48, all nine scripts

| Change | Count | Time | Pictures |
| --- | --- | --- | --- |
| Save keeps the copies, and a look reads one text of each kind | Save: `getClientRects` 10,404 → 66, elements added 10,203 → 2 | Save 529 → 219 ms, script 215 → 44; body class, script 57 → 25 | no pixel differs |
| A put-back is no change | marks read for a digit 2,953 → 1 | drawn 402 → 350 (halo off 202); 48x48 867 → 735 (478) | no pixel differs |
| Copies with shorter styles, in the layer and the tiles | picture text 5.39 → 3.30 MB | none measured (693 → 681) | no pixel differs |
| No `conflict` class on the copies | none | none | no pixel differs, on a fill without conflicts |
| Entered digits' halo as their own see-through stroke | 2,552 fewer elements | none measured (select paint 245 → 224, drag 290 → 297) | differs: at most 18 of 255 at Digit 100, 109 at 130 |

The first and third rows were timed in one run, with the `kindOf` change. The pictures (whole window, the picture SudokuPad makes, and zoomed in; zoomed only for the put-back and the digit stroke) are of the opened board. None was taken
after a Save, a new halo size or a style change.

**#2135, a digit on a board full of conflicts.** The cause has three parts. With Auto Color Cells on, a digit runs SudokuPad's check three times (39,774 writes on the drawn board, against 13,270 for a color); each check takes off
and puts back every conflict; and each script that watches the board goes through all those writes. Without the halo a digit on the 48x48 still takes 478 ms, so the put-back fix is only a part of the answer: a digit was 52 and 132 ms
shorter with it (one run on each board, less than the third named above; the count is the firm figure).
Zoomed in, the same digit took 644 ms with the halo off and 3,401 with it on (667 and 3,085 in another run). That compares unlike things: with the halo on, the step lasts long enough to hold the minimap's redraw as well (about 1 s of the
profile, `drawPicture`), and the off run ends before it.

**#2136, one zoom notch stalls.** With Large Puzzle Tools alone on the drawn board, the first notch in took 574 ms and the later ones 46 to 67. With its minimap off the first took 43. So there it is the picture the minimap draws at
once when it first shows (`drawPicture`, `atOnce`, `src/large-puzzle-tools/minimap.js`), not the halo. With all nine the first notch took 1,414 ms without the halo and 1,559 with it; what the other scripts add was not traced.

**Left alone:** the 9x9, idle, the double draw, the digit stroke (another look, no measured gain) and shorter copy styles (a smaller picture, no measured time).

**A finding beside the halo:** Adjustable Grid Labels alone made SudokuPad's Screenshot fail after its 3 s limit, on a 9x9 too. A `url()` set as a style, whose quotes broke the SVG text SudokuPad makes, was the cause; fixed in #2129,
after these runs.

**Not covered:** Firefox, a real graphics card, the pointer over the rules pane (the probe's step did not reach it), a Save made with Dark Page's own dialog (its style text was switched by hand), a zoomed 9x9, and which part of a picture's
extra time is the halo's text and which its drawing. The Screenshot figures with all nine are of a Screenshot that fails.

## The halo no longer redoes the board on a Save (2026-12-25, #2145)

Fixed in `src/ui-tweaks/page.js` and `src/ui-tweaks/halo.js`: `applyOptions` makes the copies again only when the halo goes on or off (the same check the size sliders' preview had), a look over the page reads one text of each
`kindOf` and not every text, and `kindOf` reads `getAttributeNames` in place of spreading `part.attributes`. A new size or strength is a style rule alone, so it shows without the copies (`live/ui-tweaks/ui-tweaks-halo-work.live.mjs`
checks that a size shows, that a strength shows, and that the halo going off and on still removes and makes the copies).

**Figures, before → after, counts.** The audit's drawn 5,103-cell board: Save `getClientRects` 10,404 → 66 and elements added 10,203 → 2, with all three changes together (the audit's what-if on the built text, not run again on
the fixed script). On a made-up 12x12 with a digit in every cell (144 texts of 2 kinds, one class on `<body>`): 288 `getClientRects` calls on texts before, 2 after.

**`getAttributeNames` by itself.** On a made-up 24x24 with a digit in every cell, the halo on at 8 px, DOM nodes after a collection of garbage, with only this change against the script before #2145: 7,130 → 4,827 (the nodes were
not freed in either run by the class change that followed: 7,130 → 7,130 and 4,827 → 4,826). So the spread of `part.attributes` is what held about a third of the nodes, and the audit's guess is right. With all three changes the count
is 4,826. One run each, one board, headless Chromium.

**Pictures.** The board's picture is the same after a Save that changes another option and after Dark Page's style is switched off and on (`ui-tweaks-halo-work.live.mjs`, compared byte for byte on a 12x12). Not taken: a Save that
changes the halo's size on the drawn 5,103-cell board.

## A test over all scripts, counting work (2026-12-25, #2118)

`live/large-board-work.live.mjs` is one test of every script on a made-up 24x24 board, three cells in four filled (the rest two center and two corner marks), with cages, overlays and underlays, the halo at 8 px and the welcome bar up.
It counts, over five steps, the elements Chromium restyles (a trace's `UpdateLayoutTree`) and five DOM calls (`getComputedStyle`, `cloneNode`, `compareDocumentPosition`, `isPointInFill`, `elementsFromPoint`), and the
drawing layers (`live/layers.mjs`, shared with `live/see-through-halo.live.mjs`) against the same board with the halo off. It runs in about 16 s on a busy machine, four runs of it (none, halo off, all scripts, and the
opening of each) in one file. No time is compared.

**Counts, five runs, all scripts** (576 cells): opening restyled 18,887 to 19,226 (limit 38 per cell, 21,888), `getComputedStyle` at opening 3,829 to 3,863 (limit then 8 per cell, 4,608; now 7, below), `compareDocumentPosition` 78 (limit 576),
`isPointInFill` 0, a digit restyled 19 against 5 with no script (limit: that plus 30), `cloneNode` in the picture 191 and in the other steps 0 to 5 (limit 288), `elementsFromPoint` over the controls 0 (limit 2),
41 drawing layers with the halo on and off (room 4). The counts did not move between runs but for the opening's restyled elements (within 2%) and two `getComputedStyle` calls.

**A slow machine added a look over the page** (2026-12-30, #2367). Slowed as the pull request's repeat run slows it (`live/README.md` § The repeat run), the opening made 4,647 `getComputedStyle` calls in every run, against about 4,250 on a free
machine that day. SudokuPad runs its `refreshControls` off a timer while a puzzle opens, and that ends in `resize`, which writes the board's `viewBox` whether or not it changed. On a free machine the timer went off once, after the saved
progress was in; slowed, the loading took long enough for it to go off before that too. UI Tweaks' halo took each `viewBox` write for a change that may restyle the texts and looked the page over (`isRestyled`), about 370 calls here, mostly
the shapes of `opaqueShapes`. No text's style comes from the `viewBox`, so the halo now passes over that write, and a fit that moves no edge costs no look. One that does move them writes the board's size too, and is still looked at. After it: 3,873 calls on a free machine and 3,898 in four slowed runs,
and the limit is 7 per cell (4,032), which one more look passes.

**Each limit with the old code of its fix put back** (a reverse patch of the fix, or one line, through the witness check):

| Fix put back | Result |
|---|---|
| #2085, Dark Page's and the labels' rules on `body:has()` | red: opening restyled 29,219, at most 23,040 (the limit was then 40 per cell) |
| #2093, the halo asks every shape and not those at the text's middle | red: `compareDocumentPosition` 15,552 and `isPointInFill` 5,148, at most 576 |
| #2099, the halo copies the whole board for every change | red: nine limits, among them a digit restyling 2,181 elements and `cloneNode` 9,086 over the rules |
| #2100, Text Anywhere asks what is under the pointer at every move | red: `elementsFromPoint` 20 over the controls, at most 2 |
| #2367, the halo looks the page over at each `viewBox` write (limit 7 per cell) | red: `getComputedStyle` 4,249 at the opening, at most 4,032 |
| #2110, a see-through halo in Large Puzzle Tools' tiles (removing the call, or the shared one) | red: 55 drawing layers, 41 with the halo off |
| #2110, the same in UI Tweaks' own halo | **green** here; `live/see-through-halo.live.mjs` goes red |
| #2066, the halo's pass over a picture's change, the snow off, or both | **green**: no limit names it |

#2066 is not guarded. Its halo part is absorbed by #2099's look over the page (a picture restyles nothing, so the look finds that and no whole redraw follows), and its snow part needs SudokuPad's snow on, which the
recording may not have. The ticket named it among the five the sketch would have caught; the sketch's figure (651,549 restyled elements before the fixes, against 16,860 after) is of all the fixes together.

**The two guards of #2065.** `test/pen-tool-extras.test.js` counts the walks over the segment list in an erase drag across one line (7; the audit measured 12 with the old code), and `live/ui-tweaks/ui-tweaks-halo-work.live.mjs` adds 100 new
texts to a group of copies at once and counts `TreeWalker.nextNode` calls (100; 5,050 with the old order, first to last, which passes every later new text). Both are red with the old code put back.

## A digit on a board full of conflicts (2026-12-26, #2135)

Fixed in `src/ui-tweaks/halo.js`: `haloPlanOf` leaves out every attribute record of the board that ends where it began (it was the board's root alone, `rootPutBack`), so SudokuPad's conflict check, which takes `conflict` off every text and puts it back, no longer makes the halo read each mark. `live/ui-tweaks/ui-tweaks-halo-work.live.mjs` takes `conflict` off 144 texts and puts it back three times and counts the texts read: 144 before, 0 after (red with the put-back left out, through the witness check). The pass over a record's old value asks the board's `contains` once for each element, not for each of the 40,000 records.

**Time**, a made-up 48x48 with 1,152 digits and marks that break the rules (7,680 conflicting texts), halo 8, `halo-audit.mjs 48x48 <set> 8 time 5` with `CONFLICTS=1`, headless Chromium on a loaded box, main-thread task of the median digit, one run each: all nine scripts 636 ms before, 516 after the put-back, 484 with the `contains` change; only Large Puzzle Tools 137 and 111. So a digit with all nine is still about 4 times one with Large Puzzle Tools alone: **the 1.5 times of the ticket is not reached.**

**What is left** (a CPU profile of a digit with all nine, 216 ms of SudokuPad's call): Auto Color Cells' `enter` and `recolor` hold it, as the audit said (SudokuPad's conflict check runs three times for one digit with that script on: `enter` 126 ms, `recolor` 69 ms). Under it, UI Tweaks' observer still takes about 180 ms (`haloPlanOf` 129, of which `pictureWork` 66 for reading about 40,000 records; `putCopiesClassesBack` 26; the copy 22) and Large Puzzle Tools' `check` 45 ms. The 40,000 records are SudokuPad's own writes, three checks over 7,680 conflicting texts, and every script that watches the board reads each one. Making the checks fewer is Auto Color Cells' change (`inOneUndoStep` runs them), which this ticket did not touch; reading fewer records would need the halo's observer to stop recording a class it only puts back, which SudokuPad's writes do not allow. Both were left for #2151 (the next section).

**Pictures:** the halo copies are the same ones as before (the live test above keeps every copy, and a conflict colour comes from the page's rule on the mark, which this change leaves alone); no new picture was taken.

## One check for a digit (2026-12-26, #2151)

Question: can a digit on a board full of conflicts cost at most 1.5 times what it does with only Large Puzzle Tools? Verdict: yes for the digit, 1.4 times on the made-up 48x48 and 1.3 on the 70x72. The redo of one is still about 1.6 times on the 48x48.

**Three changes.**

- **Auto Color Cells makes one check a digit** (`inOneUndoStep`, `src/auto-color-cells/cell-coloring.js`). It puts the entry and its colors in one undo step, and SudokuPad checked after the entry, after each color and at the step's end.
  Now `App.check` is held back until the end. A color never makes or ends a conflict, so the last check says what the board shows. A step SudokuPad opened itself (a paste) and an Undo are as before, and no check is held on a finished board, where SudokuPad's Check on Finish needs the one after the entry.
  Since #2283 Auto Color Cells' colors are in a layer of its own and take no action of SudokuPad's, so there is no extra check to hold back and this code is gone; the live test below still holds a digit to one check.
- **The halo's copies do not have the class `conflict`** (`copyText`, `src/ui-tweaks/halo.js`), so a check writes nothing on them and there is nothing to put back. A shape style that a rule on `.conflict` gives a mark is written on its copy, as for any rule that does not reach a copy.
- **The halo asks an attribute record for no lists of nodes** (`pictureWork`).

**Counts.** Checks of one digit that changes its cell's color: 4 before, 1 after (`live/auto-color-cells/auto-color-cells-one-check.live.mjs`). Records the halo reads for one digit with 240 conflicting marks and UI Tweaks alone: 982 before, 502 after, of which 480 are SudokuPad's own two writes a mark
(`live/ui-tweaks/ui-tweaks-halo-work.live.mjs`).

**Time**, main-thread ms, headless Chromium on a loaded box (load 12 to 21), `halo-audit.mjs 48x48 <set> 8 time 9` with `CONFLICTS=1 ONLY=digit`, the 48x48 with 1,152 digits and 7,680 conflicting marks. Each figure is the median of five runs taken in turn, with the lowest and highest run:

| Scripts | A digit | An undo of it | A redo of it |
| --- | --- | --- | --- |
| all nine, before | 597 (523 to 645) | 263 (243 to 275) | 242 (227 to 350) |
| all nine, after | 201 (181 to 258) | 193 (178 to 230) | 268 (241 to 283) |
| only Large Puzzle Tools | 143 (126 to 165) | 156 (136 to 175) | 163 (133 to 173) |

The redo is no faster than before.

**Leave-one-out**, a digit, before and after, the median of three runs taken in turn (`time 7`, load 8 to 36), with the lowest and highest run. The 70x72 has 2,520 digits and 16,800 conflicting marks; the one of the ticket (2,450 digits and 11,225 marks, 1,594 ms) was not kept, so this board stands in for it:

| Scripts | 48x48 before | 48x48 after | 70x72 before | 70x72 after |
| --- | --- | --- | --- | --- |
| all nine | 649 (546 to 816) | 221 (184 to 370) | 1,849 (1,644 to 1,920) | 551 (505 to 717) |
| all but UI Tweaks | 446 (391 to 467) | 193 (169 to 194) | 995 (963 to 1,014) | 415 (412 to 536) |
| all but Dark Page | 738 (705 to 973) | 305 (241 to 309) | 1,899 (1,885 to 2,095) | 640 (568 to 688) |
| all but Adjustable Grid Labels | 749 (599 to 964) | 299 (249 to 350) | 1,655 (1,456 to 1,964) | 580 (522 to 612) |
| all but Auto Color Cells | 330 (247 to 366) | 267 (204 to 295) | 759 (734 to 800) | 624 (551 to 671) |
| only Large Puzzle Tools (its code is the same in both) | 167 (143 to 170) | 154 (145 to 200) | 442 (412 to 513) | 440 (414 to 468) |

Before, leaving out Auto Color Cells or UI Tweaks took off far more than the noise. After, only leaving out UI Tweaks gives a lower median on both boards, and its runs overlap those of all nine. Leaving out Dark Page or Adjustable Grid Labels made no difference larger than the noise, before or after.

**What takes the rest** (a CPU profile of a digit on the 48x48 with all nine, one run): UI Tweaks' observer 61 ms, of which `haloPlanOf` 32 for the two records a mark, and `drawHaloCopies` 28, nearly all of it the first question about the layout after the entry, which makes the browser work it out. Auto Color Cells' own code is 2 ms.
Fewer records would need SudokuPad to leave the class on a mark that keeps it.

**Pictures:** a made-up 12x12 and a 36x36 (with Large Puzzle Tools' tiles on), halo 8 at 70, with all scripts and without Large Puzzle Tools, before and after the change: a digit, its undo and redo, a digit in three cells, a digit that clears a conflict, a clear and five undos give the same picture to the byte, and the same digits, colors and conflicts.

## One zoom notch stalled (2026-12-26, #2136)

**Cause.** The minimap's first picture. It was drawn at once when the map first showed, which is at the first zoom notch (the map shows from zoom 1 up), so that notch's main-thread time held `PuzzleTools.puzzleToSvg`, the DOM parse and serialize of its text (about 36 and 13 ms), the image decode (114 ms) and the `drawImage` raster (60 ms): 330 ms in all in the trace of one task chain. Later notches draw nothing, since a zoom changes only the board's transform, which is why exactly one notch stalled. With the minimap off the notch is 17 to 30 ms. The marks' tiles were not run off by themselves; with the minimap off the notch is as quick as the later ones, so the tiles are not in it.

**Fix** (`src/large-puzzle-tools/minimap.js`): the first picture after the map opens waits for the board to be still for `REDRAW_WAIT_MS`: a zoom or a pan puts it off again, and only the first picture waits (a map that changes size after it has a picture still draws at once). The map shows its white background and the red box while it waits.

**Before and after**, made-up 48x48 board with three in four cells filled and marks (`halo-audit.mjs`'s board), Large Puzzle Tools alone, headless Chromium with software drawing, one run each, 10 wheel notches in a row, ms from the wheel to two frames (a floor of about 66 on this box): before `[193, 187, 67, 67, 67, 66, 67, 67, 66, 67]`, after `[65, 66, 67, 66, 67, 66, 67, 67, 67, 66]`; the picture is drawn after the burst in both (alpha 255 on the canvas). So the slowest notch is 193 ms before and 67 after, at the floor. The 70x72 board, Chris's screen and a picture compared by pixels before and after were not run; `mark-tiles.js` is untouched, and the live tests read the drawn map's content. The picture itself still costs the page about 300 ms, once, half a second after the zoom stops; making that picture cheaper (the parse and serialize are done twice, and the SVG's own raster) was left.

**Not traced:** the stall with all nine scripts (1.4 s in the audit, the halo's and other scripts' share).

**Test:** `live/large-puzzle-tools/large-puzzle-tools-minimap.live.mjs` counts `puzzleToSvg` calls: 0 during a zoom and after a pan half a wait later, 1 after the board is still.

## The made-up board in Chrome on Windows (2026-12-26, #2113)

Question: how slow is a nearly finished large board now, and what did the speed fixes of 2026-12-25 and 2026-12-26 gain? Verdict: with Large Puzzle Tools alone it opens in 2 s against 317 with no scripts, and a mark, a digit and an undo take
a fifth to a half of the time. With all scripts a move takes about 180 ms, against about 1,090 before the fixes, and is still about twice as slow as with no scripts.

The made-up board: 5,103 cells, 3,402 marked, 2,552 digits. Chrome 159, 15:03 to 15:38 UTC, by `docs/agents/large-puzzle-timing.md`. The first three sets are one run of two rounds, first / second; the last two columns are a run each,
taken straight after it on the same machine. The scripts are those of `94d9339e` (dev at `a7ca4dc1`), and before the fixes those of `41acf4db`, both built.

| Step | No scripts | Only Large Puzzle Tools | All | All but Large Puzzle Tools, one round | All, before the speed fixes, one round |
| --- | --- | --- | --- | --- | --- |
| opening, s | 322.3 / 312.7 | 1.8 / 1.9 | 12.6 / 6.7 | 327.3 | 18.8 |
| select, whole board, ms | 31 / 37 | 25 / 27 | 189 / 182 | 351 | 1129 |
| drag, whole board, ms | 5 / 4 | 5 / 6 | 141 / 139 | 308 | 985 |
| mark, whole board, ms | 93 / 103 | 21 / 22 | 179 / 179 | 422 | 1059 |
| digit, whole board, ms | 96 / 109 | 29 / 25 | 190 / 175 | 428 | 1087 |
| undo, whole board, ms | 69 / 79 | 36 / 32 | 174 / 172 | 464 | 1088 |
| select, zoomed in, ms | 34 / 40 | 28 / 26 | 202 / 182 | 341 | 1114 |
| drag, zoomed in, ms | 15 / 17 | 11 / 10 | 140 / 138 | 295 | 1034 |
| mark, zoomed in, ms | 90 / 107 | 18 / 19 | 264 / 269 | 416 | 1134 |
| digit, zoomed in, ms | 87 / 118 | 25 / 25 | 279 / 304 | 460 | 1104 |
| undo, zoomed in, ms | 68 / 78 | 29 / 30 | 175 / 163 | 428 | 1150 |
| zoom in, a notch, ms | 9 / 8 | 8 / 7 | 26 / 23 | 36 | 42 |
| zoom in, the slowest notch, ms | 24 / 12 | 9 / 8 | 188 / 163 | 113 | 3524 |
| pan, ms | 5 / 4 | 4 / 3 | 8 / 6 | 6 | 7 |
| zoom out, a notch, ms | 7 / 8 | 7 / 8 | 29 / 36 | 30 | 26 |

- **No step failed and no page reported an error.** Other sessions worked in WSL during the runs (load 3 to 7 on 32 cores); Windows was under 20% just before and after them, the runs' own Chrome closing aside.
- **The two openings with all scripts differ** (12.6 and 6.7 s). Cause not looked for, so read it as "about 10 s".
- **The last two columns have one round**, so only their large differences count.
- **Not timed:** the half solved board, and a real puzzle with these scripts.

## Released and new scripts on the made-up board, and a page that froze by itself (2026-12-27, #2258, #2262)

Question: did anything get slower on a large board since the promotion of 2026-12-26, and does the page freeze by itself? Verdict: no step and no opening is slower. The page could freeze for 20 to 77 s about a minute after opening, in the released scripts too, while Puzzle History
drew its picture of the board. #2258 draws it another way. That is confirmed for the restore dialog, which draws the same way, and not yet for the list's picture, because the freeze did not come up again in either version.

The made-up board: 5,103 cells, 3,402 marked, 2,552 digits. Chrome 159 on Windows, by `docs/agents/large-puzzle-timing.md`.

**The steps**, `dev` at `b7572754`, 17:21 to 17:56 UTC, two rounds. A penpa-edit test run used about 4 of the 32 cores meanwhile.

| Step | No scripts | Only Large Puzzle Tools | All | All but Large Puzzle Tools |
| --- | --- | --- | --- | --- |
| opening, s | 323.3 / 321.8 | 2.1 / 2.0 | 10.2 / 46.8 | 376.4 / 388.5 |
| select, whole board, ms | 30 / 28 | 27 / 30 | 187 / 194 | 349 / 359 |
| drag, whole board, ms | 7 / 5 | 4 / 6 | 140 / 150 | 295 / 305 |
| mark, whole board, ms | 85 / 84 | 21 / 24 | 163 / 172 | 375 / 431 |
| digit, whole board, ms | 90 / 91 | 25 / 29 | 175 / 189 | 382 / 423 |
| undo, whole board, ms | 69 / 68 | 30 / 34 | 175 / 186 | 379 / 406 |
| select, zoomed in, ms | 32 / 29 | 25 / 31 | 195 / 199 | 352 / 366 |
| drag, zoomed in, ms | 16 / 13 | 10 / 12 | 148 / 146 | 303 / 323 |
| mark, zoomed in, ms | 112 / 88 | 18 / 21 | 261 / 274 | 393 / 490 |
| digit, zoomed in, ms | 115 / 89 | 26 / 27 | 289 / 344 | 386 / 451 |
| undo, zoomed in, ms | 76 / 69 | 32 / 40 | 177 / 203 | 380 / 438 |
| zoom in, a notch, ms | 7 / 7 | 7 / 8 | 25 / 27 | 30 / 35 |
| pan, ms | 5 / 5 | 4 / 4 | 6 / 6 | 9 / 8 |
| zoom out, a notch, ms | 8 / 9 | 8 / 7 | 40 / 26 | 32 / 34 |

**The opening of 46.8 s** is Chrome's own main process describing the page to Windows' accessibility interface (`HandleAXEvents` in a Chrome trace, the page idle meanwhile). The released scripts have it too: #2263.

**The freeze.** `URL.createObjectURL` waits for that same process, so a picture made from a blob stops the page for as long as it is busy. Restore dialog, visible Chrome: 20 to 78 s in seven of seven openings with a blob; with a data address (`lib/board-picture.js`) no pause over about 1.2 s in six of six.
Headless shows none of it.

**Released against new, by turns** (`--compare`, opening only, all scripts; the new ones are `dev` at `6a29aaa2` with #2258 at `3ce07ca4`), 19:37 to 20:08 UTC, six openings each:

| | Released | New |
| --- | --- | --- |
| opening, until the player can play, s | 9.6 / 10.0 / 10.7 / 9.6 / 8.9 / 10.3 | 10.5 / 10.2 / 10.6 / 10.3 / 9.1 / 10.4 |
| longest freeze, in the opening, s | 2.6 / 2.1 / 2.3 / 2.0 / 2.1 / 2.3 | 2.4 / 2.1 / 2.1 / 2.1 / 2.0 / 2.1 |
| freeze a minute after opening, s | 0.6 in each | 0.6 to 0.7 in each |

- **Both runs exit 1**, for the opening freeze of 2.0 to 2.6 s, over the 2 s limit in both versions, so it is not new. The functions named are mostly SudokuPad's own (`P.serialize`, `P.toJSON`).
- **"Until Start could be pressed" read 8.0 to 9.5 s in three of the six new openings** and 3.2 to 3.9 in the released ones. The time until the player can play, the freezes and the page's idle time (4.6 to 6.4 s) agree in both.
  Likely the tool's reading and not the page's: it asks through Chrome's main process, busy in those seconds, and gets its answer before or after them. Not proven.
- **With only Large Puzzle Tools**, two openings each: 3.5 / 3.8 released, 3.6 / 3.9 new; longest freeze 1.4 to 1.7 s in both.

## Hitches while moving the board, 2026-12-28

Chris: a very large board "still hitches as I scroll around it". The medians above hide a single slow moment, so this run logged every gap between two animation frames, with a Chrome trace and a CPU profile beside it.
Chrome on Windows, on the main screen, a real board of 61 by 81 cells, not played, zoomed in. Two rounds of each set and one with `--force-renderer-accessibility`; released scripts (`32919bc4`) and `dev` (`2f401d1d`), run as separate scripts and not as the Megapack.
Mouse and wheel events came over Chrome's debugging port, about 15 ms apart. Builds ran beside it in WSL (load 8 to 9 of 32 cores), and the CPU profile was on in every set.

Gaps of 40 ms or more, in ms:

| Cause | No scripts | Large Puzzle Tools | All, released | All, `dev` |
|---|---|---|---|---|
| Right-drag: SudokuPad's press and hold (#2287) | 458 to 606, in 4 of 4 drags | 404 to 659, in 3 of 4 | 527 to 566, in 4 of 4 | 499 to 534, in 4 of 4 |
| Right-drag: the halo's style read (#2288) | none | none | 41 to 77 | 40 to 92 |
| Right-drag: Chrome's own commit, part of it accessibility work (#2263) | none | none | 40 to 73 | 41 to 80 |
| Zooming all the way out and in: the minimap's picture (#2288) | no map | 47 to 114 | 109 to 139 | 86 to 218 |
| Dragging on the minimap | no map | none | none | none |

- The long one is a timer of 500 ms that SudokuPad starts at every press. A right-drag that pans never moves the place it compares, so the drag counts as a press held still, and `smartSelectCell` compares the cosmetics of all cells.
- Nothing froze while the board was left alone for 4 s.
- With `--force-renderer-accessibility` the pauses were no longer than without it.
- The board moved about 33 times a second in a drag. That says nothing of a real mouse: SudokuPad moves the board 16 ms after a mouse move, and the events of this run came about 15 ms apart.
- **#2288, the fix.** The mouseover is Auto Rules Resizer's: it toggles `rules-resizer-hovered` and `rules-resizer-shown` on `<body>`, which UI Tweaks' halo took for a change that may restyle the texts and answered with a read of every group's opacity (a layout of the whole board). A class change on `<body>` or `<html>` that adds or takes off only classes with that prefix is now no change to the halo. The minimap keeps watching the board while it is hidden and keeps its picture and crop, so a map that comes back over an unchanged board asks for no picture, and one over a changed board for one.
  Measured as counts in headless Chromium on the live tests' small boards, not as times on a 5,000-cell board: zooming out and in asked for 1 picture before and none now; a hover toggle made 10 to 20 style reads before and none now. In Chris's visible Chrome: the next section.

## The minimap's pause and Chrome's accessibility work, 2026-12-28

Chrome on Windows, on the main screen, nothing else running (load under 2 of 32 cores). Scripts run as separate files, not as the Megapack.

**The minimap's pause (#2288) is gone.** The board of 61 by 81 cells, not played, all scripts, those before the fix (`2494e4d4`) and after it (`acc819d6`) in turns, two rounds each, three times out and in per round. Longest gap between two animation frames, in ms:

| Motion | Before | After |
|---|---|---|
| Zooming all the way out and in | 81 to 104, in 6 of 6 | 6 to 8 |
| Right-drag | 50 to 53 | 44 to 55 |
| The mouse moved over the page | 47 to 53 | 63 to 70 |

- The halo's style read, the other half of #2288, showed in neither version, so this run says nothing of it.
- The pauses left in the last two rows hold no script's function. They are Chrome's own commit, most with accessibility work in it.

**Opening with accessibility on (#2263).** The made-up board of 5,103 cells, nearly finished, scripts of `acc819d6`, a new Chrome for each opening and no accessibility flag: another program turned accessibility on (the next section).
"Answers a press" is the time from navigation until the board showed a cell selected. "Accessibility work" is the time Chrome's main process spent in `HandleAXEvents`, over the opening and 10 s after it.

| Scripts | Rounds | Answers a press, s | Accessibility work, s |
|---|---|---|---|
| All | 6 | 7.5 to 8.5 | 4.4 to 5.1 |
| All, the halo's copies `aria-hidden` | 3 | 5.3 to 5.5 | 1.7 to 1.8 |
| All, `#svgrenderer` `aria-hidden` | 3 | 4.2 to 4.5 | 0.5 to 0.6 |
| All but UI Tweaks | 1 | 4.3 | 1.7 |
| All but one other script (each of 7) | 1 each | 6.6 to 7.9 | 4.3 to 5.0 |
| Large Puzzle Tools alone | 3 | 3.2 to 3.3 | 1.9 |
| Large Puzzle Tools alone, `#svgrenderer` `aria-hidden` | 3 | 2.4 to 3.5 | 0.6 to 0.7 |

- **UI Tweaks' halo is the script part that costs.** It adds a copy of every mark, 4,242 of the 9,065 texts on the board, and Chrome describes each to Windows. No other script changes the figure by much.
- **The fix worth having is `aria-hidden` on the halo's copies alone.** They only repeat marks that are there already, so nothing of SudokuPad's own is taken from a screen reader. Hiding the whole drawing saves about a second more, and takes the board's digits and marks from it: not done.
- The openings of 20 to 47 s of 2026-12-27 did not come back in 26 openings. The next section says what turns the accessibility work on.
- Not timed: no scripts at all, whose opening freezes for minutes for SudokuPad's own reasons. What a screen reader reads of the board was not listed either.

## What turned Chrome's accessibility on: Windows-MCP's focus listener, 2026-12-28

Verdict: it was this machine's own tooling. Each open Claude session ran a copy of Windows-MCP, the tool that lets it control the desktop. By default each copy listens for every focus change in Windows and reads the element in focus (`watchdog/service.py`, `on_focus_change`),
and Chrome answers such a program by describing its pages.

All scripts of `acc819d6`, the made-up board of 5,103 cells, nearly finished, visible Chrome, four openings each, the two halves three minutes apart. WSL was busy in both (load 7 to 15 of 32 cores).

| | Answers a press, s | Accessibility work, s |
|---|---|---|
| 16 copies running | 14.2 / 13.2 / 14.2 / 13.4 | 10.6 / 9.1 / 10.7 / 9.8 |
| Every copy stopped | 3.9 / 4.9 / 4.0 / 3.8 | none |

- An hour earlier, on a quieter machine and with 17 copies, the same opening took 7.5 to 8.5 s. The cost follows what else the machine does.
- **The openings of 20 to 47 s** were ten of the 21 with all scripts from 17:50 to 18:31 UTC on 2026-12-27; the other eleven took 3 to 10 s. The copies ran then as well, so they are the likely cause, but why those ten were so slow was not found.
- `WINDOWS_MCP_WATCHDOG=off` turns the listener off. A copy started so still took a snapshot of the desktop. It is set in this machine's Claude setup since this day.
- **Large puzzle figures taken before this in the visible Chrome hold this cost** where the scripts draw many marks. Before a timing, check that no program holds Chrome's accessibility on: a trace with `HandleAXEvents` in it says one does.
- A player with a screen reader, or another program that reads the screen, still pays it, so hiding the halo's copies (#2296) stays worth having.

## Dark Page with the grid labels (2026-12-30, #2362)

Question: why is every click slow with Dark Page and Adjustable Grid Labels both on, and not with either alone? Because of the 2-pixel `box-shadow` that Adjustable Grid Labels drew round the board under Dark Page. It is an `outline` now.

- **Chromium's rule** (`PendingLayer::CanMerge` in `pending_layer.cc`): on an ordinary-resolution screen that smooths text in color, two pieces are not joined into one drawing layer when a text known to lie on an opaque background would lose
  that. `--disable-prefer-compositing-to-lcd-text` forces the preference. Headless Chromium showed the fault on this machine without it too (204 ms before, 33 after, for the pair with Large Puzzle Tools), and not with `--disable-lcd-text` (30 ms before). What hid it in earlier headless runs with all the scripts is the halo, below.
- **Why the shadow counts** (read from `CalculateRectKnownToBeOpaqueForRecord` in `drawing_display_item.cc`, and it fits every run below): the shadow and the board's background are one drawing, the shadow first and clipped to the outside of the box. Chromium looks for the opaque
  area from the start of the drawing and stops before it reaches the background, so the whole board counts as not opaque. The labels' own opaque rects then make some texts "known opaque", and those are kept out of the board's layer, with everything drawn after them.
  Dark Page alone has the background and no shadow; the labels alone have neither.
- **An outline** is a drawing of its own, after the board's contents, so the background is read as opaque and everything joins it. It covers the same light line at the box's edge that the shadow was for: with neither, `adjustable-grid-labels-band.live.mjs` goes red.
- **What was tried**, Large Puzzle Tools with the pair: no shadow 31 ms, the labels' group hidden 29; background clear 193, numbers hidden 178, frame hidden 200, page body clear 207. So the changes the ticket tried left the shadow in place.
- **Before and after**, headless Chromium with that option, the timing's made-up board of 5,103 cells, nearly finished, 2030x1000, `Layerize` over an 18-move drag, one run each:

| Scripts | `Layerize`, before and after | Longest | Layers | Without Dark Page | Without the labels |
| --- | --- | --- | --- | --- | --- |
| Large Puzzle Tools and the pair | 191, 31 ms | 13.8, 2.0 ms | 59, 58 | 30 ms, 58 layers | 28 ms, 56 layers |
| all, halo off | 198, 30 ms | 14.4, 2.4 ms | 67, 66 | 30 ms, 66 layers | 27 ms, 63 layers |
| all, halo 8 at 70% | 25, 36 ms | 1.8, 2.5 ms | 67, 66 | 38 ms, 66 layers | 39 ms, 63 layers |

- **With UI Tweaks' halo on** the headless board was split in two before the change as well (67 layers, 66 after), but cheaply, because of the halo's clear rect (`lib/one-layer.js`): with that rect hidden, `Layerize` took 3,505 ms over the drag before the change (longest 316) and 38 after it
  (longest 2.9). So the rect hid the fault in headless runs, at nine window sizes and browser settings. That it does not shelter the visible Chrome is the likely reason that one is slow with the halo too; why it does not was not found. The change does not need the rect.
  In the table's halo row the change gains nothing: 25 and 36 ms are one run each, and the 36 is what the same scripts take without either of the pair (38 and 39).
- **Confirmed in the visible Chrome** (Windows, Chrome at device scale 1, 2026-12-30, the same board, nearly finished, three rounds, each round's median, ms). "Old shadow" is the code after the change with the shadow put back by a style:

| Scripts | Select a cell | Drag, a move | Zoom in, a notch | Zoom out, a notch | Pan, a move | Opening until playable, s |
| --- | --- | --- | --- | --- | --- | --- |
| all, old shadow | 287, 164, 294 | 132, 136, 135 | 22, 26, 25 | 29, 26, 25 | 5, 5, 6 | 3.4, 3.6, 3.3 |
| all | 52, 56, 55 | 15, 16, 15 | 6, 7, 7 | 5, 6, 5 | 3, 4, 4 | 2.8, 2.8, 2.7 |
| all, halo off | 40, 39, 41 | 11, 11, 11 | 8, 6, 6 | 5, 6, 5 | 3, 4, 4 | 2.2, 2.2, 2.3 |
| Large Puzzle Tools and UI Tweaks, halo on | 40, 53, 52 | 15, 15, 14 | 8, 8, 8 | 8, 7, 7 | 3, 3, 3 | 2.3, 2.2, 2.2 |
| Large Puzzle Tools and UI Tweaks, halo off | 40, 38, 38 | 15, 10, 11 | 8, 8, 8 | 8, 7, 8 | 3, 3, 3 | 1.8, 1.8, 1.8 |

- **What the halo costs by itself** in that run (size 8, strength 70): about 14 ms a selection, 4 ms a move of a drag and half a second of the opening; nothing on a pan or a usual zoom notch, and the slowest notch in is 12 to 17 ms against 9. Typing digits and marks was not timed.
- **A small board shows it in layers**: 18x18 without Large Puzzle Tools, with cage totals, went from 46 layers to 28. A board with no text of the puzzle's own does not show it. `live/adjustable-grid-labels/adjustable-grid-labels-layers.live.mjs` guards it.
- **The picture** changes only where the board was split, and there for the better: the split drew the digits and the labels in a layer of their own a fraction of a pixel off and without color smoothing, so they were softer. Now they are sharp, on a screen with color smoothing
  and on one without. In the crops looked at, only the edges of digits, labels and the halo differ, by up to 217 of 255; the lines, the frame and the selection band are the same. Where Chromium never split the board (`--disable-lcd-text`), and without Dark Page, old and new are the same to the pixel.
  Compared on an 18x18 board, zoomed in and out, with the dark and the light frame, two and four sides, the halo on and off, at device scale 1 and 2.
