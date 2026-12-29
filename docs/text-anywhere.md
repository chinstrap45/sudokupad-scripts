# Text Anywhere

> [!WARNING]
> **This script can break at any time, and there are no guarantees.** It relies on SudokuPad's internals, which aren't a public API, so any SudokuPad update can break it without notice.

The full reference. For a quick look, see the [details page](https://chinstrap45.github.io/sudokupad-scripts/text-anywhere.html). What
every script shares, the settings dialog and the guard, is in [What every script shares](shared.md).

Text Anywhere adds a tool to SudokuPad's tool buttons, named Text on its button, for typing notes anywhere on the page. `T` makes
it current (not with the Letter tool on, a note open, a dialog open or focus in a field); it takes none of the Z X C V B N M tool
keys. A throw in the tool turns it off: its button stays, grayed, says so ([What every script shares](shared.md)), and a press on it
leaves the tool in use. With an internal the tool needs missing at startup, the button is added grayed to the tool buttons, with the
same sentence, and a press on it does nothing (the notice bar names the same part); with no tool buttons on the page, none is added.

## Texts

A text is a short string typed onto the notes, in a note color, with its own size and opacity (the Size slider and Opacity slider
set them; a saved note keeps its own), starting at the point clicked: its stored point is the top left of its text.

- **The text box**: a text is typed in place, in the note's own element, open for typing. A click anywhere on the page but
  SudokuPad's controls (what is drawn in the control panel, the top bar, the menu and an open dialog; the panel's empty space
  opens one) or any script's popup menu, such as Auto Color Cells' profile menu, opens one while nothing is selected, and a
  double-click on a text reopens it. So does a double-click in any other SudokuPad mode: it switches to the Text Anywhere tool for
  the box and goes back to that mode when the box closes (unless a press on another note, or on the open note's edge, closes it
  into a selection or a move, which stays in the tool). The note takes the double click, so SudokuPad's select-matching-digits
  double click does not happen there; a double-click on the rest of the cell is SudokuPad's.
- **A click away**: with a text open, a press outside it finishes it (saved as typed; one left empty leaves nothing) and opens no
  other, so the next click starts a new one, and digits typed before that pick colors as with no text open (Chris, 2026-12-05). A
  left press on another note, or on the open note's edge, goes on to select or move it; a panel control that works on the open
  text leaves it open.
- **The tray**: a press on the light purple tray behind the panel's buttons and sliders does nothing on the board: it selects no
  cell and starts no text (with a text open it finishes it, as any click away does). The gaps between the color buttons are bare,
  and a press there is one on the page: it starts a text.
- **Pinned to the board**: a text is stored in board units under `at`, over the cells or beside them, so it stays at the same
  place relative to the board when SudokuPad rearranges the page: a note right of row 3 stays right of row 3 after the window
  resizes, the rules pane grows or Auto Rules Resizer changes the layout. Text Anywhere never changes SudokuPad's layout, and no
  note is saved in screen pixels any more (0.46.156). A note an earlier version saved off the board, in screen pixels under
  `fixed`, still loads at the screen point it was saved at; it is stored in board units the first time the solver moves or
  resizes it. When the window or layout puts a text's box partly past the window's edge, the text is drawn at the nearest point
  wholly inside the window, and its saved point stays as it was, so it is back in its own place once the window or layout
  allows; only the solver's own move or resize saves a new point.
