# Glossary

Each entry is a definition. What a thing does (ranges, saved keys, Undo rules) is on the reference page each section names.

## Shared

Behavior: `docs/shared.md`. The harness words: `live/README.md`.

- **button switch** — the small on/off switch at the top left of Auto Color Cells' and Adjustable Grid Labels' buttons, in the shape of
  SudokuPad's own settings toggle.
- **color block** — the part of a settings dialog with a pulldown (a script's presets, or the cell color page) above a grid of **swatches**.
- **crash signal** — one of the four things the live suites read as a script failing: a **skip line**, an uncaught page error, a
  console error and the **notice bar**.
- **daily watch** — the full live suite, run on `dev` every night on GitHub Actions.
- **dev** — the branch `dev`, the repo's default, where every change lands; also the site under `/dev/`, built from it
  (`docs/agents/site.md`).
- **dev copy** — a script as the dev site serves it: " (dev)" on its name, updating from the dev site's address, installed beside its
  prod copy and sharing its saved settings. Made by the site builder, never committed.
- **draft** — a setting's value while a settings dialog is open, which Save writes and Cancel drops.
- **edit mode** — the state of a panel after a **hold to edit**, with a color picker over each of its nine color buttons. Pen Tool
  Extras' pen, Text Anywhere and SudokuPad's own color tool have it.
- **error log** — the guard's record of the latest **features** it has turned off, one list in the page's `localStorage` shared by
  every script.
- **feature** — a part of a script declared to the **SudokuPad guard**, with a label and the SudokuPad internals it needs, which
  turns off alone when it fails.
- **fuzz** — the live harness that plays random lists of solver actions on the scripts against the **recording** and reads each
  **crash signal** (`live/README.md` § The fuzz run).
- **grayed button** — a script's tool button drawn gray because every **feature** it runs is off, named by the **notice bar**'s
  sentence, with a press that changes nothing.
- **handover** — a renamed script's old install file, kept frozen with its update address naming the new file, so copies installed
  from it move to the new one. Auto Color Cells' is `color-by-digit.user.js`
  (`docs/adr/0012-color-by-digit-hands-over-to-auto-color-cells.md`).
- **hold to edit** — a long press on a color button, which starts **edit mode**.
- **Megapack** — ChinStrap's Puzzle Megapack, the one optional script that holds every published script as a **Megapack part**.
  The site offers it beside the separate scripts: an "Install all" button in every page's menu and a large Install button on the
  homepage
  (`docs/adr/0016-an-optional-combined-script-beside-the-separate-ones.md`). Avoid: bundle, suite, omni script.
- **Megapack part** — one script as the **Megapack** holds it, with a switch of its own in the dialog its settings button or Tampermonkey's "Choose scripts" menu item opens
  (on SudokuPad, Logic Masters and Penpa+), under an "All scripts" switch; a part with no saved switch is off. The same script installed by itself is its
  **separate copy**.
- **mutant** — an edit of a script's text made mechanically on its syntax tree, in memory and never in the `*.user.js`, for
  `npm run fuzz:mutants` to catch.
- **notice bar** — the guard's purple bar at the bottom of the page that names the **features** SudokuPad's changes turned off,
  with a Check for an update link and a Report link.
- **Paste settings** — a settings dialog's paste button, which saves the pasted keys at once and puts them into the **draft**.
  Copy settings is its twin and copies the saved settings only.
- **plant** — a bug put into a script on purpose, for the fuzz to find (`--plant <id>` of `npm run test:fuzz`). In a suite, to
  plant is also to set something before the page loads, or to break a script on purpose.
- **planted bug** — see **plant**.
- **prod** — what users get: the branch `main`, which every installed copy updates from, and the site's root, built from it.
- **promotion** — a fast-forward of `main` to `dev`, done only on Chris's word (`docs/agents/promotion.md`).
- **recording** — the copy of SudokuPad's own code that the live tests and `npm run look` serve in place of sudokupad.app, kept
  outside the repo.
- **refused write** — a save the browser refuses because `localStorage` is full (`QuotaExceededError`). It is the browser's doing,
  not a SudokuPad change, so it turns no feature off.
- **Restore defaults** — a settings dialog's button that sets the **draft** of every setting the dialog holds back to its default
  and saves nothing.
- **scripts' section** — the **settings group** labelled "ChinStrap's Script Settings", at the bottom of SudokuPad's settings dialog below
  Experimental, that holds every script's **settings entry**. The first script to start adds it.
- **separate copy** — a script installed by itself, where the **Megapack** holds the same script as a **Megapack part**.
- **settings entry** — the row a script adds to SudokuPad's own settings dialog, in the **scripts' section**, that
  opens the script's dialog.
- **skip line** — the console line a script logs when a **feature** turns itself off:
  `<script>: <feature> skipped because SudokuPad has no <internal>`, or `... changed:`.
- **SudokuPad guard** — the shared code every script starts through: it runs each **feature** so that one SudokuPad has broken
  turns off while the rest keep working.
- **supported browser** — a desktop browser the scripts are tested in and a failure in is a bug: Chrome and Firefox.
  _Avoid_: target browser.
- **swatch** — a square of color a dialog or panel shows and picks by. In Pen Tool Extras it is also the picture of a line on a
  pen color button.
- **unreadable value** — a saved value its script's reader refuses, as a later version's shape would be after a downgrade. It is
  kept under a copy of its key before any save can write over it.
- **waiting write** — a write Puzzle History's own size limit did not take, kept to be tried again at its next copy.
- **welcome bar** — the bar at the bottom of the page by which UI Tweaks, Auto Rules Resizer, Large Puzzle Tools and Puzzle History say they are on after
  install, until it is answered. Its button opens the script's options, or for Puzzle History its list. Not the **notice bar**, which
  reports a fault.

## SudokuPad

What SudokuPad itself does: `docs/research/`.

- **bottom row** — the row of buttons under SudokuPad's number pad: undo, redo, check, the Select button and the buttons the
  scripts add.
- **Large Puzzle UI** — SudokuPad's experimental setting "Test Large Puzzle UI": the wheel zooms a puzzle scaled down to fit and a
  right-drag pans it (`docs/research/large-puzzle-ui-right-drag.md`).
- **letter mode** — whether the number pad types letters or digits, which the **letter tool** switches.
- **letter tool** — SudokuPad's tool, switched on by its "Enable Letter Tool" setting, that adds a toggle button before the delete
  button and lets the number pad type letters.
- **line mode** — SudokuPad's pen setting for where a dragged line snaps: center and edge, center only, or edge only. The pen
  panel's **line mode button** steps it.
- **settings group** — one of the collapsible sections of SudokuPad's settings dialog. The scripts add one of their own, the
  **scripts' section**.

## Auto Rules Resizer

Behavior: `docs/auto-rules-resizer.md` and the README's script notes.

- **A buttons** — the rules pane's small A and large A, which make its font smaller and larger.
- **Auto Rules Resizer** — the script `auto-rules-resizer.user.js`. In landscape it makes the rules pane use the room the page has
  to spare before it shrinks the text, and lets the solver resize it by hand.
- **base** — the place and size the automatic fit gave the rules pane, before any drag, with the layout it was fitted to. The pane stays on it when
  the rules change; a drag is an amount added to it.
- **font offset** — the px Auto Rules Resizer's two **A buttons** add to or take from the automatic font size. Not Text Anywhere's **nudge**.
- **sizing** — a puzzle's own size of the rules pane: its **font offset** and its dragged box with the **base** it is added to, saved per puzzle.

## Auto Color Cells

Behavior: `docs/auto-color-cells.md`.

- **Auto Color Cells** — the script `auto-color-cells.user.js`. It colors cells by digit, with the colors of the **groups** of a
  **profile**, and keeps the colors in step as the puzzle is solved. Called Color by Digit before 0.29.0, when it also colored
  digits; its old install address is its **handover**.
- **brush** — the palette color picked in the dialog, which a click on a **digit key** paints with.
- **chips** — a **profile**'s colors drawn as a run of joined square board cells, each with its **shown digit**.
- **color layer** — where Auto Color Cells draws its colors: a group of its own under the colors the player gave cells, in no
  undo step and no saved progress.
- **digit key** — one of the ten buttons in the dialog's pad, filled with its digit's group color.
- **group** — the digits that share one palette color in a profile. A digit is in at most one group.
- **mode** — Auto Color Cells' saved setting, on or off, as the button's tooltip says it and the **button switch** shows. The
  button's press turns it on or off, and nothing in the settings dialog does.
- **preload** — one of the ready-made **profiles** a fresh install has.
- **profile** — a named list of **groups**, of which exactly one is active.
- **profile menu** — the menu above the Auto Color Cells button: one row per profile, where a pick makes that profile active, then
  Edit profiles….
- **Profile pulldown** — the pulldown at the top of Auto Color Cells' settings dialog: a draft of the active profile, whose row in
  the profile list is tagged **in use**.
- **pure cell** — a cell that belongs to exactly one group: its digit is in that group or, with no digit, all its centre marks are.
- **selected profile** — the profile the settings dialog is editing. Selecting one changes no color.
- **shown digit** — the one digit that stands for a group on its cell of the **chips**.

## Dark Page

Behavior: `docs/dark-page.md` and the README's script notes.

- **board box** — the box SudokuPad draws the board in, which Dark Page leaves SudokuPad's own page background so the board stays
  white.
- **Dark Page** — the script `dark-page.user.js`. It paints the page outside the **board box** the **page color** and darkens the
  controls around it; a dark page means Dark Page, since SudokuPad's own dark mode is not supported.
- **page color** — the color Dark Page paints the page outside the **board box**.

## Pen Tool Extras

Behavior: `docs/pen-tool-extras.md`.

- **arrow line** — a line drawn with a page 3 pen: a line with a run of filled triangles along it, pointing the way it was
  dragged. Not a **direction arrow**.
- **arrow spacing** — the dialog's slider for the distance from one arrow of an **arrow line** to the next.
- **cell color page** — see **pen color**.
- **cell cycle** — see **cell mark**.
- **cell mark** — a pen mark in a cell's middle: SudokuPad's own circle or cross, or Pen Tool Extras' dot. The **cell cycle** is
  the order a click there steps through them.
- **color character** — the one character a stroke stores for its **pen color** on its **pen page**.
- **controls row** — the pen panel's row of three buttons on the **tray**: the **line mode button**, the **page button** and the
  **settings button**.
- **corner cycle** — the order a click in a **corner zone** steps through: X, circle, empty.
- **corner zone** — the part of a cell near a grid corner where a click makes a **grid-corner mark**.
- **dash length** — the dialog's slider for how long each dash of a page 2 line is, in line widths; 0 is dots.
- **derived color** — see **pen color**.
- **direction arrow** — see **edge mark** and **arrow line**.
- **direction character** — one of a page 3 pen's two **color characters**, one for each way a line can be dragged; the second is
  its **reverse character**.
- **edge cycle** — the order a click on an edge steps through its marks: X, circle, first direction, second direction, empty.
- **edge mark** — a pen mark on a cell edge: SudokuPad's own X, or a direction arrow or the edge circle Pen Tool Extras adds.
- **grid-corner mark** — an X or a circle drawn centred on a corner of the grid. Not SudokuPad's "corner marks", the small digits
  in a cell's corners.
- **install save** — see **pen color**.
- **install step** — one of the parts Pen Tool Extras installs at startup, each a **feature** of the **SudokuPad guard**. Not an
  undo step, a cycle step or a page step.
- **line mode button** — the first button of the **controls row**, which steps SudokuPad's **line mode**.
- **line style** — one of the two kinds of line the extra pen pages draw, dashed (page 2) and arrow lines (page 3), each with a
  box in the dialog that takes its page out of the rotation.
- **line type** — which **pen page** a line's pen is on: solid (page 1), dashed (page 2) or arrow (page 3), in any color and
  either arrow direction. A drag over a line of another type replaces it.
- **mark growth** — see **thickness**.
- **marks layer** — the group, last in the pen layer, that holds every edge, grid-corner and cell mark, so a mark is drawn over
  every pen line.
- **opacity** — the setting for how see-through the whole pen layer is.
- **page button** — the second button of the **controls row**, which turns the **pen page**.
  _Avoid_: line type button.
- **pen color** — one of the pen tool's nine colors, numbered 1 to 9. The **derived colors** of a **cell color page** are its
  colors darkened, the **install save** is the first save of them, and a **pen color preset** fills all nine.
- **pen color preset** — a named set of nine pen colors the dialog's pulldown fills the pickers with. An edit makes the set
  **Custom**.
- **pen erase** — Pen Tool Extras' right click or drag in the pen tool, which erases a whole line or a mark. Text Anywhere's
  **erase** is a different feature.
- **pen page** — one of the three lists of nine pens: page 1 SudokuPad's own, page 2 dashed and page 3 **arrow lines**, all in the
  same nine colors.
- **pen panel sliders** — Thickness and Opacity, in the pen tool's panel under the **controls row**. Each has a **slider box** in
  the dialog that takes it out of the panel. Text Anywhere's panel has the same for its Size and Opacity sliders.
- **Pen Tool Extras** — the script `pen-tool-extras.user.js`. It adds customizable **pen colors**, the dashed and arrow **pen
  pages**, and marks at cell centers, on cell edges and at grid corners to SudokuPad's pen tool.
- **reverse character** — see **direction character**.
- **settings button** — the third button of the **controls row**, an outline gear, which opens the settings dialog.
- **slider box** — see **pen panel sliders**.
- **thickness** — the setting for the stroke width of every pen line and mark. Above its default the marks also grow in size, the
  **mark growth**.
- **tray** — the light purple box under the pen panel's nine color buttons that holds the **controls row** and the **pen panel
  sliders**.
- **white outline** — the white band the pen layer gets round every line and mark, on by default.

## Text Anywhere

Behavior: `docs/text-anywhere.md`.

- **Background** — the button that gives the next **text**, and any selected or open one, a rounded box behind it.
- **background box color** — the setting for the color of the box behind every note that has one.
- **box** (a note's) — the room a note's text takes, which a **resize handle** sets.
- **box border** — the settings dialog's Box border row: a thin gray ring round every note's **box**, or none.
  _Avoid_: frame.
- **bullet** (a note's) — a line of a note that starts with `- ` or `* `, drawn with a `•` in a hanging indent. A **numbered
  item** is the same with its number.
- **checklist item** (a note's) — a line of a note that starts with `[ ]` or `[x]`, drawn as a box a click ticks.
- **erase** — Text Anywhere's right click or drag, which removes whole texts.
- **font setting** — the settings dialog's Font pulldown, Proportional or Fixed width, for every note.
- **halo** — the outline in the page background's color round each letter of a note, so a note reads over what is under it.
- **header** (a note's) — a line of a note that starts with `# `, `## ` or `### `, drawn bold and larger. **Subtext** starts with
  `-# ` and is drawn smaller and faded.
- **Hide all notes** — the eye button that hides every note until it is pressed again.
- **move** — Text Anywhere's left-drag that starts on a text, which moves the **selection**.
- **note color** — one of Text Anywhere's nine colors, numbered 1 to 9.
- **notes** — everything Text Anywhere has put on one puzzle: its texts, oldest first.
- **nudge** — an arrow key pressed with notes **selected**, which moves them a few screen pixels.
- **numbered item** — see **bullet** (a note's).
- **Opacity slider** — Text Anywhere's second slider, for how see-through a text is.
- **Outline setting** — the settings dialog's Halo round the letters row, for the reach of every note's **halo**: None, Thin or Thick.
- **resize handle** — one of the four small purple squares on the corners of an open or singly selected note, which set its **box**.
- **selected** — see **selection**.
- **selection** — the texts Text Anywhere has selected, each drawn with a purple outline. The color buttons, sliders and
  **Background** show and change them.
- **selection rectangle** — see **selection**.
- **Size slider** — Text Anywhere's first slider, for the text size.
- **starting set** — the notes of a puzzle that no **undo mark** carries; the notes shown are the starting set with the changes of
  the undo marks still on the stack applied. Restart empties it.
- **subtext** — see **header** (a note's).
- **symbol** (a note's) — a sign typed as ASCII and replaced as it is typed, such as `->` for →.
- **text** (a note) — a short string typed onto the **notes**, in a **note color**, pinned to the board's cells or beside them, in board units.
  The **text box** is the note open for typing.
- **Text Anywhere** — the script `text-anywhere.user.js`, and the tool it adds, named **Text** on its button.
  Called Draw Tool before 0.17.0, when it also drew lines and shapes, and Text Annotation until 0.27.0.
- **text box** — see **text** (a note).
- **undo mark** — the invisible pen stroke Text Anywhere puts on SudokuPad's undo stack when a note change finishes, so Undo and
  Redo step the note change in order with the digits.

## UI Tweaks

Behavior: the README's script notes.

- **Center mark size**, **Corner mark size** — UI Tweaks' two Board text rows that scale SudokuPad's center marks and corner marks.
- **digit halo** — UI Tweaks' outline, in SudokuPad's outline color, behind the board text SudokuPad's Outlines on digits strokes,
  as wide as **Halo size** and as solid as **Halo strength**. Not a Text Anywhere note's **halo**.
- **Digit size** — UI Tweaks' Board text row that scales SudokuPad's givens and entered digits.
- **Halo size** — UI Tweaks' first Board text row, which sets the width of the **digit halo**, or turns it off.
- **Halo strength** — UI Tweaks' Board text row that sets the opacity of the **digit halo**, hidden while **Halo size** is Off.
- **Mark weight** — UI Tweaks' Board text row that thickens center and corner marks with four text-shadow copies of it in each mark's own fill color, half the weight out; its slider counts hundredths of a board px, so 0.75 px is a step.
- **options** — UI Tweaks' settings, each a Keys and buttons switch or a Board text row, all in its one dialog.
- **Tuck killer totals into the corner** — UI Tweaks' Board text switch that draws each cage total smaller and nearer its cell's corner, clear of the corner marks.
- **UI Tweaks** — the script `ui-tweaks.user.js`: **options** for SudokuPad's keys, buttons and board text.

## Adjustable Grid Labels

Behavior: `docs/adjustable-grid-labels.md`.

- **Adjustable Grid Labels** — the script `adjustable-grid-labels.user.js`, which draws the **labels**.
- **band** — the rectangle behind one side's **labels**, drawn in the **label group** and moved out with them past the puzzle's
  art; the bands of two neighbouring sides that are on join at their corner. A light band is the **band color**; on the dark
  **frame** it is Dark Page's page color.
- **band color** — the dialog's setting for a light **band**'s color.
- **corner name** — Adjustable Grid Labels' optional name of the cells the **selection highlight** marks, counted from the
  **r1c1 cell**, in the square where the top and left bands meet.
- **earlier install** — a browser that held an Adjustable Grid Labels key when the **quiet look** first ran: it keeps the look it had.
- **frame** — with Dark Page on and the **frame setting** at Dark (the default), the **board box** in Dark Page's page color round
  a light hole that is the grid out to where the bands start, the same distance out on opposite sides, holding the art drawn past
  it, so the dark area is one piece to the box's edge. With the frame setting at Light it goes round the **light area** instead.
- **frame setting** — the dialog's Frame under Dark Page choice, Dark (the default) or Light.
- **highlight color** — the dialog's setting for the fill of the **selection highlight**: unset keeps its soft tint, a chosen
  color fills it opaque.
- **highlight on hover** — see **selection highlight**.
- **label** — a row's or column's number that Adjustable Grid Labels draws outside the grid: row labels on the left and the right,
  column labels along the top and the bottom. The **r1c1 cell**'s row and column are 1. SudokuPad's own are **SudokuPad's labels**.
- **label group** — the group in the board's picture that holds the **bands** and names the **r1c1 cell**, for other programs
  to read; the numbers are in a group of their own, over the solver's marks.
- **labelled range** — a puzzle's rectangle of labelled cells, picked from the **menu**'s Choose labelled cells… and forgotten
  by its own ↺ reset; rows and columns outside it get no **label** on any side.
- **letters** — the dialog's Letters for the labels before 1 setting, which draws the labels before 1 as letters.
- **light area** — with a Light frame, the light hole and the light **bands** as one rect: all of the **board box** that is not Dark Page's page color.
- **look section** — the **menu**'s Number color and Size rows, between the 2 sides and 4 sides rows and the **numbering rows**.
- **menu** — what the corner arrow of Adjustable Grid Labels' bottom-row button opens, as does a right click or a hold on the
  button: its 2 sides and 4 sides rows, the **look section**, the **numbering rows**, and Settings….
- **numbering rows** — the **menu**'s Choose r1c1… and Choose labelled cells…, each saying its value, with a ↺ reset once it is
  not the default.
- **outer ring** — the cells of a grid outside its sudoku, such as an 11x11 whose regions cover the inner 9x9.
- **pick** — the cell a solver clicks, after the **menu**'s Choose r1c1…, to be the **r1c1 cell**, kept per puzzle and
  forgotten by its ↺ reset. **Pick mode** is the time between Choose r1c1… or Choose labelled cells… and the press that picks.
- **quiet look** — a new install's look (#1519): **labels** on the top and the left, small, not bold and gray, on a **band** in
  the page's white.
- **r1c1 cell** — the cell whose row and column are labelled 1. Without a **pick** it is where **SudokuPad's labels** put 1.
- **selection highlight** — Adjustable Grid Labels' band behind the row and column labels of every selected cell, or, with
  nothing selected (the pen), of the last cell pressed; never the pointer. Its checkbox is Highlight selected rows and columns,
  once **Highlight on hover**.
- **sides** — the one saved choice of which sides show: 2 (the top and the left, the default) or 4. The **menu**'s 2 sides and
  4 sides rows pick it.
- **SudokuPad's labels** — the numbers of SudokuPad's own Show Row/Col Labels setting, on the top and the left only, which
  Adjustable Grid Labels hides while its **labels** show.

## Large Puzzle Tools

Behavior: `docs/large-puzzle-tools.md`.

- **board lock** — Large Puzzle Tools' guard feature, always on: while the board is not zoomed in, a right-button drag does not move it, and zooming back out centers it. UI Tweaks' "Right-drag pans only when zoomed in" does the same through the same shared module; with both installed the board is locked whatever that option says, and UI Tweaks disables the switch.
- **Large Puzzle Tools** — the script `large-puzzle-tools.user.js`: turns on SudokuPad's **Large Puzzle UI** once, keeps the board in place while it is not zoomed in, and makes very large puzzles quicker (Speed fixes: fast reopening, quick conflict and finished checks, quick text, quick drag, mark tiles) and adds a minimap.
- **mark tiles** — Large Puzzle Tools' copies of a big board's center and corner marks, drawn in SVGs of 14x14 cells over the board so that a change repaints only its own tile. SudokuPad's own marks stay in the board as the truth and are switched off on the page (`display: none`, by the attribute `data-large-puzzle-tools-tiled`). A board that fits in one tile gets none, and UI Tweaks' halo of the marks is drawn in them, under the marks.
- **minimap** — Large Puzzle Tools' small picture of the board, without the empty rows and columns at its edges, in a corner of the window, with a box round the part of the board in view, clear of SudokuPad's controls column, shown while Test Large Puzzle UI is zoomed in. It is a guard feature of its own and starts on. Its switch is Minimap when zoomed in; **Corner** and **Minimap size** place it. It shows UI Tweaks' digit halo and redraws when the halo's styles change.
- **Speed fixes** — Large Puzzle Tools' one switch for its speed-ups, on at first, in Copy, Paste and Restore defaults. Each is a guard feature: `fastReopen` skips the full conflict check while saved progress replays unseen; `quickChecks` keeps the cells each cell sees, so the check after each action and the finished test are quick; `quickText` skips SudokuPad's measurement of each text that never uses it; `quickDrag` ends the wait for a press and hold once a right-drag pans; `markTiles` draws copies of the center and corner marks in **mark tiles**. Switched off, SudokuPad does its own work.
- **turn-on marker** — Large Puzzle Tools' saved note that it has turned on Test Large Puzzle UI once. It is no setting: Copy settings leaves it out and Restore defaults keeps it, so a solver who turns the setting off keeps it off.
- **two-finger scroll** — Large Puzzle Tools' switch, off at first, that lets a touchpad scroll or a mouse wheel move the zoomed board and a pinch, Ctrl+wheel or Shift+wheel zoom it about the pointer. It is the `boardWheel` guard feature. With UI Tweaks' wheel option on too, the two agree through a sign on the page's root and `wheelClaimed` (`lib/board-wheel.js`), whichever loaded first.

## Puzzle History

Behavior: `docs/puzzle-history.md`.

- **backup copy** — what Puzzle History holds for one puzzle: its saved progress as SudokuPad last saved it, with when that was.
  Not a checkpoint: it holds no point to go back to, only the latest progress (`.out-of-scope/checkpoints-script.md`).
- **difficulty** — Logic Masters' 1 to 5 for a puzzle, shown in a **puzzle list** row as five stars: red when players have rated
  it, blue when it is only the **setter's estimate**.
- **Find missing titles** — the button of the **puzzle list** that asks SudokuPad for the title and setter of the untitled rows
  on screen, each puzzle once, reading them as SudokuPad does and asking where SudokuPad asks. A row it could not name says so and is skipped
  until the list is opened anew. It is the script's only request to SudokuPad, and only a press makes one.
- **Older** — the tab of the **puzzle list** for puzzles last played more than 90 days ago. Such a puzzle is in no other tab
  until it is played again; the other tabs are **Recent** and, splitting it by state, In progress, Solved and Not known.
- **picture** — the small raster of a board in a row of the **puzzle list**: what the solver saw when it was drawn, never what
  fog hid then. A puzzle in **Older** keeps none.
- **puzzle file** — the `puzzle-history-<date>.json` that **Save all** or the bar's **Save n to a file** writes from the **puzzle list**
  and **Load a file** reads back: each puzzle's **backup copy** with its notes, title, setter, link, solved mark and **difficulty**, and
  no **picture**, and one set of Text Anywhere's **note colors** for all of them. A load stops before the puzzle that would take the script past 40 MB.
- **Puzzle History** — the script `puzzle-history.user.js`. It keeps a **backup copy** of each puzzle's saved progress, and of
  Text Anywhere's notes, and one copy of its **note colors** for all puzzles together, outside the browser's site data, so clearing that data loses nothing it has copied.
  _Avoid_: Progress Backup.
- **puzzle list** — Puzzle History's list of the puzzles that have a **backup copy** of their saved progress, each with what is
  known of it: its title and setter, whether it is solved, its **difficulty** and when it was last played.
- **restore** — putting a **backup copy** back as the puzzle's saved progress, offered in the **restore dialog**.
- **restore dialog** — Puzzle History's dialog over a puzzle that opens with no saved progress of its own but a **backup copy**, or
  with one older than a copy loaded from a **puzzle file**: the board now beside the backup, to restore the one or keep the other.
  _Avoid_: restore bar.
- **setter's estimate** — the **difficulty** a puzzle's setter guessed, which its Logic Masters page shows until players have
  rated it.

## SudokuMaker Linked Cosmetics

Behavior: `docs/agents/sudokumaker.md`, spec #1977.

- **lines element** — SudokuMaker's Cosmetic lines element (type 2000): the lines a setter draws, each a list of points.
- **linked constraint** — a custom constraint, with a groups input, that takes its groups from a **lines element**: both carry one key under
  `linkedCosmetics` in their `config.style`, and each line becomes one group of its cells in drawing order. "Set by hand" unlinks it and keeps its cells.
- **the list of lines** — what a linked constraint's card shows in place of the app's group tabs and Value box: one row a line (number, first and last cell,
  number of cells, value) and a Draw button. The tabs stay in the page, hidden.
