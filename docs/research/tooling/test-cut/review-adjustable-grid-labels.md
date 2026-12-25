# Test review: Adjustable Grid Labels

The first script of the review in #2014, done on 2026-12-24 at `2671ff91`. The deletions are approved (Chris, 2026-12-24, #2047),
and this note says what was deleted.

## Result

- 54 bugs planted, 50 caught (18 by the unit tests, 32 by the live tests), 4 missed.
- The 4 misses are real: each changes the board or loses something saved. Two new live tests and one longer one catch them.
- 54 redundant tests are deleted: 31 unit tests (195 lines, under 1 second) and 23 live tests (262 lines, 31.6 seconds of test
  time out of about 250). One short live test is added in their place: the open menu closes on a window resize and on lost focus.
- With the 54 gone, the 54 bugs and the 60 breaks used as proof were planted again. Every one turned at least one remaining test
  red, so no deleted test came back.
- Lines are the tests' own, without the blank line after each. Seconds are the sum of each test's own time in one clean run. The
  live tests run two files at a time, so a run saves about half of that: run in turn on a busy machine, the script's live files
  took 133 seconds before and 118 after, then 203 before and 183 after.

## How it was done

The list of 53 bugs was written from `site/adjustable-grid-labels.html`, `docs/adjustable-grid-labels.md`, the closed issues and
the code before any test was opened. Some test titles had been seen earlier in the trial notes. The Firefox one (B1810) was added
afterwards. Each bug was planted alone in `src/`, the script was built, and the unit tests ran. When they stayed green, every live
file of the script ran in headless Chromium; B1810 ran in Firefox on the band, refit and reach files. A bug the unit tests caught
was not run live.

Ids: P is a promise on a help page, B a past bug by its issue number, S a way of losing or spoiling saved work.

Not planted: #1958 (it changes speed, not what a player sees), and #1660 and #1559 (faults in tests, not in the script).

## The bugs planted

"Red" is how many tests failed in the review, before the deletion. The last column names a remaining test that fails for the bug
now that the 54 are gone.

