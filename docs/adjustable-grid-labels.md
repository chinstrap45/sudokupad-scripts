# Adjustable Grid Labels

> [!WARNING]
> **This script can break at any time, and there are no guarantees.** It relies on SudokuPad's internals, which aren't a public API, so any SudokuPad update can break it without notice.

The full reference. What a solver sees is in the README's script notes; this page adds how it does it. What every script shares,
the guard and its notice bar, is in [What every script shares](shared.md).

Adjustable Grid Labels draws a number beside every row and column of the grid, on the top and the left or on all four sides, in a
group of its own in the board SVG. It never changes SudokuPad's own labels or their setting; it hides them while its labels show. Its button in SudokuPad's
bottom row turns the labels on and off, and its corner arrow opens a menu that picks the sides and moves label 1 to a cell of the
solver's choice, and whose Look section sets the size (the dialog's Size) and the color (see "The button and its menu" and "The pick"). Its settings dialog holds the rest of how the labels look, the selection highlight and the corner name.

## Where label 1 sits

The **r1c1 cell** is the first row and column of SudokuPad's `app.puzzle.getMinMaxRC()`, read at every redraw, so it is where
SudokuPad's own Show Row/Col Labels puts 1. That range is the smallest and largest row and column of any cage (regions included),
widened by a solution's non-blank digits (`docs/research/sudokupad-row-col-labels.md`):

- a plain grid: the top-left cell;
- an **outer ring** whose regions cover only the sudoku: the sudoku's first row and column;
- a cage or a solution digit in the ring: the row or column it reaches moves out to it.

Before a pick, and after Reset, that is the whole rule; a **pick** overrides it (see "The pick").

A row's label is its distance from the r1c1 row plus 1, and a column's likewise, so the rows and columns before label 1 read 0, -1
and so on, and those past the sudoku count on. Unlike SudokuPad's labels, which stop at the range, every row and column is
labelled, unless a **labelled range** cuts some off (see "The labelled range").