- **Layering**: texts are drawn at the board's scale, in a layer over the page that sits above the digits and below SudokuPad's
  dialogs and menu. Where they overlap a text still stored under `fixed` (an earlier version's) is drawn, and clicked, above the
  others; among the rest the one made last is on top.
- **A note's box**: a note never resized has one 16 em wide and 8 lines high at its text size, which it fits up to; a resized one
  is exactly the size a resize handle set, stored on the note as `box: [width, height]` in board units, on the board or off it,
  since a note off the board is drawn at the board's scale too. A long line wraps inside it and text past its bottom scrolls: the
  wheel over the note scrolls it, and reaches SudokuPad only once the note can scroll no further that way. A note that scrolls
  always shows a thin scroll bar in its own color (the one open for typing shows it only while the pointer is over it). The scroll
  position is not saved.
- **Resize handles**: four small purple squares on the corners of the note open in the text box, or of the one note selected alone
  (none show with several selected), so a drag anywhere else on a note moves it. Dragging one sets the note's box, the opposite
  corner kept still, down to about 3 em wide and one line high, with diagonal resize cursors; a double-click on one removes the
  stored `box`, so the note goes back to auto size.

## What a note's lines can be

- **Bullets**: a line that starts with `- ` or `* `, after any even number of spaces: each 2 spaces is one more level, drawn one
  indent further right. A finished note shows it with a `•` hanging in the indent and its wrapped lines under the text, with the
  rest of the line read as markdown; the note open for typing shows the raw `- `. A `-` anywhere else in a line is plain text. A
  numbered item starts with digits, `. ` and text (`1. `, `10. `), nests the same way, and shows its number as typed in the same
  hanging indent.
- **Checklist items**: a line that starts with an optional `- ` or `* ` (after any even number of spaces, which nest it like a
  bullet), then `[ ]` or `[]` (unchecked) or `[x]` (checked), then a space or the end of the line (so `[] milk`, `* [ ] milk` and
  an empty `- [ ]` all count), in place of a bullet. A finished note draws a box in the indent; a click on the box, while Text
  Anywhere is current, ticks or unticks it and saves the note, and a checked line is struck through and faded. A click on an
  unchecked item keeps the form typed (`[]` becomes `[x]`); unchecking writes `[ ]`. The note open for typing shows the raw text.
- **Headers**: a line that starts with `# `, `## ` or `### ` (the space is required), drawn bold at 1.5x, 1.25x or 1.1x the note's
  text size. Subtext starts with `-# ` and is drawn at 0.8x, faded. Both read the rest of the line as markdown. They follow
  Discord's formatting (`docs/research/text-anywhere/discord-markdown.md`), as does `__underline__`, which combines with bold and
  italic.
- **Code blocks**: the lines between two lines of three backticks are drawn as typed, in a monospace font. Text right after the
  opening three backticks, with no space or backtick in it, is a language tag and is not drawn.
- **Symbols**: while a note is open, `->` `<-` `!=` `<=` `>=` become → ← ≠ ≤ ≥ as they are typed, and the word `sum` becomes Σ
  (once a character follows it, or when the note closes).

## Selecting, moving and erasing

- **Selection**: each selected text is drawn with a solid 2 px purple outline, a box of its own in the layer beside the note so a
  faded note does not fade it. A click on a text selects it alone, Shift+click adds or removes it, and a left-drag that starts on
  empty space, on the board or off it, draws a selection rectangle and selects every text whose box it touches (with Shift, adds
  them).
- While there is a selection, the color buttons, the Size slider, the Opacity slider and Background show and change the selected
  texts, and a change made there is also the next text's setting (the value picked; for a color the texts do not share, the color
  picked). Selecting texts changes no next-text setting, and a color the texts do not share shows no button picked.
- A click on empty space, Escape, opening a text and leaving the tool end the selection, except that Escape in the middle of a
  drag (a move or a selection rectangle), a resize or a right-button erase puts the notes back (or removes none) and leaves the
  selection. A lost pointer (the window losing focus, a tool switch, a release the page never saw) cancels the same way. A held
  Ctrl, which switches SudokuPad's tool only while it is down, instead ends a move or a resize where it is and saves it, as the
  release would, and cancels an erase. Another mouse button pressed during a press selects no cell. Ctrl+Z and Ctrl+Y do nothing while a move, a resize or an erase is held, so SudokuPad's
  undo stack is as the press found it. The arrow keys do nothing during a move or a resize, and one already held down stops
  nudging at the press, its nudge saved; but Ctrl pressed during either switches SudokuPad to Centre and ends the selection, so an
  arrow after it moves SudokuPad's cell cursor and no note. Delete during a move, a Shift press or a selection rectangle deletes
  the selected notes and cancels the press, so its release does nothing. Escape or Ctrl+Enter on an open text closes it and
  selects it, and Enter reopens the one selected text, the caret at its end. The selection is not saved.