| Id | What the player sees | Caught by, in the review | Red | Still caught by |
|---|---|---|---|---|
| P1 | 4 sides draws no numbers on the right | unit | 1 | unit: sidesOn: 2 sides are the top and the left, 4 are all of them |
| P2 | labels off leaves SudokuPad's own labels hidden | live | 1 | live: a click on its body turns the labels off and on, SudokuPad's own labels showing while they a... |
| P3 | labels before 1 skip 0 (-1 beside 1) | unit | 11 | unit: sideLabels: every row and column of an outer ring is labelled, 0 before label 1 and on past ... |
| P4 | with Letters, the label 0 of a deep ring stays a number | unit | 7 | unit: numberingOf: the range is named by the numbers on the board, counted from r1c1, letters incl... |
| P5 | with Letters, a lone 0 becomes A | unit | 3 | unit: sideLabels with letters: a ring of 0 alone stays 0, and a -1 or lower turns every label befo... |
| P6 | labelled cells picked last corner first do nothing | unit | 1 | unit: rangeOfCells: two cells in either order are the first and the last corner of the rectangle b... |
| P7 | the menu's Size slider shows nothing until it is let go | live | 5 | live: closing the menu after a slider step with no change puts the labels back as saved and saves ... |
| P8 | a Number color picked in the menu is not saved | live | 1 | live: a color picked in the menu applies at once and survives a reload, the dialog's Default color... |
| P9 | the default numbers stay gray on Dark Page's frame | unit | 3 | unit: buildCss: on a new install the band is the page's white and the numbers gray, or Dark Page's... |
| P10 | the band stays after the cells are deselected | live | 7 | live: the band follows the keyboard arrows, Ctrl+A bands every row and column, and deselecting cle... |
| P11 | the band does not follow Undo and Redo | live | 1 | live: a click off the grid deselects and clears the band, and Undo, which changes the selection, k... |
| P12 | a pen edge mark bands one cell, not both | live | 1 | live: a press the pen snaps to an inner edge bands both cells, and one on a border edge the one cell |
| P13 | a pen line bands where the pointer was, not where the line starts | live | 1 | live: a line the pen starts at a corner bands the corner's two rows and two columns |
| P14 | the corner name runs 9 and 10 together (r1c910) | unit | 1 | unit: cellsName: labels that are not one digit are joined with commas, so r1c9,10 is not read as r... |
| P15 | the corner name ignores the pick and the letters | unit | 3 | unit: cellsName: labels that are not one digit are joined with commas, so r1c9,10 is not read as r... |
| P16 | Name selected cells does nothing with the highlight off | live | 1 | live: is independent of the highlight: on with the highlight off, the name shows and no band does |
| P17 | the board stays small after the labels are turned off | live | 1 | live: with Show labels saved off, Restore defaults previews the labels and Cancel puts the board b... |
| P18 | SudokuPad's own labels show beside the script's | live | 2 | live: a click on its body turns the labels off and on, SudokuPad's own labels showing while they a... |
| P19 | Dark Page's frame is in SudokuPad's Screenshot | live | 1 | live: on Dark Page the copy hides the labels and the frame and the page keeps them |
| P20 | the pick press also selects the cell under it | live | 6 | live: the pick press leaves no digit, selection, pen mark, erased line or undo step with the pen t... |
| P21 | Escape does not end pick mode | live | 3 | live: while picking, the cell under the pointer is filled and the labels count from it, with nothi... |
| P22 | a click off the grid does not cancel pick mode | live | 6 | live: a right press on a cell ends pick mode with nothing picked, no pen line erased and nothing e... |
| P23 | the numbers do not follow the pointer while picking | live | 1 | live: while picking, the cell under the pointer is filled and the labels count from it, with nothi... |
| P24 | a pick press also draws with Pen Tool Extras (no press claim) | live | 3 | live: Choose r1c1… closes the menu and a press on a cell puts label 1 on its row and column; pick ... |
| P25 | the click after a pick press reaches a pen panel button | live | 1 | live: a press on Pen Tool Extras' line mode button ends pick mode and leaves the line mode alone |
| P26 | a second puzzle in the tab gets no labels | live | 36 | live: Choose r1c1… closes the menu and a press on a cell puts label 1 on its row and column; pick ... |
| P27 | a player's pen line past the grid pushes the labels out | live | 1 | live: a mark in the solver's own pen layer past the grid moves nothing |
| P28 | the numbers get a white outline under SudokuPad's Outlines on digits | unit | 1 | unit: buildCss: the label numbers take no stroke, whatever SudokuPad's rule for board text says, o... |
| P29 | turning Dark Page on or off leaves the labels as they were | live | 12 | live: injected before-start: the box is Dark Page's page color around a hole under the puzzle, and... |
| P30 | the arrow keys on the menu slider work once, then lose the focus | live | 1 | live: arrow keys step the slider, each key saves, and the keys do not reach the puzzle |
| P31 | a cell outside the labelled range is named in the corner | unit | 3 | unit: cellsName with a range: a cell outside it is left out of the name, and none inside leaves th... |
| B1782 | changing Band color also saves the numbers' Color | live | 1 | live: changing only the Band color and saving leaves the numbers' Color as it was, the page's text... |
| B1338 | the labels are in SudokuPad's Screenshot | live | 2 | live: on a normal page the copy hides the labels and the page keeps them |
| B1783 | bands cover the outer half of the puzzle's border | live | 2 | live: a side with art past the grid moves out whole by that much, and its opposite side by as much |
| B1285 | labels sit on the puzzle's art | live | 13 | live: a side with art past the grid moves out whole by that much, and its opposite side by as much |
| B1291 | labels past the board box are cut off (no refit) | unit | 2 | unit: fitDecision: the first draw is a change, and fits the board only when it reaches past the view |
| B1304 | with 2 sides the bands stop at the end of the grid | live | 2 | live: with 2 sides the top band runs to the box's right edge and the left band to its bottom edge,... |
| B1296 | the bands leave a white square at the corner | unit | 6 | unit: bandRects: a band for each side that is on, the grid's edge to `band` outside it, and a corn... |
| B1753 | a press one row past the grid picks a row that is not there | unit | 1 | unit: cellAtPoint: a point in a cell gives its row and column; a point off the grid gives none |
| S1 | a size saved above 120 falls back to 60 (not 120) | unit | 1 | unit: a saved font size above the maximum loads as the maximum and breaks no other setting |
| S2 | an older install loses its look to the quiet defaults | unit | 5 | unit: upgradeSaved: any earlier key of the script keeps the look the install had |
| S3 | an older install with all four sides on becomes 2 sides | unit | 6 | unit: migrateSides: a choice already saved stands, and a malformed old value reads as on |
| S4 | the old side choice is deleted though the new one was refused | unit | 2 | unit: upgradeSaved: 4 sides from the old keys survive a refused mark and a refused choice |
| S5 | opening a puzzle does not keep its pick among the newest 50 | **nothing** | 0 | live: opening a puzzle moves its saved pick and range to the newest end, so a later puzzle does no... |
| S6 | Reset r1c1 also forgets the labelled cells | **nothing** | 0 | live: each Reset clears only its own row: the range and the r1c1 pick are separate |
| S7 | picks and ranges share one index, so each drops the other | live | 1 | live: each Reset clears only its own row: the range and the r1c1 pick are separate |
| S8 | a change in the menu resets every other setting | live | 5 | live: with 2 sides the top band runs to the box's right edge and the left band to its bottom edge,... |
| S9 | a paste of some settings resets the others | **nothing** | 0 | live: a paste of one setting keeps the others as they were saved |
| S10 | a renamed key loses everyone's saved size | unit | 9 | unit: the settings read back what was saved, each in its envelope, and a default saves as no key |
| S11 | a renamed key loses every saved pick | live | 2 | live: Choose r1c1… closes the menu and a press on a cell puts label 1 on its row and column; pick ... |
| S12 | Restore defaults saves at once, so Cancel cannot undo it | live | 2 | live: with Show labels saved off, Restore defaults previews the labels and Cancel puts the board b... |
| S13 | Cancel leaves the dialog's unsaved look on the board | live | 6 | live: the dialog previews its draft on the board; Cancel, Escape and a close put the saved look ba... |
| S14 | opening a puzzle does not keep its labelled cells among the newest 50 | **nothing** | 0 | live: opening a puzzle moves its saved pick and range to the newest end, so a later puzzle does no... |
| B1810 | in Firefox the whole puzzle shrinks to half size | live, Firefox | 1 | live: the board's box is fitted to the grid and its bands, at the size Chromium draws it, not to t... |

