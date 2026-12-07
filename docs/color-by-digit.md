# Color by Digit

> [!WARNING]
> **This script can break at any time, and there are no guarantees.** It relies on SudokuPad's internals, which aren't a public API, so any SudokuPad update can break it without notice.

The full reference. For a quick look, see the [details page](https://chinstrap45.github.io/sudokupad-scripts/color-by-digit.html).

In Cell mode, every cell holding a digit, and every empty cell whose center marks all belong to one group, takes its group's color
and keeps it in step as you solve. In Digit mode the digits themselves take it instead, in a darker shade, and Both does both. The
button turns coloring on and off, and the Cell and Digit checkboxes at the top of its profile menu, and in the settings dialog,
choose what it colors (a line under them in the dialog says which is which). You set the groups in the settings dialog.

- **Profiles** are named lists of groups. There are one to twenty of them, with exactly one active. A fresh install has five
  preloads: Low/5/High (active), Odd/Even, Entropic (0-3, 4-6, 7-9), Modular (1/4/7, 2/5/8, 0/3/6/9) and Each digit (1 to 9 each
  on its own color, 0 in no group: 5 to 9 on their own keys of the first palette page, and 1 to 4 on purple, pink and brown from
  the second page and green from the third, keys j, e, h and m of pages 2 and 3, so no digit's shade is black or gray like a
  given). An install with saved profiles gets Entropic and Modular added once, and Each digit once, each unless a profile
  already has the same groups or the twenty profiles are taken; delete one and it stays deleted. The button's icon shows the
  active profile as **chips**: a run of joined board cells, one per group color (the first three, so Each digit's is no wider
  than the others), in one outline with single dividers and no gaps or rounded corners. A profile with no groups draws three
  blank dashed cells. The profile menu and the dialog's profile list show every profile as the same run, drawn as Cell mode
  draws it, except that in Digit and Both the menu takes the mode's look. In Digit each row is that profile on the digits: its
  digit shades on white. In Both each row is the board with that profile on the cells: its fills, with the digits in the shades
  they take on them (the digit profile's colors, or the row's own while Digit says Same as cell). The
  button draws it in the mode's look. Each cell carries the group's shown digit: with 0 left out, the lowest if every digit is
  below 5, the highest if every digit is above 5, else the middle (the lower middle on an even count), so Low/5/High shows 1, 5
  and 9. A group of only 0 shows 0. With a separate digit profile the button's chips in Digit and Both can show other digits
  (see the Cell and Digit pulldowns). Groups you saved before profiles existed become the active profile: the preload they
  match, else a new first profile named Custom, with the five preloads beside it.
- **The profile menu** opens from the arrow box on the button, a right click on it, or a hold on it.
  It closes on Escape, a pick, the arrow, a resize, or the window losing focus, and a press anywhere outside it only closes it: the press and
  its click go no further, so they select no cell and draw nothing. From the keyboard, the arrow box is a Tab stop after the button:
  Enter or Space on it opens the menu and focuses the first item, and so does the Menu key on the focused button. The arrow keys
  (wrapping) and Tab move through the items, Enter or Space ticks or picks one, and the button has the focus again once the menu
  closes. A menu opened with the mouse takes no focus, so the keyboard stays with the puzzle. In a window too short for the menu,
  its profile rows scroll, with the checkboxes and Edit profiles… still in view. Its top row is the mode's
  **Cell** and **Digit** checkboxes, the same ticks as the settings dialog's. A tick applies at once and keeps the menu open:
  while coloring is on, ticking Cell colors the grid and unticking it takes the active profile's group colors off, each one undo
  step that Undo and Redo move the ticks with; a Digit tick changes only the digit shades and makes no undo step. While coloring
  is off, a tick changes only the saved ticks and nothing on the board until a press turns coloring on. The last ticked box
  refuses to untick. Pick a profile and it becomes active at once and the menu closes (with the Digit pulldown on a named profile,
  see below, each row instead ends in a Cell dot and a Digit dot, and the Cell and Digit checkboxes head those columns). In Cell
  and Both the old profile's group colors come off every cell and every cell that holds one group's digit (or has only that
  group's center marks) gets its new color, as one undo step, which Undo and Redo also take the active profile back and forward
  with; in Digit and Both the digits take their new shades. Edit profiles… (left out while the settings dialog is off because
  SudokuPad changed) opens the settings dialog, where you reorder profiles by dragging the handle or, for the selected one, with
  **Move up** and **Move down** under the list, delete one with ×, and click a row to select it (a row's handle and × show while
  the pointer is over it, and always on the selected row): the selected row's name is a field you can rename it in (an empty box
  keeps the old name), and the right column edits its groups by painting. A page pulldown sits above one grid: the palette's
  swatches on the left and a pad of ten digit keys (1 to 9, 0 under 7) on the right, each digit key filled with its digit's
  color and blank when the digit is in no group. Click a swatch to make that color the brush (it starts as the color of the
  selected profile's lowest group, else the first visible color of the current page), then click digit keys to paint them; a
  click on a digit already in the brush color clears it. You can also press on a digit and drag across others to paint them all,
  or start the drag on a digit already in the brush color to clear instead. A group is the digits that share a color, so a color
  with no digits is no group, and the groups run in order of their lowest digit, with 0 after 9. Clear all clears every digit.
  Groups saved with two entries in one color, which the old group editor allowed, are merged into one when the dialog opens.
  Selecting a row changes no color and sets no profile: the list is only for editing, and the mode's checkboxes and the two
  pulldowns at the top of the dialog do the picking. + New profile, under the list, adds a copy of the selected profile named
  after it with " copy", selects it and puts the cursor in its name; it is disabled at twenty profiles, with a line under the
  list that says so. The list is as tall as six rows and scrolls past them: a new, selected or dragged row is scrolled into
  view, and a drag held at or past the list's top or bottom scrolls it. Save applies every change at once; Cancel drops them.
- **Restore defaults**, in the settings dialog's button row, brings back the five preloads and the Cell and Digit pulldowns'
  starting picks, and ticks Cell and unticks On and Digit, as a draft that Cancel drops. It asks first when the profiles in the
  dialog include one of your own.
- **The Cell and Digit pulldowns**, at the top of the settings dialog under the mode's checkboxes, pick the profile that colors
  the cells (Cell, the active profile) and the one that colors the digits (Digit). Digit starts on **Same as cell** on a fresh
  install and after an update: one profile colors cells and digits, and a menu pick moves both. Pick a profile by name in Digit
  (saved as `digitActive`) and there are two picks from the one list, a cell profile for Cell and Both and a digit profile for
  Digit and Both, and the profile menu shows them as two columns of dots under the Cell and Digit checkboxes; a Cell dot recolors
  only the cells (one undo step), and a Digit dot only the digits. Picking a name in Digit while it says Same as cell starts the
  digit profile on the profile you pick; picking Same as cell again makes the digits take the cell profile. The button's chips
  show the cell profile's groups in Cell and Off and the digit profile's in Digit; in Both they show the digits that reach the
  most groups of the two profiles. In Both there are as many chips as the larger of the two profiles has groups (three at most),
  on the set of digits that scores most (the cell groups plus the digit groups its digits fall in); a tie goes to the set sharing
  most digits with the Cell strip (the chips Cell and Off show), then to the lowest digits. The chips run in ascending digit
  order, except that Both with one profile on both shows the Cell strip itself. Deleting the digit profile makes the digits follow
  the cell profile again (Same as cell).
- **The pulldowns and the mode's checkboxes are drafts**: Save applies them, Cancel drops them. The Digit pulldown has no None:
  an unticked Digit box turns digit coloring off. Copy settings and Paste settings carry the mode and the digit profile; settings
  copied before them paste as coloring digits, and a mode word copied before the checkboxes pastes as the update below maps a
  saved one. A paste replaces the draft's profiles with the pasted ones, and the draft's mode stays unless one was pasted.
- **The mode** is on or off, plus two ticks, **Cell** and **Digit**, at least one of them always ticked: Cell colors the cells
  and Digit the digits. A switch at the button's top left (`lib/button-switch.js`)
  is filled with its knob right while coloring is on and outlined with its knob left while it is off or the button is grayed,
  whatever is ticked. The chips draw the mode the way it colors the board: Cell fills the cells with their group colors
  and SudokuPad's blue digits; Digit leaves them white with the digits in their darker shades; Both fills them with the shaded
  digits; Off draws them white and gray. The button's tooltip names the mode too. A short press on the button turns coloring on or
  off and keeps the ticks, so the next press brings back what was ticked. With Cell ticked, turning on colors the grid and turning
  off takes the active profile's group colors off; with only Digit ticked, a press changes only the digit shades, so the colors
  you painted by hand stay. The settings dialog sets the mode with its **On**, **Cell** and **Digit** checkboxes, at the top
  above the pulldowns; the last ticked of Cell and Digit refuses to untick, so on always colors something. Save applies a
  changed mode as a press would, and a Save that ticks or unticks Cell while on colors or clears the grid the same way. Ticks
  changed while off change nothing on the board until you turn coloring on. Restore defaults puts the default mode, off with Cell ticked, in the draft.
- **A grayed button**: the button runs what the ticks ask for, cell coloring for Cell and digit colors for Digit. When every
  ticked one is off because SudokuPad changed, it is grayed and says so ([What every script shares](shared.md)), and a press
  changes nothing. The profile menu still opens, and ticking the other brings the button back.
- **Saved**, the mode is `ColorByDigit_ticks`, `{ on, cell, digit }`. A fresh install starts off with Cell ticked, so
  installing the script changes nothing on the board until the first press of its button. An install with saved profiles or groups
  and no saved mode stays on with Cell, and the first save of the profiles saves the mode in force beside them. An update
  from before the checkboxes keeps its look, reading the old saved mode once and never writing it again: Cell is on with Cell;
  Digit, on with Digit; Both, on with both; Off, off with Cell. Digit set to None (the saved `useDigitColors: false`) unticks
  Digit, with Cell ticked in its place, and puts the Digit pulldown back on Same as cell; a Digit that None showed as Off stays
  Off, and a Both that it showed as Cell stays Cell. An install that had the older auto mode reads as Cell if auto mode was on and
  Off if it was off.
- In Cell and Both the cell colors follow the board: a cell that holds one group's digit, or has only center marks of one group, gets that group's color and loses any other group's; any other cell loses every group color. Corner marks are ignored, and colors in no group stay.
- A digit or center mark change and its color change are one undo step. Undo, redo and replays never trigger cell coloring.
  A press or a Save that colors or clears cells is one undo step, and Undo and Redo move on/off and the ticks back and forth with
  it. A change that only touches the digit shades makes no undo step.
- Turning on with Cell ticked, ticking Cell while on, loading a puzzle with Cell on, and a restart with it on color the grid:
  every cell with a digit or center marks gets its colors, not only the givens, in one undo step (none when you load a puzzle
  you have not played yet). A cell with no digit and no center marks keeps whatever color it has. Saving changed groups in
  Cell or Both recolors the whole grid in one undo step.
- Coloring a puzzle you have not played yet is not one of your moves: there is nothing to undo, no progress is saved, and the puzzle still
  opens with Start Puzzle. Your first move saves that coloring in front of itself. After a reload it is an ordinary undo step, as is the
  coloring of a puzzle played with coloring off, so an Undo can take the colors off the givens. The button then follows: Cell goes to Off,
  Both to Digit, and Redo puts both back. That is for this page only: your saved choice stays, and the next puzzle opens with it.
- An Undo can bring back the coloring of a profile you have since deleted, or replaced by a Save or a paste: the givens show its colors
  again and the button stays as it was. Turning off, switching the cell profile or saving changed groups takes those colors off the givens too.
- Turning off with Cell ticked, or unticking Cell while on, takes every group color of the active profile off every cell, in one
  undo step; colors in no group stay. A group color you remove by hand in Cell stays off until that cell's digit or center marks
  change, or until turning Cell on, a restart, or a reload in Cell recolors the cell.
- With the Multi-color setting off, SudokuPad replaces a cell's color when a group color is added, so a color in no group stays only with Multi-color on.
- In Digit and Both, entered digits, corner marks and center marks take a darker shade of their group's color, as the palette
  the puzzle shows has it, the way Pen Tool Extras darkens cell colors for its pens (the OKLCH lightness times 0.75), so a
  puzzle's own palette gets its own shades. In Both, a digit or mark on a cell that holds a color of the cell profile is
  darkened further, in the same hue, until it has a contrast of at least 4.5 to 1 with that color as the board draws it; on a
  cell color so dark that black falls short of that, it is lightened instead. Givens, digits in no group, and digits in a group
  whose color cannot be read keep SudokuPad's own color. A mark that conflicts keeps its shade and gets a small red circle
  behind it, while SudokuPad shows conflicts; a conflicting mark of a digit on SudokuPad's own color stays SudokuPad's red and
  gets the circle too. The shades are a stylesheet, not part of the puzzle, so they are never an undo step; a profile switch or
  a mode change shows them at once.
