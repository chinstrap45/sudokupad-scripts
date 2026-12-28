# Auto Color Cells

> [!WARNING]
> **This script can break at any time, and there are no guarantees.** It relies on SudokuPad's internals, which aren't a public API, so any SudokuPad update can break it without notice.

The full reference. For a quick look, see the [details page](https://chinstrap45.github.io/sudokupad-scripts/auto-color-cells.html).

While coloring is on, every cell holding a digit, and every empty cell whose center marks all belong to one group, takes its
group's color and keeps it in step as you solve. The button turns coloring on and off. You set the groups in the settings dialog.

- **Profiles** are named lists of groups. There are one to twenty of them, with exactly one active. A fresh install has five
  preloads: Low/5/High (active), Odd/Even, Entropic (0-3, 4-6, 7-9), Modular (1/4/7, 2/5/8, 0/3/6/9) and Each digit (1 to 9 each
  on its own color, 0 in no group: 5 to 9 on their own keys of the first palette page, and 1 to 4 on purple, pink and brown from
  the second page and green from the third, keys j, e, h and m of pages 2 and 3, so no digit's color is black or gray like a
  given). An install with saved profiles gets Entropic and Modular added once, and Each digit once, each unless a profile
  already has the same groups or the twenty profiles are taken; delete one and it stays deleted. The button's icon shows the
  active profile as **chips**: a run of joined board cells, one per group color (the first three, so Each digit's is no wider
  than the others), in one outline with single dividers and no gaps or rounded corners. A profile with no groups draws three
  blank dashed cells. The profile menu and the dialog's profile list show every profile as the same run, drawn as the board
  looks with coloring on. Each cell carries the group's shown digit: with 0 left out, the lowest if every digit is below 5, the
  highest if every digit is above 5, else the middle (the lower middle on an even count), so Low/5/High shows 1, 5 and 9. A
  group of only 0 shows 0. Groups you saved before profiles existed become the active profile: the preload they match, else a
  new first profile named Custom, with the five preloads beside it.
- **The profile menu** opens from the arrow box on the button, a right click on it, or a hold on it, and lists the profiles,
  then Edit profiles….
  It closes on Escape, a pick, the arrow, a resize, or the window losing focus, and a press anywhere outside it only closes it: the press and
  its click go no further, so they select no cell and draw nothing. From the keyboard, the arrow box is a Tab stop after the button:
  Enter or Space on it opens the menu and focuses the first item, and so does the Menu key on the focused button. The arrow keys
  (wrapping) and Tab move through the items, Enter or Space picks one, and the button has the focus again once the menu
  closes. A menu opened with the mouse takes no focus, so the keyboard stays with the puzzle. In a window too short for the menu,
  its profile rows scroll, with Edit profiles… still in view. Pick a profile and it becomes active at once and the menu closes.
  While coloring is on, the old profile's colors come off as when turning off, one the new profile also uses included, and the new one's go on, as one undo
  step, which Undo and Redo also take the active profile back and forward with. Edit profiles… (left out while the settings dialog is off because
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
  From the keyboard, the swatches and the digit keys are one Tab stop each, the arrow keys move within them, and typing 0 to 9
  paints that digit.
  Groups saved with two entries in one color, which the old group editor allowed, are merged into one when the dialog opens.
  Selecting a row changes no color and sets no profile: the list is only for editing, and the **Profile** pulldown at the top of
  the dialog does the picking. The row of the profile it names is tagged **in use**. + New profile, under the list, adds a copy
  of the selected profile named after it with " copy", selects it and puts the cursor in its name; it is disabled at twenty
  profiles, with a line under the list that says so. The list is as tall as six rows and scrolls past them: a new, selected or
  dragged row is scrolled into view, and a drag held at or past the list's top or bottom scrolls it. Save applies every change
  at once; Cancel drops them.
- **Restore defaults**, in the settings dialog's button row, brings back the five preloads, with the first one picked in the Profile
  pulldown, as a draft that Cancel drops. It asks first when the profiles in the dialog include one of your own.
- **The Profile pulldown**, at the top of the settings dialog, picks the active profile, the one that colors
  the cells.
- **The pulldown is a draft**: Save applies it, Cancel drops it. Copy settings carries the profiles and the mode (older versions
  read it). A paste replaces the draft's profiles with the pasted ones and ignores a pasted mode, so it never turns coloring on
  or off. Settings copied before this version are accepted: a separate digit profile or digit colors set off in them are ignored.
- **The mode** is on or off. A switch at the button's top left (`lib/button-switch.js`) is filled with its knob right while
  coloring is on and outlined with its knob left while it is off or the button is grayed. The chips draw the mode the way it
  colors the board: on fills the cells with their group colors and SudokuPad's blue digits; off draws them white and gray (dark
  with light gray digits under Dark Page's dark buttons). The button's tooltip names the mode too, `Auto Color Cells: On` or
  `Auto Color Cells: Off`. A short press on the button turns coloring on or off: turning on colors the grid and turning off takes
  those colors off again. Only the button does this: the settings dialog's Save, Restore defaults and Paste
  settings leave coloring on or off as it was.
- **A grayed button**: when cell coloring is off because SudokuPad changed, the button is grayed and says so
  ([What every script shares](shared.md)), and a press changes nothing. The profile menu still opens.
- **Saved**, the mode is `ColorByDigit_ticks`, `{ on }`. A fresh install starts off, so installing the script changes nothing
  on the board until the first press of its button. An install with saved profiles or groups and no saved mode stays on, and
  the first save of the profiles saves the mode in force beside them. Versions before this one also colored digits, and saved
  the mode as ticks, `{ on, cell, digit }`, under the same key. An update reads the old mode once and saves it as on or off:
  the cells were colored in Cell and Both, so those are on, and Digit and Off are off. The same holds for the mode word saved
  before the ticks, for the older auto mode (on if it was on, off if it was off), and with digit colors saved off
  (`useDigitColors: false`), which unticked Digit and so gives the same on or off. A separate digit profile saved with the
  profiles (`digitActive`) and `useDigitColors` are ignored, and left in the saved profiles until the next save of them.
- While on, the cell colors follow the board: a cell that holds one group's digit, or has only center marks of one group, gets that group's color and loses any other group's; any other cell loses every group color. Corner marks are ignored, and colors in no group stay.
- A digit or center mark change and its color change are one undo step. Undo, redo and replays never trigger cell coloring.
  A press or a Save that colors or clears cells is one undo step, and Undo and Redo move on and off back and forth with it.
- Turning on, loading a puzzle with coloring on and no moves to redo, and a restart with it on color the grid: every cell with a digit or center
  marks gets its colors, not only the givens, in one undo step (none when you load a puzzle you have not played yet). A cell
  with no digit and no center marks keeps whatever color it has. Saving changed groups while on recolors the grid as a
  switch of profile does, in one undo step.
- Coloring a puzzle you have not played yet is not one of your moves: there is nothing to undo, no progress is saved, and the puzzle still
  opens with Start Puzzle. Your first move puts that coloring under itself as an ordinary undo step, in the saved progress too, and so is the
  coloring of a puzzle played with coloring off. An Undo past your first move therefore takes the colors off the givens. The button then
  follows: it goes to Off, and Redo puts it back on. That is for this page only: your saved choice stays, and the next puzzle opens with it.
- **A puzzle you open or reload shows the current choice.** Its board is read for the saved profile whose colors its digits hold, and
  that profile's colors come off as when turning off, and the active profile's go on unless coloring is Off, in one undo step (none
  for a puzzle you have not played yet). So a puzzle colored with one profile, opened after you picked another or pressed Off in another
  puzzle, matches the button. A puzzle opened in the same tab counts too: each puzzle of a puzzle pack, the first one again once the pack
  list has drawn its pictures (which show the colors), and a replay file you load. Opening a puzzle saves nothing at once: the
  coloring of a puzzle you have played is saved with your next move or as you leave the page. Colors you gave by hand stay as they do when turning off, or on.
  Two profiles that color a board alike are told apart by the active one winning, else the first in the list; a profile you have since
  deleted or edited is not found, and a board colored by hand exactly as a profile colors it is read as that profile's coloring; the board then only gets the active profile's colors, with the old ones left.
- **A puzzle you open with moves left to redo keeps its board as you left it**, so Redo brings every move back: coloring it would be a new
  move, which empties SudokuPad's Redo. The button and the next digit follow the board instead: On with the profile its colors fit, Off when
  its digits hold no profile's colors, as after undoing everything. With no digits to color, the button stays as
  saved. That is for that page only: your saved choice stays, and the next puzzle opens with it.
- **A tab keeps the profile it opened with** until it is reloaded or opens another puzzle: picking another in a second tab
  changes that tab and what the next puzzle opens with, not the first tab's board, icon or next digits.
- After a reload, an Undo or Redo can bring back the colors of another saved profile, or group colors while the button reads Off. The
  button and the next digit then follow the board, for this page only: what is saved for the next puzzle stays.
- An Undo can bring back the coloring of a profile you have since deleted, or replaced by a Save or a paste: the givens show its colors
  again and the button stays as it was. Turning off, switching the profile or saving changed groups takes those colors off the givens too.
- Turning off takes a group color off a cell only where the script itself would put it: the cell holds a digit of that group, or
  only center marks of that group. All of it is one undo step. A color you gave by hand stays on a cell with no digit and no
  center marks, and so does one that is not the color the cell's digit or marks ask for, a group color or not. A color you gave
  a cell that is also the one its digit or marks ask for comes off, since the script cannot tell it from its own. The groups are read as they
  are now, so when another tab or puzzle moved a digit to another group after this board was colored, that digit's old color stays;
  turning on and off again takes it off. A group
  color you remove by hand while on stays off until that cell's digit or center marks change, or until turning on, a restart,
  or a reload with coloring on and no moves to redo recolors the cell.
- With the Multi-color setting off, SudokuPad replaces a cell's color when a group color is added, so a color in no group stays only with Multi-color on.
