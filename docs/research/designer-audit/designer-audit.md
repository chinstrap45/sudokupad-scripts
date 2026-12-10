# Polish audit, designer lens: sudokupad-scripts

> **Status on 2026-12-05.** This is the report of one unattended run of `/polish-audit designer` (caneff/agent-skills#2230) on commit
> dbb0115c, saved as the run wrote it. Its findings are opinions. 1.3, the five Text Anywhere findings (1.5, 1.6, 1.7, 2.1, 2.10) and the
> six Color by Digit findings (1.2, 2.4, 2.5, 2.6, 3.2, 3.3) were reproduced, all but 1.3 on 4b946ef7; the other 13 on 5bcefcb7, where all of them still held except UI Tweaks' Digit pad menu order in 3.6. Nothing is built from this page alone.
>
> | Finding | Ticket |
> | --- | --- |
> | 1.1 Pen Tool Extras shows nothing after install | #1468 (landed), with a message instead of the change proposed here |
> | 1.2 Color by Digit's first coloring counts as moves | #1465 (landed) for a fresh install, #1496 (landed) once coloring is on |
> | 1.3 Opening a script's settings selects digits on the board | #1474 (landed) |
> | 1.4 Settings are buried in Experimental | #1469 (landed), with the group at the bottom (Chris, 2026-12-03) |
> | 1.8 No dialog leads to help | #1471 (landed), with one homepage link in the bottom row (Chris, 2026-12-03) |
> | 1.5 Text Anywhere alone writes in pale pink | #1493 (landed) |
> | 1.6 The second note takes two clicks | #1492 (landed), its click half reversed by #1536 (Chris, 2026-12-05) |
> | 1.7 A right click deletes a note for good | #1500 (landed): a "Note deleted. Undo" bar, which leaves ADR 0004 as it is (Chris, 2026-12-04) |
> | 2.1 A note beside the board is dark gray on black | #1494 (landed) |
> | 2.4 Color by Digit's button has a word, chips and an arrow | none: Chris asked for the word and the chips (#509) |
> | 2.5 One profile of your own, then delete one | #1497 (landed) |
> | 2.6 A switched-off part's button looks switched on | #1499 (landed) |
> | 2.9 Rows jump as their pictures arrive | #1417 (landed), the reserved space only |
> | 2.10 Save is below the edge in a short window | #1495 (landed) |
> | 3.2 The last tick of Cell and Digit stays | none: ruled so in #1214 |
> | 3.3 In Both, a digit is hard to read on its cell | #1498 (landed) |
> | 1.9 The grid labels are the loudest thing on a fresh page | #1519: new installs only, gray on a light page and the page's text color under Dark Page (Chris, 2026-12-05) |
> | 1.10 The pen page button shows the next page | none: Chris ruled no, the panel has no room for it (2026-12-05) |
> | 2.2 Dark Page leaves menus and dialogs white | none: Chris ruled no (2026-12-05) |
> | 2.3 Picking a cell shows nothing on the board | #1515 |
> | 2.7 Two pixel limits, refused far from the box | #1513 for where the refusal shows; the boxes stay (Chris, 2026-12-05) |
> | 2.8 Dark Page's dialog shows its color three times | #1528: six clearly different swatches (Chris, 2026-12-05) |
> | 3.1 The homepage's first pictures are weak | #1516 |
> | 3.4 The label dialog's nine questions, some untrue | #1511 for the untrue swatch and the Dark Page row; Chris ruled no to the three looks (2026-12-05) |
> | 3.5 Zoomed in, the labels slide out of sight | none: Chris ruled no (2026-12-05) |
> | 3.6 UI Tweaks explains options that do nothing here | none: Chris ruled no (2026-12-05) |
> | 3.7 The font buttons are tiny "f+" and "f-" | #1514, still shown on hover only (#239) |
> | 3.8 Settings move one dialog at a time; a bad paste says "not JSON" | #1512 for the message; Chris ruled no to one Copy and Paste for all scripts (2026-12-05) |
> | 3.9 Details-page cards are long paragraphs | #1517 |

29 findings in three rounds (10 in round 1, 10 in round 2, 9 in round 3). Every one is an opinion about something observed in the running product. The commit audited is dbb0115.

**Would I ship it?** Not yet. The panels, the rules fitting and the way notes and lines look are good work. What stops it is the first ten minutes: one script shows nothing after install, one writes in pale pink, one counts its own coloring as your moves, and opening any settings dialog can select digits that your next key then overwrites.

Windows used: 1024x600, 1200x900, 1366x650 and 1920x1080 (the repo states no supported range). Themes: SudokuPad's light look, and the same with Dark Page on. What was looked at, item by item, is in `coverage.md`. Round 1 is the steps and what a user meets soonest; round 2 the dialogs, dark, broken, small and full states; round 3 what those left.

## Round 1: the steps, and what a new user meets first

### 1.1 Pen Tool Extras installs and the page looks exactly as it did before

`pen-tool-extras.user.js`

- **Trying to:** See what I just installed
- **What happened:** With only Pen Tool Extras installed, the fresh page is the same picture as with no script (same file, byte for byte). UI Tweaks and, on a puzzle with no rules, Auto Rules Resizer also show nothing. The homepage asks the user to "Turn the pen tool on in SudokuPad's settings first."
- **What it costs the user:** A first-time user thinks the install failed: the tool the script extends is off in SudokuPad, so nothing it adds can be seen until they find a switch in another product's settings.
- **Change:** Remove the step: on its first run Pen Tool Extras turns SudokuPad's Enable Pen Tool on, once, and then leaves that switch to the user. Delete the "turn it on first" sentence from the homepage. UI Tweaks and Auto Rules Resizer can stay silent: they change what is there.
- **What the change costs:** Small code change. It writes one SudokuPad setting the user did not touch; someone who installs it but wants the pen off must switch it off once.

![See what I just installed](pics/02-fresh-pte.png)

### 1.2 Color by Digit records its own opening coloring as the player's moves

`auto-color-cells.user.js`

- **Trying to:** Open a new puzzle, then take back my first digit
- **What happened:** On an untouched puzzle the opening dialog reads "Resume Puzzle" (with no script, or with Text Anywhere or Adjustable Grid Labels, it reads "Start Puzzle"), progress is saved, and 11 entries are already in the undo history. After typing one 4, the first Undo took the 4 away and the second took the colors off all 30 givens; the button still said "Color by Digit: Cell". The next 4 typed was the only colored cell.
- **What it costs the user:** An unplayed puzzle says Resume instead of Start, and one Undo too many strips every color from the board while the button still reads Cell; later digits are colored and the givens are not, so the board is half colored and the colors mislead.
- **Change:** The first coloring of a puzzle should not be a move. Draw the colors of givens as the script's own layer, as it already does for digit shades, so there is nothing to undo or save; at the least, take the opening batch out of the history and the saved progress.
- **What the change costs:** The layer is a real piece of work, and colors that come from givens would no longer travel in a saved replay. Taking the opening batch out of the history is smaller but reaches into SudokuPad's undo stack.

![Open a new puzzle, then take back my first digit](pics/10-cbd-after.png)

### 1.3 Opening a script's settings clicks the board underneath, and the next digit typed overwrites the solver's digits

`dark-page.user.js`

- **Trying to:** Open UI Tweaks' settings, cancel, and go on solving
- **What happened:** The entry button in SudokuPad's settings sat over a cell that held a 4. Pressing it opened the dialog and selected all three 4s on the board (I had selected r9c1). After Cancel, typing 7 turned all three 4s into 7s. The same selection followed the entries of Dark Page, Auto Rules Resizer and Pen Tool Extras, with 0.3 s and with 2 s between clicks, at 1200x900. It needs a digit under the pointer; over an empty cell nothing was selected. SudokuPad's own Custom Puzzle Font entry, pressed over a cell with a digit, left the selection alone. All seven scripts add their entry through the same shared code.
- **What it costs the user:** A solver who opens a dialog and cancels it has several cells selected without having chosen them; the next key press replaces every one of those digits.
- **Change:** Swallow the rest of the press that opened the dialog: the settings dialog must not close before the click has finished, so the board never sees any part of it. The fix goes in the shared settings-entry code and reaches every script.
- **What the change costs:** Small, in one shared module; every SudokuPad script's version rises.

![Open UI Tweaks' settings, cancel, and go on solving](pics/15-leak-2000.png)

### 1.4 Every script's settings sit at the bottom of SudokuPad's settings, in a closed Experimental group, mixed with SudokuPad's own entries

`dark-page.user.js`

- **Trying to:** Change Dark Page's color with nothing but what I can see
- **What happened:** Gear, scroll past six groups, click the closed "Experimental" header (nothing visible opens: the group unfolds below the fold), scroll again past 15 SudokuPad entries, then find the script between "Enable Hair Gag" and "Test Markup". The entries are plain buttons with nothing to say they come from these scripts. The homepage says where this is only in the last sentence of the footnote at the bottom of the page.
- **What it costs the user:** Dark Page, UI Tweaks and Auto Rules Resizer have no other way in, so a user who wants another color or a bigger digit pad gives up, and one who does find it repeats the hunt every time.
- **Change:** Give the scripts one group of their own, named ChinStrap's scripts, open, and first in the list, with one row each. Then the footnote sentence is not needed. If SudokuPad takes no new group, one entry that opens one dialog with a tab per script does the same.
- **What the change costs:** Medium: where a group goes is SudokuPad's to allow and needs checking. Anyone used to the Experimental group must look once.

![Change Dark Page's color with nothing but what I can see](pics/03-settings-experimental-entries.png)

### 1.5 Installed on its own, Text Anywhere writes in pale pink on white

`text-anywhere.user.js`

- **Trying to:** Type my first note
- **What happened:** On a fresh install with only Text Anywhere, color 2 is selected and is #e87cf1 pink. The note "6+7=13" is thin pink text on a white cell. The details page says "New notes start in a dark gray (color 2)", and the annotated panel picture on the same page shows the pink. With Pen Tool Extras also installed, color 2 is the dark gray.
- **What it costs the user:** The first note a new user types is hard to read (contrast 2.4 to 1, where 4.5 is the usual floor for small text), and the website promised dark gray.
- **Change:** Give Text Anywhere its own nine colors, the same on every install, and start on the dark gray. Copying SudokuPad's pen colors is the cause: those are made for thick lines, not small text.
- **What the change costs:** Small. Notes save a color number, so for a user who never chose colors, existing notes would change color unless the old set is kept for anyone who already has notes.

![Type my first note](pics/06-ta-light-typing.png)

### 1.6 The click that should start the second note only closes the first, and the digits typed next change the color

`text-anywhere.user.js`

- **Trying to:** Type one note, click another spot, type the next
- **What happened:** Typed "12 or 13", clicked another cell and typed "15". No second note: the click only closed the first. The "1" and "5" were taken as color keys and the color moved from 2 to 5, yellow. A second click on the same spot was needed to open a note.
- **What it costs the user:** A solver jotting several cage sums loses every second one, then finds the next note in a color they never chose, which also stays the default.
- **Change:** One click closes the open note and starts the next where it landed, while the Text Anywhere tool is selected. Esc, or a click off the board and its margin, is how you finish with no new note.
- **What the change costs:** Small to medium. A user who clicks away only to finish will now get an empty box; it must vanish without a trace when left empty.

![Type one note, click another spot, type the next](pics/08-ta-second-note-lost.png)

### 1.7 A right click deletes a note at once and nothing brings it back

`text-anywhere.user.js`

- **Trying to:** Get back a note I erased by accident
- **What happened:** Right-clicked the note "NOTE": it vanished with no question. SudokuPad's Undo button did nothing, and neither did Ctrl+Z. A pen line erased the same way came back with one Undo. The trash button does ask, and says "This cannot be undone."
- **What it costs the user:** One slip of the mouse loses a note for good, while the trash button next to it asks first and the pen beside it can be undone.
- **Change:** Show a small "Note deleted. Undo" bar for a few seconds after any delete, with its own Undo, held by Text Anywhere and not in SudokuPad's history. With that, the trash button no longer has to ask either.
- **What the change costs:** Medium: one kept copy of the last deleted notes and one bar. It does not put notes on SudokuPad's undo stack, which is what the ruling protects, but it is close enough to it to be yours to decide.
- **Conflicts with a ruling:** docs/adr/0004-text-anywhere-notes-stay-off-the-undo-stack.md, 2026-11-10

![Get back a note I erased by accident](pics/08-ta-erase-undo.png)

### 1.8 No dialog or panel leads to help; what each dialog offers instead is "Copy error log" and "Clear"

`pen-tool-extras.user.js`

- **Trying to:** Find out what the pen panel's buttons and "Marks to cycle" mean
- **What happened:** The Pen Tool Extras dialog has no link: "v1.32.92 by ChinStrap" is plain text. The panel is five unlabelled icons and sliders. At the foot of each of the seven dialogs are "Copy error log" and "Clear"; with nothing wrong they answer "The error log is empty." and "The error log was already empty."
- **What it costs the user:** A user stuck in the product has to remember which website they installed it from, while two tools for a developer sit in every dialog on every install.
- **Change:** Put a Help link in the title row of every dialog, to that script's page on the website (a section of the homepage where it has none). Show the error-log row only when there is something in the log. The panel can stay wordless once help is one click away.
- **What the change costs:** Small, shared code. A user who is asked for an error log when none exists will not find the button.

![Find out what the pen panel's buttons and "Marks to cycle" mean](pics/05-pte-dialog.png)

### 1.9 On a fresh page the row and column numbers are the loudest thing on the screen

`adjustable-grid-labels.user.js`

- **Trying to:** Open a puzzle with Adjustable Grid Labels just installed
- **What happened:** Bold black numbers almost as big as the givens, on a solid beige band, on all four sides. The givens themselves are lighter in weight. The board shrinks to make room.
- **What it costs the user:** The eye goes to 36 bold numbers before the puzzle, they read as if they were clues, and the board is smaller than it was.
- **Change:** Start with the top and left only, in regular weight, smaller (about 60%) and gray, with no band. The numbers get their weight when a cell is selected, which the highlight already does. Everything louder stays a choice.
- **What the change costs:** Small: defaults only. People who never opened the settings would see the change on update unless it applies to new installs only.

![Open a puzzle with Adjustable Grid Labels just installed](pics/02-fresh-agl.png)

### 1.10 Of two buttons side by side, one shows what is on and the other shows what comes next

`pen-tool-extras.user.js`

- **Trying to:** See which line style I am drawing with
- **What happened:** On the solid page the middle button shows a dashed line; on the dashed page, arrows; on the arrow page, a solid line. The button on its left shows the current snap (center and edge, center, edge). Both change on a click, and their tooltips differ the same way: "Next pen page" and "Center and edge".
- **What it costs the user:** With solid lines on, the button shows a dashed line, so a user reads it as "dashed is on" and presses it to turn dashes off.
- **Change:** Replace the paging button with a three-part switch, solid, dashed and arrow, with the current one lit. One press reaches any style and nothing has to be read as a forecast.
- **What the change costs:** Medium: the panel needs room for three small segments. The habit of clicking through the pages is lost, and the wheel over the button needs a new place.

![See which line style I am drawing with](pics/05-pte-p1.png)

## Round 2: dark, broken, small and full

### 2.1 With Dark Page on, a note beside the board is dark gray on black

`text-anywhere.user.js`

- **Trying to:** Keep a list of cage sums beside the board with everything installed
- **What happened:** "Cages / 12 = 39 48 57 / 15 = 69 78" to the right of the board, in the default color, is #525252 on black: a contrast of 2.7 to 1. The same note on the white page is clear.
- **What it costs the user:** The margin is where the homepage tells people to keep cage sums, and there the two scripts together make them almost invisible.
- **Change:** A note off the board picks its shade from what is behind it: keep the hue and lighten it until it is readable on a dark page. The user chooses a color, not a color for each background.
- **What the change costs:** Medium. The note looks different on and off the board, and black needs a rule of its own (white).

![Keep a list of cage sums beside the board with everything installed](pics/24-dark-full.png)

### 2.2 Dark Page stops at the menus and dialogs: they open as bright white sheets on a black page

`dark-page.user.js`

- **Trying to:** Use the menus and settings with the page dark
- **What happened:** Color by Digit's menu, Adjustable Grid Labels' menu, all seven dialogs and SudokuPad's own dialogs stay pure white with a pale gray border. Only the dimmed page behind them is darker.
- **What it costs the user:** People install a dark page for their eyes at night, and every menu press flashes white.
- **Change:** Darken the scripts' own two menus and seven dialogs first, from one set of shared colors, then SudokuPad's dialogs. Color samples inside them keep a white cell behind them, since they stand for the board.
- **What the change costs:** Medium to large: shared dialog styles, two menus, and SudokuPad's dialogs to keep up with. The README lists only the controls, the tool panels and the dimmed background, so this widens what Dark Page promises.

![Use the menus and settings with the page dark](pics/26-dark-aglmenu.png)

### 2.3 The instruction for picking a cell is purple text-bar on SudokuPad's purple bar, far from the board

`adjustable-grid-labels.user.js`

- **Trying to:** Tell it which cell is row 1, column 1
- **What happened:** "Click the cell that is row 1, column 1. Esc or a click elsewhere cancels." appears in a purple box laid on the purple header, where nothing separates it from SudokuPad's own bar. The board looks as before. In Pick range the only change between the first and the second click is one word in that line, "first" to "last"; the first cell gets no mark.
- **What it costs the user:** After pressing Pick the menu closes and nothing on the board changes, so the user thinks nothing happened; the second of Pick range's two clicks is the easiest to miss.
- **Change:** Show the choice on the board: the cell under the pointer fills, the numbers renumber live as you move, and Pick range shades the rectangle from the first cell. Then one short line touching the board, in a light color, is enough.
- **What the change costs:** Medium: a pointer preview while picking.

![Tell it which cell is row 1, column 1](pics/35-agl-pick.png)

### 2.4 The button carries a word, three colored chips with digits, and an arrow, and none of them can be read at normal size

`auto-color-cells.user.js`

- **Trying to:** Work out what the new button does
- **What happened:** At 1200x900 the button is 66 px: the word CELL, chips 1 5 9, and an arrow box of 14 px. With all scripts and long rules on a small laptop it is 33 px and the arrow is about 7 px. Every other button in the row is one symbol. With all scripts installed it is also pushed alone onto a second row.
- **What it costs the user:** A user meets a tiny picture of a board and has to guess both that it is a switch and that the speck in its corner is a menu.
- **Change:** One symbol, lit when on like the Grid Labels button beside it: a cell split into two colors. The word and the chips go; the board already shows the colors, and the menu names the profile. Make the whole lower right corner the arrow's target.
- **What the change costs:** Small to medium. The active profile is no longer visible while coloring is off.

![Work out what the new button does](pics/26-light-zoom125.png)

### 2.5 You can add one profile of your own, then you are told to delete one

`auto-color-cells.user.js`

- **Trying to:** Make two profiles of my own
- **What happened:** The list opens at "5 of 6". After one New profile (a copy of the current one) the button grays out and the dialog says "6 profiles is the most. Delete one to add another."
- **What it costs the user:** Making groups is what the script is for, and on the second try it refuses, although five of the six were never the user's.
- **Change:** Drop the limit and let the list scroll. If the menu must stay short, show the first six there. The counter and the message go with the limit.
- **What the change costs:** Small to medium: the list and the menu must scroll. The saved form does not need to change for more entries, but a copy pasted into an older version may be refused.

![Make two profiles of my own](pics/29-cbd-new.png)

### 2.6 When a part is switched off because SudokuPad changed, its button still looks switched on

`auto-color-cells.user.js`

- **Trying to:** Keep solving after a SudokuPad update broke a script
- **What happened:** With the function that coloring needs missing, the bar reads "Color by Digit: cell coloring is off because SudokuPad changed. Report ×". The button below still shows CELL with its three colored chips and the board is uncolored.
- **What it costs the user:** The user presses a button that reads CELL and nothing is colored; the one thing offered is to write a bug report, when updating the script is what will fix it.
- **Change:** Gray out the button of a part that is off, with the reason in its tooltip. In the bar, make "Check for an update" the first action and Report the second.
- **What the change costs:** Small to medium. The update link is the script's install address, which Tampermonkey opens; a script that is already the newest will offer itself again.

![Keep solving after a SudokuPad update broke a script](pics/25-light-notice.png)

### 2.7 Two pixel limits for the automatic size are the whole settings dialog, and a refused value is explained in the opposite corner

`auto-rules-resizer.user.js`

- **Trying to:** Make the rules pane a bit smaller on every puzzle
- **What happened:** "Max auto width [no limit] px", "Max auto height [no limit] px", then "Empty means no limit; the least is 240 px wide or 112 px high. The limits cap only the automatic fit; a corner drag can go past them." Entering 50 gave "Not saved: Max auto width must be a whole number of pixels, 240 or more" at the top right, in three lines.
- **What it costs the user:** Nobody knows how many pixels wide they want their rules. Whoever tries a number gets a small red line in the title row, away from the box, which is not marked.
- **Change:** Remove both boxes. The user already shows the size they want by dragging a corner; offer "Use this size for every puzzle" for the size on screen. With no number to type there is nothing to refuse or explain.
- **What the change costs:** Medium. Saved limits need a home (turn them into the every-puzzle size once), and a cap is not quite the same as a fixed size.

![Make the rules pane a bit smaller on every puzzle](pics/23-light-limit.png)

### 2.8 Dark Page's dialog shows the one color three times

`dark-page.user.js`

- **Trying to:** Pick another page color
- **What happened:** A color bar, under it a larger block of the same color with a white square in it, and behind the dialog the whole page in that color.
- **What it costs the user:** The dialog looks unfinished and the real control, a thin bar with the browser's own gray border, is the least inviting of the three.
- **Change:** Keep one: a row of six good dark colors to click, plus a Custom swatch, with the page itself as the preview. Remove the block with the white square.
- **What the change costs:** Small.

![Pick another page color](pics/13-dp-blue.png)

### 2.9 Every row jumps as its picture arrives, and one busy answer leaves the rest saying Loading

`logic-masters-puzzle-preview.user.js`

- **Trying to:** Scan a list of puzzles on the portal (synthetic page)
- **What happened:** Each row starts with a tiny italic "Loading..." and is about 34 px high; when its picture lands the row becomes about 98 px and everything below moves. After puzzle 3 answered "Busy, try later", puzzles 4 to 12 still said "Loading..." 12 seconds later.
- **What it costs the user:** The link a reader is about to click moves down the page under the pointer, and a pause of half a minute looks like a hang.
- **Change:** Reserve the picture's box from the start, in pale gray, and draw into it, so nothing moves and the word Loading is not needed. While the script waits out a busy site, say so once at the top of the list: "The site is busy; pictures continue in 30 s".
- **What the change costs:** Small. The list is taller from the first moment, also for rows that never get a picture.

![Scan a list of puzzles on the portal (synthetic page)](pics/28-lm-some.png)

### 2.10 In a short window Text Anywhere's dialog fills the screen and its Save button is below the edge

`text-anywhere.user.js`

- **Trying to:** Change the font on a small laptop
- **What happened:** At 1024x600 the dialog runs from the top edge to the bottom and ends in "Box border"; Save, Cancel and Restore defaults are out of sight, and the picture shows nothing that says it scrolls. At 1366x650 Save sits on the bottom edge (it ends at 639 of 650). The other six dialogs fit at that size.
- **What it costs the user:** At 1024x600 the user changes a setting, sees no way to keep it and closes the dialog, which throws the change away.
- **Change:** Keep the button row in view while the rest scrolls. Better, make the dialog shorter: Size and Opacity are in the panel already, so the two rows and their two "Slider in panel" boxes can go.
- **What the change costs:** Small for the button row. Removing the rows takes away the choice to hide the sliders.

![Change the font on a small laptop](pics/20-light-1024-tadialog.png)

## Round 3: what was left

### 3.1 The homepage pictures show an empty grid, a slide called "Start" and screenshots too small to read

`site/index.html`

- **Trying to:** Decide which scripts I want
- **What happened:** Pen Tool Extras opens on a blank corner of a grid beside a panel. Color by Digit's first slide is captioned "Start" and fills about half its frame. Text Anywhere's note floats in a frame that is mostly empty. Dark Page and UI Tweaks are whole windows shrunk until nothing in them can be read. The good pictures are on slides 2 to 12.
- **What it costs the user:** A visitor decides from the first picture, and the first picture of the first script has nothing on it.
- **Change:** Lead every script with its result at full frame: a board with colored, dashed and arrow lines; a board colored odd and even; Dark Page before and after, split down the middle. Keep the step-by-step slides on the details page.
- **What the change costs:** Medium: seven new pictures and their scripts. No code.

![Decide which scripts I want](pics/01-home-full.png)

### 3.2 Unticking the last of Cell and Digit does nothing and says nothing

`auto-color-cells.user.js`

- **Trying to:** Turn cell coloring off from the menu
- **What happened:** Clicked the ticked Cell box with Digit unticked: it stayed ticked, with no change and no message. After ticking Digit, Cell could be unticked.
- **What it costs the user:** It looks like a broken checkbox to a user who expects "neither" to mean off.
- **Change:** Replace the two boxes by one three-way choice, Cells, Digits or Both, which cannot be empty. On and off stays with the button.
- **What the change costs:** Small; the saved setting already has these states.

![Turn cell coloring off from the menu](pics/34-cbd-untick-cell.png)

### 3.3 In Both, a digit is drawn in a shade of its own cell's color

`auto-color-cells.user.js`

- **Trying to:** Color cells and digits together
- **What happened:** An entered 4 is brown on orange and an entered 6 is gray-blue on pale blue, each about 3 to 1. The givens beside them stay black.
- **What it costs the user:** The solver's own digits become the hardest thing on the board to read: the opposite of what coloring is for.
- **Change:** When a cell is colored, draw its digit in the normal ink. Color the digit only where the cell is not colored. Then Both means "cells where possible, otherwise the marks", and nothing is said twice.
- **What the change costs:** Small. Someone who uses different profiles for cells and digits loses the double coding, so keep the shade when the two profiles differ.

![Color cells and digits together](pics/34-cbd-tick-digit.png)

### 3.4 The label dialog asks nine questions about how the numbers look, and some of its answers are not true

`adjustable-grid-labels.user.js`

- **Trying to:** Make the labels quieter
- **What happened:** Rows for font size, color, bold, "Frame under Dark Page" (Dark Page was not installed), band color, highlight on or off, highlight color, name in the corner, letters, and three grayed "Default color" buttons. The Highlight color swatch is almost black and is labelled "band tint". Size and color are also in the button's menu.
- **What it costs the user:** The user is asked about another script they may not have, and is shown a near-black highlight color when the real highlight is a light gray.
- **Change:** Offer three looks to click, each drawn as a small sample: Quiet, Banded and Match page, with Size and Color beside them. Drop band color, highlight color, bold and the Dark Page frame as separate questions. If highlight color stays, its swatch shows the color that is drawn.
- **What the change costs:** Medium. People who tuned the single colors need their values carried as a fourth look, Custom.

![Make the labels quieter](pics/35-agl-dialog.png)

### 3.5 Zoom into a large puzzle and the labels slide out of sight

`adjustable-grid-labels.user.js`

- **Trying to:** Read a column number on a 16 by 16 grid, zoomed in with SudokuPad's Test Large Puzzle UI
- **What happened:** After zooming in on the middle of the board, no column number is on the screen at all, and the row numbers on the right run under the control buttons.
- **What it costs the user:** A large grid is where you need to be told which column you are in, and that is when the numbers are gone.
- **Change:** Pin the numbers to the edges of the view while zoomed, as a spreadsheet pins its headers, and show only the top and the left then.
- **What the change costs:** Medium to large: the labels must follow SudokuPad's zoom and pan, and only that experimental setting has a zoom.

![Read a column number on a 16 by 16 grid, zoomed in with SudokuPad's Test Large Puzzle UI](pics/27-light-16zoom.png)

### 3.6 UI Tweaks explains at length options that will do nothing for the person reading

`ui-tweaks.user.js`

- **Trying to:** See what UI Tweaks offers
- **What happened:** Right-drag acts only with SudokuPad's Test Large Puzzle UI on. Tab acts only with the letter tool on. Wrap buttons "has no effect with Color by Digit installed". Digit pad size has its menu to the left of its name, the other way round from the rest, and three lines about how SudokuPad fits the column.
- **What it costs the user:** Six options carry about 130 words of small gray text, so the useful one, a bigger digit pad, is last and looks like a footnote.
- **Change:** Show an option only when what it depends on is on. Make Tab and Right-drag plain behavior and drop both as settings. Wrap whenever the row is too long and drop that setting too. What is left is three short rows: digit pad size first, then Hide Select and Mouse wheel, with no paragraphs.
- **What the change costs:** Small to medium. Anyone who switched Tab or Right-drag off loses that choice.

![See what UI Tweaks offers](pics/13-uit-dialog.png)

### 3.7 The rules pane's font buttons are 24 by 16 px, say "f+" and "f-", and exist only under the pointer

`auto-rules-resizer.user.js`

- **Trying to:** Make the rules text bigger
- **What happened:** With the pointer away there is nothing. With it over the pane, two gray tabs at 11 px, "f+" and "f-", sit across the top edge, and two pale turquoise corners blend into the green. On short rules the text is already near its limit, so the first press of f+ moved it from 26 to 26.4 px and later presses did nothing, with no sign that this is the end.
- **What it costs the user:** Nothing on the page says the rules can be resized, and the two controls that do it are the smallest on the screen.
- **Change:** Use the form everyone knows, a small A and a large A, at least 24 px high, faintly visible at all times in the pane's top right corner. Gray out the one that has reached its end. Give the corners a visible grip.
- **What the change costs:** Small. A little more ink on the pane for people who never resize.

![Make the rules text bigger](pics/13-arr-hover-crop.png)

### 3.8 Moving to another browser means copying seven dialogs one at a time, and a mistake is answered with "not JSON"

`pen-tool-extras.user.js`

- **Trying to:** Bring my settings to my laptop
- **What happened:** Copy and Paste are two unlabelled icons in each script's own dialog, and each takes only that script's settings. Pasting ordinary text, or a copy cut off half way, gives "Could not paste: the clipboard text is not JSON".
- **What it costs the user:** A user setting up a second computer does the same hunt and paste up to seven times and is told about a file format when one goes wrong.
- **Change:** One Copy and one Paste for all the installed scripts, in the group proposed in round 1. Pasting says what it brought: "Settings for 5 scripts applied." A bad paste says "That is not a copy of these settings. Copy them again in the other browser."
- **What the change costs:** Medium: the scripts do not know of each other today, so a shared format and a place to gather it are needed. Old single copies should still paste.

![Bring my settings to my laptop](pics/23-light-paste-junk.png)

### 3.9 The details pages answer "how do I use it" with paragraphs in a narrow column

`site/adjustable-grid-labels.html`

- **Trying to:** Find out what the shading in the labels means
- **What happened:** Under "What it adds", the "Selected rows and columns" card is a column of more than 20 lines beside two empty places, and "How they look" lists every setting by name. Text Anywhere's "Colors, size and opacity" card is the same. Short cards beside them stand mostly empty.
- **What it costs the user:** Someone who came for help with one button has to read a card of 130 words in a narrow column to find it.
- **Change:** One sentence a card and a small picture where a sentence is not enough. What is longer belongs in the full reference, which the page links already. Several of these paragraphs go away with the settings they describe.
- **What the change costs:** Small: text, and a few pictures.

![Find out what the shading in the labels means](pics/01-site-adjustable-grid-labels.png)

## Why it stopped

Three rounds are done, the cap. Round 3 still found new things, so this is not the end of what there is to find.

## Not covered

- **The install step itself.** Tampermonkey's install page needs the extension and the raw GitHub address; this run opened neither. The homepage text about it was read.
- **Penpa+ Redirect**, listed on the homepage, lives in another repo.
- **The real logic-masters.de**: ruled off limits to checks, so Logic Masters Puzzle Preview was seen on a synthetic page only, and once, in its one look.
- **Rules long enough to scroll**: the longest rules tried (six paragraphs) fitted at every size, so the scrolled pane was not seen.
- **The Letter tool**: its key was seen on the number pad (20-*-tools), the pad in letter mode was not.
- **Mouse wheel changes mode, Restore defaults and Reset puzzle size**: read, not used (Restore defaults was pressed in Color by Digit only).
- **`site/dev.html`** and Logic Masters List Tools: unlisted, not for a new user.
- **Phones, tablets, SudokuPad's own dark mode**: ruled out of scope.
- **Open issues**: the brief's step after the last round was skipped, as this run was told to open no GitHub page. So no finding was dropped because an issue covers it, and every `adjacent_issue` is null.