**Letters** (#1345, the dialog's Letters for the labels before 1, off by default, one setting for every puzzle): rows and columns
are decided separately, over the whole grid. When the only label before 1 is 0, it stays 0. When there is a -1 or lower, every
label before 1, 0 included, is a letter, the lowest being A: a ring of -1 and 0 reads A, B. A ring longer than 26 goes on as a
spreadsheet's columns do (AA). Labels past the far end (10, 11, 12) stay numbers, and the corner name follows the labels as drawn
(`rAc5`, not `r0c5`) (Chris, 2026-12-01).

In the dialog, a line of small text under Frame under Dark Page (there only while Dark Page is on the page), Highlight color and Letters for the labels before 1 says what each does.

## How the labels are drawn

- **Where**: in two groups of the board SVG (`#svgrenderer`). `<g id="adjustable-grid-labels">`, the **label group**, holds the bands, the selection highlight and pick mode's
  fill, right under SudokuPad's pen layer (`#cell-pen`), so a pen mark on the grid's border, half of which lies over a band, is whole (#2230). `<g id="adjustable-grid-labels-numbers">`, the last child, holds the
  numbers and the corner name, over the pen. They are last because SudokuPad's emoji replacement puts the board's texts back by position at a Restart: with the numbers before the pencil marks, a change in how many
  numbers there are put the wrong marks in a puzzle's own pencil marks. Both groups are drawn on the
  sides the settings have on (2 sides: the top and the left; 4 sides: all four). Each side has a **band** behind its labels, a
  `<rect>` from the grid's edge outward (past half the puzzle's outer border, which SudokuPad draws centred on that edge, so the band never covers it), as Penpa's
  coordinates sit in its board's gutter: the band is 30/19 of the label's font size thick (Penpa's 30px gutter against its 19px label,
  `docs/ui/desk.css`), and each label's ink is centred on it and on its row or column. A digit's ink sits off-centre in its box, a "1"
  most, so a label placed by its box (as SudokuPad's are, by `text-anchor`) would sit off-centre. The script measures each label's ink
  in its computed font with a canvas (`measureText`'s `actualBoundingBox*`) and draws it from its start on its baseline
  (`text-anchor: start`, `dominant-baseline: alphabetic`). The canvas has no tabular numerals, so the ink is measured with proportional
  ones, which differ by under a unit.
- **Outside the puzzle's art**: a side's labels (its band included) sit outside everything SudokuPad draws on that side: on the side of
  a pair that is drawn further past, just outside the drawing, with the band between the two and no gap. The script reads the bounding box of each of SudokuPad's layers in the board SVG (`#underlay`,
  `#overlay`, the arrows, cages and the rest, never the solver's own marks (pen strokes, highlights, errors, pencil marks, candidates, values), UI Tweaks' digit halo layer (copies of the puzzle's texts), its own groups or SudokuPad's hidden `#labels-rowcol`) at every redraw,
  and each side's whole line moves out together. In a layer that reaches past the grid it reads each shape, and leaves out one the puzzle drew to show nothing (docs/research/adjustable-grid-labels/transparent-shapes.md). A shape's box takes half its stroke's width on every side, which the browser's own box leaves out, so a thick border or line is whole; a text's does not, nor do the grid's own lines, and an arrow's head is not counted (#2230). Opposite sides take the same distance, the larger of the two: left and right the
  further of the drawing's reach past the grid on the left and on the right, top and bottom likewise, whichever sides are switched
  on (Chris, 2026-12-03). A pair where neither side is drawn past keeps its place, and so does a puzzle with nothing drawn outside
  the grid. There is no limit on how far a side moves.
  A puzzle's **background picture** counts too: SudokuPad adds it once it has fetched it, after the labels are drawn, so the script watches its layer and draws again when it arrives, and when SudokuPad's Hide
  Background Image takes it off or puts it back. SudokuPad makes the picture as big as the board is without labels, 16 units past the grid, so the labels stand 16 units further out, and the board is about 2% smaller once SudokuPad next fits it. A picture put back by Hide Background Image would be as big as the board with its labels, so the script gives it the box the board had before them (#2230).
- **Look**: the Size setting is a percent of Penpa's coordinate size (`.ui-grid-coordinate`): 19px against its default
  38px cell, half a cell, which is 32 units on SudokuPad's cell of 64 and so `2rem`; the numerals are tabular. A new install is quiet (#1519, Chris,
  2026-12-05): the top and the left only, 60%, not bold, the numbers `#8a8a8a`, and bands in the page's own white, so there is no band to see. An
  install from before keeps Penpa's look (see "Settings"). A band runs on past the grid's end into the corner it shares with a
  neighbouring side that is on, out to that
  side's outer edge, so the bands join into one piece with no white corner. With 2 sides, each band also runs on past the grid's far end to the edge of the board's box (not under a Light frame, see below), so no white is left at the right of the top band or below the left band (docs/research/adjustable-grid-labels/box-and-bands.md).
  While **Dark Page** is on
  (its `--dark-page-color` on the body is a color that takes light text) and the Frame under Dark Page setting is Dark (the default), the numbers of an unchosen color are white (`#f3f4f6`, as on Penpa's dark desk), and
  the **frame** is drawn
  (see "The frame under Dark Page"). A chosen Number color sets the numbers on either; the Band color setting sets every light band (a normal page's and a Light frame's), and the dark frame is always Dark Page's color. A change of Dark Page
  while the page is open
  redraws, through a `MutationObserver` on the head.
- **The frame under Dark Page**: Dark Page keeps the board's box (`#svgrenderer`) light, so the puzzle reads as on paper, and the
  bands alone would leave a
  white rim and a white square at each corner. With Dark Page on the script gives the box Dark Page's own page color as its
  background,
  `var(--dark-page-color)`, by a rule more specific than Dark Page's own (`html body #svgrenderer.adjustable-grid-labels-framed:not(#adjustable-grid-labels)`; the script puts the class on the board while the frame is drawn),
  so the dark area
  runs into the page with no visible edge whatever dark color the solver chose, to the box's edge however much room SudokuPad's
  fit leaves, and on a
  side that is off too. Where the board stays light, a `<rect id="adjustable-grid-labels-frame">` in `var(--body-bg)` is the box's
  first child, under
  everything the puzzle draws: the grid, out to the reach the bands start from, so whatever the puzzle draws past the grid stays on
  white and the white area is the same distance out on opposite sides.
  It is a hole in the background and not a shape reaching past the board because SudokuPad fits the board to everything its SVG
  draws: a frame past the
  board's edge shrank the board to a dot. With 4 sides the rect lies inside
  the extent the labels and bands already give the fit; with 2 sides its right or bottom edge can be the furthest thing there: it
  moves only when the top or left band does, and the fit that move asks for (below) takes the rect in too. A normal page has no frame.
  **A Light frame** (the Frame under Dark Page setting) gives the box the same page-colored background, so the bands meet the dark page with no white rim (#2273). The rect
  is the light area here: the grid, out to that same reach, and the bands that are on, to their outer edges, so on a side with no labels the board itself meets the page color. It
  lies under the bands and does not stop where they start, since two light shapes that only meet let a dark hairline through at a fraction of a pixel. With 2 sides the bands end where the rect
  does and do not run on to the box's edge. Text Anywhere reads the rect as the board, so a note over a light band keeps its own color. The bands take the Band color, the numbers are the default gray `#8a8a8a` unless a Number color is chosen (an install that keeps the page's text color gets
  `#222222`, Dark Page's own dark text, since the body's text is light there), and the selection highlight is its light form. A change of Dark Page or of this setting redraws.
- **Selection highlight** (#1326): a square band sits behind the row and column numbers of every row and column that holds a selected
  cell, each once, on every side that is on: `rgba(17, 24, 39, .08)` on the light band, `rgba(255, 255, 255, .15)` on the dark frame
  (Dark Page on and the Frame setting Dark). A chosen **Highlight color** fills it opaque on every band, light or dark, and the numbers keep their color on it. It is the whole cell along the side (a column's width on the top and bottom, a row's height on
  the left and right) and the label band's whole depth across it: no inset and no corner radius, as in Penpa Edit. It is a `rect` in the
  label group above the label band, and so below the numbers, so they keep their color and weight, and it takes no pointer. Nothing selected,
  nothing banded; it never follows the pointer. It follows SudokuPad's own `act` events (`select`, `deselect`, `undo`, `redo`), as
  SudokuPad's Show Seen Cells does, so a click, a drag, the arrow keys, Ctrl+A, a deselect and Undo all move it, and every redraw of the
  labels paints it again.
  **The last press, with nothing selected**: the pen selects nothing (each of its marks ends in a deselect), so with no selection the band
  marks the last press on the board instead, until the next press. A press marks the cell under it; the pen's mark then says where the
  pen put the press: a click's edge or corner mark is that edge or corner, SudokuPad's edge X (`3`, `4`, `b`, `c`) or Pen Tool Extras'
  added marks, read from `lib/pen-marks.js`, which both scripts share, and a line starts where the pen snapped its start
  (`currentPath[0]`, read while the line's acts are sent). Any other mark keeps the cell pressed. An edge bands both cells beside it, a corner its two rows and two columns, and
  an edge or corner on the grid's border only the cells inside. A drag keeps the mark on its start. A press on the board outside every cell
  clears it, a selection wins over it and a select outside a pen mark's own act group drops it, as does a deselect under any other tool, a
  change of tool or a new puzzle. A tool that a held Ctrl, Shift or Alt puts on for the moment is not a change of tool (SudokuPad keeps
  its own in `prevTool` then), so the press outlives Ctrl+Z. One window `pointerdown` listener in the capture phase only
  reads the press; it, the `act` listener, a `progressloaded` listener and a `tool-handleToolEnter` listener are on while the labels show
  and Highlight selected rows and columns or Name selected cells in the top-left corner is on, and off otherwise.
- **Corner name** (#1335, off by default): the name of the cells the highlight marks (the selected cells, or with nothing selected under the pen the last
  cell pressed) in the square where the top and left bands meet, where the left band (its width) and the top band (its height) cross, so it is the bands' own corner even when the puzzle draws past the grid, and it exists with
  2 sides and with 4. It counts from the r1c1 cell as the labels do, so it follows a pick: `r3c5` for one cell, `r3c567` for cells in one row, `r357c5` for cells
  in one column, else `N cells`; nothing to name leaves the corner empty. A label that is not one digit (10, 0, -1) puts commas between the run's labels
  (`r1c9,10,11`), so `r1c910` is never read for it. It is one bold `text` (class `adjustable-grid-labels-name`, no pointer) after the numbers in their
  group, in the labels' color; its size is at most 62% of the labels' font size and smaller when its ink would take over 90% of the corner's width or height, so a
  long name is small. It is painted with the bands, so every event that moves them moves it, and it is on the same guard feature (a failure turns both off).
- **SudokuPad's Screenshot** (#1338): the dialog copies the whole board SVG (`PuzzleTools.puzzleToSvg`), so a `<style>` that is the first child of the label group holds `svg:not(#svgrenderer) #adjustable-grid-labels, svg:not(#svgrenderer) #adjustable-grid-labels-numbers, svg:not(#svgrenderer) #adjustable-grid-labels-frame { display: none; }`. The copy's root has no id, so the rule hides the labels and Dark Page's frame there and the page keeps them (`docs/research/sudokupad-screenshot-tool.md`). Trim Whitespace measures what is inside a hidden group too in Chromium, so the script wraps the board renderer's `getContentBounds` to leave its two groups, the frame and the SudokuPad labels it hides out of the copy's box, and the dialog's `setOption` so that a trimmed picture's shape leaves them out too (#2314). It is a guard feature of its own: a failure leaves the strip and the labels go on.
- **SudokuPad's labels**: one style rule, `#labels-rowcol { display: none !important; }`, in `<style id="adjustable-grid-labels-style">`.
- **When**: at startup once a puzzle is loaded, and on the puzzle's `progressloaded` event, which ends every load, so a puzzle opened or
  changed in the tab is labelled again. SudokuPad's `clearAllLayers` on a load empties the groups and the redraw fills them. The labels
  are in cell units, so a window resize needs no redraw.
- **The board's size**: SudokuPad fits the board to what it draws, in steps of a quarter cell (16 units), as it makes room above
  for its own labels. With 4 sides at 100% the band is 50.5 units and the viewBox is `-64 -64 704 704` on a 9x9 (SudokuPad's own,
  with no labels, is
  `-16 -16 608 608`), so the grid is about 15% smaller; no label is clipped at 20%, 100% or 120%, the smallest size the slider offers, Penpa's own and the largest
  (`live/adjustable-grid-labels/adjustable-grid-labels-reach.live.mjs`). With 2 sides there is no label and no room on the
  bottom or the right, and the two bands run on to the box's edge there. SudokuPad fits on its own resize, which follows every puzzle load. A redraw that changes the labels' extent
  (the band included) sends a
  `resize` too when they now reach past the viewBox, as they do when SudokuPad's last fit came before the labels were drawn out past the puzzle's art, or
  when they take less room than before; a redraw that changes nothing, and a puzzle with nothing outside the grid, send none. Hiding the labels sends one,
  since no draw follows, and showing them again starts from no extent so the first draw fits.

## The button and its menu

One button in SudokuPad's bottom row (`#control-adjustablegridlabels`, added with `Framework.addControlButton` and `app.refreshControls`,
as Auto Color Cells' is, and sharing the row's width cap from `lib/bottom-row.js`):

- While the `labels` feature is off the button is grayed, its switch off, and says so ([What every script shares](shared.md)); a press
  changes nothing, and the menu still opens, its numbering rows and resets disabled.
- A **click on its body** turns the labels on and off: the saved Show labels. A switch at the button's top left
  (`lib/button-switch.js`, the same one Auto Color Cells' has) is filled with its knob right while they show and outlined with its knob
  left while they do not (`aria-pressed` says the same); the button keeps an unselected SudokuPad button's face either way, since a
  purple fill means a selected tool in SudokuPad (Chris, 2026-12-05). SudokuPad runs a bottom-row button's handler on press, so a press on the body never reaches it: the
  release of a short press acts (a hold that opened the menu does not).
- Its **corner arrow** (`lib/arrow-menu.js`'s `arrowBoxHtml`, the same box Auto Color Cells' has) opens the menu above the button, never left of SudokuPad's controls column, so never over the board beside it;
  the arrow toggles it, and a **right click** or a **hold** on the button opens it too. The button and its menu are
  `lib/arrow-menu.js`, shared with Auto Color Cells, so both open and close alike. A press outside the menu, Escape, a resize of the
  window or a lost focus closes it. From the keyboard, Enter or Space on the arrow, or the Menu key on the focused button, opens
  it on its first row; the arrow keys move between its rows, and the button has the focus again once it closes. The board's refit
  that the menu's own Sides row or Size slider asks for only places the menu again, once a press on the slider ends. The menu
  holds the shared press marker while open, so a press that only closes it reaches no other script, and the click that press ends
  with is dropped.
- The menu is one list of rows under three headings, **Sides**, **Look** and **Numbering**, in Auto Color Cells' row style
  (`lib/arrow-menu.js`), with a **⚙ Settings…** row last, under a line. It holds no tile button and no link (Chris, 2026-12-05).
- **Sides** are two radio rows, **2 sides** (the top and the left) and **4 sides** (all four), exactly one chosen. A click
  on the other saves the choice
  and draws at once, and the board refits, with no Save. The menu stays open. No path shows a single side, three sides, or the
  bottom or right alone.
- **Look** is two rows. **Number color**: the color swatch, then the words, a press on which presses the swatch. **Size**: the
  word, the **size slider** (the pen panel's slider, `lib/slider-row.js`: the wedge track and the white
  ringed thumb of Text Anywhere's Size and the pen tool's Thickness, with the dialog's steps, 20 to 120% by 5) taking the rest
  of the width, then its percent readout. The swatch's tooltip adds that the default color is set in Settings.
  The menu has no **Default color** button and no Bold control: the dialog's Default color puts the default back, and the
  swatch shows its gray (white on Dark Page's frame) again the next time the menu opens. Each step of the slider draws the labels at once and
  refits the board; the value is saved once, when the
  drag ends. The panel's guards apply: a drag works although SudokuPad cancels mouse moves, reaches nothing else on the page, and the focus goes back to
  the page when the pointer is released, so the digit keys reach the puzzle; the slider is out of the tab order, as the panel's are (a click on it still focuses it, and an arrow key then steps it and saves). A color saves when
  the picker's choice changes. The menu stops a press and a key inside it from reaching SudokuPad, which would stop the slider's drag. The dialog's
  Size stays the shared dialog's slider. The menu is at most the window's height less 8px and scrolls inside
  itself past that, so it is never off the page. A throw in the Look section takes the button and its menu away, as any throw in the menu does.
- **The numbers take no stroke.** SudokuPad strokes text in the board SVG white, with a width only under its Outlines on digits setting (`docs/research/sudokupad-text-stroke.md`); the numbers' group sets `stroke: none; stroke-width: 0; paint-order: normal`, `!important`, on a normal page and with Dark Page.
- **Numbering** is two whole-row actions. **Choose r1c1…** starts the pick (see "The pick") and says at its right where the r1c1
  cell is in the whole grid: `top left`, else its row and column counted from the grid's corner, such as `r2c2`.
  **Choose labelled cells…** starts the range (see "The labelled range") and says `all`, else the range's two corners in the
  numbers the board shows, such as `r1c1 – r9c9`. Each row has a **↺** reset at its end only while its value differs from the
  default, SudokuPad's rule for r1c1 and every cell for the range; from the keyboard, the focus then goes to the row. Rows and
  resets are disabled while Show labels is off or the `pick` feature is.
- **⚙ Settings…** closes the menu and opens the settings dialog.
- The `button` feature needs `Framework.addControlButton`, `Framework.setData`, `Framework.removeData` and `app.refreshControls`. A
  missing one, or a throw in the button or the menu, takes the button and its menu away alone, with the skip line and notice bar, and the
  labels go on drawing.

## Settings

The entry **Adjustable Grid Labels** in the ChinStrap's Script Settings section of SudokuPad's settings opens the script's dialog, the shared
settings dialog (Copy and Paste settings, Save, Cancel, Restore defaults, the error log). It is for how the labels look and shows
**Size**, **Number color**, **Bold**, **Frame under Dark Page** (only while Dark Page is on the page), **Band color**, **Highlight selected rows and columns**, **Highlight color**, **Name selected cells in the top-left corner** and **Letters for the labels before 1**. The size and the color are also in the menu's Look section, and both places read and write the
same saved keys. The saved settings are:

| Setting | Key | Default | Values | Where |
| --- | --- | --- | --- | --- |
| Show labels | `AdjustableGridLabels_show` | on | on or off | the button |
| Sides | `AdjustableGridLabels_sides` | 2 | 2 (top and left) or 4 | the menu |
| Size | `AdjustableGridLabels_fontSize` | 60 | 20 to 120, in steps of 5: a percent of Penpa's size, `2rem`; a size saved above 120 (the range was 50 to 200) loads as 120 | the menu and the dialog |
| Number color | `AdjustableGridLabels_color` | `quiet`: `#8a8a8a`, and white on Dark Page's dark frame | `quiet`, `#rrggbb`, or the empty string: the page's text color, the default before #1519 | the menu and the dialog |
| Bold | `AdjustableGridLabels_bold` | off | on or off | the dialog |
| Highlight selected rows and columns | `AdjustableGridLabels_highlight` | on | on or off: off draws no selection highlight and attaches none of its listeners. The key is the one Highlight on hover saved, so a saved choice carries over | the dialog |
| Frame under Dark Page | `AdjustableGridLabels_frame` | Dark | `Dark` or `Light`: Light draws the normal page's look while Dark Page is on (see "The frame under Dark Page") | the dialog |
| Band color | `AdjustableGridLabels_bandColor` | `#ffffff`, the page's white (Penpa's gutter is `#e4e1d8`) | `#rrggbb`: colors the bands wherever they are light, a normal page and Dark Page with a Light frame; Band color reads "default" while unset, and a Default color button puts it back | the dialog |
| Letters for the labels before 1 | `AdjustableGridLabels_letters` | off | on or off: on draws the labels before label 1 as letters when the ring is deeper than 0 (see "Where label 1 sits") | the dialog |
| Highlight color | `AdjustableGridLabels_highlightColor` | none: the band's tint | `#rrggbb`: fills the selection highlight opaque on every band, light or dark; a Default color button unsets it | the dialog |
| Name selected cells in the top-left corner | `AdjustableGridLabels_nameSelected` | off | on or off: on writes the name of the highlighted cells in the corner where the top and left bands meet (see "Corner name"); it works with the highlight off | the dialog |

- **Global**: one value for every puzzle, saved through SudokuPad's store in a `{ v, data }` envelope (ADR 0008). A value at its
  default is saved as no key, and Copy settings writes each one by its key, defaults included (an unset Highlight color as the empty
  string, which Paste takes as unset). Copy, Paste and Restore defaults work on the saved keys, so they carry Show labels and the sides though the
  dialog shows no field for them.
- **Applied on Save**: the dialog edits a draft; Save writes it. The labels and the selection highlight follow the draft as it
  changes, whichever setting or Restore defaults changed it, and Cancel, Escape or any close that is not a Save draws the saved
  look again and saves nothing. Restore defaults puts the draft back to every default, the sides and Show labels included, for
  Save to keep. The button and the menu save at once instead.
- **Number color** is a color input; with none chosen it shows the numbers' color and reads "default" (or "page text color" where an install from
  before #1519 keeps that), and **Default color** puts the default back. A color input has no empty value, so that button is the one way back.
- **Band color** and **Highlight color** are color inputs like Color, each with its own button (**Default color**) that puts the
  setting back; an unset Band color reads "default", and an unset Highlight color's swatch shows the highlight as it is drawn, the
  tint mixed with what is under it (the Band color, or Dark Page's page color on the dark frame), and reads "band tint".
  Nothing is saved for it, and a color picked there fills the highlight opaque. Highlight color and its line of help are hidden, their room kept, while Highlight selected rows and columns is unticked, as Pen Tool
  Extras hides a row with no effect (#2230). **Frame under Dark Page** is a drop-down, there only while Dark Page is on the page
  (its `--dark-page-color` is on the body when the dialog opens); changing it also changes what the unset Color and Highlight color show.
- **Show labels off** removes both groups and the rule that hides SudokuPad's labels, so SudokuPad's own show again if its
  Show Row/Col Labels is on, and a reader of the r1c1 attributes falls back to SudokuPad's rule. On again draws them and hides
  SudokuPad's.
- **A malformed saved value** (a choice of sides that is not 2 or 4, a size off the slider's steps, a color that is not `#rrggbb`)
  reads as its
  default; the value is kept under `<key>_unreadable` and a console warning names it, as every script's settings do (ADR 0008). The other
  settings stand.
- **An install from before the quiet look** (#1519): on the first run of that version, a browser that holds any earlier key of the script
  (a setting, an `_unreadable` copy of one, an old side key, or the pick's or the range's index) has the earlier defaults saved for each of
  these it never saved: 4 sides, 100%, the page's text color, bold and the band `#e4e1d8`. A browser with none is a new install, which
  includes an older one where nothing was ever saved. The run is marked under `AdjustableGridLabels_quietDefaults`, so it happens once; a
  write the browser refuses leaves the mark off and the next load tries again. Restore defaults gives the quiet look.
- **Older copies**: before the choice, each side had a key of its own (`AdjustableGridLabels_top`, `_bottom`, `_left`, `_right`).
  At startup a copy that holds
  any of them is read once: all four on, or none saved (a side that is on is saved as no key), is 4 sides, and any other
  combination is 2 sides; a choice
  already saved stands. The four keys are then removed. A paste that carries old keys is read by the same rule (a key missing from
  it is on), and a pasted choice wins over them. A saved old value that cannot
  be read counts as on, as every unreadable setting takes its default (ADR 0008); a pasted one is skipped and counted.

## The pick

**Choose r1c1…** and its **↺** reset are in the button's menu, under Numbering. They act at once, on the
open puzzle, and are no part of the settings dialog's draft.

- **Choose r1c1…** closes the menu and turns **pick mode** on. The next primary
  press on a cell makes that cell the r1c1 cell and redraws the labels, and ends pick mode; the cell is found from the press's point, so
  a press on a cell picks it whatever element is on top of it (a Text Anywhere note). Escape ends it with nothing changed, and so does a
  press that is not on a cell (off the board, or on the grid's margin or a label) and a press with any other button than the primary, as
  any press ends edit mode in the scripts with a panel; that press does nothing else either. No other key ends it.
- **Off while Show labels is**: with the saved Show labels off, or the `pick` feature off, the row and its reset are disabled.
- **↺** forgets the puzzle's pick, so label 1 returns to `getMinMaxRC()`'s rule, and removes its saved row.
- **Pick mode shows** (#1515): `crosshair` over the board (`html.adjustable-grid-labels-picking #svgrenderer`); a line of text,
  `#adjustable-grid-labels-pick-line`, dark on pale yellow, centred on top of the labels and held inside the window's left and top
  edges; a purple fill, `.adjustable-grid-labels-shade`, on the cell under the pointer, under the solver's pen and digits and over the givens; and the numbers counted as if that
  cell were the r1c1 cell. Off the grid the fill goes and the numbers count from what is picked. Nothing is saved by pointing, and the
  r1c1 attributes stay on what is picked. All of it is gone when pick mode ends.
- **The pick press only picks**: a capture-phase `pointerdown` on the window, stopped and default-prevented, which also stops its
  `mousedown` and `mouseup`, so no digit, selection, pen mark or pen erase results. The `click` that follows that press is dropped
  too (Pen Tool Extras' panel buttons act on a click), and only that one: the drop ends once the press's release has been handled, so a
  click a key makes later is left alone. No right-button drag is involved.
- **Pen Tool Extras**: while pick mode is on the script holds the shared press marker (`lib/press-claim.js`,
  `data-sudokupad-scripts-press-claimed` on `<html>`), so Pen Tool Extras' window listeners stand down in any install order.
- **Saved** per puzzle under `AdjustableGridLabels_pick_<puzzle id>` as `{ row, col }`, the picked cell's own row and column in the grid,
  not a shift from SudokuPad's rule, in a `{ v, data }` envelope (ADR 0008). The index `AdjustableGridLabels_pickIndex` keeps the newest
  50 puzzles' picks (`lib/puzzle-index.js`): the 51st drops the oldest, and a puzzle opened moves to the newest end. A puzzle with no pick
  has no row, and ↺ leaves no index entry for it. An index that is not a list of puzzle keys reads as none (kept under
  `<key>_unreadable`, with a console warning), so the next pick starts a new one. A saved pick that is not a row and column of whole numbers reads as no pick (kept
  under `<key>_unreadable`, with a console warning), and so does one outside the grid the puzzle has now.
- **The attributes** below follow the pick and its reset.

## The labelled range

**Choose labelled cells…** and its **↺** reset, under Numbering in the menu, leave rows and columns unlabelled (#1346).
Choco Banana Lies is 9 rows by 12 columns and
its columns 10 to 12 are a notes area: with a range of r1c1 to r9c9 they get no label.

- **Choose labelled cells…** closes the menu and turns pick mode on for two presses, the first labelled cell and then the last, in
  either order, with pick mode's crosshair and a line of text that asks for each press (see "The pick"). The cell under the
  pointer is filled; after the first press that cell stays filled, and the fill is the rectangle from it to the pointer. The
  numbers do not move while it is picked. Rows and columns outside that rectangle get no label on any side. Escape, or a press
  that is not on a cell, ends it with nothing saved.
- **↺** (the range's) forgets only the range. The range and the r1c1 pick are separate, since label 1 can sit inside the
  range, such as after a lettered ring, and the r1c1 row's ↺ forgets only the pick.
- **Saved** per puzzle under `AdjustableGridLabels_range_<puzzle id>` as `{ row1, col1, row2, col2 }`, in a `{ v, data }`
  envelope, with its own index `AdjustableGridLabels_rangeIndex` of the newest 50 puzzles
  (ADR 0008, `lib/puzzle-index.js`). A saved range that is not two corners of whole numbers with the first no later than the last
  reads as no range (kept under `<key>_unreadable`, with a console warning), and so does one outside the grid the puzzle has now.
- **The bands and the right-side row labels** stay where they are, at the grid's edge: cutting columns blanks only the top and
  bottom labels of those columns, and nothing moves in over the puzzle's cells.
- **Letters** are decided over the whole grid, not the labelled cells, so a range that cuts off the -1 row still shows the 0 row
  as B.
- **No label to show** (an ordinary call, 2026-12-01): the selection highlight draws no band for a row or column outside the
  range, each axis on its own, and the corner name leaves out a cell outside the range
  (a cell whose row or column is cut off), so a selection wholly outside it leaves the corner empty.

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

These **features** are each turned off alone (`button`, the bottom-row button and its menu, is described with them above):

- `labels` needs `Framework.app.svgRenderer.getElem`, `Framework.app.svgRenderer.constructor.CellSize`, `app.puzzle.getMinMaxRC`
  and `app.puzzle.on`. A missing one turns the labels off at startup with a skip line and the notice bar, and the style rule never
  goes in, so SudokuPad's own labels show as its setting says. A throw while drawing turns the feature off the same way and removes
  the groups and the rule.
- `saved settings` needs `Framework.getData`. Without it the labels draw with the defaults.
- `pick`, the numbering rows and their resets, pick mode and the saved picks and labelled ranges, needs `Framework.getData`,
  `Framework.setData`, `Framework.removeData`, `Framework.app.svgRenderer.getElem`,
  `Framework.app.svgRenderer.constructor.CellSize` and `app.puzzle.on`. A missing one, or a throw in picking or in reading a saved
  pick or range, turns the pick off alone: pick mode ends, and the labels go on drawing from SudokuPad's rule with every row and
  column labelled.
- `selection highlight` needs `Framework.app.svgRenderer.getElem`, `Framework.app.svgRenderer.constructor.CellSize`, `app.puzzle.on`,
  `app.puzzle.off`, `app.puzzle.selectedCells`, `app.on` and `app.off`. A missing one, or a throw in the highlight, turns it off alone: its
  listeners come off and the labels go on. The labels turning off takes its listeners with them.
- `settings`, the entry and the dialog, needs `Framework.addSetting`, `Framework.showDialog`, `Framework.closeDialog`,
  `Framework.setData` and `Framework.removeData`. Without one there is no entry, and the labels still draw with what was saved.