- **Move**: a left-drag that starts on a text (the topmost) moves the selection, after the text is selected alone if it was not
  selected. Each text's stored place changes once, on release, in board units, wherever it is dropped, then shifted by up to half
  a device pixel so its left and top land on whole device pixels. It stops at the last point inside the window; a text may be
  dropped on SudokuPad's controls. A click with no drag selects the text. A left-drag that starts on a resize handle resizes the
  note and never moves it. In the text box a left-drag that starts inside it selects text and never moves it; only one that starts
  in the 4 px band just outside it (which shows the move cursor) moves the note, after closing it.
- **Nudge**: an arrow key pressed with notes selected and no text box open moves them 1 screen pixel, or 10 with Shift (then up to
  half a device pixel more, to put each note on whole device pixels, unless a device pixel is wider than a screen pixel). A key
  held down repeats it after 300 ms, the step growing over 1.5 s to 8 pixels (40 with Shift); no arrow key reaches SudokuPad's
  cell cursor. A nudge that would put a note out of reach moves none, and the move is saved when the key is released.
- **Erase**: a right click or drag. The press and drag collect every text the pointer is near, and the release removes them whole,
  in one save. Escape, a lost pointer or a tool switch cancels it with nothing removed. Pen Tool Extras' pen erase is a different
  feature. No setting turns it off, unlike Pen Tool Extras' Right click erase box: that box hands the right button back to
  SudokuPad's own right click on the pen, and Text Anywhere's tool is the script's own, with no SudokuPad right click to hand back.
- **Clear all** (the trash button) erases every note, after asking, while nothing is selected; while texts are selected it deletes
  only them, without asking, as the Delete and Backspace keys do. The question says Undo brings the notes back, or, with note undo off
  ("Off because SudokuPad changed"), that it cannot be undone.
- **Deleting is undoable**: every delete of finished notes (an erase, the trash button on a selection, Delete or Backspace, and Clear all) is
  one undo mark, so SudokuPad's Undo, Redo, Ctrl+Z and Ctrl+Y bring the notes back as they were (text, place, size, color, look and order)
  and remove them again, with no bar and no countdown. A reload keeps those steps
  (`docs/adr/0010-text-anywhere-notes-follow-undo-through-undo-marks.md`, which replaced the bar #1500 added). An empty note that vanishes
  when it is finished sends no mark.
- **Hide all notes**: the eye button at the right end of the sliders block (class `text-anywhere-hide-all`), level with both
  sliders, which take the rest of the width. A click hides every note in the layer (`visibility: hidden` on the
  layer, so the notes keep their layout and no pointer reaches one), ends the selection, and shows a closed eye
  (`aria-pressed="true"`, title "Show all notes"); another click shows them. While hidden a note is not hit, hovered, selected by
  a rectangle, erased or snapped to. Placing a note, or the Undo that brings back the notes a Restart cleared, shows them again
  first; loading a puzzle does too. The state is a variable, never saved and never an undo step, so a reload shows the notes.

## The sliders

- **Size**: the first slider, under the controls row, drawn as the wedge (thin to thick) of the shared panel (`lib/slider-row.js`, as
  Pen Tool Extras' Thickness). Its range follows the grid's longer side (#2049; text size = 2 x width + 8, always a whole number, since a
  note stores a whole size). On a 9x9 it runs over widths 1 to 16 in steps of 0.5 (size 10 to 40, default width 6, size 20). On a smaller
  grid, whose cells are larger on screen, the smallest size is the 9x9's smallest as it looks on screen, rounded down to a whole size (4 on a
  4x4, a width below 1), and the largest stays 40. On a bigger grid the largest is the 9x9's largest as it looks on screen, rounded down (71 on a
  16x16), and the smallest stays 10. The step stays 0.5 of a width. It sets the next text's size, saved under `TextAnywhere_width` as the
  width and kept as it is, off any fixed list of sizes. The saved width is a 9x9's, 1 to 16, so a size picked on a 4x4 never comes out below a
  9x9's smallest: a new note's text size (not its width) is the saved one's times the grid's longer side over 9, taken back to the nearest
  step of the grid's range, and a size set on a note is scaled back to a 9x9's the same way, before it is saved. With no note open or
  selected the slider runs over only the widths a new note can take (the 9x9's range scaled to the grid, which is narrower than the grid's
  range), and + and - skip steps a saved width cannot tell apart on a bigger grid; with a note open or selected it runs over the grid's
  whole range. Notes already made keep their size. The settings dialog's Size row, and a pasted `TextAnywhere_width`, are the saved width
  and keep 1 to 16.