## The four misses

The four also passed four live files outside the folder: settings-copy-paste, settings-shell, attacks-storage and startup. The
other top-level live files were not run against them.

| Id | What happens | Seen on the page | Test that catches it now |
|---|---|---|---|
| S5 | Opening a puzzle does not move its pick to the newest end of the 50 kept, so a puzzle the player keeps returning to can lose its pick | the top labels read 2 to 10, not 1 to 9 | new: range file, "opening a puzzle moves its saved pick and range to the newest end, so a later puzzle does not push them out" |
| S14 | The same for the labelled cells | the labels run 0 to 11, not 1 to 9 | the same test |
| S6 | Reset r1c1 also forgets the labelled cells | the labels run past the chosen range, 0 to 10 | longer: range file, "each Reset clears only its own row". It reset the range first, so it could not see this |
| S9 | A paste of one setting resets the others | a saved size of 110% goes back to 60% | new: settings file, "a paste of one setting keeps the others as they were saved" |

Each was red with its bug and green without. The new pick-and-range test writes made-up puzzle names, one fewer than the number
kept, into the two saved lists, in place of opening 49 puzzles.

## Deleted unit tests: 31, 195 lines

All were in `test/adjustable-grid-labels.test.js`; the line is where each stood at `2671ff91`. The proof is a bug that turned the
test red together with a test that stays; the bugs are listed under "Breaks used as proof". For three tests the proof is "trial":
the earlier trial's table of one-token faults (`trial-planted-faults.md`). Taking out all 31 together loses none of the 715 faults
the trial's tests caught.

