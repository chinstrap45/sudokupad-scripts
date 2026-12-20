# Glossary

Each entry is a definition. What a thing does (ranges, saved keys, Undo rules) is on the reference page each section names.

## Shared

Behavior: `docs/shared.md`. The harness words: `live/README.md`.

- **basics** — `lib/basics.js`, the small helpers and named values that scripts and the other shared modules read.
- **button switch** — the small on/off switch at the top left of Auto Color Cells' and Adjustable Grid Labels' buttons, in the shape of
  SudokuPad's own settings toggle.
- **changelog line** — a commit message line `Changelog: <script name>: <one sentence>` saying what users will notice of a change to a script
  (`<script name>` is the script's `@name` without "SudokuPad "), or `Changelog: none` when they will notice nothing. Several lines may
  stand in one change. `changelog-check.js` fails a pull request that changes a published script with none.
- **closing test** — the test a spec's last ticket once added to pin the whole spec's rules against the tree, retired in #1029;
  those rules now live in `test/repo-conventions.test.mjs`.
- **color block** — the part of a dialog that `lib/color-block.js` draws for Pen Tool Extras, Text Anywhere and Auto Color Cells: a pulldown (the **presets** or the cell color page) above a grid of **swatches**, three to a row.
- **crash signal** — one of the four things the live suites read as a script failing: a **skip line**, an uncaught page error, a
  console error and the **notice bar**.
- **dev** — the branch `dev`, the repo's default, where every change lands; also the site under `/dev/`, built from it
  (`docs/agents/site.md`).
- **dev copy** — a script as the dev site serves it: " (dev)" on its name, updating from the dev site's address, installed beside its
  prod copy and sharing its saved settings. Made by the site builder, never committed.
- **draft** — a setting's value while a settings dialog is open, which Save writes and Cancel drops.
- **edit mode** — the state of a panel after a **hold to edit**, with a color picker over each of its nine color buttons. Pen Tool
  Extras' pen, Text Anywhere and SudokuPad's own color tool have it.
- **error log** — the guard's permanent record of every **feature** it has turned off, one list in the page's `localStorage`
  shared by every script.
- **feature** — a part of a script declared to the **SudokuPad guard**, with a label and the SudokuPad internals it needs, which
  turns off alone when it fails.
- **grayed button** — a script's tool button drawn gray because every **feature** it runs is off, named by the **notice bar**'s
  sentence, with a press that changes nothing.
- **hold to edit** — a hold of 1000 ms on a color button, the same delay SudokuPad's color tool uses, which starts **edit mode**.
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
- **recording** — the copy of SudokuPad's own code that the live tests and `npm run look` serve in place of sudokupad.app
  (`live/cache.mjs`), kept outside the repo and recorded once per SudokuPad version. The sibling renderer shares the file; a
  refresh merges into it and a missing request is added (#1680).
- **refused write** — a save the browser refuses because `localStorage` is full (`QuotaExceededError`). It is the browser's doing,
  not a SudokuPad change, so it turns no feature off.
- **Restore defaults** — a settings dialog's button that sets the **draft** of every setting the dialog holds back to its default
  and saves nothing. Text Anywhere's also takes the dialog's Size and Opacity sliders and ticks both **slider boxes**, which Save
  then applies. UI Tweaks' also takes the added color pages out of the draft, and leaves a disabled switch as it is.
- **scripts' section** — the **settings group** labelled "ChinStrap's Script Settings", at the bottom of SudokuPad's settings dialog below
  Experimental, that holds every script's **settings entry**. The first script to start adds it.
- **settings entry** — the row a script adds to SudokuPad's own settings dialog, in the **scripts' section**, that
  opens the script's dialog.
- **skip line** — the console line a script logs when a **feature** turns itself off:
  `<script>: <feature> skipped because SudokuPad has no <internal>`, or `... changed:`.
- **SudokuPad guard** — `lib/sudokupad.js`, which every script starts through: it runs each **feature** so that one SudokuPad has
  broken turns off while the rest keep working.
- **supported browser** — a desktop browser the scripts are tested in and a failure in is a bug: Chrome and Firefox.
  _Avoid_: target browser.
- **swatch** — a square of color a dialog or panel shows and picks by. In Pen Tool Extras it is also the picture of a line on a
  pen color button.
- **unreadable value** — a saved value its script's reader refuses (`lib/store.js`), as a later version's shape would be after a
  downgrade. It is kept under a copy of its key before any save can write over it.
- **welcome bar** — the bar at the bottom of the page by which UI Tweaks and Auto Rules Resizer say they are on after install, with
  an Open options button, until it is answered (`lib/welcome-bar.js`). Both scripts waiting share one bar, and the first press on
  the board hides it until the next load (Chris, 2026-12-15, #1716). Not the **notice bar**, which reports a fault.

## SudokuPad

What SudokuPad itself does: `docs/research/`.

- **bottom row** — SudokuPad's `.controls-aux`, the row of buttons under the number pad: undo, redo, check, the Select button
  (`data-control="select"`) and the buttons other scripts add.
- **letter mode** — whether the number pad types letters (`ABCDEFGHIO`) or digits, toggled by the **letter tool**'s button, `/` and Tab,
  and by a held Alt or Shift for as long as it is held (`docs/research/sudokupad-letter-tool.md`).
- **letter tool** — SudokuPad's tool, switched on by its "Enable Letter Tool" setting, that adds a toggle button before the delete
  button and lets the number pad type letters.
- **line mode** — SudokuPad's pen setting for where a dragged line snaps: center and edge, center only, or edge only, saved under
  `ToolPen_linemode`. The pen panel's **line mode button** steps it.
- **settings group** — one of the collapsible sections of SudokuPad's settings dialog. The scripts add one of their own, the
  **scripts' section**.

## Auto Rules Resizer

Behavior: `docs/auto-rules-resizer.md` and the README's script notes.

- **A buttons** — the rules pane's small A and large A, which make its font smaller and larger.
- **Auto Rules Resizer** — the script `auto-rules-resizer.user.js`. In landscape it makes the rules pane use the room the page has
  to spare before it shrinks the text, and lets the solver resize it by hand.
- **font offset** — the px Auto Rules Resizer's two **A buttons** add to or take from the automatic font size. Not Text Anywhere's **nudge**.
- **sizing** — a puzzle's own size of the rules pane: its **font offset** and its dragged box, saved per puzzle.
- **sizings** — see **sizing**.

## Auto Color Cells

Behavior: `docs/auto-color-cells.md`.

- **Auto Color Cells** — the script `auto-color-cells.user.js`. It colors cells by digit, with the colors of the **groups** of a
  **profile**, and keeps the colors in step as the puzzle is solved.
  Called Color by Digit before 0.29.0, when it also colored digits; its old install address `color-by-digit.user.js` stays as its
  **handover**, frozen at 0.28.1. Its script id `color-by-digit`, its `ColorByDigit_` keys and the DOM ids built from the id kept
  the old name, so saved settings carry over.
- **brush** — the palette color picked in the dialog, which a click on a **digit key** paints with.
- **chips** — a profile's colors drawn as a run of joined square board cells, three at most, each with its **shown digit**. The
  button draws them in the **mode**'s look (filled while on, white and gray while off); the profile menu and the dialog draw
  them as on does.
- **digit key** — one of the ten buttons in the dialog's pad (1 to 9, then 0 under 7), filled with its digit's group color.
- **group** — the digits that share one palette color in a profile. A digit is in at most one group.
- **handover** — `color-by-digit.user.js`, the old install address kept so copies installed from it update to
  `auto-color-cells.user.js` (`docs/adr/0012-color-by-digit-hands-over-to-auto-color-cells.md`).
- **mode** — Auto Color Cells' saved setting: on or off, `{ on }`, as the button's tooltip says it (On or Off) and the **button
  switch** shows. The button's press turns it on or off, and nothing in the settings dialog does. Saved settings from before
  #1619, when it also colored digits, held Cell and Digit ticks: Cell and Both read as on, Digit and Off as off.
- **preload** — one of the five ready-made **profiles**: Low/5/High, Odd/Even, Entropic, Modular and Each digit.
- **profile** — a named list of **groups**. There are one to twenty profiles, of which exactly one is active. A fresh install has
  the five **preloads**.
- **profile menu** — the menu above the Auto Color Cells button: one row per profile, where a pick makes that profile active, then
  Edit profiles….
- **pure cell** — a cell that belongs to exactly one group: its digit is in that group or, with no digit, all its centre marks are.
- **selected profile** — the profile the settings dialog is editing. Selecting one changes no color.
- **settings pulldown** — the **Profile** pulldown at the top of the settings dialog: a draft of the active profile, whose row
  in the profile list is tagged **in use**.
- **shown digit** — the one digit that stands for a group on its cell of the **chips**.

## Dark Page

Behavior: `docs/dark-page.md` and the README's script notes.

- **board box** — the `#svgrenderer` box, which Dark Page leaves SudokuPad's own page background so the board stays white.
- **Dark Page** — the script `dark-page.user.js`. It paints the page outside the **board box** the **page color** and darkens the
  controls around it; a dark page means Dark Page, since SudokuPad's own dark mode is not supported.
- **page color** — the color Dark Page paints the page outside the board box, black until the solver picks another.

## Pen Tool Extras

Behavior: `docs/pen-tool-extras.md`.

- **arrow line** — a line drawn with a page 3 pen: a line with a run of filled triangles along it, pointing the way it was
  dragged. Not a **direction arrow**.
- **arrow spacing** — the dialog's slider for the distance from one arrow of an **arrow line** to the next.
- **cell color page** — see **pen color**.
- **cell cycle** — see **cell mark**.
- **cell mark** — a pen mark in a cell's middle: SudokuPad's own circle or cross, or Pen Tool Extras' dot. The **cell cycle** is
  the order a click there steps through them.
- **color character** — the one character a stroke stores for its pen color: `1` to `9` on page 1, `a` to `i` on page 2, `j` to
  `z` and `0` on page 3.
- **controls row** — the pen panel's row of buttons under the nine color buttons: the **line mode button**, the **page button**
  and the **settings button**. They sit with the **pen panel sliders** on the **tray**, a light purple box.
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
- **opacity** — the setting for how see-through the whole pen layer is, from 20 to 100 percent.
- **page button** — the second button of the **controls row**, also called the line type button, which turns the **pen page**.
- **pen color** — one of the pen tool's nine colors, numbered 1 to 9. The **derived colors** of a **cell color page** are its
  colors darkened, the **install save** is the first save of them, and a **pen color preset** fills all nine.
- **pen color preset** — a named set of nine pen colors the dialog's pulldown fills the pickers with: "Darker page 1" to "Darker
  page 3", or "SudokuPad colors". An edit makes the set **Custom**.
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
- **thickness** — the setting for the stroke width of every pen line and mark, from 1 to 16. Above 5 the marks also grow in size,
  the **mark growth**.
- **thickness keys** — the + and - keys, which with the pen tool on move the Thickness slider one step.
- **tray** — see **controls row**.
- **white outline** — the white band the pen layer gets round every line and mark, on by default.

## Text Anywhere

Behavior: `docs/text-anywhere.md`.

- **Background** — the button that gives the next **text**, and any selected or open one, a rounded box behind it.
- **background box color** — the setting for the color of the box behind every note that has one.
- **box** (a note's) — the room a note's text takes: 16 em by 8 lines until a **resize handle** sets it.
- **bullet** (a note's) — a line of a note that starts with `- ` or `* `, drawn with a `•` in a hanging indent. A **numbered
  item** is the same with its number.
- **checklist item** (a note's) — a line of a note that starts with `[ ]` or `[x]`, drawn as a box a click ticks.
- **erase** — Text Anywhere's right click or drag, which removes whole texts.
- **font setting** — the settings dialog's Font pulldown, Proportional or Fixed width, for every note.
- **frame** — the settings dialog's Box border row: a thin gray ring round every note's box, or none.
- **halo** — the outline in the page background's color round each letter of a note, so a note reads over what is under it.
- **header** (a note's) — a line of a note that starts with `# `, `## ` or `### `, drawn bold and larger. **Subtext** starts with
  `-# ` and is drawn smaller and faded.
- **Hide all notes** — the eye button that hides every note until it is pressed again.
- **move** — Text Anywhere's left-drag that starts on a text, which moves the **selection**.
- **note color** — one of Text Anywhere's nine colors, numbered 1 to 9.
- **notes** — everything Text Anywhere has put on one puzzle: its texts, oldest first.
- **nudge** — an arrow key pressed with notes **selected**, which moves them a few screen pixels.
- **numbered item** — see **bullet** (a note's).
- **Opacity slider** — Text Anywhere's second slider, for how see-through a text is (called Transparency until 0.45.6).
- **Outline setting** — the settings dialog's Halo round the letters row, for the reach of every note's **halo**: None, Thin or Thick.
- **resize handle** — one of the four small purple squares on the corners of an open or singly selected note, which set its **box**.
- **selected** — see **selection**.
- **selection** — the texts Text Anywhere has selected, each drawn with a purple outline. The color buttons, sliders and
  **Background** show and change them.
- **selection rectangle** — see **selection**.
- **Size slider** — Text Anywhere's first slider, for the text size.
- **subtext** — see **header** (a note's).
- **symbol** (a note's) — a sign typed as ASCII and replaced as it is typed, such as `->` for →.
- **text** (a note) — a short string typed onto the **notes**, in a **note color**, pinned to the board's cells or beside them, in board units.
  The **text box** is the note open for typing.
- **Text Anywhere** — the script `text-anywhere.user.js`, and the tool it adds, named **Text** on its button.
  Called Draw Tool before 0.17.0, when it also drew lines and shapes, and Text Annotation until 0.27.0.
- **text box** — see **text** (a note).
- **undo mark** — the invisible pen stroke (pen value `ß` on r1c1, in a group of its own) Text Anywhere sends through `app.act` when a note
  change finishes, so SudokuPad's Undo and Redo step the note change in order with the digits. The notes shown are the **starting set**
  with the changes of the undo marks still on the stack applied (`src/text-anywhere/undo-marks.js`, `docs/adr/0010-text-anywhere-notes-follow-undo-through-undo-marks.md`).

## UI Tweaks

Behavior: the README's script notes.

- **Center mark size**, **Corner mark size** — UI Tweaks' two rows under Board text after **Digit size**: a slider from 100 to 150% in steps of five of SudokuPad's size for that kind of mark, saved as
  `UiTweaks_centerMarkSize` and `UiTweaks_cornerMarkSize`. A center mark is capped at the width of its cell.
- **digit halo** — UI Tweaks' outline in SudokuPad's outline color behind every board text SudokuPad's Outlines on digits strokes (givens, entered
  digits, center and corner marks, cage totals, and the text of overlays and underlays), drawn as a round stroke on copies of that text, in one layer under all that text, at the size the **Halo size** row sets
  and the alpha **Halo strength** sets. Not a Text Anywhere note's **halo**.
- **Digit size** — UI Tweaks' row under Board text after **Halo strength**: a slider from 100 to 130% in steps of one of SudokuPad's size for givens and entered digits, saved as
  `UiTweaks_digitSize`.
- **Halo size** — UI Tweaks' first row under its Board text heading: a slider from Off (0) to 10 px, in steps of 1 px, of **digit halo**, saved as `UiTweaks_markHalo`.
- **Halo strength** — UI Tweaks' row after **Halo size**: a slider from 20 to 100% in steps of 5% (70% at first) of the **digit halo**'s opacity, saved as `UiTweaks_haloStrength`.
- **Large Puzzle UI** — SudokuPad's experimental setting "Test Large Puzzle UI" (`Framework.features.largepuzzle`): the wheel zooms a puzzle scaled down to fit and a
  right-drag pans it (`docs/research/large-puzzle-ui-right-drag.md`).
- **options** — see **UI Tweaks**.
- **UI Tweaks** — the script `ui-tweaks.user.js`. Eleven **options** in one dialog: Tab never switches to letters, Only the
  letter button switches to letters, Hide the Select button, Wrap buttons, Right-drag pans only when zoomed in (about **Large
  Puzzle UI**), Mouse wheel changes mode and, under Board text, the **Halo size**, **Halo strength**, **Digit size**, Center mark size and Corner mark size.

## Adjustable Grid Labels

Behavior: `docs/adjustable-grid-labels.md`.

- **Adjustable Grid Labels** — the script `adjustable-grid-labels.user.js`, which draws the **labels**.
- **band** — the rectangle behind one side's **labels**, drawn in the **label group**: the page's own white on a normal page unless a **band color** is chosen,
  `30/19` of the label's font size thick, and moved out with its side's labels past the puzzle's art. It runs on into the corner
  it shares with a neighbouring side that is on, so the bands join. Its color on a light band is the **band color** setting; on the dark **frame** it is Dark Page's page color.
- **band color** — the dialog's setting for a light **band**'s color (default `#ffffff`, which shows no band; Penpa's gutter is `#e4e1d8`), key `AdjustableGridLabels_bandColor`.
- **corner name** — Adjustable Grid Labels' optional name of the cells the **selection highlight** marks (`r3c5`, `r3c567`, `r357c5`, else `6 cells`),
  counted from the **r1c1 cell**, in the square where the top and left bands meet. Off by default; the dialog's checkbox is **Name selected
  cells in the top-left corner**, key `AdjustableGridLabels_nameSelected`.
- **earlier install** — a browser that held an Adjustable Grid Labels key when the **quiet look** first ran: it keeps the look it had.
- **frame** — with Dark Page on and the **frame setting** at Dark (the default), the board's box (`#svgrenderer`) in Dark Page's page color round a light hole
  (`#adjustable-grid-labels-frame`) that is the grid out to where the bands start, the same distance out on opposite sides, holding the art drawn past it, so the dark area is one piece to the box's edge. With the frame setting at Light there is no frame: the page looks as a normal page does.
- **frame setting** — the dialog's Frame under Dark Page choice, `Dark` (default) or `Light`, key `AdjustableGridLabels_frame`.
- **highlight color** — the dialog's setting for the fill of the **selection highlight**: unset keeps its soft tint, a chosen color fills it opaque, key `AdjustableGridLabels_highlightColor`.
- **highlight on hover** — see **selection highlight**.
- **label** — a row's or column's number that Adjustable Grid Labels draws outside the grid: row labels on the left and the right,
  column labels along the top and the bottom. The **r1c1 cell**'s row and column are 1. SudokuPad's own are **SudokuPad's labels**.
- **label group** — the `<g id="adjustable-grid-labels">` in the board SVG that holds the **labels** and names the **r1c1 cell** in two
  attributes, for other programs to read.
- **labelled range** — a puzzle's rectangle of labelled cells, picked with the **menu**'s Choose labelled cells… in two presses
  (the first and the last labelled cell) and forgotten by its own ↺ reset; rows and columns outside it get no **label** on any
  side. Kept per puzzle as `{ row1, col1, row2, col2 }` under `AdjustableGridLabels_range_<puzzle id>`, apart from the **pick**.
- **letters** — the dialog's setting, **Letters for the labels before 1** (off by default), key `AdjustableGridLabels_letters`:
  when a row or column has a label -1 or lower before 1, every label before 1, 0 included, is a letter, the lowest A;
  a lone 0 stays 0. Rows and columns are decided apart, over the whole grid, and the **corner name** follows the labels as drawn.
- **look section** — the **menu**'s Number color row (the swatch) and Size row (slider and percent readout), between the **sides
  rows** and the **numbering rows** (the dialog has Default color): each step of the slider draws at once and one change saves.
- **menu** — what the corner arrow of Adjustable Grid Labels' bottom-row button opens, as does a right click or a hold on the
  button: its **sides rows**, the **look section**, the **numbering rows**, and
  Settings….
- **numbering rows** — the **menu**'s Choose r1c1… and Choose labelled cells…, each saying its value, with a ↺ reset once it is
  not the default.
- **outer ring** — the cells of a grid outside its sudoku, such as an 11x11 whose regions cover the inner 9x9.
- **pick** — the cell a solver clicks, after the **menu**'s Choose r1c1…, to be the **r1c1 cell**: kept per puzzle as that cell's
  own row and column in the grid, and forgotten by its ↺ reset. **Pick mode** is the time between Choose r1c1… and the next press,
  or Escape, in which a crosshair, a line of text and a fill on the cell under the pointer show (Choose labelled cells…: on the
  rectangle from the first cell pressed) and that press only picks.
- **quiet look** — a new install's look (#1519): **labels** on the top and the left, 60%, not bold, in the default color (the saved value `quiet`: gray
  `#8a8a8a`, white on Dark Page's **frame**), on a **band** in the page's white.
- **r1c1 cell** — the cell whose row and column are labelled 1. Without a **pick** it is where **SudokuPad's labels** put 1: the first
  row and column of `getMinMaxRC()`.
- **selection highlight** — Adjustable Grid Labels' band behind the row and column labels of every selected cell, or, with
  nothing selected (the pen), of the last cell pressed: every cell touching the edge or corner the pen snapped it to. Never the
  pointer. The dialog's checkbox is **Highlight selected rows and columns**, on by default; it was **Highlight on hover** and
  keeps that key, `AdjustableGridLabels_highlight`.
- **sides** — the one saved choice of which sides show: 2 (the top and the left, the default since the **quiet look**) or 4 (all four). The **menu**'s two
  **sides rows**, "2 sides" and "4 sides", are its two values, the chosen one being the choice.
- **SudokuPad's labels** — the numbers of SudokuPad's own Show Row/Col Labels setting (`#labels-rowcol`), on the top and the left only,
  which Adjustable Grid Labels hides while its **labels** show.

## Progress Backup

Behavior: the README's script notes.

- **backup copy** — what Progress Backup holds for one puzzle: its saved progress as SudokuPad last saved it, with when that was.
  Not a checkpoint: it holds no point to go back to, only the latest progress (`.out-of-scope/checkpoints-script.md`).
- **Progress Backup** — the script `progress-backup.user.js`. It keeps a **backup copy** of each puzzle's saved progress, and of
  Text Anywhere's notes, outside the browser's site data, so clearing that data loses nothing it has copied.
- **puzzle list** — Progress Backup's list of the puzzles that have a **backup copy** of their saved progress, each with what is
  known of it: its title and setter, whether it is solved, its Logic Masters difficulty and when it was last played.
- **restore** — putting a **backup copy** back as the puzzle's saved progress, offered when a puzzle opens with no saved progress
  of its own, or for every puzzle at once from the dialog.

## Co-op room (parked)

Charted on the map "a co-op room for any SudokuPad link" (#1159) and parked there (Chris, 2026-11-28) after its mockup: a shared grid
was judged too heavy. No script.

- **room** — one shared grid on one SudokuPad puzzle that two or more people solve together, opened by one person and joined
  through a shared link. "Co-op room" where the plain sense of room (as in a note's **box**) could be meant.
  _Avoid_: session, lobby, game.