- It never changes a text already made, except the open note and the selected ones: while texts are selected it shows the first
  one's size and a move sets all of theirs. Any move, on the open note or on selected ones too, is also the next text's size, and
  merely selecting or opening a note changes nothing.
- The + (also =) and - keys, and the keypad's, step each selected text one step from its own size (the slider and the next text
  take the first one's new size), or the next text's, while the Size slider is in the panel, no note is open and no Ctrl, Alt or Meta
  is held; inside an open note they type. A held key repeats as Pen Tool Extras' does (`docs/pen-tool-extras.md`): it stops when the key is let go, the window loses
  focus or the tab is hidden, the tool changes, a note opens, a dialog opens or a drag or resize starts. A new press of a step key (+, = or -) takes
  the hold over, so holding the plus key and then pressing the minus key ramps down until the minus key is let go. Pressing any
  other key leaves it.
- **Opacity**: the second slider (called Transparency until 0.45.6), under the Size slider, drawn as the fade (faint to solid),
  over the same range and steps as Pen Tool Extras' Opacity (20 to 100 percent in steps of 5, default 100). It sets a text's
  `opacity`, the next text's saved under `TextAnywhere_opacity`, by the same rules as the Size slider. The opacity is the note
  element's own `opacity`, so it fades the letters, the outline, the background box and its border together; the selection outline
  and handles sit outside the note and stay solid.
- **Slider in panel**: the settings dialog has a Size row and an Opacity row (a slider and its value, beside the color pulldown), each
  with a "Slider in panel" box under it, as Pen Tool Extras' Thickness and Opacity rows have. Both boxes are ticked at first. An
  unticked box takes that slider out of the panel on Save, and leaves its row empty so the other slider keeps its place; the eye stays.
  The choices are saved under `TextAnywhere_sizeShown` and `TextAnywhere_opacityShown` (only `false` is saved, and a value that is
  not a boolean reads as shown), and Copy and Paste settings carry them. The + and - keys change no size while the Size slider is out
  of the panel, as Pen Tool Extras' do with its Thickness slider hidden: a step with nothing to show it on would look like a bug. The
  keys then reach SudokuPad as they would with another tool.

## Colors

- The color picked is the next text's, saved under `TextAnywhere_color`; with none saved it is color 2.
- Nine note colors, numbered 1 to 9, saved under `TextAnywhere_colors`. With none saved, they are saved once, when the tool is
  first made current; after that they follow neither the pen colors nor the cell colors. On a fresh install (no note, color
  choice or look saved when the page loaded) they are Darker page 1, whose color 2 is a dark gray, with or without Pen Tool
  Extras; a fresh install that saves a look from the dialog first saves the colors with it. Any other install with none saved
  copies the pen colors, which it has been showing. With no cell color page to darken, a fresh install copies the pen colors
  too. A saved value with no `#rrggbb` color under keys 1 to 9 counts as none saved, so the first use's save replaces it; beside
  a usable color, each entry it cannot read shows SudokuPad's own pen color.
  When the browser loses the site's data with a tab open, that tab saves its colors again with its notes, at SudokuPad's next save, unless
  another tab has saved some. Its other settings and Pen Tool Extras' pen colors are not saved again: Puzzle History keeps no copy of
  those, so they start over, as after any loss of the site's data.