| Line | Lines | Test | What covers it | Proof |
|---|---|---|---|---|
| 11 | 5 | labelOf: the r1c1 row or column is 1 and the one after it 2 | sideLabels: every row and column of an outer ring; numberingOf | U1 |
| 17 | 5 | labelOf: the rows or columns before label 1 read 0, -1 and so on | sideLabels: every row and column of an outer ring; numberingOf | U1, P3 |
| 23 | 5 | r1c1OfRange: r1c1 is the first row and column of SudokuPad's range | numberingOf (3 tests) | U2 |
| 35 | 4 | sideLabels: a plain 9x9 is numbered 1 to 9 on both axes | sideLabels: every row and column of an outer ring; numberingOf | U1, U25 |
| 64 | 6 | labelPlacements: a side switched off has no labels, and the others keep theirs | bandRects: a band for each side that is on; cornerBox | U3 |
| 71 | 18 | labelPlacements: each label's ink is centred on its side's band and on its row or column | labelPlacements: a side whose drawing reaches past the grid | U26, L17 |
| 170 | 6 | bandRects: a side that is off leaves the two corners beside it unfilled | bandRects: a band for each side that is on; bandRuns: with 2 sides | U4 |
| 177 | 6 | bandRects: with 2 sides the bands join at the top-left corner only | bandRects: a band for each side that is on; cornerBox | U3, U4 |
| 261 | 6 | a saved Highlight on hover carries over to the selection highlight, off staying off and on s... | Highlight selected rows and columns is kept under its own key | U6 |
| 473 | 6 | buildCss: the band color fills the bands on a normal page, and not on the dark frame | buildCss: on a new install | U9 |
| 509 | 5 | fixedNumbers: the default color is gray on a light page and a Light frame, and white on the ... | buildCss: on a new install | U8 |
| 515 | 5 | fixedNumbers: with the page's text color the dark frame is Penpa's light numbers, a Light fr... | buildCss: a Light frame under Dark Page | U7 |
| 529 | 4 | migrateSides: all four on is 4 sides, and nothing saved writes nothing; the old keys are gone | upgradeSaved: 4 sides from the old keys; upgradedSides | U10 |
| 534 | 5 | migrateSides: every other saved combination is 2 sides, and the old keys are removed | in the earlier trial no fault was caught by this test alone | trial |
| 618 | 7 | migrateSides: a choice the browser refused leaves the old side keys, so the next load reads it | upgradeSaved: 4 sides from the old keys | U13, S4 |
| 713 | 3 | r1c1For: with no pick label 1 is where SudokuPad's rule puts it | numberingOf (2 tests) | U14 |
| 747 | 8 | savePick and loadPick: a puzzle's pick is kept in the envelope under its own key, and anothe... | saveLabelledRange, loadLabelledRange and forgetLabelledRange | U15 |
| 756 | 13 | forgetPick: Reset removes the saved row and the puzzle's place in the index | saveLabelledRange, loadLabelledRange and forgetLabelledRange; the index-entry test | U16 |
| 776 | 13 | a malformed pick index reads as no index: a pick still saves and Reset still forgets, and th... | lib/puzzle-index.test.js (2 tests) | U18 |
| 798 | 8 | savePick: the 51st puzzle with a pick drops the oldest puzzle's and keeps the other 50 | lib/puzzle-index.test.js (3 tests) | U19 |
| 841 | 8 | labelPlacements and bandRects: no reach, a reach inside the grid margin and an omitted reach... | in the earlier trial no fault was caught by this test alone | trial |
| 868 | 4 | pairedReach: opposite sides take the larger of their two reaches, so a drawing past three si... | pairedReach (2 other tests) | U21 |
| 878 | 5 | selectionBands: one cell selected bands its row and its column once on each side that is on,... | selectionBands: several cells (and 2 more) | U22 |
| 884 | 3 | selectionBands: nothing selected bands nothing | in the earlier trial no fault was caught by this test alone | trial |
| 939 | 4 | penSpot: a Pen Tool Extras corner mark is its corner, not the cell it is stored on | penSpot: an edge X | U23 |
| 1004 | 5 | cellsName: one cell is rNcN, counted from the r1c1 cell | sideLabels: every row and column of an outer ring; numberingOf | U1, P15 |
| 1088 | 4 | sideLabels: without letters a ring reads 0, -1 and so on, as before | sideLabels: every row and column of an outer ring | U24 |
| 1106 | 4 | sideLabels with no range labels every row and column | more than 15 others | U25 |
| 1111 | 7 | labelPlacements: with a range no label is drawn for a row or column outside it, and the othe... | sideLabels with a range; selectionBands: a row or column with no label | U28 |
| 1119 | 4 | labelPlacements with letters: a label is a letter where the ring is deeper than 0 | sideLabels with letters (4 tests); cellsName with letters | U30, P4 |
| 1196 | 9 | saveLabelledRange: the 51st puzzle with a range drops the oldest puzzle's range only | lib/puzzle-index.test.js (3 tests) | U19 |

