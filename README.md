# sudokupad-scripts

> [!WARNING]
> **These scripts can break at any time, and there are no guarantees.** They rely on SudokuPad's internals, which aren't a public API, so any SudokuPad update can break them without notice. They aren't made or supported by SudokuPad.
>
> They are designed by ChinStrap and coded with Claude, an AI.

Tampermonkey userscripts for [SudokuPad](https://sudokupad.app) and for other puzzle sites: the [Logic Masters](https://logic-masters.de/Raetselportal/) puzzle portal so far.

Browse them with pictures at <https://chinstrap45.github.io/sudokupad-scripts/>.

## Install

**Desktop only:** the scripts are supported in Chrome and Firefox. In Chrome, also turn on Tampermonkey's "Allow User Scripts" switch (Chrome 138 and later): right-click the Tampermonkey icon, choose **Manage Extension** and turn the switch on. Before Chrome 138, turn on Developer mode at the top right of `chrome://extensions` instead. Firefox needs no such switch.

1. Install [Tampermonkey](https://www.tampermonkey.net/).
2. Open a script's install link below. Tampermonkey offers to install it.

| Script | What it does | Install |
| --- | --- | --- |
| Pen Tool Extras | Adds to SudokuPad's pen tool: customizable pen colors, dashed and arrow lines, and marks at cell centers, on cell edges and at grid corners. It turns SudokuPad's pen tool on. [Details](https://chinstrap45.github.io/sudokupad-scripts/pen-tool-extras.html) | [Install](https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/pen-tool-extras.user.js) |
| Text Anywhere | Adds a Text Anywhere tool for typed notes on the board or beside it, such as cage sums, in colors of its own. Each puzzle keeps its own notes. [Details](https://chinstrap45.github.io/sudokupad-scripts/text-anywhere.html) | [Install](https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/text-anywhere.user.js) |
| Auto Color Cells | Colors cells by digit, with colors you give to groups of digits, and keeps the colors in step as you solve. [Details](https://chinstrap45.github.io/sudokupad-scripts/auto-color-cells.html) | [Install](https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/auto-color-cells.user.js) |
| Dark Page | Makes the page black around the puzzle, or another color chosen in a settings dialog. The control buttons, the two tool panels and the dialog's dimmed background go dark too, and puzzle colors stay as intended, unlike SudokuPad's dark mode. | [Install](https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/dark-page.user.js) |
| Auto Rules Resizer | Fits SudokuPad's rules to the screen in landscape: the rules pane uses the room the page has to spare before it shrinks the text, and you can resize it by hand. | [Install](https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/auto-rules-resizer.user.js) |
| UI Tweaks | Small changes to SudokuPad, each chosen in a settings dialog. | [Install](https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/ui-tweaks.user.js) |
| Adjustable Grid Labels | Row and column numbers on the top and left of the grid, or on all four sides. Pick which cell is row 1, column 1, so a puzzle with an outer ring reads right. [Details](https://chinstrap45.github.io/sudokupad-scripts/adjustable-grid-labels.html) | [Install](https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/adjustable-grid-labels.user.js) |
| Puzzle History | A list of the puzzles you have played, with a picture of each board, its state and difficulty, built from a backup of your saved progress and Text Anywhere notes that survives clearing the browser's site data, and offered back when a puzzle opens empty. | [Install](https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/puzzle-history.user.js) |
| Logic Masters Puzzle Preview | Shows puzzle preview images inline on Logic Masters portal pages, cached between visits. | [Install](https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/logic-masters-puzzle-preview.user.js) |

Logic Masters Puzzle Preview's first version is by juggler, published here with their permission. Each of its pictures has its space
from the start, so the list never grows or jumps while pictures load. When the site answers that it is busy, the rows still to load say
they are waiting, and a click on a **Busy – retry** label tries that picture again.

## Settings

Each SudokuPad script adds an entry to SudokuPad's settings, in the section **ChinStrap's Script Settings** at the bottom. The section is open at first and stays collapsed once you collapse it.

Settings live in the browser's own storage, so another browser profile or device starts with none. Each of those dialogs has **Copy** and **Paste**, two buttons at the right end of the title row: Copy puts that script's settings, as they are now, on the clipboard as one line of JSON, and Paste, in the other browser, saves what the clipboard holds and applies it at once. Paste keeps only that script's own settings, skips any value the script would not accept and says how many, and tells you when the text is not settings. It needs the browser's clipboard permission, which the browser asks for on first use. Puzzle History's dialog saves no setting, so it has no Copy or Paste.

If a SudokuPad update changes something a script needs, that part logs a console warning and turns itself off, and a bar at the bottom of the page names it, with a link to check for an update, a link to report it and a × to dismiss it. A script's button whose part is off is grayed and says why. The script's dialog lists the same part as off. Under every dialog, beside the script's version, a help link opens in a new tab: the script's own page (**Help: the (script) page**) for a script with one, and **Help** (the homepage, at the script's card) for the rest. While the error log has entries, **Copy error log** beside it puts the record of each part that has turned off on the clipboard, and **Clear error log** empties it.

## Questions, bugs and suggestions

Message me on Discord, [@ChinStrap](https://discord.com/users/184770560356646923), or [open an issue](https://github.com/chinstrap45/sudokupad-scripts/issues).

## Script notes

### Pen Tool Extras

A drag over a line of another type (solid, dashed or arrow) replaces it with your pen; one that starts on a line of your pen's own type erases.

With **Drag from a line uses its color** ticked in its settings (off at first), a drag that starts on a pen line takes
that pen: along the line it erases it, and off the line it draws a new one. The pen you had selected stays selected. The full
reference is [docs/pen-tool-extras.md](docs/pen-tool-extras.md).

### Auto Color Cells

While coloring is on, every cell holding a digit, and every empty cell whose center marks all belong to one group, takes its group's color and keeps it in step as you solve. Coloring starts off. The button turns it on and off, its switch showing which, and the arrow on it opens the profile menu, which lists the profiles to pick from. You set the groups, and the profiles' order, in the settings dialog. The profile menu works from the keyboard too: Enter on the button's arrow opens it, the arrow keys move, and Enter or Space picks.

The full reference, with every profile and setting, is [docs/auto-color-cells.md](docs/auto-color-cells.md).

### Dark Page

- Pick one of six swatches (black, navy, green, plum, brown, slate) or **Custom…** in the settings dialog, or use Restore defaults to go back to black. The page behind the dialog shows the color. The choice is kept and applies without a reload.
- The page's own text turns dark on a light color.
- On a dark color, the control buttons go dark gray with light purple icons, and the two tool panels (Pen Tool Extras and Text Anywhere), Auto Color Cells' chips while its coloring is off and the dimmed background behind a dialog go dark too. On a light color, they stay as SudokuPad draws them.
- On a dark page, a Text Anywhere note beside the board in the default color is drawn in a light ink. One in another color too dark to read on the page is drawn in a lighter shade of it (darker, on a light page color). Its saved color stays.
- Puzzle colors stay as intended, unlike SudokuPad's dark mode.

### Auto Rules Resizer

Ported from the rules-pane fit of twitch-rules-scroller's stream script, which grew from Nell Gwyn's SudokuPad-ResizeRules.

- After install, a bar at the bottom of the page says the script is on, with a button that opens its options. With UI Tweaks installed too, the two share one bar with a button each and one ×. A press on the board hides it until the next load; once you answer it, it is gone for good.
- In landscape, the rules pane takes all the height the page has to spare (the controls column is lifted so it stays on the page, and keeps SudokuPad's scale) and keeps SudokuPad's width. Only when the rules would still scroll at SudokuPad's own font size does it widen, as far as it takes to stop the scroll at that size and no further than the window's right edge, less 8 px. Only when they would still scroll at the widest does the font shrink, to 70% of SudokuPad's size at the least; below that the rules scroll. Rules that fit take the largest font at which they still do, up to 150% of SudokuPad's size. It refits on a window resize and on each SudokuPad layout.
- In portrait it leaves SudokuPad as it is.
- A small A and a large A, in the pane's top edge at its left corner, clear of the text in any window size and even when the rules scroll, move the font a pixel at a time from the fitted size, between 70% and 150% of SudokuPad's own; the one that can go no further is grayed. The large A also widens the pane when the bigger font would scroll at the current width, only as far as it takes. The two buttons show only while the pointer is over the pane, a corner or the buttons.
- Two drag corners show while the pointer is over the pane, in its edge clear of the text, each taking a press over 24 px each way. The top right grows the pane right and up, moving the controls up; the bottom left grows it left and down. The pane never grows onto the board, the controls never go off the window, even after the window gets smaller, and a drag never shrinks the pane under 15 × 7 rem. The pane follows the pointer, and the size is saved once, on release; Escape or a lost pointer puts the pane back as it was at the press. A double-click on a corner returns the pane to the automatic fit and keeps the A buttons' font offset; Reset puzzle size in the dialog clears both.
- An "Auto Rules Resizer" entry in SudokuPad's settings opens a dialog with a max auto width and a max auto height, in CSS px, each with a line under it that says what it limits. An empty box means no limit, and both start empty. The least is 240 px wide and 112 px high: Save refuses a smaller value, saying why right under its box, which has a red border until you edit it, and Paste settings skips one and counts it, while one saved before the least was raised reads as the least. Restore defaults empties both boxes, for Save or Cancel to decide. The limits cap only the automatic fit, so a corner drag can still go past them, and the height limit caps the room the font is fitted to. They are saved in SudokuPad's own storage.
- A puzzle's text size and pane size, if you change them with the A buttons or the drag corners, are kept per puzzle, for the last 50 puzzles you resized or opened: you get them back when you return to one of them, and every other puzzle starts at the fitted default. Reset puzzle size in the Auto Rules Resizer dialog clears the current puzzle's at once.

### UI Tweaks

After install, a bar at the bottom of the page says the script is on, with a button that opens its options. With Auto Rules Resizer installed too, the two share one bar with a button each and one ×. A press on the board hides it until the next load; once you answer it, it is gone for good.

Its dialog has eleven options, each kept in the browser on Save (the five sizes also show on the board while a slider is dragged), in two columns: the six switches under Keys and buttons on the left, Board text and Color pages on the right (one column in a window narrower than 600 px). Restore defaults sets the options back to how they start and takes the added color pages out, as a draft that Cancel drops:

- **Tab never switches to letters** (on at first): SudokuPad binds both `/` and Tab to the letter toggle and saves the mode, so a stray Tab left the number pad on letters after a refresh. During play, Tab does what it did before, minus the toggle, and a held Tab is stopped too. The letter button and `/` still toggle, and Tab still moves focus in dialogs. It also covers a held Alt or Shift for letters: SudokuPad saved a broken mode on release, so that every later page opened on letters, and an Alt+Tab to another window left the pad on letters. With this option on, the release or the window losing focus puts the pad and the saved mode back as they were, and a broken saved mode opens on digits. It works whenever you turn the letter tool on in settings.
- **Only the letter button switches to letters** (off at first): `/`, Tab and a held Alt or Shift, under any "Letter Tool Hotkey" setting, never turn letters on. A click on the letter button switches both ways, `/` still turns letters off, and `/` typed into a text field or a dialog is left alone. Every puzzle opens on digits, a reload included, whatever mode was saved.
- **Hide the Select button** (off at first): hides SudokuPad's Select button in the bottom row, and the other buttons close up.
- **Wrap buttons** (off at first): the bottom row of tool buttons wraps onto a second line after five. Auto Color Cells and Adjustable Grid Labels each already cap that row at five on their own, so while either runs on the page the switch is disabled, says why, and keeps its saved value.
- **Right-drag pans only when zoomed in** (on at first): with SudokuPad's Test Large Puzzle UI setting on, its right-button drag pans the board on every puzzle, even one that fits the screen and cannot be zoomed. With this option on, a right-drag pans only while you are zoomed in (the wheel zooms a puzzle that was scaled down to fit), and zooming back out to 1 puts the board back at the center. A right click with no movement still works. At zoom 1 the drag's moves are no longer taken by SudokuPad, so they reach the other scripts like any other moves. With Test Large Puzzle UI off, or this option off, nothing changes.
- **Sample board** (top of the Board text section): one row of five cells, in colors 4, 8, 9, r and 3 at SudokuPad's cell-color opacity, holding a given, an entered digit, a 9-digit center mark, corner marks with a 4-digit center mark, and a cage total on SudokuPad's white label box. It is drawn with the dialog's choices and redraws at every step of a size slider while it is dragged, and the board shows the same step at once; Cancel, Escape or a press outside the dialog puts the board back as it was, and Save keeps the step. It follows SudokuPad's Large digits, alt marks and Compact marks settings (under Compact marks the 9-digit mark reads `1-9`). Its marks, cage and total are placed by SudokuPad's own rules and figures (`docs/research/ui-tweaks/sample-board-geometry.md`), and it takes its font sizes, fill, outline and halo from the same rules as the board's, with its halos in one layer under its text as the board's are.
- **Halo size** (Off at first, under a Board text heading): a slider from Off (0) to 10 px in steps of 1 px, its value beside it. A size draws an outline in SudokuPad's outline color, a round stroke as wide as the size, behind every board text SudokuPad's Outlines on digits strokes (givens, entered digits, center and corner marks, cage totals, and the text of overlays and underlays), so it stays readable on colored cells, and turns SudokuPad's own outline off on exactly that text. A cage total keeps SudokuPad's white label box, and no cage line or overlay shape is outlined. All the halos are one layer, over SudokuPad's pen lines and under the board's numbers, so halos that touch merge, none covers a digit, and the halo cuts a pen line round every number it crosses: the script draws it from copies of the text, redrawn as the board changes, each in the outline color and stroked at the size, with no filter. Shown at every step of the drag and kept on Save, with no reload; Off adds no style and no copies. A value outside the slider's range (12 px) reads as Off.
- **Halo strength** (70% at first, after Halo size): a slider from 20 to 100% in steps of 5%, how solid the halo is: the halo's whole alpha, in SudokuPad's outline color, so 100% is opaque. It is the opacity of the whole halo layer, so strokes that overlap show one even shade.
- **Digit size** (100% at first, after Halo strength): a slider from 100 to 130% in steps of 1% of SudokuPad's size for givens and entered digits, which its Large digits setting leaves alone. Under SudokuPad's Custom Puzzle Font the digits keep the font's own size. Shown at every step of the drag and kept on Save, with no reload; 100% adds no style.
- **Center mark size** and **Corner mark size** (100% at first, after Digit size): a slider from 100 to 150% in steps of 5% of the size SudokuPad gives center marks and corner marks, also under its Large digits setting. A center mark stops growing where it would run past its cell, so a mark of five or more digits stops short of the larger steps; corner marks stay in their cell but may overlap each other or a center mark. Shown at every step of the drag and kept on Save, with no reload; 100% adds no style.
- **Mouse wheel changes mode** (off at first): over the board or the column of tool buttons, wheel down selects the next tool button and wheel up the previous one, in screen order, other scripts' tools (Text Anywhere's, Pen Tool Extras' pen) included, and past the end it wraps round. One step is one notch (100 pixels of wheel), so a trackpad steps once per 100 it sends. With SudokuPad's Test Large Puzzle UI on, a plain wheel over the board no longer zooms: Shift+wheel zooms instead. Pen Tool Extras' page button and SudokuPad's palette button keep their own wheel.

- **Color pages** (at the foot of the right column): **Add color page** gives SudokuPad's color tool one more page of nine colors, after its own three, up to three more. **Remove last added page** takes the last one away, never one of SudokuPad's three. Both change the dialog's draft: the palette changes on Save, and Cancel leaves it as it was. Recolor a page with SudokuPad's own Alt edit mode. Cells you colored from a removed page keep that color saved but show gray, until a page is added that uses the same slot again. A palette you imported with extra colors in it shows them too, without pressing anything; Remove last added page leaves such a page alone. SudokuPad cannot paint with an uppercase color key, so the script renames one to a free key of its own, keeping its color (cells painted with it before stay as SudokuPad stored them, under the lowercase key).

Hide the Select button, Wrap buttons, Digit size and the two mark sizes are style rules only, so a SudokuPad update cannot turn them off. Halo size reads the board's layers: if an update changes them, its digit halo turns itself off and SudokuPad's own outline stays.

### Adjustable Grid Labels

- Numbers every row down the left of the grid and every column along the top, or, with 4 sides, on the right and the bottom too,
  the bottom matching the top and the right the left. A new install is quiet: small gray numbers, not bold, with no band to see, or,
  while Dark Page is on, white numbers on one frame in Dark Page's own page color that runs round the grid out to the edge of the
  board's box. An install from before keeps what it had: bold numbers in the board's text color, on all four sides, each side on a
  light band as Penpa's coordinates are. When a puzzle draws past the grid,
  the bands and numbers sit outside that drawing, the left and right ones the same distance from the grid, and so the top and
  bottom ones.
- Row and column 1 are where SudokuPad's own labels would put them, read from SudokuPad each time the labels are drawn. On a puzzle
  with a ring of clue cells round the sudoku that is the sudoku's first row and column, unless a cage or a solution digit reaches
  the ring. The rows and columns before 1 read 0, -1 and so on, and those past the sudoku count on, so every cell has a name.
- While its numbers show, SudokuPad's own labels are hidden by a style rule; SudokuPad's setting is never changed.
- SudokuPad's Screenshot leaves the numbers (and Dark Page's frame) out: the screenshot is a copy of the board's SVG, and a style rule inside the numbers' group hides them in the copy only.
- SudokuPad makes room for the numbers round the grid, as it does above for its own labels, so the board is smaller than
  with no labels.
- A **button** in SudokuPad's bottom row, under the number pad, turns the numbers on and off with a click, and a switch on it shows which.
  The small arrow in its corner opens a menu, as does a right click on the button or a hold on it, or Enter on the arrow from the keyboard,
  where the arrow keys move between its rows: **Sides** has two rows,
  **2 sides** (the top and the left, the default) and **4 sides**; a click applies at once, **Look** has **Number color** (a color swatch) and **Size** (a slider; the numbers follow the slider as you drag it, and it is saved when you let go), **Numbering** has **Choose r1c1…** (with the r1c1 cell's place in the grid at the right) and **Choose labelled cells…** (with the labelled numbers at the right), each with a **↺** reset once it is not the default, and **Settings…** opens the dialog, which also has Bold, **Frame under Dark Page** (**Dark**, the default, or **Light**: with Dark Page on, the normal page's light look, the board's own white box and dark numbers), **Band color** (the page's white unless you choose one, so no band shows; it colors every light band, a normal page's and a Light frame's), **Highlight selected rows and columns**: a soft band behind the row and column numbers of every selected cell, or under the pen, which selects nothing, of the last cell pressed (both cells of an edge, the four of a corner); it never follows the mouse, in a soft tint unless you choose a **Highlight color**, which fills it opaque. **Name selected cells in the top-left corner** (off by default) writes their name, such as `r3c5`, `r3c567`, `r357c5` or `6 cells`, counted from row 1, column 1, in the square where the top and left numbers meet. **Letters for the labels before 1** (off by default) draws them as letters, A the lowest, on a puzzle whose ring is deeper than one row: a ring of -1 and 0 reads A, B, while a lone 0 stays 0; rows and columns are decided apart, and labels past the far end stay numbers.
- **Choose r1c1…** closes the menu and starts pick mode (a crosshair over the board and a line of text on top of it): the cell under the pointer
  fills and the numbers count from it, and the next click on a cell makes it row 1, column 1, with 0, -1 and so on before it. The click only picks: it selects nothing, enters nothing and draws
  nothing, with Pen Tool Extras loaded in any order. Esc, a click that is not on a cell, or a right click, ends pick mode and changes nothing. The row's **↺**
  forgets the puzzle's pick, so 1 returns to SudokuPad's rule. The pick is kept per puzzle, for the last 50 puzzles picked on. While the numbers are
  off, both rows and their resets are grayed out.
- **Choose labelled cells…** leaves rows and columns unlabelled: two clicks, the first and the last labelled cell (the rectangle from the first to the pointer is shaded), and every row and column outside that rectangle gets no number on any side (a 9 by 12 puzzle whose last three columns are a notes area can drop their 10, 11 and 12). The bands stay at the grid's edge. It is kept per puzzle, like the pick, and its **↺** forgets only the range. Whether the labels before 1 are letters is decided over the whole grid, so a range that cuts off the -1 row still shows the 0 row as B.
- Its entry in the ChinStrap's Script Settings section of SudokuPad's settings opens a dialog for how the numbers look: a **Font size** slider from 20% to
  120% of Penpa's size (60% at first), **Color** (gray, or white on Dark Page's frame, until you choose one) and **Bold** (off at first). The settings are global, not per
  puzzle, and take effect on Save; the button and the menu save at once. Copy and Paste settings and Restore defaults carry the
  sides and whether the numbers show too, and Restore defaults gives the quiet look. A copy that saved the four sides one by one under an older version is read once as 4
  sides, or as 2 sides when any was off.

The full reference, with the page attributes that name the r1c1 cell, is [docs/adjustable-grid-labels.md](docs/adjustable-grid-labels.md).

### Puzzle History

- It copies each puzzle's saved progress and Text Anywhere's notes into Tampermonkey's storage when a puzzle page loads, when the page is hidden, every 60 seconds, and when you open its list. A newer save replaces the copy; an older one does not.
- A puzzle that opens with no saved progress but has a copy, or with saved progress older than the copy (as a copy loaded from a file can be), shows a bar at the bottom: **Restore your progress (saved date)**. Restore writes the progress back, over any move made while the bar was up, with that puzzle's notes that are missing (over an older save, the copy's notes replace the ones there), and reloads the page. While the bar is up, the copy is not replaced by what you do on the board. The × dismisses it for that copy: the bar comes back only for a newer save.
- A **Puzzle History** button by the timer, at the top of the page, opens its list. It stays when SudokuPad's Hide Timer setting hides the timer, a press does not pause the timer, and where the top bar has no room for the words it shows its icon alone. The first time, a bar at the bottom of the page points at it.
- The list, which its entry in SudokuPad's settings opens too, has every puzzle with a copy of its saved progress: its title, setter, state, Logic Masters difficulty as stars and when it was last played. A row is a link to the puzzle. A search box over title and setter narrows the list, and each tab's count follows it.
  - **Recent** holds the puzzles last played within 90 days, and **In progress**, **Solved** and **Not known** split it by state. **Older** holds the rest; playing one brings it back.
  - **Sort** by last played (newest first, what the list opens with), title, or difficulty (hardest first, unrated last).
  - **Find missing titles**, at the foot of the list, shows while the open tab has an untitled row with a short id. A press asks SudokuPad for the title and setter of the untitled rows on screen, one at a time; scroll and press again for more. The title and setter are read as SudokuPad reads them, from the puzzle's cages and its metadata, and the puzzle is asked for as SudokuPad asks for it: at its own address first and, when that has none, at the two older ones it falls back to, which are on other sites (`sudokupad.svencodes.com` and Google's Firebase storage). Each puzzle that SudokuPad answers is asked about once, whether or not it has a title. A row that could not be named says so (`title not found`), later presses skip it and go on to the rows not tried yet, and it is tried again when you close the list and open it. A puzzle opened by a long link has no short id to ask with. A row named this way stays **Not known**. Nothing is requested unless you press it.
  - **Solved**: SudokuPad showed its solved dialog with the script on, or its "already solved" dialog on a reload, which it shows while its Hide Already Solved setting is on, as it is unless you turn it off.
  - **In progress**: the puzzle has been opened with the script on and no solved dialog was seen.
  - **Not known**: the script has not seen the puzzle open, so the row reads Unknown puzzle, with its short id or its link, until Find missing titles names it. A puzzle you solved before this version is In progress or Not known until one of those dialogs shows again.
  - **Difficulty**: open a puzzle's Logic Masters page with the script on, and the row of a puzzle played from a short SudokuPad link in the setter's text shows that page's difficulty as five stars, as Logic Masters does: red once players have rated it, blue while it is only the setter's estimate. The tooltip says which, as **Logic Masters difficulty 4 of 5** or **Setter's estimate: 4 of 5**. The last page you opened wins, so a later rating replaces an estimate. A row shows no stars for a puzzle whose page was never opened or had neither, or whose Logic Masters link is a long one that carries the whole puzzle or a tinyurl one. On logic-masters.de the script does nothing else, and it requests no page.
- **Removing**: each row has a tick box at its left. With one or more ticked, the search box becomes a bar: how many are selected, **Select all** (the rows the list shows, so a search narrows it), **Remove** and **Cancel**. Shift-click ticks the rows between two; changing tab clears the ticks. Remove acts at once and deletes the script's copy of the puzzle's progress and notes, its record and its picture; the bottom row then says what was removed, with **Undo**, which lasts until the next removal or the dialog closes. SudokuPad's own save and Text Anywhere's notes are never touched. A removed puzzle is not copied again until you make a move on it. Nothing is removed unless you press Remove.
- **Saving to a file and loading it back**: **Save all** and **Load a file**, two text buttons at the right of the search box, are always there, an empty list included. Save all writes every puzzle of every tab, Older included, whatever the search says, to a file named by date, such as `puzzle-history-2026-12-22.json`; with puzzles ticked, **Save 3 to a file** in the bar saves just those. The file holds each puzzle's saved progress and notes, title, setter, link, solved mark and difficulty, and no picture, and saving removes nothing. Load a file adds the file's puzzles to the list, in this script's copies only, never in SudokuPad's own storage; a puzzle you removed comes back. For a puzzle that is in both, the newer saved progress stays, with its notes, a puzzle solved in either stays solved, and a title, setter or difficulty missing from one is filled in from the other. A file too big for the room left loads the puzzles played most recently and stops before the one that would take the script past 40 MB; a dialog says how many loaded, and the rest stay in the file to load once you have removed some puzzles. A file that is not Puzzle History's, is cut short or was saved by a later version changes nothing and says so. A loaded puzzle you open gets the restore bar when SudokuPad's own save is older than the loaded copy. This is how to move puzzles to another computer or browser profile, or to keep older ones out of the 40 MB.
- Each row shows a small picture of its board as you left it, with a green tick on a solved one. The picture is made from the open puzzle, with no request, when its progress has changed; a fog puzzle's picture shows only what the fog has lifted from. A puzzle not opened since this version has none, and one that goes to **Older** loses its picture until you open it again.
- The script keeps watch on its own storage, since past about 64 MB shared by all your userscripts Chrome runs none of them on the page. Past 40 MB the list says so, saves no more pictures and suggests saving older puzzles to a file and then removing them. It never stores more than 50 MB: there it stops copying, says so in a bar and in the list, and deletes nothing.
- The copies live in the script's own Tampermonkey storage, in this browser profile. Removing the script removes them. The dev copy keeps its own.
- SudokuPad's native apps run no userscripts, so their progress is not copied.

### Logic Masters List Tools

- A corner button on every Logic Masters [portal](https://logic-masters.de/Raetselportal/) page opens a random puzzle you have not solved from your default list, and the ▾ beside it opens the menu of your lists. Picking a list there opens a puzzle from it and makes it the default; your observation list is there from the start.
- To add a search of your own, choose **+ Add this search** in the menu on its page. **Manage lists...** renames, reorders and removes lists, and adds one from a pasted permanent link. Opened from the keyboard, the menu takes the focus: ↑ and ↓ move between its items and Escape closes it.
- Beside a search's permanent link, **Random from this search** picks from it without saving it.
- On a puzzle it opened, **Next** picks again and **Ignore** puts the puzzle on the site's Ignore list first.
- On your observation list, a separate **Unobserve all solveds** button takes every solved puzzle off the list, after asking, one request every two seconds.

## License

[MIT](LICENSE)
