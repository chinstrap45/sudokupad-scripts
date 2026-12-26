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
- **A trap:** SudokuPad's conflict check takes the class `conflict` off every element of the board, the halo's copies too, and puts it back on the marks alone. A kept copy must get its class back, or a
  rule on `.conflict` that sets a size or weight stops reaching it.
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
  the real board of the ticket (a selection of 211 to 241 ms with all nine, 68 without Dark Page, 99 without the labels) did not show on this board, and why is not known.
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