- A hold of a second on a color button puts a color picker over each button (edit mode), and a picked color recolors every note
  already made in that number, since a note saves the number. The digit keys 1 to 9 pick one, except in the middle of a move, a resize
  or an erase, when they are ignored. A color button shows "Aa" in its color.
- The settings dialog's color pulldown (a color block) opens on the preset the colors came from, `pen` (Pen colors), `page-1` to
  `page-3` or `sudokupad`, saved as `preset` beside the colors as Pen Tool Extras' pen color preset is, and carried by Copy and
  Paste settings. The first use's save carries `page-1` or, where it copied the pen colors, `pen`. An edit, in the dialog or by
  hold, makes the set Custom with no `preset`, and so are colors an older version saved; Custom shows first and cannot be picked, as in Pen Tool Extras.

## Notes beside the board with Dark Page on

- A note off the board (by its middle, as for the halo) whose color has a contrast under 4.5 to 1 with Dark Page's page color,
  `--dark-page-color`, is drawn in a shade of it: moved in OKLCH lightness, its hue kept, until it reaches 4.5, toward white or
  black, whichever contrasts more with the page. Black and grays go toward white on a dark page. Only the drawing changes: the
  saved color number and the panel's buttons keep the color, and on the board, or without Dark Page, the note is drawn in it.
- A note in the default color (color 2, while it is still the dark gray a fresh install starts on) is drawn in the light ink
  `#dddddd` instead, wherever that reads at 4.5 to 1. Any other color, and color 2 once changed, is a chosen one and is only shaded.
- With Adjustable Grid Labels' dark frame (Dark Page on, its Frame setting Dark), the board's box grows to hold the labels and the part past
  the grid is Dark Page's color, so a note whose middle is over a label band counts as off the board. The board is the light rect the labels
  script keeps (`#adjustable-grid-labels-frame`). With the Light frame that rect holds the light bands too, so a note over a band keeps its color and only one past the bands counts as off the board. With no labels the whole box is the board. Turning the frame or the
  labels on or off draws the notes again.
- A boxed note is measured against its box: Page is the page color; Own is its color; Tint is the 15% mix over the light page
  background. A White or Yellow box always keeps the note's own color.
- The shade is the text's, the caret's and the selection tint's, and the open note's outline. It follows a change of Dark Page's
  color or of the note colors, a drag on or off the board while the note is held (its halo and Page box with it), and the note
  open for typing. Opacity is not counted in the contrast.

## The Background button and the settings dialog

- **Background**: the button between Clear all and the gear, on or off, and a setting for the next text: a text made while it is
  on stores `bg: true` and is drawn with a rounded box behind it, in the box color; one made while it is off has none, and a saved
  text with no `bg` has none. The state is remembered under `TextAnywhere_background`. Pressing it never changes a text already
  made, except the one open in the text box and the selected ones, and the state pressed is also the next text's. While texts are
  selected it shows theirs (neither on nor off when they differ: a dashed ring, `aria-pressed="mixed"`) and turns them all on, or
  all off when all have one.