## Deleted live tests: 23, 262 lines, 31.6 seconds

All were in `live/adjustable-grid-labels/`, file names without the `adjustable-grid-labels-` prefix.

| File | Test | Lines | Seconds | What covers it | Proof |
|---|---|---|---|---|---|
| menu-open | the whole file, 8 tests | 118 | 7.0 | `lib/arrow-menu.test.js`; the button file still opens and closes the menu on the page | L1 to L6, N4 to N6 |
| button | the menu offers the two choices and no single side | 5 | 0.7 | unit renderMenu | L18 |
| pick | a pick leaves no fill behind | 7 | 1.3 | "while picking..." and 12 others | L7 |
| pick | Escape ends pick mode with the labels and the saved value unchanged | 9 | 1.3 | "while picking..." | P21 |
| pick | a malformed saved pick reads as no pick | 7 | 1.6 | unit loadPick. The live test stays green with the bug | L8 |
| range | the two presses may come in either order | 7 | 1.5 | unit rangeOfCells; pick "Choose labelled cells..." | L9, P6 |
| reach | with nothing drawn past the grid the labels sit in their band | 7 | 1.1 | unit labelPlacements; "a plain 9x9 shows 1 to 9 on all four sides" | L17 |
| selection | several cells band every row and every column | 9 | 0.8 | unit selectionBands; "the band follows the keyboard arrows" | L21 |
| selection | the normal page's soft dark one, 8% | 5 | 0.6 | unit highlightFill and shownHighlight | L13 |
| selection | a soft white one, 15% | 5 | 0.6 | the same | L14 |
| selection | the box previews: unticked, the band goes before Save | 10 | 1.3 | look "the dialog previews its draft on the board" | N1, S13 |
| selection | Copy then Paste settings in a fresh page carries it | 21 | 4.4 | unit "Copy settings writes every setting"; the new paste test | L10, L11 |
| corner-name | the box previews and Cancel puts it back; ... a reload keeps it | 24 | 4.8 | look "the dialog previews its draft"; unit tests of the saved settings | N1, S13 |
| settings | Cancel changes nothing on the board or in storage | 12 | 2.1 | look "the dialog previews its draft" | L25, S13 |
| settings | a malformed saved setting reads as its default | 9 | 1.4 | the unit test of the same name. The live test stays green with the bug | L15 |
| settings | the four side keys an older version saved | 7 | 1.2 | unit upgradeSaved; "keeps its look, saved as its own settings" still runs the upgrade on the page | L16 |

