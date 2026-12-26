# Test review: Auto Color Cells

The fourth script of the review in #2014, done on 2026-12-25 at `6b06dc13`. A second reader checked the list and took 2 of its 39
entries off; Chris approved deleting the other 37 (#2130), which is done, with the new tests (§ The deletion).

## Result

- 154 bugs planted. 82 are caught by the unit tests, 58 by the live tests, 13 by nothing. One more (P65) turned nothing red
  because it has no effect a player can see.
- Each of the 13 misses now has a test: 8 new live ones cover 11 of them, and 2 live tests made longer cover the other 2. A ninth
  new test covers S8 more closely.
- Two real bugs found, not fixed: a Save in one tab wipes the profiles another tab saved while the dialog was open (#2101), and
  Undo, Redo, Undo saves Off (#2128).
- Redundant, and deleted: 14 unit tests (74 lines, well under 1 second), 8 live tests or groups (80 lines) and 15 more rows of
  four live tables. The live ones took about 21 seconds of the 180 seconds of test time, and opened 12 pages whose opening is not
  in those numbers.
- With the first list's 39 entries out of a scratch copy, at `6b06dc13`, 153 of the bugs and the 43 breaks used as proof were
  planted again. Each turned a remaining test red. The second reader then found 2 bugs that got through; their 2 entries stay.
- Four files run at once. In a clean run the script's 19 live files took 68 seconds before; with the new tests 81 seconds, and 62
  seconds with the listed ones out. These are single runs on a shared machine.

## The deletion

Done on 2026-12-25 on `dev` at `706312fc`, merged in. No listed test had changed there; #2029 had changed what the script does at
load and at an Undo or Redo.

- The commit takes out 318 lines and adds 101, most of them re-indented (`test/`: 92 out, 1 in; `live/`: 226 out, 100 in). The
  commit of new tests before it added 185 and took out 6.
- The script's live folder went from 358 tests to 321, and from 121 seconds to 95 (226 to 189 seconds of test time). Both runs are
  on the merged code, one after the other, at three files at once.
- The two bugs of the second reader and the 13 missed ones were planted again on the new commit. Each turned its own test red.
- Every bug and break was planted again on the merged code, except 23 breaks whose code and covering test were the same as when
  they were red before: R7, R10, R11, R11b, R12, R12b, R16, U2, U3, U5, U6, U7, U9, U10, U10b, U10c, U11, U12, U12b, U13, U13b,
  U14 and U14b. All but P93 turned a remaining test red.
- P93 (a Redo leaves the button Off) got past the two tests that caught it before, opening:53 and opening:83. Since #2029 the
  script reads the button off the board after an ordinary Redo. The bug still shows when a Save cleared the profile's groups while
  the button read Off: the givens are colored and the button reads Off. A new test in opening covers that and is red with P93.

## A second real bug: Undo, Redo, Undo saves Off

Filed as #2128, not fixed. Open an unplayed puzzle with coloring on, type a digit, Undo twice, Redo once and Undo once: the saved
setting is now Off, so the next puzzle opens with coloring off. The step that P93 takes out is the cause, so a fix that only
removes it turns the new P93 test red.

## A real bug: a Save wipes another tab's profiles

Seen in a scratch run with two tabs of one browser:

- Tab B has the settings dialog open. Tab A adds a profile "Mine" and saves. Tab B then renames another profile and saves: "Mine"
  is gone, with no word about it.
- The same happens when tab B only pastes one of the preload marks (`ColorByDigit_addedPreloads`): it writes back every profile as
  they were when its dialog opened.

The cause is in `src/auto-color-cells/editor.js`: the dialog reads the saved profiles once, when it opens (`let savedState =
loadState()`), and `save` and the paste write that whole list back. The menu and the button read the saved data afresh and are
right; the two new tests keep that so. #2032 is the same fault in three other scripts and does not name this one; #2101 does. No
test was written for the wrong result, since it would be red now.

## How it was done

The list of bugs was written from the help page, `docs/auto-color-cells.md`, the README, the closed bug issues and the code before
any test was opened. Each bug was planted alone in a scratch copy of `src/`, the script was built, and the unit tests ran (774
tests). When they stayed green, the live files most likely to catch it ran, up to the first red. What was still uncaught ran
against all 19 live files of the script, several bugs in one build, and a red one was taken apart. What was left ran against 20
live files outside the script's folder.

Ids: P is a promise on a help page, B a past bug by its issue number (B1 to B8 are bugs read off the code's comments), S a way of
losing or spoiling saved work.

Every red was read. Three unit reds were for another reason and are not counted: S8 and S9 (a test of a refused write, and one
that compares the very object saved) and P64 (a test of a throwing listener). In the outside files the Megapack's version test
went red for every plant, since the plant raises the script's version and the Megapack was not rebuilt; that is no catch either.

All live runs used the recording of SudokuPad 0.621.1 in headless Chromium.

## The bugs planted

"Red" is how many tests failed in the run that caught it, which is often one file and not all of them. The last column names a
remaining test that fails for the bug with the listed tests out. A name in front of a colon is the test file: `main` is
`auto-color-cells.live.mjs`, `unit` is `test/auto-color-cells.test.js`, and `../` is a file outside the script's own.

| Id | What the player sees | Caught by | Red | First red test | Still caught by |
|---|---|---|---|---|---|
| P1 | an empty cell whose center marks share a group takes no color | unit | 5 | unit: an empty cell whose centre marks all sit in one group gets that gro... | unit: an empty cell whose centre marks all sit in one group gets that gro... |
| P2 | a typed digit takes no color | unit | 4 | unit: cell coloring: digits, centre marks and clears of them are edits; c... | unit: cell coloring: digits, centre marks and clears of them are edits; c... |
| P3 | a typed center mark changes no color | unit | 1 | unit: cell coloring: digits, centre marks and clears of them are edits; c... | unit: cell coloring: digits, centre marks and clears of them are edits; c... |
| P4 | a deleted digit leaves its color | unit | 1 | unit: cell coloring: digits, centre marks and clears of them are edits; c... | unit: cell coloring: digits, centre marks and clears of them are edits; c... |
| P5 | a group color taken off by hand comes back at the next digit anywhere | live | 2 | mode: a cell that is not pure loses its color when its digit goes | mode: a cell that is not pure loses its color when its digit goes |
| P6 | a color in no group is taken off when the digit changes | unit | 7 | unit: planSwitch takes the old profile's colors off every cell and gives ... | unit: planSwitch takes the old profile's colors off every cell and gives ... |
| P7 | a digit and its color are two Undos | unit | 1 | unit: cell coloring: a digit entry is one group with its color change ins... | unit: cell coloring: a digit entry is one group with its color change ins... |
| P8 | turning on colors only the givens, not the entered digits and center marks | unit | 4 | unit: a fogged given is among the cells to recolor, so a color put on it ... | unit: a fogged given is among the cells to recolor, so a color put on it ... |
| P9 | turning on takes a color painted by hand off an empty cell | unit | 1 | unit: a fogged given is among the cells to recolor, so a color put on it ... | unit: a fogged given is among the cells to recolor, so a color put on it ... |
| P10 | turning off leaves the colors | unit | 1 | unit: mode: leaving cell coloring keeps a hand color in no group on a cel... | unit: mode: leaving cell coloring keeps a hand color in no group on a cel... |
| P11 | turning off leaves a group color on a cell with no digit | unit | 1 | unit: mode: planClear takes every listed group color off every cell, digi... | unit: mode: planClear takes every listed group color off every cell, digi... |
| P12 | one press of the button is several Undos | unit | 2 | unit: press: turning on colors the cells in one undo step | unit: press: turning on colors the cells in one undo step |
| P13 | a profile picked in the menu recolors nothing | unit | 1 | unit: a profile pick while on recolors the cells: a 6 goes from Odd/Even'... | unit: a profile pick while on recolors the cells: a 6 goes from Odd/Even'... |
| P14 | a profile picked in the menu is not saved | unit | 3 | unit: fresh install: a profile pick saves the mode with the profiles, so ... | unit: fresh install: a profile pick saves the mode with the profiles, so ... |
| P15 | a picked profile leaves the old one's colors | unit | 2 | unit: planSwitch takes the old profile's colors off every cell and gives ... | unit: planSwitch takes the old profile's colors off every cell and gives ... |
| P16 | the button keeps the old profile's chips after a pick | live | 4 | profiles: a pick while on removes the old colors and colors every pure cell b... | profiles: a pick while on removes the old colors and colors every pure cell b... |
| P17 | Each digit draws nine chips on the button | unit | 2 | unit: the button, renderProfiles and renderMenu all show a profile of six... | unit: the button, renderProfiles and renderMenu all show a profile of six... |
| P18 | the chip of 1 to 4 shows 4, not 1 | unit | 2 | unit: renderChips labels each cell with its group's shown digit: the lowe... | unit: renderChips labels each cell with its group's shown digit: the lowe... |
| P19 | the button's chips keep their colors while coloring is off | unit | 3 | unit: renderChips draws each mode the way it colors the board: On fills w... | unit: renderChips draws each mode the way it colors the board: On fills w... |
| P20 | a profile with no groups shows no chips at all | unit | 2 | unit: renderChips draws three blank dashed cells for a profile with no gr... | unit: renderChips draws three blank dashed cells for a profile with no gr... |
| P21 | the menu stays open after a pick | live | 17 | profiles: a fresh install has nothing saved, and a pick saves the profiles | profiles: a fresh install has nothing saved, and a pick saves the profiles |
| P22 | Edit profiles… opens nothing | live | 2 | profiles: Edit profiles… opens the dialog | profiles: Edit profiles… opens the dialog |
| P23 | in a short window the profile rows push Edit profiles… out of the menu | unit | 1 | unit: renderMenu keeps Edit profiles outside the area its profile rows sc... | unit: renderMenu keeps Edit profiles outside the area its profile rows sc... |
| P24 | the profile in the menu is picked but the menu marks the old one | unit | 2 | unit: the menu lists only profiles: one row each that picks it, the activ... | unit: the menu lists only profiles: one row each that picks it, the activ... |
| P25 | a renamed profile keeps its old name | unit | 1 | unit: reduceDraft rename: the typed name renames the selected profile, an... | unit: reduceDraft rename: the typed name renames the selected profile, an... |
| P26 | an emptied name box leaves the first letter as the name | unit | 1 | unit: reduceDraft rename: the typed name renames the selected profile, an... | unit: reduceDraft rename: the typed name renames the selected profile, an... |
| P27 | + New profile leaves the old row selected | unit | 1 | unit: reduceDraft new-profile: the selected profile is copied to the end ... | unit: reduceDraft new-profile: the selected profile is copied to the end ... |
| P28 | × deletes the selected profile, not the one clicked | unit | 1 | unit: reduceDraft delete: the row goes and the selection stays on the sam... | unit: reduceDraft delete: the row goes and the selection stays on the sam... |
| P29 | deleting a profile above the one in use changes the one in use | unit | 1 | unit: deleteProfile removes a profile, keeps the same one active, and ref... | unit: deleteProfile removes a profile, keeps the same one active, and ref... |
| P30 | moving a profile changes the one in use | unit | 1 | unit: moveProfile reorders and the active profile follows its own move | unit: moveProfile reorders and the active profile follows its own move |
| P31 | a row dragged down lands one place too far | unit | 1 | unit: dropIndex gives the position the dragged row lands in, counting the... | unit: dropIndex gives the position the dragged row lands in, counting the... |
| P32 | a drag held at the edge of the list does not scroll it | live | 7 | many-profiles: a drag held below the list scrolls it, and drops the first row in t... | many-profiles: a drag held below the list scrolls it, and drops the first row in t... |
| P33 | a moved row is not scrolled into view | live | 1 | many-profiles: Move up scrolls the selected row back into view | many-profiles: Move up scrolls the selected row back into view |
| P34 | Move up and Move down do nothing | live | 1 | profiles: Move down and Move up move the selected profile one place, from the... | profiles: Move down and Move up move the selected profile one place, from the... |
| P35 | a drag over the digit keys paints only the first | live | 2 | main: a drag over digits paints each, and one that starts on a digit alre... | main: a drag over digits paints each, and one that starts on a digit alre... |
| P36 | a drag started on a digit in the brush color toggles each digit instead of clearing them all | unit | 2 | unit: reduceDraft paint: the stroke's first digit decides paint or clear,... | unit: reduceDraft paint: the stroke's first digit decides paint or clear,... |
| P37 | a click on a digit already in the brush color does not clear it | unit | 5 | unit: a click in the brush color clears the digit | unit: a click in the brush color clears the digit |
| P38 | a digit painted into one group stays in its old one too | unit | 6 | unit: painting a digit moves it out of its group and into the brush color... | unit: painting a digit moves it out of its group and into the brush color... |
| P39 | the brush starts as the page's first color, not the lowest group's | unit | 6 | unit: startingBrush is the lowest group's color, else the first visible c... | unit: startingBrush is the lowest group's color, else the first visible c... |
| P40 | Clear all clears nothing | unit | 1 | unit: reduceDraft brush, page and clear: a swatch sets the brush, the pag... | unit: reduceDraft brush, page and clear: a swatch sets the brush, the pag... |
| P41 | the arrow keys do not move in the swatches and digit keys | unit | 2 | unit: PAGE_COLUMNS is the column count of the lib's swatch grid, and the ... | unit: PAGE_COLUMNS is the column count of the lib's swatch grid, and the ... |
| P42 | typing a digit in the dialog paints nothing | live | 2 | polish: C11: typing a digit with the focus on the digit grid paints that di... | polish: C11: typing a digit with the focus on the digit grid paints that di... |
| P43 | a held digit key flickers the paint on and off | live | 1 | polish: C11: a held digit key paints once, not on every repeat | polish: C11: a held digit key paints once, not on every repeat |
| P44 | Save recolors nothing on the board | live | 2 | main: a color and a digit painted are saved with the emptied group gone, ... | main: a color and a digit painted are saved with the emptied group gone, ... |
| P45 | a profile chosen in the pulldown is saved at once, so Cancel keeps it | live | 1 | sync: Cancel drops the pulldown's pick | sync: Cancel drops the pulldown's pick |
| P46 | Restore defaults replaces the player's own profiles without asking | live | 1 | profiles: Restore defaults asks first, inside the dialog: keeping changes not... | profiles: Restore defaults asks first, inside the dialog: keeping changes not... |
| P47 | Restore defaults keeps the profile picked in the pulldown | unit | 1 | unit: reduceDraft restore: the draft holds the preloaded profiles and the... | unit: reduceDraft restore: the draft holds the preloaded profiles and the... |
| P48 | Keep my profiles restores the defaults | live | 1 | profiles: Restore defaults asks first, inside the dialog: keeping changes not... | profiles: Restore defaults asks first, inside the dialog: keeping changes not... |
| P49 | clicking a row in the list changes the profile in use | unit | 1 | unit: reduceDraft select: the row's profile is selected, its name kept, a... | unit: reduceDraft select: the row's profile is selected, its name kept, a... |
| P50 | the Profile pulldown changes nothing | unit | 1 | unit: reduceDraft choose: the Profile pulldown sets the active profile, a... | unit: reduceDraft choose: the Profile pulldown sets the active profile, a... |
| P51 | the in use tag sits on the selected row | unit | 1 | unit: renderProfiles tags the profile that colors the grid in use, apart ... | unit: renderProfiles tags the profile that colors the grid in use, apart ... |
| P52 | a paste turns coloring on or off | unit | 3 | ../lib/settings-table: in each script with a settings dialog, every key its settings copy ... | ../lib/settings-table: in each script with a settings dialog, every key its settings copy ... |
| P53 | Copy settings leaves the profiles out | unit | 1 | unit: copiedSettings: the profiles and the mode in force, groups saved be... | unit: copiedSettings: the profiles and the mode in force, groups saved be... |
| P54 | Copy settings leaves the on or off out | unit | 2 | ../lib/settings-table: in each script with a settings dialog, every key its settings copy ... | ../lib/settings-table: in each script with a settings dialog, every key its settings copy ... |
| P55 | + New profile stays enabled at twenty, with no word why | unit | 1 | unit: renderProfiles disables delete on the last profile and + New profil... | unit: renderProfiles disables delete on the last profile and + New profil... |
| P56 | a new profile goes past twenty | unit | 2 | unit: copyProfile does nothing at twenty profiles or for an index outside... | unit: copyProfile does nothing at twenty profiles or for an index outside... |
| P57 | the color page pulldown changes nothing | unit | 1 | unit: reduceDraft brush, page and clear: a swatch sets the brush, the pag... | unit: reduceDraft brush, page and clear: a swatch sets the brush, the pag... |
| P58 | the dialog opens on page 1, not on the brush's page | unit | 4 | unit: initialPage opens on the page that holds the key | unit: initialPage opens on the page that holds the key |
| P59 | a right press on a digit key paints it | **nothing** | 0 |  | main: a swatch click sets the brush, a digit click paints it moving it ou... |
| P60 | a paint drag let go outside the window goes on painting | **nothing** | 0 |  | main: a drag let go outside the window has stopped painting when the poin... |
| P61 | the last profile can be deleted | unit | 3 | unit: deleteProfile removes a profile, keeps the same one active, and ref... | unit: deleteProfile removes a profile, keeps the same one active, and ref... |
| P62 | a second Enter on × deletes the next profile too | live | 1 | polish: C13: a keyboard Delete with profiles left leaves the focus on the s... | polish: C13: a keyboard Delete with profiles left leaves the focus on the s... |
| P63 | the list jumps to its top at every edit | live | 1 | many-profiles: an edit of the groups leaves the list where it was scrolled | many-profiles: an edit of the groups leaves the list where it was scrolled |
| P64 | Escape in a drag of a row still moves it | live | 1 | many-profiles: a cancelled drag shows the row back in its place | many-profiles: a cancelled drag shows the row back in its place |
| P65 | Enter in the name box is not kept to the box | nothing, no effect | 0 |  | not planted again |
| P66 | the tooltip says On while coloring is off | unit | 8 | unit: mode: the word is on or off, and the button says On or Off | unit: mode: the word is on or off, and the button says On or Off |
| P67 | a press on the grayed button changes the saved on or off | live | 1 | off-button: a press changes nothing | off-button: a press changes nothing |
| P68 | the switch on the button does not move | live | 4 | mode: is on while coloring is on and off while it is off, with no state w... | mode: is on while coloring is on and off while it is off, with no state w... |
| P69 | the grayed button does not say why | live | 4 | off-button: is grayed and says why in its tooltip and accessible name, in the b... | off-button: is grayed and says why in its tooltip and accessible name, in the b... |
| P70 | the menu offers Edit profiles… with the settings dialog off | live | 1 | guard: the script's other features still work | guard: the script's other features still work |
| P71 | an open menu does not follow an Undo that moved the profile | **nothing** | 0 |  | undo: the open menu marks the profile an Undo put back |
| P72 | the menu fades with reduced motion asked for | live | 1 | motion: a pick closes the menu at once: no fade, no blink, no transition | motion: a pick closes the menu at once: no fade, no blink, no transition |
| P73 | a click on the arrow while the menu fades is lost | live | 1 | motion: while it fades, a click on the arrow box opens the list again | motion: while it fades, a click on the arrow box opens the list again |
| P74 | the button does not wrap onto a second row | live | 4 | rows: the row wraps five a row, with every control inside the viewport | rows: the row wraps five a row, with every control inside the viewport |
| P75 | a dark brush color makes its digit unreadable on the chip | unit | 3 | unit: renderChips draws each mode the way it colors the board: On fills w... | unit: renderChips draws each mode the way it colors the board: On fills w... |
| P76 | a missing palette is not explained in the dialog | **nothing** | 0 |  | main: with a palette page SudokuPad would not write, the dialog says why ... |
| P77 | a fresh install starts with coloring on | unit | 5 | unit: upgrade: the reading order stays: a saved mode, then the old word, ... | unit: upgrade: the reading order stays: a saved mode, then the old word, ... |
| P78 | an update with saved profiles and no saved mode turns coloring off | unit | 9 | unit: upgrade: the reading order stays: a saved mode, then the old word, ... | unit: upgrade: the reading order stays: a saved mode, then the old word, ... |
| P79 | an update from Both turns coloring off | unit | 5 | unit: upgrade: with no mode saved, the old mode word reads Cell and Both ... | unit: upgrade: saved ticks, an old mode word, auto mode or digit colors o... |
| P80 | an update from Digit only turns coloring on | unit | 4 | unit: upgrade: saved ticks read Cell and Both as on, Digit and Off as off | unit: upgrade: the reading order stays: a saved mode, then the old word, ... |
| P81 | an update from the first auto mode turns coloring off | unit | 4 | unit: upgrade: with no mode saved, the old mode word reads Cell and Both ... | unit: upgrade: the reading order stays: a saved mode, then the old word, ... |
| P82 | groups saved before profiles existed are lost at the update | unit | 4 | unit: saved groups equal to a preload make that preload the active profil... | unit: saved groups equal to a preload make that preload the active profil... |
| P83 | old groups equal to a preload come in as a second copy named Custom | unit | 4 | unit profile-defaults: Auto Color Cells's Low/5/High preloads keys 6, 5 and q; the old 1, ... | unit profile-defaults: Auto Color Cells's Low/5/High preloads keys 6, 5 and q; the old 1, ... |
| P84 | a deleted preload is back after a reload | unit | 2 | unit: upgrade: a digit pick or digit colors off in saved profiles is igno... | unit: upgrade: a digit pick or digit colors off in saved profiles is igno... |
| P85 | an update does not add the new preloads | live | 5 | profiles: appends Entropic, Modular and Each digit after the old two, leaves ... | profiles: appends Entropic, Modular and Each digit after the old two, leaves ... |
| P86 | the 21st profile is added by an update | unit | 1 | unit: withAddedPreloads stops at the profile limit and never changes the ... | unit: withAddedPreloads stops at the profile limit and never changes the ... |
| P87 | an update adds a preload the player already has | unit | 3 | unit: withAddedPreloads skips a preload whose groups a profile already ha... | unit: withAddedPreloads skips a preload whose groups a profile already ha... |
| P88 | coloring an unplayed puzzle is a move: it opens with Resume and can be undone | live | 6 | opening: is colored, has nothing to undo, saves no progress and opens with S... | opening: is colored, has nothing to undo, saves no progress and opens with S... |
| P89 | a puzzle played with coloring off opens uncolored with it on | unit | 5 | unit: no saved mode: an install with saved profiles or groups stays on | unit: no saved mode: an install with saved profiles or groups stays on |
| P90 | a Restart leaves the givens uncolored | unit | 1 | unit: cell coloring: a restart colors the givens again | unit: cell coloring: a restart colors the givens again |
| P91 | an Undo past the first move leaves the button On over bare givens | live | 3 | opening: takes the givens' colors off and reads Off when the Undos go back p... | opening: takes the givens' colors off and reads Off when the Undos go back p... |
| P92 | the next puzzle opens with coloring off after that Undo | live | 2 | opening: never reads On over bare givens: the Undo that takes their colors t... | opening: never reads On over bare givens: the Undo that takes their colors t... |
| P93 | a Redo after that Undo leaves the button Off | live | 3 | opening: takes the givens' colors off and reads Off when the Undos go back p... | opening: takes the givens' colors off and reads Off when the Undos go back p... |
| P94 | turning off leaves a deleted profile's colors an Undo brought back | live | 5 | undo: deleting profile 0 and pressing Save (#1545) and one Undo: the give... | undo: deleting profile 0 and pressing Save (#1545) and one Undo: the give... |
| P95 | a new profile leaves a deleted profile's colors an Undo brought back | live | 3 | undo: deleting profile 0 and pressing Save (#1545), one Undo and picking ... | undo: deleting profile 0 and pressing Save (#1545), one Undo and picking ... |
| P96 | changing a digit loses the cell's own colors | unit | 2 | unit: colorSteps clears a cell that loses a color and puts back the color... | unit: colorSteps clears a cell that loses a color and puts back the color... |
| P97 | Entropic puts 3 with 4, 5 and 6 | unit | 2 | unit: Entropic maps 0-3 to key 7, 4-6 to key 4, 7-9 to key 9 | unit: Entropic maps 0-3 to key 7, 4-6 to key 4, 7-9 to key 9 |
| P98 | a group of 0 alone comes first in the chips | unit | 7 | unit: garbage under the profiles key gives the preloads, and is still in ... | unit: garbage under the profiles key gives the preloads, and is still in ... |
| P99 | two old groups in one color lose the first one's digits | unit | 2 | unit: normalizeGroups puts what it keeps in canonical form: shared colors... | unit: normalizeGroups puts what it keeps in canonical form: shared colors... |
| B234 | turning on skips the digits already entered, not the givens | unit | 1 | unit: press: turning on colors the cells in one undo step | unit: press: turning on colors the cells in one undo step |
| B633 | givens under fog are colored | unit | 2 | unit: toPlanCell hides the digit of a given the fog covers, so it gets no... | unit: toPlanCell hides the digit of a given the fog covers, so it gets no... |
| B633b | a given the fog leaves is not colored | live | 1 | ../live/attacks-puzzle-shapes: attack 68: a fog-of-war puzzle: a clue the fog lifts from gets its ... | ../live/attacks-puzzle-shapes: attack 68: a fog-of-war puzzle: a clue the fog lifts from gets its ... |
| B537 | Undo of a press leaves the button as it was | live | 6 | undo: Off to On colors the board; one Undo uncolors it and the button fol... | undo: Off to On colors the board; one Undo uncolors it and the button fol... |
| B755 | Undo of a pick leaves the new profile active | live | 1 | undo: the Undo of a press from On to Off brings back the profile the boar... | undo: the Undo of a press from On to Off brings back the profile the boar... |
| B755b | Undo of a dialog Save leaves the saved groups in force | **nothing** | 0 |  | undo: the Undo of a Save puts back the saved groups the Save changed, and... |
| B606 | Undo after a Restart does not bring back the board from before it with its own steps | live | 5 | undo: the first Undo after a Restart loads the board from before it, leav... | undo: the first Undo after a Restart loads the board from before it, leav... |
| B606b | Undo after a Restart takes off the coloring instead of loading the board from before it | live | 6 | undo: the first Undo after a Restart loads the board from before it, leav... | undo: the first Undo after a Restart loads the board from before it, leav... |
| B622 | the board an Undo loads from before a Restart is left uncolored | live | 5 | undo: every Undo leaves the button and the board agreeing, down to the Of... | undo: every Undo leaves the button and the board agreeing, down to the Of... |
| B1032 | after Restart, Undo to the start and a reload the colors are back | live | 2 | undo: the replay holds as many groups as the undo stack after the first U... | undo: the replay holds as many groups as the undo stack after the first U... |
| B1032b | a startup pass still waiting colors the board an Undo loads | unit | 1 | unit: a Restart before the first load ends the startup coloring wait, so ... | unit: a Restart before the first load ends the startup coloring wait, so ... |
| B1032c | a Keep Time Restart loses its time at that Undo | **nothing** | 0 |  | undo: the replay holds as many groups as the undo stack after the first U... |
| B1947 | two Restarts and two Undos turn coloring on over bare cells | unit | 1 | unit: createModeHistory: a Restart after something was entered since the ... | unit: createModeHistory: a Restart after something was entered since the ... |
| B1947b | after two Restarts with nothing entered between, Undo loses the steps before the first | unit | 1 | unit restart-undo: sameBoard: a Restart with something entered since the last one is a... | unit restart-undo: sameBoard: a Restart with something entered since the last one is a... |
| B1545 | Undo over a replaced profile's colors turns coloring off | live | 8 | undo: deleting profile 0 and pressing Save (#1545) and one Undo: the give... | undo: deleting profile 0 and pressing Save (#1545) and one Undo: the give... |
| B2031 | undo all, redo all and a reload change a digit | live | 7 | opening: takes the givens' colors off and reads Off when the Undos go back p... | opening: takes the givens' colors off and reads Off when the Undos go back p... |
| B2031b | an Undo of a selection before the first move loses the coloring at a reload | unit | 1 | unit: replayFromOpening: the coloring, then the selections as they are, a... | unit: replayFromOpening: the coloring, then the selections as they are, a... |
| B2031c | the first move after an undone selection sets the timer back | unit | 1 | unit: replayFromOpening: the coloring, then the selections as they are, a... | unit: replayFromOpening: the coloring, then the selections as they are, a... |
| B1520 | the open menu keeps Edit profiles… when the dialog switches off (the button is not redrawn) | live | 1 | switch: turns cell coloring off, takes aria-pressed off the grayed button a... | switch: turns cell coloring off, takes aria-pressed off the grayed button a... |
| B1855 | a switch between two profiles with the same groups is an undo step | live | 1 | switch: a pick of a profile with the active one's groups adds no undo step ... | switch: a pick of a profile with the active one's groups adds no undo step ... |
| B1855b | the button does not tell a screen reader on or off | live | 2 | switch: carries aria-pressed for the mode, and follows a press | switch: carries aria-pressed for the mode, and follows a press |
| B1863 | Move down to the end of the list drops the keyboard focus | live | 1 | profiles: Move down and Move up move the selected profile one place, from the... | profiles: Move down and Move up move the selected profile one place, from the... |
| B1641 | a script that starts before the puzzle loads leaves it uncolored | unit | 2 | unit: with cell coloring off, the icon is drawn once the puzzle has loade... | unit: with cell coloring off, the icon is drawn once the puzzle has loade... |
| B1 | a paste of several digits is two undo steps | unit | 1 | unit: cell coloring: an entry SudokuPad already runs in a group adds its ... | unit: cell coloring: an entry SudokuPad already runs in a group adds its ... |
| B2 | a digit typed on a given empties the redo stack | unit | 1 | unit: cell coloring: a clear with nothing to clear, and a digit on a give... | unit: cell coloring: a clear with nothing to clear, and a digit on a give... |
| B3 | the selection is lost when a digit is colored | live | 1 | main: the selection is restored | main: the selection is restored |
| B4 | with Multi-color off a cell loses its group color when its own color is put back | **nothing** | 0 |  | main: off: a cell that held its group color under another color before th... |
| B5 | a Redo after a new digit moves the button back | live | 1 | undo: a new action after an Undo ends the Redo: a later Undo and Redo do ... | undo: a new action after an Undo ends the Redo: a later Undo and Redo do ... |
| B6 | a Redo puts back a profile replaced since | unit | 1 | unit: createModeHistory: an Undo given the profile in force makes it the ... | unit: createModeHistory: an Undo given the profile in force makes it the ... |
| B7 | with two profiles of one name an Undo picks the wrong one | unit | 1 | unit: withCellProfile: finds the profile by name after a Save moved or de... | unit: withCellProfile: finds the profile by name after a Save moved or de... |
| B8 | a second puzzle in the tab takes the first one's held coloring at its first move | live | 1 | opening: leaves its base board behind when another puzzle loads in the tab | opening: leaves its base board behind when another puzzle loads in the tab |
| S1 | the on or off is forgotten at a reload | unit | 4 | unit: entry point: wires the settings entry, the button, refreshControls,... | unit: entry point: wires the settings entry, the button, refreshControls,... |
| S2 | saving the profiles of a fresh install turns coloring on at the next load | unit | 2 | unit: fresh install: a profile pick saves the mode with the profiles, so ... | unit: fresh install: a profile pick saves the mode with the profiles, so ... |
| S3 | the dialog's Save saves nothing | live | 8 | profiles: a profile deleted afterwards stays deleted across a reload | profiles: a profile deleted afterwards stays deleted across a reload |
| S4 | after one refused write the new preloads never come | unit | 1 | unit session: a refused profiles write leaves no preload mark, so the next load a... | unit session: a refused profiles write leaves no preload mark, so the next load a... |
| S5 | pasted settings bring back preloads the player deleted | unit | 1 | unit: copiedSettings: the profiles and the mode in force, groups saved be... | unit: copiedSettings: the profiles and the mode in force, groups saved be... |
| S6 | a paste of one setting puts the profiles back to the defaults | **nothing** | 0 |  | ../live/settings-copy-paste: a pasted preload mark is saved, and the saved profiles and the unsa... |
| S7 | a paste that holds no profiles throws away the unsaved edits | **nothing** | 0 |  | ../live/settings-copy-paste: a pasted preload mark is saved, and the saved profiles and the unsa... |
| S8 | a pick in one tab writes back the profiles from before another tab's Save | live | 4 | main: opens on the page holding the brush color, the current page first, ... | two-tabs: a menu pick in one tab keeps the profile name the other tab saved |
| S9 | a Save of the profiles in one tab puts back the on or off another tab changed | **nothing** | 0 |  | two-tabs: a menu pick in one tab leaves the on or off the other tab saved |
| S10 | one saved profile that cannot be read is dropped at the next save | unit | 3 | unit: saved profiles are untrusted: any unusable profile, or more than tw... | unit: saved profiles are untrusted: any unusable profile, or more than tw... |
| S11 | more than twenty pasted profiles are taken | unit | 1 | unit: saved profiles are untrusted: any unusable profile, or more than tw... | unit: saved profiles are untrusted: any unusable profile, or more than tw... |
| S12 | a failed Save leaves the new profiles saved | live | 1 | save-failure: a Save that throws after the profiles were stored leaves the stored... | save-failure: a Save that throws after the profiles were stored leaves the stored... |
| S13 | a failed Save leaves the button's chips as the refused profiles had them | **nothing** | 0 |  | save-failure: a paste that throws after the button was drawn again leaves the but... |
| S14 | a failed first Save leaves the on or off saved | live | 1 | save-failure: a Save that throws after the profiles were stored leaves the stored... | save-failure: a Save that throws after the profiles were stored leaves the stored... |
| S15 | the givens' colors are lost at a reload after the first move | live | 9 | opening: takes the givens' colors off and reads Off when the Undos go back p... | opening: takes the givens' colors off and reads Off when the Undos go back p... |
| S16 | a replay played over an unplayed puzzle loses the coloring | live | 1 | opening: is cleared, coloring and all, before a replay plays | opening: is cleared, coloring and all, before a replay plays |
| S17 | an Undo before the first move takes the coloring of an unplayed puzzle | live | 2 | opening: keeps the board through a reload when a selection was undone before... | opening: keeps the board through a reload when a selection was undone before... |
| S18 | an Undo after the first move rebuilds the board without its digits | live | 5 | opening: takes the givens' colors off and reads Off when the Undos go back p... | opening: takes the givens' colors off and reads Off when the Undos go back p... |
| S19 | a second paste puts back the profiles from before the first | **nothing** | 0 |  | ../live/settings-copy-paste: a pasted preload mark is saved, and the saved profiles and the unsa... |
| S20 | saved profiles that cannot be read are not told about | live | 3 | profiles: the dialog shows the preloads under one line saying the saved profi... | profiles: the dialog shows the preloads under one line saying the saved profi... |
| S21 | an update keeps reading the old on or off | unit | 1 | unit: upgrade: saved ticks, an old mode word, auto mode or digit colors o... | unit: upgrade: saved ticks, an old mode word, auto mode or digit colors o... |
| S22 | a paste leaves the board in the old colors | live | 3 | undo: pasting another profile and pressing Cancel (#1551) and one Undo: t... | undo: pasting another profile and pressing Cancel (#1551) and one Undo: t... |
| S23 | a pasted preload mark is not saved | **nothing** | 0 |  | ../live/settings-copy-paste: a pasted preload mark is saved, and the saved profiles and the unsa... |
| S24 | the first digit loses the colors painted by hand on an unplayed puzzle | live | 9 | opening: shows the same board after a reload when everything was undone and ... | opening: shows the same board after a reload when everything was undone and ... |

P65: without the check, Enter in the name box still puts a blank name back (the box's own change event does it), the focus stays,
and SudokuPad does nothing with the key.

## The 13 misses

| Id | What happens | The test that catches it now |
|---|---|---|
| P59 | a right press on a digit key paints it | main: "a swatch click sets the brush..." also right-clicks |
| P60 | a paint drag let go outside the window goes on painting | main, new: "a drag let go outside the window..." |
| P71 | an open menu keeps marking the old profile after an Undo | undo, new: "the open menu marks the profile an Undo put back" |
| P76 | an unreadable palette is not explained in the dialog | main, new: "with a palette page SudokuPad would not write..." |
| B4 | with Multi-color off, a cell can lose its group color when coloring goes on | main, new: "off: a cell that held its group color under another color..." |
| B755b | the Undo of a Save leaves the saved groups as the Save made them, though the board goes back | undo, new: "the Undo of a Save puts back the saved groups..." |
| B1032c | the first Undo after a Keep Time Restart loses the kept time from the replay | undo: "the first Undo after a Restart loads the board..." now restarts with Keep Time, and "the replay holds as many groups..." also counts the wait |
| S6 | a paste of one setting puts the profiles back to the defaults | ../live/settings-copy-paste, new: "a pasted preload mark is saved..." |
| S7 | a paste that holds no profiles throws away the unsaved edits | the same test |
| S19 | a second paste puts back the profiles from before the first | the same test |
| S23 | a pasted preload mark is not saved | the same test; every load sets the mark, so the test takes it off first and a player is unlikely to meet this |
| S9 | a tab that saves profiles puts back the on or off another tab changed | two-tabs, new: "a menu pick in one tab leaves the on or off..." |
| S13 | a failed paste leaves the button in the refused profile's colors | save-failure, new: "a paste that throws after the button was drawn again..." |

One more test is new though its bug was caught: two-tabs "a menu pick in one tab keeps the profile name the other tab saved" (S8).
Until now only the custom-palette tests turned red for it, because their setup writes the saved key itself. Each test was run red
with its bug and green without. P60 sends a made-up pointer move with no button held, and S13 makes one read of the saved data
throw.

"Pasting one setting resets the others" was a miss here as in the earlier scripts.

## Redundant live tests

Each break under "Proof" turns the test red and a remaining one too. A line number is the one at `6b06dc13`. Times are each test's
own; "+ page" means a page opening that is not in the time.

| File:line | Test | Lines | Seconds | What covers it | Proof |
|---|---|---|---|---|---|
| mode:380 to 387 | the starting mode with ...: 8 of its 10 rows (keep "nothing saved" and "the ticks of Digit saved") | 6 | 4.2 + 8 pages | unit 1103 loads the script with every old shape and reads the label, the colors and what is saved; the two rows left check the page | R1, R2, R3, R4 |
| mode:412 | auto mode saved on and no mode saved, injected after Start Puzzle and at document-idle | 17 | 0 + 2 pages | mode:430 (the same with saved progress), opening:43 (idle, no progress), unit 1103 | R2, R5, R5b |
| mode:457 | Paste settings, Paste settings of old ticks: 4 of 6 rows | 24 | 9.0 | ../live/settings-copy-paste:174 and :185 (a pasted mode is ignored, now also not saved), unit 1545, and ../live/settings-shell:76, the only test left that sees an untouched Save write settings | R14, R14b |
| mode:133 | while off, Save with On unticked changes nothing on the board (it presses no Save) | 6 | 0.6 | mode:294, which does save while off | R6 |
| sync:95 | a reload keeps the pick | 6 | 0.7 | profiles:375 | R8 |
| sync:118 | the dialog shows the Profile pulldown, with no On box and no Digit pulldown | 7 | 0.7 | mode:278, unit "the dialog's top row is the Profile pulldown alone" | R7 |
| undo:58 | a Save that turns coloring on fills the board; Undo ... (it presses no Save) | 16 | 0.1 | undo:29, which gained the two checks of the saved on or off | R9 |
| undo:336, 367 | pasting another profile: the row with a reload, and "one Undo and picking another profile" | 0 | 5.0 | the paste row with no reload, and both "deleting profile 0" rows | R15, R15b, R15c |
| main:92 | the button shows an icon | 8 | 0 | mode:342, mode:477, profiles:348 (not mode:63, which stayed green for the second reader) | R10 |
| polish:413 | + New profile at twenty profiles | 15 | 0 + 1 page | many-profiles:84, which gained the check of the tooltip | R12, R12b |
| opening:164 | has nothing to undo after a Restart | 5 | 0.7 | opening:130 (Restart with Keep Time), opening:171 (a plain Restart) | R13 |
| layout:120 | the profile menu, with an old digit profile saved: the second row | 0 | 0 + 1 page | the first row, unit 396 (a saved digit pick is ignored) | R16, R16b |

R13b (a Restart leaves the givens uncolored) turned neither opening test red, so opening:164 does not prove that either; a unit
test catches it.

None of the listed tests is leaned on: every remaining test passed with them out (759 unit, 313 live). many-profiles:84 must stay
whole: two later tests there fail when it stops before its Cancel.

## The checks from the last list

Text Anywhere's list lost 7 of 42 to a second reader, so each entry was held against those reasons before it went in:

- **Reads saved data:** undo:58 read the saved on or off after an Undo and nothing else did, so undo:29 now does. mode:457's paste
  rows read the saved mode after the paste, so ../live/settings-copy-paste:185 now does.
- **A helper against its call:** every unit entry is covered by another unit test through the same function, or by one that loads
  the script. mode:380 is covered by a test that loads the script on a fake page, so two of its rows stay.
- **A real key:** no listed test presses a key.
- **The only page-error check:** the groups that go hold their own; no group that stays loses one.
- **Two conditions together:** unit 128 (a cell holding its own key and another) and 74 (center marks on a colored cell) stay for
  this. The row "pasting ... a reload" holds two: a paste ends in the same function as a Save, and the Save row with a reload
  stays.
- **What a control goes back to:** I passed main:214 because main:238 clears another digit. That was wrong: a bug in the 0 key
  alone gets past main:238.

The second reader's report is `auto-color-check.md`.

## Redundant unit tests

Lines without a file are in `test/auto-color-cells.test.js`.

| Line | Lines | Test | What covers it | Proof |
|---|---|---|---|---|
| 26 | 6 | givens and entered digits both get their group key | :33 (a given), :572 (a value) | U1 |
| 50 | 3 | one centre mark counts | :572 | U2 |
| 54 | 3 | centre marks spanning two groups leave the cell alone | :590 | U3 |
| 132 | 3 | a cell holding another color still gets its key | :579 | U4 |
| 209 | 6 | saved groups equal to the old Low/5/High make the new Low/5/High active, with no Custom profile | profile-defaults:14 | U5 |
| 216 | 4 | an install with saved profiles keeps the old Low/5/High keys | profile-defaults:14 | U6 |
| 469 | 3 | profiles saved with a digit pick draw the same menu as without | :396 | U7 |
| 601 | 4 | cell coloring: corner marks are not part of a plan cell | :85 | U8 |
| 676 | 3 | upgrade: saved ticks read Cell and Both as on, Digit and Off as off | :1103 | U9 |
| 680 | 5 | upgrade: with no mode saved, the old mode word reads ... and auto mode's on/off | :1103 | U10, U10b |
| 1276 | 3 | layoutPages of no pages is empty | :1245 | U11 |
| 1618 | 11 | renderChips draws every chip digit at 3:1 or more ... for colors from pale to dark | :1630 (5,832 colors, On), :1585 (Off's fixed colors) | U12, U12b |
| 1671 | 6 | the button is titled and labelled with its mode in words | :671, :834 | U13, U13b |
| palette-and-plan-cell:26 | 14 | Auto Color Cells reports a bad palette page and shows no colors, and reads a good one into ten slots | :1245, which gained the check of the note, and :1216 (a short page) | U14, U14b |

U12b turned only :1585 red, not :1618: the pale digit is darkened until it reads. It is listed to show that Off's colors are
checked.

## What a deletion leaves unused

Found by running the linter on the copy without the tests:

- mode: `MODE_WORD_STORAGE_KEY`, `PROFILES_STORAGE_KEY`, `NOTHING_TO_PASTE`, `paste`, `closeLeftoverDialog`
- polish: `TWENTY_PROFILES`; sync: `reloadSession`
- `test/auto-color-cells.test.js`: `storedMode`, `OLD_LOW`

## Tests kept that looked redundant

- attacks:77 (attack 43): the only test that undoes entered digits below a press of the button and redoes past it.
- attacks:118 (attack 45): the only one that types a digit after an undone pick.
- main:214 (the 0 key): the only test that clears the 0 key by a second click. Taken off the list by the second reader.
- unit 697 (digit colors saved off): the only check that such an install with no mode saved starts On. Its loop over the four old
  words is deleted.
- profiles:670 (the pad): the only check of the digits' order across a row.
- sync:65 (a pick and its Undo): covered by profiles:266 to 283, but sync:88 needs the pick it leaves.
- profiles:772 (+ New profile past five): the next test saves the six profiles it makes.
- layout:148 (1280x720): the only check that no class is put on SudokuPad's own elements.
- rows:36 (two orders at two sizes): not tested whether fewer of the four would do.
- unit 128, 74 and 610: each holds two conditions together or keys beyond the groups.

## Tests that should become rows of one parameterized test

Not done here.

| Now | Rows |
|---|---|
| unit 26 to 136 and 572 to 615, `planCellColors` (about 20 tests, two sets with two helpers) | the cell, the groups and the steps |
| unit 1199 to 1228, `layoutPages` (5 tests) | the page's keys and the slots |
| unit 1289 to 1306, `initialPage` (3 tests) | the pages, the key and the page opened |
| unit 551 to 568, `normalizeGroups` (3 tests) | the saved groups and what is kept |
| unit 1571 to 1615, `renderChips` (5 tests) | the groups, the look and the cells drawn |
| unit 1956 to 2076, `createModeHistory` (7 tests) | the steps recorded, the moves and what each gives |
| unit 2016 to 2040, `withCellProfile` (3 tests) | the profiles, the step and what is active |
| unit 676 to 717, the old modes, if they stay | the saved shape and on or off |
| opening 164, 130 | plain Restart, Restart with Keep Time |

## Breaks used as proof

| Id | What the player sees | Still caught by |
|---|---|---|
| R1 | the old mode words Cell and Both read as off, and Digit and Off as on | unit: upgrade: the reading order stays: a saved mode, then the old word, ... |
| R2 | auto mode's saved on and off are swapped | unit: upgrade: the reading order stays: a saved mode, then the old word, ... |
| R3 | old ticks read the wrong way round | unit: upgrade: the reading order stays: a saved mode, then the old word, ... |
| R4 | an old mode is not saved over as on or off at load | unit: upgrade: saved ticks, an old mode word, auto mode or digit colors o... |
| R5 | a puzzle already loaded is not colored at the start | unit: no saved mode: an install with saved profiles or groups stays on |
| R5b | a puzzle that loads after the script is not colored | unit: a Restart before the first load ends the startup coloring wait, so ... |
| R6 | with coloring off, the group colors come and go | mode: in Off, Save with changed groups colors nothing and leaves coloring... |
| R7 | the dialog has an On box and a Digit pulldown | unit palette-and-plan-cell: Auto Color Cells's Profile pulldown takes the lib's select rule and... |
| R8 | a load goes back to the first profile | unit: upgrade: a digit pick or digit colors off in saved profiles is igno... |
| R9 | an Undo or Redo moves the button and not the saved on or off | undo: Off to On colors the board; one Undo uncolors it and the button fol... |
| R10 | the button has no icon | unit: the button, renderProfiles and renderMenu all show a profile of six... |
| R11 | the 0 key is beside 9 | layout: puts each swatch row level with a pad row, 0 on a fourth row under ... |
| R11b | a click on the 0 key paints nothing | attacks: attack 48: paint every digit to one color, then to none |
| R12 | the disabled + New profile has no tooltip | many-profiles: + New profile shows the new row, and the twentieth disables it and ... |
| R12b | no line in the dialog says twenty is the most | unit: renderProfiles disables delete on the last profile and + New profil... |
| R13 | the first Restart of an unplayed puzzle can be undone | opening: has nothing to undo after a Restart with Keep Time |
| R13b | a Restart leaves the givens uncolored | unit: cell coloring: a restart colors the givens again |
| R14 | a paste reads the mode | ../lib/settings-table: in each script with a settings dialog, every key its settings copy ... |
| R14b | a paste that names a mode saves it, though it says it pastes nothing | ../lib/settings-table: in each script with a settings dialog, every key its settings copy ... |
| R15 | turning off leaves a replaced profile's colors an Undo brought back | undo: deleting profile 0 and pressing Save (#1545) and one Undo: the give... |
| R15b | a new profile leaves a replaced profile's colors an Undo brought back | undo: deleting profile 0 and pressing Save (#1545), one Undo and picking ... |
| R15c | a paste leaves the board in the old colors | undo: pasting another profile and pressing Cancel (#1551) and one Undo: t... |
| R16 | profiles saved with a digit pick are thrown away | unit: profiles saved with a digit pick or digit colors off read as any ot... |
| R16b | the menu rows are 40 px tall | layout: lines up the names, with rows about 26 px tall, and stays inside th... |
| U1 | a given takes no color | unit: a cell with both a given and an entered value is colored by the given |
| U2 | one center mark alone colors nothing | unit: a cell with centre marks that already holds the key is skipped, and... |
| U3 | center marks of two groups take the first one's color | unit: a centre mark in no group leaves the cell alone, even beside marks ... |
| U4 | a cell that holds another color is left without its own | unit: a cell with centre marks that already holds the key is skipped, and... |
| U5 | the old Low/5/High comes up as Custom | unit profile-defaults: Auto Color Cells's Low/5/High preloads keys 6, 5 and q; the old 1, ... |
| U6 | saved profiles are given the new Low/5/High colors | unit profile-defaults: Auto Color Cells's Low/5/High preloads keys 6, 5 and q; the old 1, ... |
| U7 | saved profiles with a digit pick are thrown away | unit: profiles saved with a digit pick or digit colors off read as any ot... |
| U8 | corner marks decide a color | unit: toPlanCell keeps the digit, colors and visible centre marks, and dr... |
| U9 | old ticks read the wrong way round | unit: upgrade: the reading order stays: a saved mode, then the old word, ... |
| U10 | the old mode words are read the wrong way round | unit: upgrade: the reading order stays: a saved mode, then the old word, ... |
| U10b | auto mode's saved on and off are swapped | unit: upgrade: the reading order stays: a saved mode, then the old word, ... |
| U10c | an install with saved profiles and no mode starts off | unit: upgrade: the reading order stays: a saved mode, then the old word, ... |
| U11 | a palette with no pages has one blank page | unit palette-and-plan-cell: Auto Color Cells and Text Anywhere report a bad palette the same wa... |
| U12 | a chip's digit keeps its blue on every color | unit: renderChips draws each mode the way it colors the board: On fills w... |
| U12b | the Off chips' digits are pale | unit: renderChips draws each mode the way it colors the board: On fills w... |
| U13 | the button says Off for on | unit: mode: the word is on or off, and the button says On or Off |
| U13b | the button has no title | unit: installButton: adds an icon button titled "Auto Color Cells" in the... |
| U14 | a bad palette page is not reported | unit: readPalette reports a bad palette page as a warning and no pages, s... |
| U14b | a short palette page has fewer slots | unit: layoutPages leaves a slot empty when the page is short or the key i... |

## Not checked

- Firefox: no run at all.
- The live files outside the script's folder ran only for the bugs nothing in the folder had caught, and without settings-section,
  settings-footer, bar-press and ui-tweaks-welcome-bar.
- `npm run test:tampermonkey`, `npm run test:fuzz` and real SudokuPad.
- The rebuilt Megapack: every bug was planted in the script alone.
- Whether each test left in place is worth its time: only what is listed was tested for redundancy.