- **Box color** row: the color of the box behind every note that has one. Five sample buttons, each a short "A=B" note in the text
  color on that box: Page (the default, `--body-bg`; a note off the board takes Dark Page's page color, `--dark-page-color`, where
  Dark Page is on), White, Yellow (`#fff4b0`), Tint (15% of each note's own color over the light page background, on the board and off
  it, even where Dark Page paints the margin) or Own (a #rrggbb color from a picker shown under the row while Own is picked). Global: it recolors every boxed note, old and new, since a note stores
  only `bg: true`. Saved under `TextAnywhere_box` as the preset's id or the hex color; a value that is not one reads as Page. The
  halo stays the page background.
- **Box border** row: two sample buttons, None and Thin gray, each a boxed note. With Thin gray, every boxed note gets
  a 1 screen pixel `#c4c4c4` ring round its box, drawn as a `box-shadow` so it takes no room; a note with no box gets none.
  Global, off by default, saved under `TextAnywhere_frame` (only `true` is on). Copy and Paste settings carry it and the box
  color.
- **Halo round the letters** row (the outline setting): three sample buttons, None, Thin or Thick (the default), each a colored
  cell with one letter in the text color drawn with that reach of halo. It is the reach of every note's halo (0, 0.07 or 0.14 of
  its text size), global like the box color and the box border, applied on Save, saved under `TextAnywhere_outline` (the ids `none`,
  `thin`, `medium`; anything else reads as Thick) and carried by Copy and Paste settings. A note's own `outline` field, saved by
  an earlier version, is ignored and left as saved.
- **The halo** is drawn in the page background's color round each letter (the board's own white on the board, and Dark Page's page color for
  a note whose middle is off the board), a ring of 16 zero-blur `text-shadow`s (a stroke joins with miters and grows spikes on A,
  V, W, M and 4), so a note reads over digits, pencil marks and colored cells. A note with a background box has none, since the
  box is that color already.