The menu-open file was the only real-browser test that a resize or a lost focus closes this script's menu, so the button file
keeps one: "the open menu closes on a window resize and on lost focus".

Also gone, used only by the deleted tests: the menu-open file's helpers and its entry in `live/file-seconds.json`, the selection
file's Dark Page group, and unused imports. The script no longer exports `labelOf` and `fixedNumbers`, which only those tests
read.

## Planted again without the 54

Each of the 54 bugs and 60 breaks was planted alone on the tree without the deleted tests. The unit tests ran first, then the live
file most likely to catch it, then every live file of the script. Every one turned a remaining test red on an assertion about that
behavior or on a wait for it. B1810 ran in Firefox. L3 (resize) and L4 (lost focus) were run separately in Chromium, and each
turned the kept menu test red.

The review of the deletion (#2047) then found two breaks outside this list that only a deleted test caught. Kept tests now cover
them:

- labelled cells picked last corner first are saved unsorted, so the choice is lost: "Choose labelled cells… takes two presses in
  either order" of the range file;
- the dialog's boxes for the corner name and the highlight show nothing before Save: "is off by default, and the dialog
  previews..." of the corner-name file.

## Tests kept that looked redundant

- unit "r1c1For: with no pick, a malformed range", "loadPick: a malformed saved pick", "cellsName with a range: the count" (U29)
  and "bandRuns: with art past the grid" (U27): each is the only test that catches some fault.
- unit "migrateSides: a choice already saved stands": the only one that catches the old side keys winning over a saved choice
  (U12). It should be a row of the upgradeSaved test, since only tests call `migrateSides` by itself.
- unit "forgetPick: an index entry left with no saved row": the only one that catches U17. It tests `lib/puzzle-index.js` and
  belongs in `lib/puzzle-index.test.js`.
- unit "the dialog names the highlight" and live "the dialog names it" check the same words. One of the two could still go.
- live "Restore defaults turns it back on": the only one that catches Restore defaults leaving the highlight off (N2).

## Tests that should become rows of one parameterized test

| Now | Rows |
|---|---|
| the saved settings: key, value, refused values | 11 |
| fitDecision: the last extent, the new one, the view | 13 |
| cellsName: the cells, the range, the letters | 11 |
| cellsTouching | 8 |
| SudokuPad lacks a call | 6 |
| old side keys (migrateSides, upgradeSaved) | 5 |
| bandRects: sides and art | 4 |
| sideLabels with letters | 3 |
| live range: Escape, and a press that is no cell, each end the range pick | 2 |

The unit rows come from the earlier trial's draft, which was written before the deletions. Two live tests are already
parameterized and have rows that proved nothing more here: the three "with Dark Page" rows of the refit file (3.5 s; L26 turned
all six rows red together), and two of the three rows of "on the ring puzzle, no white outside the grid" in the band file (1.8 s;
P26 and P29 also turned rows of the band file's first test red). Still there.

## Breaks used as proof

| Id | What the player sees | Still caught by |
|---|---|---|
| U1 | label 1 reads 2 | unit: sideLabels: every row and column of an outer ring is labelled, 0 before label 1 and on past ... |
| U2 | r1c1 is the range's last cell | unit: numberingOf: with nothing picked, r1c1 is where SudokuPad puts it, every cell is labelled, a... |
| U3 | bands on sides that are off | unit: bandRects: a band for each side that is on, the grid's edge to `band` outside it, and a corn... |
| U4 | bands fill the corner beside a side that is off | unit: bandRects: a band for each side that is on, the grid's edge to `band` outside it, and a corn... |
| U5 | Highlight's label is reworded | unit: the dialog names the highlight "Highlight selected rows and columns" |
| U6 | highlight saved under a new key | unit: Highlight selected rows and columns is kept under its own key, off as a saved false and on a... |
| U7 | light numbers on a Light frame under Dark Page | unit: buildCss: a Light frame under Dark Page is the normal page: the band color, dark numbers, no... |
| U8 | the default numbers stay gray on the dark frame | unit: buildCss: on a new install the band is the page's white and the numbers gray, or Dark Page's... |
| U9 | the bands keep the Band color on the dark frame | unit: buildCss: on a new install the band is the page's white and the numbers gray, or Dark Page's... |
| U10 | all four old sides on becomes 2 sides | unit: migrateSides: a choice already saved stands, and a malformed old value reads as on |
| U11 | an unreadable old side reads as off | unit: migrateSides: a choice already saved stands, and a malformed old value reads as on |
| U12 | old side keys win over a choice already saved | unit: migrateSides: a choice already saved stands, and a malformed old value reads as on |
| U13 | a refused choice drops the old side keys | unit: upgradeSaved: 4 sides from the old keys survive a refused mark and a refused choice |
| U14 | with no pick, r1c1 is the top left | unit: numberingOf: with nothing picked, r1c1 is where SudokuPad puts it, every cell is labelled, a... |
| U15 | a pick is saved as a range's record | unit: saveLabelledRange, loadLabelledRange and forgetLabelledRange: a puzzle's range is its own en... |
| U16 | Reset r1c1 does nothing | unit: forgetPick: an index entry left with no saved row is removed too, so it takes none of the 50... |
| U17 | an index entry with no saved row is left | unit: forgetPick: an index entry left with no saved row is removed too, so it takes none of the 50... |
| U18 | a malformed index stops the save | unit: a malformed index is kept aside, the save goes on and Reset still forgets |
| U19 | the dropped puzzle is the newest | unit: touchIndex: the 51st puzzle drops the oldest; an old puzzle moves to the newest end |
| U20 | art that stops inside the grid pulls the labels in over the cells | unit: frameHole: the grid and the art drawn past it, on every side, whether or not that side is on |
| U21 | opposite sides take the smaller reach | unit: pairedReach: how far each pair of opposite sides stands out for the boxes drawn, the grid be... |
| U22 | only the rows are banded | unit: selectionBands: several cells band every row and every column they hold, each once |
| U23 | a pen corner mark swaps row and column | unit: penSpot: an edge X, SudokuPad's or Pen Tool Extras', is the middle of its edge |
| U24 | letters without the setting | unit: sideLabels: every row and column of an outer ring is labelled, 0 before label 1 and on past ... |
| U25 | with no range nothing is labelled | unit: sideLabels: every row and column of an outer ring is labelled, 0 before label 1 and on past ... |
| U26 | labels ignore their ink's left edge | unit: labelPlacements: a side whose drawing reaches past the grid has its band and labels wholly b... |
| U27 | the runs start at the grid, not at the band moved out past art | unit: bandRuns: with art past the grid, each line is at the far end of its band, which sits past t... |
| U28 | a column cut off by the range keeps its label | unit: sideLabels with a range: rows and columns outside it have no label, the letters still decide... |
| U29 | the corner name counts cells outside the range | unit: cellsName with a range: the count is of the cells inside it, a cut-off cell not counted (#1346) |
| U30 | a lone 0 or -1 ring: letters off by one | unit: numberingOf: the range is named by the numbers on the board, counted from r1c1, letters incl... |
| L1 | letting go of a hold also turns the labels off | unit: a hold on the button proper opens the menu and the release does not also do the script's own... |
| L2 | a right click opens no menu | unit: a right click on the button opens the menu once and shows no browser menu; only the left but... |
| L3 | a window resize leaves the menu open | live: the open menu closes on a window resize and on lost focus |
| L4 | a lost focus leaves the menu open | live: the open menu closes on a window resize and on lost focus |
| L5 | a held Enter on the arrow flickers the menu | unit: Enter or Space on the focused arrow opens the menu and focuses its first item; a held key do... |
| L6 | Escape on the swatch loses the keyboard focus | unit: a close gives the button the focus of a field the keyboard reached, and not that of a field ... |
| L7 | a pick leaves its fill on the board | live: Choose r1c1… closes the menu and a press on a cell puts label 1 on its row and column; pick ... |
| L8 | a malformed saved pick is used | unit: loadPick: a malformed saved pick reads as no pick, is kept aside, and throws nothing |
| L9 | labelled cells picked last corner first do nothing | unit: rangeOfCells: two cells in either order are the first and the last corner of the rectangle b... |
| L10 | Copy leaves out the highlight | unit: Copy settings writes every setting by its key, and Paste takes good values and skips bad ones |
| L11 | a pasted setting is not applied | live: a paste of one setting keeps the others as they were saved |
| L13 | the highlight is far too dark | unit: highlightFill: unset is the light band's or the dark frame's own tint, a chosen color is opa... |
| L14 | the dark highlight is far too bright | unit: highlightFill: unset is the light band's or the dark frame's own tint, a chosen color is opa... |
| L15 | any saved number of sides is used | unit: a malformed saved setting reads as its default, the others stand, and the bad value is kept ... |
| L16 | all four old sides on becomes 2 sides | unit: migrateSides: a choice already saved stands, and a malformed old value reads as on |
| L17 | the top labels sit a band too far out | unit: labelPlacements: each side's labels sit across the middle of the band it is given, and a sid... |
| L18 | the menu offers 3 sides | unit: renderMenu: two radio rows with the saved sides checked, and Settings… the last row |
| L19 | a redraw drops the highlight and the name | live: follows a picked r1c1 cell and works with 2 sides |
| L20 | the numbers take SudokuPad's outline | unit: buildCss: the label numbers take no stroke, whatever SudokuPad's rule for board text says, o... |
| L21 | only the first selected cell is banded | unit: selectionBands: several cells band every row and every column they hold, each once |
| L22 | SudokuPad's rule for r1c1 is ignored | unit: numberingOf: with nothing picked, r1c1 is where SudokuPad puts it, every cell is labelled, a... |
| L23 | the board is not refitted when the labels take less room | unit: fitDecision: labels drawn back from any one side of their last extent fit the board |
| L24 | the board is refitted on every change | unit: fitDecision: the first draw is a change, and fits the board only when it reaches past the view |
| L25 | Cancel leaves the unsaved look on the board | live: the dialog previews its draft on the board; Cancel, Escape and a close put the saved look ba... |
| L26 | a refit is not asked for when labels reach past the box | unit: fitDecision: the first draw is a change, and fits the board only when it reaches past the view |
| N1 | nothing changed in the dialog shows before Save | live: the dialog previews its draft on the board; Cancel, Escape and a close put the saved look ba... |
| N4 | the menu moves under a drag of the slider | unit: a refit under a drag of an input in the menu waits for the release to place the menu, and do... |
| N5 | Enter on the arrow leaves the focus on it | unit: Enter or Space on the focused arrow opens the menu and focuses its first item; a held key do... |
| N6 | a keyboard pick in the menu loses the focus | unit: a redraw hands a focused item's focus to the item in its place, and takes none that was else... |
| N2 | Restore defaults leaves the highlight off | live: Restore defaults turns it back on, and Cancel leaves it as saved |

L5, L8, L15 and N4 turned only unit tests red: the live tests that seemed to be about them stayed green, and are among the deleted
ones. A sixty-first break, L12 (the dialog's preview no longer asks for the selection to be drawn again), turned nothing red
before or after the deletion and proves nothing: the labels' own redraw also draws the selection.

## Not checked

- Bugs the unit tests caught were not run against the live tests, except where a break repeats them, or L3 and L4.
- Live tests ran in Chromium only, except B1810.
- The button file's tests for a failing menu, install and state (2.0 s) may repeat the look file's; this was not tested, so they
  stay.
- A real SudokuPad, a real Tampermonkey and other browsers.
- A bug outside this list. 54 bugs, chosen by one reader, are a sample.