- **Font** pulldown: Proportional (the default, the page's own font) or Fixed width (a monospace stack, the one a code span uses).
  It applies to every note, existing and new, is saved as `TextAnywhere_font`, and travels with Copy settings and Paste settings;
  a value that is neither reads as Proportional.
- **Restore defaults** fills the draft with the starting colors (Darker page 1), Proportional, the default halo, box color and box border,
  the default Size and Opacity of the sliders and both "Slider in panel" boxes ticked, for Save or Cancel to decide. Save makes the
  size and opacity the next note's, and the sliders show them when no note is selected.
- **Size and Opacity** rows: the sliders of the panel, each with its value beside it (Opacity's as `80%`), drafted in the dialog and applied on Save like the other rows, so a size or
  opacity the panel changed meanwhile is overwritten by the dialog's if Save is pressed. See § The sliders for the boxes.

## Saved notes

- The notes are saved per puzzle (keyed by the puzzle id, or the page URL for a puzzle with none) for the 50 puzzles last opened
  or noted on, under `TextAnywhere_notes_*` (the notes shown now) and `TextAnywhere_index`, and `TextAnywhere_changes_*` (the starting set
  and what each undo mark changed, which is also kept for the 50 puzzles). Opening a puzzle that has notes counts as using it, so a
  puzzle you keep returning to is not pushed out by 50 others; a puzzle with no notes is not listed. They are not in the replay,
  and Restart and Clear all empty them.
- Restart empties SudokuPad's undo stack, so no undo mark is left, and it empties the starting set too: the notes show none. The Undo
  after Restart brings back the stack from before it, undo marks included, and the starting set from before it, so every note comes back
  as it was shown, marked or not (notes saved before undo marks existed, or while a text was still open at a reload, too); Undo and Redo
  then step through them as before. The starting set from before is held in memory only, as SudokuPad holds its board from before the
  Restart; the saved `TextAnywhere_changes_*` record keeps one starting set, and Text Anywhere keeps no second copy of the notes. A
  `TextAnywhere_restarted_*` key an earlier version left is removed when its puzzle loads. A reload after Restart, or a note changed
  after it, ends what the Undo can bring back.
- **A text open at a reload** (#1980) is saved with the notes as it is typed, which no undo mark describes. The reload shows a new note as a note
  with no mark, and the undo steps made before it stay: Undo and Redo step through them in order. A change to an older note goes with the
  last note change before the reload: one Undo takes back both, and Redo brings back both (#2311). With no such change to join, it is part of the starting set.
  An older note left open with all its text deleted is deleted, as Escape would do (#2312); a new one with no text is discarded.
- **Two tabs of one puzzle** (#2024, Chris, 2026-12-24): the notes follow the digits, and the last tab to save wins; tabs are never merged. SudokuPad
  writes a tab's progress, digits and undo stack, whole on every move and at unload, so Text Anywhere writes that tab's notes and their record
  at the same time (on SudokuPad's `progresssaved`), unless a text is open, a press, a held size key or a nudge is still changing them, or the store already holds them. An Undo or Redo whose notes are not shown yet is shown first, so a reload right after it keeps it.
  A reload then shows the notes that go with the digits it shows. An older tab, reloaded after a newer one saved, puts its older notes over the newer ones,
  as it does its digits.
- **Undo.** Each finished change to the notes is one undo step: a move, a resize or a reset size, a typing session (the text box closing, not each save
  while typing), a size or opacity slider let go, a held size key or arrow nudge let go, a color or background change, a checkbox tick, a delete, an erase drag and Clear all.
  When the gesture ends, Text Anywhere sends one **undo mark** (an invisible pen
  stroke, pen value `ß` on r1c1, in a group of its own), and SudokuPad's Undo, Redo, Ctrl+Z and Ctrl+Y take the gesture back and bring it
  back in order with the digits. Showing or hiding the notes sends none. With a text open, the Undo button closes the box and takes that typing session back, as do
  Ctrl+Z and Ctrl+Y pressed with the focus off the box (on a slider: Ctrl switches SudokuPad's tool, which finishes the box first), while Ctrl+Z and Ctrl+Y inside the box stay the box's own typing history, one character at a time. An
  Undo that reaches SudokuPad some other way with a text open closes the box with its text kept, as one more undo step on top. Text Anywhere wraps no Undo, so no Text Anywhere bug can change a digit; after each action it shows
  the starting set of notes with the changes of the undo marks still on the stack applied in order. A reload keeps the notes and their
  undo steps, and notes saved before undo marks existed show as the starting set. A change made on a puzzle not yet started counts as a
  move, so the puzzle no longer opens on Start Puzzle, and a shared replay carries the marks as invisible strokes, with no notes. A reload
  soon after a gesture, before SudokuPad has saved its mark, keeps the saved notes. When
  SudokuPad lacks what undo marks need, "Off because SudokuPad changed" names note undo in the settings dialog and changes save with no
  undo step (`docs/adr/0010-text-anywhere-notes-follow-undo-through-undo-marks.md`). A `TextAnywhere_changes_*` record that cannot be
  read is set aside, as unreadable notes are, and the solver is told: the notes still show, but Undo no longer brings back the changes made before.
- A stored entry of kind `stroke` or `shape`, from before 0.17.0, and a stored note that fails its check (read against the stored
  format, not the slider ranges) are never drawn, and a save, Clear all and Restart leave them as they are; the solver is told
  once a puzzle at load that notes were set aside.

## Its old names

- It was Text Annotation until 0.27.0, and before 0.17.0 it also drew lines and shapes, under its first name (`GLOSSARY.md`).
- Its keys are saved under `TextAnywhere_`. Before 0.45.0 they were `DrawTool_` (the notes `DrawTool_drawing_*`).
  Each start copies an old key to its new name where none is saved, the notes only while the new index is unsaved and the index
  only once every listed puzzle's notes are copied, so a copy refused for room is tried again at the next start, and keeps the old
  one for a rolled-back version.
- Its console lines and error log records name it `text-anywhere`.
- Its install address changed at 0.45.1, and the old one was removed
  (`docs/adr/0012-color-by-digit-hands-over-to-auto-color-cells.md` § Considered Options): a copy still checking it gets no more updates, and installing Text
  Anywhere again brings it up to date.
