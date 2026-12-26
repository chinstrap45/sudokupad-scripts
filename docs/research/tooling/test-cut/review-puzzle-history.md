# Test review: Puzzle History

The fifth script of the review in #2014, done on 2026-12-26 at `6f755209`. Of the 15 tests and 2 rows listed, a second reader took one
test off; the other 14 tests and the 2 rows are deleted (Chris, 2026-12-26, #2156).

## Result

- 224 bugs planted. 101 are caught by the unit tests, 88 by the live tests, 27 by nothing. The last 8 turned nothing red because
  they have no effect a player can see.
- Each of the 27 misses now has a test: 3 new live tests, 2 new unit tests, and lines in older ones.
- Two real bugs were found in the script. They are under "Bugs in the script": #2155, fixed with the deletions, and #2147, fixed before them.
- 15 tests and 2 rows of parameterized tests were listed as redundant: 8 unit tests (76 lines, well under 1 second), and 7 live tests with 2 rows
  (78 lines, 24.5 seconds of test time out of 209).
- With those out of a scratch copy, 216 of the bugs and the 12 breaks used as proof were planted again. Each turned a remaining test
  red, and the copy without them passes clean (596 unit and 70 live tests).
- Lines are the tests' own, without the blank line after each. Seconds are the sum of each test's own time in one clean run of the dev
  tests. Three tests of the file run at once (209 seconds took 77), so a run saves about a third of that.

## Bugs in the script

1. **After a removal, an older file is offered over newer progress.** Seen in a browser. Play a puzzle, Save all, play on, Remove it, load
   the older file, open the puzzle: the restore bar offers the file's copy, though SudokuPad's own save is newer. Restore would lose
   the newer play, and new play is not backed up until the bar is answered. In `writesFor` (`src/puzzle-history/backups.js`) a loaded
   copy is marked to be offered whenever it differs from the held one, and a removed puzzle has none held. SudokuPad's own save is not
   compared. `docs/puzzle-history.md` says the bar shows only when SudokuPad's own save is older.
   The fix also copies SudokuPad's newer save again as the file is loaded, and counts no save that holds only clicks as newer.
2. **With the storage full, a puzzle removed in one tab comes back from another.** Seen by calling the modules, not in a browser. Tab A
   holds a refused write of the puzzle. Tab B removes the puzzle, which makes room. A's next copy run writes the refused value back
   without looking at the removal marker (the refused writes in `copier`, `src/puzzle-history/backups.js`).

The review added no test for either, since it would have been red. Each fix has its own.

## How it was done

The list of bugs was written from the help page, `docs/puzzle-history.md`, the closed bug issues and the code before any test was
opened. Each bug was planted alone in a scratch copy of `src/` and the script was built. The unit tests ran first (602). When they
stayed green, the script's live file ran (76 tests). The 8 bugs that nothing caught and that no test could be written for also ran together
against the Megapack, Digit Restyle, startup and Large Puzzle Tools live files. The one red there was the Megapack's version check,
which any changed build turns red.

Ids: P is a promise on a help page, B a past bug by its issue number, S a way of losing or spoiling saved work, R a break made as proof for the
list. #1950 and #2116 were open and known then, so they are not counted as misses.

All live runs used the recording of SudokuPad, offline, in headless Chromium. Nothing asked logic-masters.de for a page.

The four bugs to look for first, found in the scripts before this one:

- A paste of one setting resets the others: does not apply, the script has no settings.
- Save in one tab writes back what another tab changed: S2 (a removed puzzle brought back by another tab), caught by a unit test.
- Two tabs writing at once: caught where the tests look. Bug 2 above came from this question.
- A write that throws halfway: P31 (a Restore with no room reloads as if it had worked) was missed. S5 was caught.

## The bugs planted

"Red" is how many tests failed in the run that caught it. The last column names a remaining test that fails for the bug with the list
out. A name in front of a colon is the test file: `live` is `live/puzzle-history/puzzle-history.live.mjs`, `unit` is
`test/puzzle-history.test.js` and `unit backups` is `test/puzzle-history-backups.test.js`.

| Id | What the player sees | Caught by | Red | First red test | Still caught by |
|---|---|---|---|---|---|
| P1 | progress saved before the script was there is not copied when the page loads | **nothing** | 0 |  | live: a puzzle that has its progress is copied as its page loads and offered nothing |
| P2 | switching away from the tab copies nothing | live | 13 | live: after a move, leaving and clearing the site, the puzzle offers the bar and Restore brin... | live: fog: twins that differ only in what the fog hides have the same picture, before and aft... |
| P3 | progress is not copied every 60 seconds | **nothing** | 0 |  | live: with the page left alone, progress is copied by what runs every 60 seconds |
| P4 | opening the list does not copy first, so the open puzzle is missing | live | 6 | live: a fresh puzzle played and listed within the minute has its row, with no tab switch or p... | live: after a move the open puzzle's row shows its board with that digit, drawn and shown wit... |
| P5 | leaving the page copies nothing at pagehide | live | 16 | live: after a move, leaving and clearing the site, the puzzle offers the bar and Restore brin... | live: a move made while the bar is up does not replace the copy, and after × it does |
| P6 | an older save replaces the newer copy | unit | 2 | unit backups: the copier leaves the keys it is told to hold, and an older save never replaces a newer... | unit backups: the copier leaves the keys it is told to hold, and an older save never replaces a newer... |
| P7 | a newer save never replaces the copy | unit | 6 | unit backups: the copier copies a saved value once, and a key whose copy is current writes nothing again | unit backups: the copier copies a saved value once, and a key whose copy is current writes nothing again |
| P8 | Text Anywhere notes are not copied | unit | 4 | unit backups: the copier copies a saved value once, and a key whose copy is current writes nothing again | unit backups: the copier copies a saved value once, and a key whose copy is current writes nothing again |
| P9 | the notes' change records are not copied | unit | 1 | unit: saved progress, Text Anywhere notes, changes and index are copied, and nothing else | unit: saved progress, Text Anywhere notes, changes and index are copied, and nothing else |
| P10 | Text Anywhere's index is not copied | unit | 2 | unit backups: the copier copies the notes index merged with the puzzles it already held | unit: saved progress, Text Anywhere notes, changes and index are copied, and nothing else |
| P11 | the restore bar does not say when the copy was saved | live | 2 | live: after a move, leaving and clearing the site, the puzzle offers the bar and Restore brin... | live: opening a loaded puzzle over an older SudokuPad save offers the bar, a move made while ... |
| P12 | a puzzle that lost its progress shows no bar | live | 12 | live: a row opens its puzzle in this tab, and the list is the same after the site's data is c... | live: a row opens its puzzle in this tab, and the list is the same after the site's data is c... |
| P13 | a loaded copy newer than SudokuPad's own save shows no bar | live | 4 | live: the bar comes back after a clicked cell and a reload, the backup is kept, and Restore b... | live: the bar comes back after a clicked cell and a reload, the backup is kept, and Restore b... |
| P14 | Restore leaves out the notes | unit | 1 | unit: one puzzle's restore takes its progress, notes and place in the index, and no other puz... | unit: one puzzle's restore takes its progress, notes and place in the index, and no other puz... |
| P15 | Restore over no save replaces notes written since | unit | 2 | unit: a restore writes saved progress over what is there, notes that are missing, and merges ... | unit: a restore writes saved progress over what is there, notes that are missing, and merges ... |
| P16 | Restore over an older save keeps that save's notes | live | 1 | live: opening a loaded puzzle over an older SudokuPad save offers the bar, a move made while ... | live: opening a loaded puzzle over an older SudokuPad save offers the bar, a move made while ... |
| P17 | a move made while the bar is up wins over Restore | unit | 2 | unit: a restore writes saved progress over what is there, notes that are missing, and merges ... | unit: a restore writes saved progress over what is there, notes that are missing, and merges ... |
| P18 | a restored puzzle is not put back in Text Anywhere's index | unit | 1 | unit: a restore writes saved progress over what is there, notes that are missing, and merges ... | unit: a restore writes saved progress over what is there, notes that are missing, and merges ... |
| P19 | Restore writes the progress but the board stays as it was | live | 9 | live: after a move, leaving and clearing the site, the puzzle offers the bar and Restore brin... | live: Restore after a move made while the bar was up brings back the copy, not the move |
| P20 | SudokuPad's own save at the reload writes over the restored progress | unit | 1 | unit: a restore's rewrite at pagehide writes every value again, and every written key is held... | unit: a restore's rewrite at pagehide writes every value again, and every written key is held... |
| B2039a | after one move the restore bar is gone at the next visit and the copy lost | live | 3 | live: the bar comes back after a clicked cell and a reload, the backup is kept, and Restore b... | live: the bar comes back after a clicked cell and a reload, the backup is kept, and Restore b... |
| P22 | play while a loaded copy waits for its answer replaces the copy | unit | 2 | unit backups: a copy loaded from a file waits for the restore bar: the copier leaves it and its notes... | unit backups: a copy loaded from a file waits for the restore bar: the copier leaves it and its notes... |
| P23 | a dismissed bar comes back at every visit | live | 4 | live: a dismissed offer does not come back for the same copy | live: × ends the bar for that copy after a click and a reload, and new play is backed up agai... |
| P24 | after × new play is not backed up on that page | live | 3 | live: a move made while the bar is up does not replace the copy, and after × it does | live: a move made while the bar is up does not replace the copy, and after × it does |
| P25 | after × new play is never backed up again | live | 4 | live: a move made while the bar is up does not replace the copy, and after × it does | live: a move made while the bar is up does not replace the copy, and after × it does |
| P26 | after one × a later loss of newer progress shows no bar | **nothing** | 0 |  | live: × ends the bar for that copy after a click and a reload, and new play is backed up agai... |
| B2039b | an old bar restores older progress over newer | live | 1 | live: an old bar's Restore brings back the newest backup, not the one it was made for (#2039) | live: an old bar's Restore brings back the newest backup, not the one it was made for (#2039) |
| B2040a | a puzzle only clicked in is copied, listed and offered | unit | 1 | unit: a click, an Escape, a highlight and an unpause are no move: a progress holding only tho... | unit: a click, an Escape, a highlight and an unpause are no move: a progress holding only tho... |
| B2040b | a click after a removal brings the puzzle back | unit | 1 | unit: a click, an Escape, a highlight and an unpause are no move: a progress holding only tho... | unit: a click, an Escape, a highlight and an unpause are no move: a progress holding only tho... |
| B1908 | a late Start Puzzle brings a removed puzzle back | unit | 1 | unit: pause and unpause entries are no move: a removed puzzle stays removed after a late Star... | unit: pause and unpause entries are no move: a removed puzzle stays removed after a late Star... |
| P31 | a Restore the browser has no room for reloads as if it had worked | **nothing** | 0 |  | live: after a move, leaving and clearing the site, the puzzle offers the bar and Restore brin... |
| P32 | no button by the timer | live | 5 | live: sits directly left of the timer, outside it, and a press opens the list without pausing... | live: sits directly left of the timer, outside it, and a press opens the list without pausing... |
| P33 | the button is inside the timer: Hide Timer hides it and a press pauses | live | 3 | live: sits directly left of the timer, outside it, and a press opens the list without pausing... | live: sits directly left of the timer, outside it, and a press opens the list without pausing... |
| P34 | the button covers the top bar where there is no room for its words | live | 1 | live: shows its words where there is room, and only the icon, named, where there is none | live: shows its words where there is room, and only the icon, named, where there is none |
| P35 | the icon-only button has no tooltip | live | 2 | live: shows its words where there is room, and only the icon, named, where there is none | live: shows its words where there is room, and only the icon, named, where there is none |
| P36 | the words never come back once the bar has room again | live | 2 | live: shows its words where there is room, and only the icon, named, where there is none | live: shows its words where there is room, and only the icon, named, where there is none |
| P37 | no first-run bar | live | 2 | live: a first run shows a bar pointing at the button, and after Open Puzzle History it never ... | live: a first run shows a bar pointing at the button, and after Open Puzzle History it never ... |
| P38 | the first-run bar points at the settings and not at the button | live | 2 | live: a first run shows a bar pointing at the button, and after Open Puzzle History it never ... | live: a first run shows a bar pointing at the button, and after Open Puzzle History it never ... |
| P39 | the entry in settings does not open the list | live | 47 | live: lists three puzzles newest last played first, with title, setter, state and date, and f... | live: lists three puzzles newest last played first, with title, setter, state and date, and f... |
| P40 | title and setter are swapped | unit | 1 | unit: a record removed while its puzzle is open is written again by the next copy, with the t... | unit: opening a puzzle with no id by another link resets solved, and a puzzle with an id keep... |
| P41 | a row's link is not the address the puzzle was opened at | unit | 1 | unit: the puzzle list has one row a progress copy, newest last played first, with its record ... | unit: the puzzle list has one row a progress copy, newest last played first, with its record ... |
| P42 | a row with no record links by the puzzle's own id, not its short link | unit | 1 | unit: the puzzle list has one row a progress copy, newest last played first, with its record ... | unit: the puzzle list has one row a progress copy, newest last played first, with its record ... |
| P43 | a row with an odd id has a broken link | unit | 2 | unit: the puzzle list has one row a progress copy, newest last played first, with its record ... | unit: the puzzle list has one row a progress copy, newest last played first, with its record ... |
| P44 | the search misses setters | unit | 1 | unit: the search keeps the rows whose title or setter holds the typed text, case ignored | unit: the search keeps the rows whose title or setter holds the typed text, case ignored |
| P45 | the search minds upper case | unit | 1 | unit: the search keeps the rows whose title or setter holds the typed text, case ignored | unit: the search keeps the rows whose title or setter holds the typed text, case ignored |
| P46 | a space after the search word finds nothing | unit | 1 | unit: the search keeps the rows whose title or setter holds the typed text, case ignored | unit: the search keeps the rows whose title or setter holds the typed text, case ignored |
| P47 | the tabs' counts do not follow the search | live | 2 | live: lists three puzzles newest last played first, with title, setter, state and date, and f... | live: lists three puzzles newest last played first, with title, setter, state and date, and f... |
| P49 | Recent holds 30 days, not 90 | unit | 1 | unit: a puzzle last played 90 days ago or less is in Recent and in its state's tab, and an ol... | unit: a puzzle last played 90 days ago or less is in Recent and in its state's tab, and an ol... |
| P50 | In progress and Solved hold old puzzles too | unit | 2 | unit: a puzzle last played 90 days ago or less is in Recent and in its state's tab, and an ol... | unit: a puzzle last played 90 days ago or less is in Recent and in its state's tab, and an ol... |
| P52 | the list opens sorted by title | live | 7 | live: lists three puzzles newest last played first, with title, setter, state and date, and f... | live: lists three puzzles newest last played first, with title, setter, state and date, and f... |
| P53 | untitled puzzles come first in the title sort | unit | 1 | unit: rows sort by last played, by title and by difficulty, untitled and unrated ones last | unit: rows sort by last played, by title and by difficulty, untitled and unrated ones last |
| P55 | the difficulty sort puts the easiest first | unit | 1 | unit: rows sort by last played, by title and by difficulty, untitled and unrated ones last | unit: rows sort by last played, by title and by difficulty, untitled and unrated ones last |
| P56 | the difficulty sort puts unrated puzzles first | unit | 1 | unit: rows sort by last played, by title and by difficulty, untitled and unrated ones last | unit: rows sort by last played, by title and by difficulty, untitled and unrated ones last |
| P57 | picking a sort changes nothing until something else redraws the list | live | 2 | live: the list opens sorted by last played, and sorts by title and by difficulty | live: the list opens sorted by last played, and sorts by title and by difficulty |
| P58 | a board with no solution and a conflict is marked Solved | live | 1 | live: a dialog that does not claim a solve does not mark the row solved | unit: a puzzle is solved by SudokuPad's dialogs, a conflict without a solution aside, and at ... |
| P58b | a puzzle with a solution and a conflict is never marked Solved | **nothing** | 0 |  | unit: a puzzle is solved by SudokuPad's dialogs, a conflict without a solution aside, and at ... |
| P59 | SudokuPad's "already solved" dialog does not mark the puzzle Solved | live | 1 | live: reloading a solved puzzle that shows "already solved" marks its row solved | unit: a puzzle is solved by SudokuPad's dialogs, a conflict without a solution aside, and at ... |
| P60 | solving a puzzle does not mark it Solved | live | 6 | live: solving a puzzle marks its row solved | unit: a puzzle is solved by SudokuPad's dialogs, a conflict without a solution aside, and at ... |
| P61 | a puzzle that opens already solved is not marked Solved | live | 2 | live: added to a page whose solved puzzle is already up, it records the title and the solved ... | unit: a puzzle is solved by SudokuPad's dialogs, a conflict without a solution aside, and at ... |
| P61b | with Hide Already Solved off a completed board is marked Solved with no dialog | **nothing** | 0 |  | unit: a puzzle is solved by SudokuPad's dialogs, a conflict without a solution aside, and at ... |
| P62 | opening a solved puzzle again makes it In progress | unit | 2 | unit: opening a puzzle with no id by another link resets solved, and a puzzle with an id keep... | unit: opening a puzzle with no id by another link resets solved, and a puzzle with an id keep... |
| P63 | solving one puzzle with no id marks the next one solved | unit | 1 | unit: opening a puzzle with no id by another link resets solved, and a puzzle with an id keep... | unit: opening a puzzle with no id by another link resets solved, and a puzzle with an id keep... |
| P64 | a puzzle never seen open does not read Unknown puzzle | live | 5 | live: lists three puzzles newest last played first, with title, setter, state and date, and f... | live: lists three puzzles newest last played first, with title, setter, state and date, and f... |
| P65 | an unknown puzzle shows its long link and not its short id | live | 2 | live: Find missing titles asks SudokuPad only on a press, one request at a time for the rows ... | live: Find missing titles asks SudokuPad only on a press, one request at a time for the rows ... |
| P66 | an opened puzzle with no title is Not known | unit | 1 | unit: a row is solved by its solved record, in progress once its title is recorded, and not k... | unit: a row is solved by its solved record, in progress once its title is recorded, and not k... |
| P67 | a second puzzle loaded in the same page gets no title | live | 2 | live: Remove deletes the puzzle's copies, record and picture, keeps the site's save and notes... | unit: opening a puzzle with no id by another link resets solved, and a puzzle with an id keep... |
| P68 | Find missing titles shows with nothing to find | live | 3 | live: by keyboard alone, the search, the tabs, the sort, a row, Help and Close are all reache... | live: by keyboard alone, the search, the tabs, the sort, a row, Help and Close are all reache... |
| P69 | one press asks for the rows off the screen too | live | 2 | live: Find missing titles asks SudokuPad only on a press, one request at a time for the rows ... | live: Find missing titles asks SudokuPad only on a press, one request at a time for the rows ... |
| P70 | a second press while it runs asks for the same titles twice | **nothing** | 0 |  | live: while Find missing titles waits: a second press asks nothing more, a row named under th... |
| B1910a | a title held in the cages is not found | unit | 1 | unit titles: a lookup nobody interrupts saves every answer | unit titles: a lookup nobody interrupts saves every answer |
| B1910b | a puzzle at one of the older addresses is not found | live | 2 | live: Find missing titles names a puzzle whose title is only in its cages, and one only an ol... | unit titles: an answer for a puzzle removed during the lookup saves nothing, so Undo brings the reco... |
| P73 | a puzzle SudokuPad answered with no title is asked about again | live | 1 | live: Find missing titles asks SudokuPad only on a press, one request at a time for the rows ... | live: Find missing titles asks SudokuPad only on a press, one request at a time for the rows ... |
| P74 | a row that could not be named does not say so | live | 2 | live: Find missing titles asks SudokuPad only on a press, one request at a time for the rows ... | live: Find missing titles asks SudokuPad only on a press, one request at a time for the rows ... |
| B1910c | a second press asks for the failed rows again and never goes on | live | 2 | live: Find missing titles asks SudokuPad only on a press, one request at a time for the rows ... | live: Find missing titles says in the row that a puzzle could not be named, skips it at later... |
| P76 | a failed row is not tried again when the list is opened anew | live | 2 | live: Find missing titles asks SudokuPad only on a press, one request at a time for the rows ... | live: Find missing titles asks SudokuPad only on a press, one request at a time for the rows ... |
| P77 | a removal forgets which titles failed | live | 1 | live: Find missing titles says in the row that a puzzle could not be named, skips it at later... | live: Find missing titles says in the row that a puzzle could not be named, skips it at later... |
| P78 | a press with only rows further down to name does nothing | live | 2 | live: Find missing titles asks SudokuPad only on a press, one request at a time for the rows ... | live: Find missing titles asks SudokuPad only on a press, one request at a time for the rows ... |
| P79 | a puzzle named by Find missing titles turns In progress | unit | 1 | unit titles: a lookup nobody interrupts saves every answer | unit titles: a lookup nobody interrupts saves every answer |
| P79b | a found title is gone when the list opens again | unit | 1 | unit titles: a lookup nobody interrupts saves every answer | unit titles: a lookup nobody interrupts saves every answer |
| P80 | opening the list asks for titles with no press | live | 4 | live: a title found for a row stays through the next search (the row cache follows an answer,... | live: a title found for a row stays through the next search (the row cache follows an answer,... |
| P81 | a row that gets its title while focused loses the focus | **nothing** | 0 |  | live: while Find missing titles waits: a second press asks nothing more, a row named under th... |
| P82 | a title found for one puzzle with no id shows on another's row | unit | 1 | unit: a row takes the title and setter looked up under its own short id, stays Not known, and... | unit: a row takes the title and setter looked up under its own short id, stays Not known, and... |
| P83 | players' rating is blue and the estimate red | live | 2 | live: a row's difficulty is five stars, red when rated and blue when only the setter's estima... | live: a row's difficulty is five stars, red when rated and blue when only the setter's estima... |
| P84 | the stars' tooltip calls an estimate a rating | live | 2 | live: a row's difficulty is five stars, red when rated and blue when only the setter's estima... | live: a row's difficulty is five stars, red when rated and blue when only the setter's estima... |
| P84b | the stars show the empty ones as filled | live | 2 | live: a row's difficulty is five stars, red when rated and blue when only the setter's estima... | live: a row's difficulty is five stars, red when rated and blue when only the setter's estima... |
| P85 | a later rating does not replace the first one seen | live | 2 | live: after its Logic Masters page opens, a puzzle played from its short link shows that diff... | live: after its Logic Masters page opens, a puzzle played from its short link shows that diff... |
| P86 | a link in a comment takes the page's difficulty | unit | 1 | unit: a link to another site, to SudokuPad's root or too long to be a short id, and one in a ... | unit: a link to another site, to SudokuPad's root or too long to be a short id, and one in a ... |
| P87 | a level picture above the difficulty column is read | unit | 1 | unit: a page with no difficulty picture, or one that is no puzzle page, gives nothing | unit: a page with no difficulty picture, or one that is no puzzle page, gives nothing |
| P88 | a ?puzzleid= link gets no difficulty | unit | 1 | unit: a Logic Masters puzzle page gives its difficulty and the id of each SudokuPad link in t... | unit: a Logic Masters puzzle page gives its difficulty and the id of each SudokuPad link in t... |
| P89 | a link with &amp; in it gets no difficulty | unit | 1 | unit: a Logic Masters puzzle page gives its difficulty and the id of each SudokuPad link in t... | unit: a Logic Masters puzzle page gives its difficulty and the id of each SudokuPad link in t... |
| P90 | a link to crackingthecryptic.com gets no difficulty | unit | 1 | unit: a Logic Masters puzzle page gives its difficulty and the id of each SudokuPad link in t... | unit: a Logic Masters puzzle page gives its difficulty and the id of each SudokuPad link in t... |
| P91 | a link that carries the whole puzzle is saved as an id | unit | 1 | unit: a link to another site, to SudokuPad's root or too long to be a short id, and one in a ... | unit: a link to another site, to SudokuPad's root or too long to be a short id, and one in a ... |
| P92 | a puzzle opened by its own id shows no difficulty | unit | 1 | unit: a row takes the difficulty saved under its short id or its puzzle id, and has none when... | unit: a row takes the difficulty saved under its short id or its puzzle id, and has none when... |
| P92b | a puzzle played from a short link shows no difficulty | unit | 1 | unit: a row takes the difficulty saved under its short id or its puzzle id, and has none when... | unit: a row takes the difficulty saved under its short id or its puzzle id, and has none when... |
| P93 | nothing is read on a Logic Masters page | live | 2 | live: after its Logic Masters page opens, a puzzle played from its short link shows that diff... | live: after its Logic Masters page opens, a puzzle played from its short link shows that diff... |
| P95 | a solved puzzle has no green tick | live | 2 | live: Undo brings back everything as it was, picture and solved mark included | live: Undo brings back everything as it was, picture and solved mark included |
| P96 | the picture is drawn again every minute with nothing changed | live | 1 | live: drawing a picture leaves the board as it was, and draws again only when the progress ch... | live: drawing a picture leaves the board as it was, and draws again only when the progress ch... |
| P97 | the picture never changes once drawn | live | 5 | live: fog: twins that differ only in what the fog hides have the same picture, before and aft... | live: fog: twins that differ only in what the fog hides have the same picture, before and aft... |
| P98 | a picture is taken before the fog is drawn | live | 2 | live: fog: a board with part of the fog missing, or one still fading, gets no picture | live: fog: a board with part of the fog missing, one still fading, or one whose saved moves a... |
| P99 | puzzles in Older keep their pictures | live | 1 | live: a puzzle in Older has its picture deleted, and opening it draws a new one | live: a puzzle in Older has its picture deleted, and opening it draws a new one |
| P100 | opening an old puzzle drops its picture | nothing, no effect | 0 |  | not planted again |
| P101 | the open puzzle's row has no picture until the list is opened again | live | 2 | live: after a move the open puzzle's row shows its board with that digit, drawn and shown wit... | live: after a move the open puzzle's row shows its board with that digit, drawn and shown wit... |
| P102 | the picture shows the selected cells | **nothing** | 0 |  | live: neither the solution stored with a puzzle nor the cell selected changes its picture |
| P103 | the picture of a wide board is squashed | live | 1 | live: fog: twins that differ only in what the fog hides have the same picture, before and aft... | live: fog: twins that differ only in what the fog hides have the same picture, before and aft... |
| P104 | Select all ticks rows the search hides | live | 1 | live: ticking a row turns the search row into the bar with no jump in the list; Select all ta... | live: ticking a row turns the search row into the bar with no jump in the list; Select all ta... |
| P105 | Shift-click ticks one row only | live | 1 | live: ticking a row turns the search row into the bar with no jump in the list; Select all ta... | live: ticking a row turns the search row into the bar with no jump in the list; Select all ta... |
| P106 | changing tab keeps the ticks | **nothing** | 0 |  | live: ticking a row turns the search row into the bar with no jump in the list; Select all ta... |
| P107 | a ticked row the search hides stays ticked, and Remove takes it | nothing, no effect | 0 |  | not planted again |
| P108 | Cancel leaves the ticks | live | 1 | live: ticking a row turns the search row into the bar with no jump in the list; Select all ta... | live: ticking a row turns the search row into the bar with no jump in the list; Select all ta... |
| P109 | Remove leaves the puzzle's record | unit | 3 | unit backups: an undo that the full storage will not take back leaves the puzzle removed, with nothin... | unit backups: an undo that the full storage will not take back leaves the puzzle removed, with nothin... |
| P110 | Remove leaves the puzzle's picture | live | 6 | live: Remove deletes the puzzle's copies, record and picture, keeps the site's save and notes... | live: Remove deletes the puzzle's copies, record and picture, keeps the site's save and notes... |
| P111 | Remove deletes SudokuPad's own save too | live | 2 | live: Remove deletes the puzzle's copies, record and picture, keeps the site's save and notes... | live: Remove deletes the puzzle's copies, record and picture, keeps the site's save and notes... |
| P111b | Remove leaves the copies of the puzzle's notes | live | 1 | live: Remove deletes the puzzle's copies, record and picture, keeps the site's save and notes... | live: Remove deletes the puzzle's copies, record and picture, keeps the site's save and notes... |
| P112 | Undo of a removal does not bring the notes back | live | 1 | live: Undo brings back everything as it was, picture and solved mark included | live: Undo brings back everything as it was, picture and solved mark included |
| P112b | Undo of a removal brings back the row with no title or solved mark | unit | 2 | unit backups: an undo that the full storage will not take back leaves the puzzle removed, with nothin... | unit backups: an undo that the full storage will not take back leaves the puzzle removed, with nothin... |
| P112c | Undo of a removal brings back the row with no picture | live | 1 | live: Undo brings back everything as it was, picture and solved mark included | live: Undo brings back everything as it was, picture and solved mark included |
| P113 | an undone puzzle is no longer backed up as you play on | unit | 1 | unit backups: an undo that the full storage will not take back leaves the puzzle removed, with nothin... | unit backups: an undo that the full storage will not take back leaves the puzzle removed, with nothin... |
| P116 | a removed puzzle is listed again at the next copy | unit | 6 | unit backups: a removal marker is dropped by the first newer save, and the notes SudokuPad saved mean... | unit backups: a removal marker is dropped by the first newer save, and the notes SudokuPad saved mean... |
| P117 | a removed puzzle does not come back when you play it | unit | 7 | unit backups: a removal marker is dropped by the first newer save, and the notes SudokuPad saved mean... | unit backups: a removal marker is dropped by the first newer save, and the notes SudokuPad saved mean... |
| P118 | a removed puzzle comes back when SudokuPad saves it again unchanged | unit | 5 | unit removal: removing a puzzle frees most of what it held, and a marker already stored shrinks and s... | unit removal: removing a puzzle frees most of what it held, and a marker already stored shrinks and s... |
| P119 | a removed puzzle played again comes back without its notes | unit | 1 | unit backups: a removal marker is dropped by the first newer save, and the notes SudokuPad saved mean... | unit backups: a removal marker is dropped by the first newer save, and the notes SudokuPad saved mean... |
| P120 | a removed puzzle loaded from a file is never backed up again | unit | 1 | unit backups: loading a file brings back a removed puzzle: its marker goes, and the copier copies it ... | unit backups: loading a file brings back a removed puzzle: its marker goes, and the copier copies it ... |
| P121 | Save all saves only the rows shown | live | 1 | live: Save all writes every puzzle of every tab whatever the search says, with no picture and... | live: Save all writes every puzzle of every tab whatever the search says, with no picture and... |
| P122 | Save 3 to a file saves every row | live | 1 | live: Save all writes every puzzle of every tab whatever the search says, with no picture and... | live: Save all writes every puzzle of every tab whatever the search says, with no picture and... |
| P123 | the file's name has last month's date | unit | 1 | unit: a file is named by the date on this computer | unit: a file is named by the date on this computer |
| P124a | the file leaves out the notes | live | 2 | live: Save all writes every puzzle of every tab whatever the search says, with no picture and... | unit backups: loading a file writes only the values that change, and a second load of the same file w... |
| P124b | the file leaves out the notes' change records | **nothing** | 0 |  | unit backups: loading a file writes only the values that change, and a second load of the same file w... |
| P124c | the file leaves out title, setter, link and solved | live | 4 | live: Save all writes every puzzle of every tab whatever the search says, with no picture and... | unit backups: loading a file writes only the values that change, and a second load of the same file w... |
| P124d | the file leaves out the difficulty | unit | 1 | unit backups: loading a file writes only the values that change, and a second load of the same file w... | unit backups: loading a file writes only the values that change, and a second load of the same file w... |
| P124e | the file forgets that a puzzle is solved | unit | 2 | unit: a file read back holds the puzzles it was saved with, and nothing else | unit: a file read back holds the puzzles it was saved with, and nothing else |
| P126 | Load a file writes into SudokuPad's own storage | live | 2 | live: a file saved in one profile and loaded in an empty one gives the same list, less the pi... | live: a file saved in one profile and loaded in an empty one gives the same list, less the pi... |
| P127 | an older progress in the file replaces the list's newer one | unit | 4 | unit backups: loading a file over a newer copy keeps the newer progress, adds what it lacks and does ... | unit: a puzzle joining the list keeps the newer progress with its notes, whichever side holds it |
| P127b | a newer progress in the file does not replace the list's older one | unit | 2 | unit backups: a restore that was dismissed is offered again by a load, unless SudokuPad's own save is... | unit: a puzzle joining the list keeps the newer progress with its notes, whichever side holds it |
| P127c | the newer progress comes with the notes of the older one | unit | 1 | unit: a puzzle joining the list keeps the newer progress with its notes, whichever side holds it | unit: a puzzle joining the list keeps the newer progress with its notes, whichever side holds it |
| P128 | a puzzle solved in the file only is not solved after the load | unit | 1 | unit: a puzzle joining the list stays solved if either side says so, and a title, setter, lin... | unit: a puzzle joining the list stays solved if either side says so, and a title, setter, lin... |
| P129 | a title missing from one side is not filled in from the other | unit | 2 | unit backups: loading a file over a newer copy keeps the newer progress, adds what it lacks and does ... | unit: a puzzle joining the list stays solved if either side says so, and a title, setter, lin... |
| P129b | a setter missing from one side is not filled in from the other | **nothing** | 0 |  | unit: a puzzle joining the list stays solved if either side says so, and a title, setter, lin... |
| P130 | a difficulty missing from one side is not filled in from the other | unit | 1 | unit: a puzzle joining the list stays solved if either side says so, and a title, setter, lin... | unit: a puzzle joining the list stays solved if either side says so, and a title, setter, lin... |
| P131 | the same file cannot be loaded twice in a row | **nothing** | 0 |  | live: by keyboard, Save all downloads, and Load a file presses the file input |
| P132 | nothing says that some puzzles did not fit | live | 3 | live: a file bigger than the room loads the newest played puzzles, never passes the warning s... | live: a file bigger than the room loads the newest played puzzles, never passes the warning s... |
| P133 | a file too big loads its first puzzles, not the newest | unit | 1 | unit backups: a loaded file stops before the puzzle that would take the storage past the warning, the... | unit backups: a loaded file stops before the puzzle that would take the storage past the warning, the... |
| P134 | a file takes the script past 40 MB | unit | 1 | unit backups: a loaded file stops before the puzzle that would take the storage past the warning, the... | unit backups: a loaded file stops before the puzzle that would take the storage past the warning, the... |
| P135 | a damaged file loads in part and says nothing | unit | 1 | unit: a file that is not ours, cut short, damaged or from a later version is refused | unit: a file that is not ours, cut short, damaged or from a later version is refused |
| P136 | a file of a later version is loaded | unit | 1 | unit: a file that is not ours, cut short, damaged or from a later version is refused | unit: a file that is not ours, cut short, damaged or from a later version is refused |
| P137 | another program's file is taken for one of Puzzle History's | live | 1 | live: a file that is not ours, is cut short, is damaged or has a later version changes nothin... | live: a file that is not ours, is cut short, is damaged or has a later version changes nothin... |
| P138 | a file can bring a row that links anywhere | unit | 1 | unit: a link that is no SudokuPad address is left out of what is read, and a title with HTML ... | unit: a link that is no SudokuPad address is left out of what is read, and a title with HTML ... |
| P139 | a puzzle's title runs as HTML in the list | live | 3 | live: lists three puzzles newest last played first, with title, setter, state and date, and f... | live: lists three puzzles newest last played first, with title, setter, state and date, and f... |
| P140 | the "Not all puzzles were loaded" dialog's OK does not go back to the list | live | 1 | live: a file bigger than the room loads the newest played puzzles, never passes the warning s... | live: a file bigger than the room loads the newest played puzzles, never passes the warning s... |
| B1949 | loading a file does not offer a dismissed copy again | unit | 2 | unit backups: a restore that was dismissed is offered again by a load, unless SudokuPad's own save is... | unit removal: loading a file offers a copy again whether or not it was dismissed, and with no load a ... |
| B1949b | loading a file offers a dismissed copy that SudokuPad's own save already holds | unit | 1 | unit removal: loading a file offers a copy again whether or not it was dismissed, and with no load a ... | unit removal: loading a file offers a copy again whether or not it was dismissed, and with no load a ... |
| P142 | a loaded copy newer than the save is overwritten by the next copy and not offered | unit | 3 | unit backups: a copy loaded from a file waits for the restore bar: the copier leaves it and its notes... | unit backups: a copy loaded from a file waits for the restore bar: the copier leaves it and its notes... |
| P143 | nothing warns past 40 MB | live | 2 | live: past the warning size the list says so and no picture is saved, while copies are | live: past the warning size the list says so and no picture is saved, while copies are |
| P144 | pictures are saved past 40 MB | nothing, no effect | 0 |  | not planted again |
| P144b | one picture may take the script past 40 MB | unit | 1 | unit: a picture that would take what the script holds past the warning size is not saved | unit: a picture that would take what the script holds past the warning size is not saved |
| P145 | the script stores past 50 MB | unit | 9 | unit backups: with the storage full the copier keeps the refused copy and tries it again when room is... | unit backups: with the storage full the copier keeps the refused copy and tries it again when room is... |
| P146 | nothing on the page says that copying has stopped | live | 1 | live: at the limit a copy is refused and said once, nothing held changes, and once there is r... | live: at the limit a copy is refused and said once, nothing held changes, and once there is r... |
| P147 | the full bar comes back every minute after × | live | 1 | live: at the limit a copy is refused and said once, nothing held changes, and once there is r... | live: at the limit a copy is refused and said once, nothing held changes, and once there is r... |
| P148 | progress refused while full is not copied once there is room | unit | 2 | unit backups: with the storage full the copier keeps the refused copy and tries it again when room is... | unit backups: with the storage full the copier keeps the refused copy and tries it again when room is... |
| P149 | the size counts characters, not bytes | unit | 1 | unit: a stored value counts the bytes of its key and of its value as JSON inside JSON | unit: a stored value counts the bytes of its key and of its value as JSON inside JSON |
| P150 | what another tab stored is never counted | unit | 9 | unit backups: a loaded file stops before the puzzle that would take the storage past the warning, the... | unit backups: a loaded file stops before the puzzle that would take the storage past the warning, the... |
| P150b | what another tab stored is not counted after a switch back to this one | **nothing** | 0 |  | live: Undo at the limit leaves a puzzle whose values do not fit removed, with its marker, and... |
| P150c | what another tab stored is not counted when this window gets the focus | live | 3 | live: at the limit a copy is refused and said once, nothing held changes, and once there is r... | live: at the limit a copy is refused and said once, nothing held changes, and once there is r... |
| B1944a | removing puzzles frees almost no room | unit | 3 | unit removal: removing a puzzle frees most of what it held, and a marker already stored shrinks and s... | unit removal: removing a puzzle frees most of what it held, and a marker already stored shrinks and s... |
| B1944b | a removed puzzle whose copy was refused comes back | unit | 2 | unit removal: a write the full storage refused is dropped with the puzzle, and the puzzle stays removed | unit removal: a write the full storage refused is dropped with the puzzle, and the puzzle stays removed |
| B1944c | a removal that looks only at the copy: SudokuPad's newer save brings the puzzle back | unit | 2 | unit removal: a write the full storage refused is dropped with the puzzle, and the puzzle stays removed | unit removal: a write the full storage refused is dropped with the puzzle, and the puzzle stays removed |
| B1944d | an old refused copy overwrites the newer one loaded from a file | unit | 1 | unit removal: a file loaded over a copy the full storage refused is held through the next copy run | unit removal: a file loaded over a copy the full storage refused is held through the next copy run |
| B1944e | loading an older file drops newer progress still waiting for room | unit | 1 | unit removal: a refused save newer than the file's copy is still copied after the file loads | unit removal: a refused save newer than the file's copy is still copied after the file loads |
| B1944f | big removal markers saved before stay big | unit | 1 | unit removal: removing a puzzle frees most of what it held, and a marker already stored shrinks and s... | unit removal: removing a puzzle frees most of what it held, and a marker already stored shrinks and s... |
| B1945 | a removed open puzzle played on comes back as Unknown puzzle | live | 3 | live: the open puzzle, removed and then moved on with no reload, comes back with its title an... | live: the open puzzle, removed and then moved on with no reload, comes back with its title an... |
| B1945b | a removed open puzzle leaves a record behind | unit | 1 | unit: a record removed while its puzzle is open is written again by the next copy, with the t... | unit: a record removed while its puzzle is open is written again by the next copy, with the t... |
| B1979 | a late title answer overwrites a removed puzzle's record | unit | 1 | unit titles: an answer for a puzzle removed during the lookup saves nothing, so Undo brings the reco... | unit titles: an answer for a puzzle removed during the lookup saves nothing, so Undo brings the reco... |
| B1911 | gray pictures saved before the fix are never drawn again | live | 1 | live: a picture saved under the old mark is drawn again when its puzzle is opened, with no mo... | live: a picture saved under the old mark is drawn again when its puzzle is opened, with no mo... |
| B1904a | Undo looks like a full button | live | 1 | live: Undo after a removal is drawn as a link: no border and no background | live: Undo brings back everything as it was, picture and solved mark included |
| B1904b | leaving the page logs a false picture error | live | 2 | live: an old bar's Restore brings back the newest backup, not the one it was made for (#2039) | live: an old bar's Restore brings back the newest backup, not the one it was made for (#2039) |
| S1 | solving a puzzle wipes its title, setter and link | unit | 2 | unit: opening a puzzle with no id by another link resets solved, and a puzzle with an id keep... | unit: opening a puzzle with no id by another link resets solved, and a puzzle with an id keep... |
| S2 | a puzzle removed in one tab is brought back by another tab that has it open | unit | 1 | unit backups: a removal marker is dropped by the first newer save, and the notes SudokuPad saved mean... | unit backups: a removal marker is dropped by the first newer save, and the notes SudokuPad saved mean... |
| S4 | Undo writes the old progress over play made since | unit | 1 | unit backups: an undo does not write over a value the puzzle was saved under again since | unit backups: an undo does not write over a value the puzzle was saved under again since |
| S5 | an Undo that does not fit leaves half the puzzle, with its marker | unit | 1 | unit backups: an undo that the full storage will not take back leaves the puzzle removed, with nothin... | unit backups: an undo that the full storage will not take back leaves the puzzle removed, with nothin... |
| S5b | an Undo that does not fit says nothing | unit | 1 | unit backups: an undo that the full storage will not take back leaves the puzzle removed, with nothin... | unit backups: an undo that the full storage will not take back leaves the puzzle removed, with nothin... |
| S6 | the list does not say that an Undo failed | live | 2 | live: Undo at the limit leaves a puzzle whose values do not fit removed, with its marker, and... | live: Undo at the limit leaves a puzzle whose values do not fit removed, with its marker, and... |
| S8 | one damaged copy keeps the list from opening | **nothing** | 0 |  | unit backups: a copy that cannot be read is set aside and left out of the list, and the others stay i... |
| S9 | a saved progress that is damaged replaces the good copy | unit | 1 | unit: a saved progress with no time never replaces a copy | unit: a saved progress with no time never replaces a copy |
| S10 | one copy that is not JSON keeps the list from opening | unit | 1 | unit: a copy whose text is not JSON leaves the list readable, its row linked by the puzzle id... | unit: a copy whose text is not JSON leaves the list readable, its row linked by the puzzle id... |
| S11 | a damaged notes index stops the backups | unit | 1 | unit: a notes index that holds no list is warned about, never copied and never stops a restore | unit: a notes index that holds no list is warned about, never copied and never stops a restore |
| S11b | a notes index that is no list stops the backups | unit | 1 | unit: a notes index that holds no list is warned about, never copied and never stops a restore | unit: a notes index that holds no list is warned about, never copied and never stops a restore |
| S12 | a cleared notes index drops every puzzle from the copy's index | unit | 3 | unit backups: the copier copies the notes index merged with the puzzles it already held | unit: notes are copied when they change, and the index copy keeps every puzzle it has held |
| S13 | a value Text Anywhere set aside as unreadable is copied | unit | 1 | unit: saved progress, Text Anywhere notes, changes and index are copied, and nothing else | unit: saved progress, Text Anywhere notes, changes and index are copied, and nothing else |
| S15 | the copy is not held while the bar is up | nothing, no effect | 0 |  | not planted again |
| S16 | the copy is replaced at a Restore by the stray board it wrote over | unit | 1 | unit: a restore's rewrite at pagehide writes every value again, and every written key is held... | unit: a restore's rewrite at pagehide writes every value again, and every written key is held... |
| S17 | a removed puzzle's notes are copied again | unit | 2 | unit backups: a removal marker is dropped by the first newer save, and the notes SudokuPad saved mean... | unit backups: a removal marker is dropped by the first newer save, and the notes SudokuPad saved mean... |
| S17b | removing one puzzle stops the copy of the notes index | nothing, no effect | 0 |  | not planted again |
| S18 | notes written while the bar waits replace the copied notes | unit | 1 | unit backups: a copy loaded from a file waits for the restore bar: the copier leaves it and its notes... | unit backups: a copy loaded from a file waits for the restore bar: the copier leaves it and its notes... |
| S20 | a file loses the titles Find missing titles found | unit | 1 | unit: a file read back holds the puzzles it was saved with, and nothing else | unit: a file read back holds the puzzles it was saved with, and nothing else |
| S22 | a puzzle listed twice in a file loads its older progress | **nothing** | 0 |  | unit: a puzzle listed twice in a file counts once, the one with the newer progress |
| S23 | a file with a progress that can never be restored is loaded | unit | 1 | unit: a file that is not ours, cut short, damaged or from a later version is refused | unit: a file that is not ours, cut short, damaged or from a later version is refused |
| S25 | a file too big loads puzzles in part | unit | 1 | unit backups: a loaded file stops before the puzzle that would take the storage past the warning, the... | unit backups: a loaded file stops before the puzzle that would take the storage past the warning, the... |
| S26 | room freed by a removal is not counted until a reload | unit | 4 | unit removal: removing a puzzle frees most of what it held, and a marker already stored shrinks and s... | unit removal: removing a puzzle frees most of what it held, and a marker already stored shrinks and s... |
| S27 | what a write adds is not counted until a reload | unit | 5 | unit backups: a loaded file stops before the puzzle that would take the storage past the warning, the... | unit backups: a loaded file stops before the puzzle that would take the storage past the warning, the... |
| S28 | while full, not even a smaller copy is taken | unit | 1 | unit: a write that would pass the limit is refused with every value as it was, and a smaller ... | unit: a write that would pass the limit is refused with every value as it was, and a smaller ... |
| S29 | while full, a removal finds no room for its marker and the puzzle comes back | **nothing** | 0 |  | unit removal: with the storage full, removing one puzzle makes room for another puzzle's refused prog... |
| S31 | requests for titles go on after the list is closed | **nothing** | 0 |  | live: while Find missing titles waits: a second press asks nothing more, a row named under th... |
| S32 | a title found while a search hides its row does not show after the search | **nothing** | 0 |  | live: while Find missing titles waits: a second press asks nothing more, a row named under th... |
| S34 | Enter or Space on a control of the list closes the list | nothing, no effect | 0 |  | not planted again |
| S35 | a new tab opens scrolled down | **nothing** | 0 |  | live: Find missing titles says in the row that a puzzle could not be named, skips it at later... |
| S36 | another puzzle's board is saved as this one's picture | **nothing** | 0 |  | live: a fog that starts to fade, or another puzzle that opens, while the board is being seria... |
| S36b | a picture is saved though the fog changed while it was made | live | 1 | live: a fog that starts to fade while the board is being serialized gets no picture | live: a fog that starts to fade, or another puzzle that opens, while the board is being seria... |
| S36c | the picture is taken before the saved moves are back on the board | **nothing** | 0 |  | live: fog: a board with part of the fog missing, one still fading, or one whose saved moves a... |
| S37 | the picture of a board under an offered copy replaces the good one | **nothing** | 0 |  | live: opening the list while the bar is up after a move keeps the held copy, and draws no pic... |
| S40 | a puzzle that loads slowly gets no bar | live | 13 | live: a row opens its puzzle in this tab, and the list is the same after the site's data is c... | live: a row opens its puzzle in this tab, and the list is the same after the site's data is c... |
| S42 | a removed puzzle's waiting mark stays | nothing, no effect | 0 |  | not planted again |
| S43 | an answered Restore is offered again at every visit | live | 2 | live: after a move, leaving and clearing the site, the puzzle offers the bar and Restore brin... | live: an old bar's Restore brings back the newest backup, not the one it was made for (#2039) |
| P157 | a puzzle played late last night reads Today | **nothing** | 0 |  | unit: a date reads by calendar days: today, yesterday, then days, weeks, months and years |
| P157b | a puzzle played a month ago reads in weeks for a year | unit | 1 | unit: a date reads by calendar days: today, yesterday, then days, weeks, months and years | unit: a date reads by calendar days: today, yesterday, then days, weeks, months and years |
| P159 | an empty tab does not say where the puzzles are | live | 1 | live: a puzzle not played for more than 90 days is only in Older, and playing it brings it back | live: a puzzle not played for more than 90 days is only in Older, and playing it brings it back |
| P159b | the note of an empty search does not say there is no match | live | 2 | live: a puzzle not played for more than 90 days is only in Older, and playing it brings it back | live: a puzzle not played for more than 90 days is only in Older, and playing it brings it back |
| P160 | the focus is lost when Find missing titles goes away | **nothing** | 0 |  | live: a title found for a row stays through the next search (the row cache follows an answer,... |
| P161 | the button stays when the settings part has turned off | **nothing** | 0 |  | live: goes when the list it opens fails and its part turns off, and the copies go on |
| P163 | Save all on an empty list saves an empty file | live | 1 | live: Save all and Load a file are there with an empty list, and Save all says it has nothing... | live: Save all and Load a file are there with an empty list, and Save all says it has nothing... |
| P165 | loaded puzzles are not in the list until it is opened again | live | 5 | live: a file saved in one profile and loaded in an empty one gives the same list, less the pi... | live: a file saved in one profile and loaded in an empty one gives the same list, less the pi... |
| P166 | the bar does not say what was removed, or how many | live | 2 | live: Remove deletes the puzzle's copies, record and picture, keeps the site's save and notes... | live: Remove deletes the puzzle's copies, record and picture, keeps the site's save and notes... |
| P167 | nothing shows which tab is open | live | 2 | live: a puzzle not played for more than 90 days is only in Older, and playing it brings it back | live: a puzzle not played for more than 90 days is only in Older, and playing it brings it back |
| P168 | after Remove the focus is lost | **nothing** | 0 |  | live: by keyboard, a tick box takes Space, the bar's buttons are reached in turn, and Remove ... |
| P169 | a puzzle played on never moves up in the list: the date is of its first copy | unit | 1 | unit: the puzzle list has one row a progress copy, newest last played first, with its record ... | unit: the puzzle list has one row a progress copy, newest last played first, with its record ... |
| P170 | the parts that rely on SudokuPad stop the rest when one fails: a failed restore leaves its bar up | nothing, no effect | 0 |  | not planted again |

Two rows need a word. B1910b was also red in a unit test, but only because that test's page has no `fetch`, so it is counted as caught
live. B1911 was first planted with the wrong old mark; its row is from the second plant, which an existing test caught.

The eight with no effect:

- P100: the picture is drawn again anyway.
- P107: the search box is already hidden while a row is ticked.
- P144: saving a picture has its own size limit.
- P170: the bar is already gone before its action runs.
- S15: the mark of a waiting bar holds the copy.
- S17b: a removal never covers the notes index.
- S34: Space and Enter were tried on 8 controls with the bug in, and the list stayed open.
- S42: a stale waiting mark matches no copy.

## The 27 misses

| Id | What happens | The test that catches it now |
|---|---|---|
| P1 | progress saved before the script was there is not copied when the page loads | live: "a puzzle that has its progress is copied as its page loads..." |
| P3 | progress is not copied every 60 seconds | live, new: "with the page left alone, progress is copied by what runs every 60 seconds" |
| P26 | after ×, a later loss of newer play is not offered | live: "× ends the bar for that copy..." |
| P31 | a Restore with no room in the browser reloads as if it had worked | live: "after a move, leaving and clearing the site..." |
| P58b, P61b | the solved mark is wrong for a conflict or at the opening | unit, new: "a puzzle is solved by SudokuPad's dialogs..." |
| P70 | a second press of Find missing titles asks twice | live, new: "while Find missing titles waits..." |
| P81 | a row that gets its title loses the focus | the same test |
| S31 | the asking goes on after the list is closed | the same test |
| S32 | a title found while a search hides its row is lost | the same test |
| P160 | the focus is lost when the Find button goes | live: "a title found for a row stays through the next search..." |
| P102 | the selected cell shows in the picture | live: "neither the solution stored with a puzzle nor the cell selected..." |
| S36 | another puzzle's board is saved as this one's picture | live: "a fog that starts to fade, or another puzzle that opens..." |
| S36c | a picture is taken before the saved moves are back | live: "fog: a board with part of the fog missing..." |
| S37 | the empty board under a waiting bar becomes the puzzle's picture | live: "opening the list while the bar is up..." |
| P106 | another tab keeps the ticks | live: "ticking a row turns the search row into..." moves to a tab with the same rows |
| P168 | the focus is lost after Remove | live: "by keyboard, a tick box takes Space..." |
| P131 | the same file cannot be loaded twice in a row | live: "by keyboard, Save all downloads..." |
| P150b | what another tab wrote is not counted when this tab is shown again | live: "Undo at the limit..." |
| P161 | the button stays when the part behind it is turned off | live, new: "goes when the list it opens fails..." |
| S35 | a tab opens scrolled down | live: "Find missing titles says in the row..." |
| P124b | Save all leaves out the note changes | unit backups: "loading a file writes..." compares the whole entry |
| P129b | a merge loses the setter that only the older side has | unit: the merge test |
| P157 | "Yesterday" counts hours, not calendar days | unit: the date test |
| S22 | of a puzzle twice in a file, the older one is kept when it comes first | unit: the listed-twice test |
| S8 | one unreadable copy breaks the list | unit backups, new: "a copy that cannot be read is set aside..." |
| S29 | with the storage full, a removal is not marked at once | unit removal: "with the storage full, removing one puzzle..." |

Each was run red with its bug and green without. The unit test for a puzzle opened by another link also follows a second puzzle loaded in the
same page now.

## The checks on the list

Each test on the list was read against the gaps found in the lists before this one. Four could go only because a remaining test gained a line:

- live:1417 (Undo drawn as a link): live:1402 now reads the look before it presses Undo.
- unit 50: unit 79 now also reads a save that cannot be parsed.
- unit 467: unit 105 now has the case that replaces the notes.
- backups:174: removal:91 now checks that a dismissal is for one puzzle alone.

A second reader then planted 21 bugs against the list. It took main:204 off (§ Tests on the list that stay) and found three tests that
could go only after another gained a check, and one gap that nothing covered. All four checks are in:

- live:1292: main:320 (a record removed while its puzzle is open) now sets the solved mark through the page's own event.
- live:1597: backups:201 now loads the file with a save of SudokuPad's as new as the file, and expects no offer.
- backups:99: backups:87 now loads the file over a newer copy.
- the gap: removal:91 now loads a dismissed copy with a save of SudokuPad's as new, and expects no offer.

## Tests on the list that stay

| Test | The bug only it catches |
|---|---|
| main:204 each tab counts the rows it holds | the Solved and Not known counts on the tabs are swapped |

## Redundant live tests

A number is the line in `live/puzzle-history/puzzle-history.live.mjs` at `6f755209`.

| Test | Name | Lines | Seconds | What covers it | Proof |
|---|---|---|---|---|---|
| 348 | a fresh puzzle played and listed within the minute has its row | 7 | 2.3 | 994, which opens the list right after a save | P4 |
| 558 | solving a puzzle marks its row solved | 7 | 1.9 | 566 (a solved puzzle opened again) | P60 |
| 686 | a dismissed offer does not come back for the same copy | 12 | 3.3 | 753 (× over a reload), 1349 | P23 |
| 1292 | the open puzzle, removed and then solved on the same page (#1945) | 13 | 3.1 | 1270, unit 314 | B1945, P62 |
| 1373 | the open puzzle, removed, stays removed through a reload | 13 | 2.6 | 1387 (the same with a pause) | P118 |
| 1417 | Undo after a removal is drawn as a link | 9 | 1.7 | 1402, with its new line | B1904a |
| 1597 | a removed puzzle comes back when a file holding it is loaded | 17 | 3.2 | backups:201, 1631 | P120, P165 |
| 735, row "a digit and Undo" | the bar comes back after a digit and Undo and a reload (#2039) | 1 | 3.7 | the other two rows | B2039a, R8 |
| 1308, row "a clicked cell" | a removed puzzle stays removed after a clicked cell (#2040) | 1 | 2.7 | the Escape row, which clicks a cell first | B2040b |

1597 asserted the mark that offers a loaded copy with an equally new save in SudokuPad, which the fix of bug 1 (#2155) ends.

1292 and 1597 have the weaker cover: a part of what each shows is then checked only in the unit tests.

The two rows are in the count of seconds, not of lines.

## Redundant unit tests

`main` is `test/puzzle-history.test.js`; `backups` and `removal` are `test/puzzle-history-<name>.test.js`.

| Test | Lines | Name | What covers it | Proof |
|---|---|---|---|---|
| main:50 | 8 | a save SudokuPad makes as the page is left holds no move | main:79 with its new line, main:59, removal:14 | P118, R2, R3 |
| main:204 | 4 | each tab counts the rows it holds | main:196, live 152 | P50, R5 |
| main:381 | 3 | the warning is at 40 MB and the limit at 50 MB | the live helper `smallLimits`, which checks both numbers | R6, R7 |
| main:467 | 7 | a restore over an older saved progress replaces the notes | main:105 with its new case | R4 |
| backups:46 | 8 | the copier copies the notes index merged with what it held | main:33, backups:35 | S12, R1 |
| backups:99 | 7 | loading a file over a newer copy keeps the newer progress | main:517, main:530, backups:87, live 1566 | P127, R9 |
| backups:174 | 26 | a restore that was dismissed is offered again by a load | removal:91 with its new line, backups:87, backups:55, live 1687 | B1949, R10, R11, R12 |
| backups:212 | 13 | a pending mark holds the copy until it is answered (#2039) | backups:55, live 738 | P22, R8 |

main:204 stays. After main:381 goes, R6 and R7 are caught only by live tests.

## What the deletions left unused

`INDEX` in `test/puzzle-history-backups.test.js` and the import `LIMIT_BYTES` in `test/puzzle-history.test.js`, both removed with them.

No later test leans on a listed one: with all of them out every remaining test passes on a clean build.

## Tests kept that looked redundant

- live 650 (a move made while the bar is up): the only one that sees P24.
- live 669 (Restore after a move): the only Restore over newer play by a real press.
- live 1631 (text in a file is shown as text): it is part of the cover of live 1597.
- `test/puzzle-history-titles.test.js`:36: the unit test of a lookup that nothing interrupts.
- backups:130: the only one that sees "full" come from a refused write.
- backups:201: it is the cover of live 1597.
- main:400 and main:461 (the size limit): each pins one case the live tests do not tell apart.
- live 485 (#1979): the only one that shows, in the real dialog, that an answer for a removed puzzle is not written back.

One more for Chris to judge, not on the list: main:439 searches the repo for the old name "Progress Backup". It guards a rename that is
finished.

## Tests that should become rows of one parameterized test

Not done here.

| Now | Rows |
|---|---|
| main 18, 26, 40, 59, 79, `nextCopy` | the held copy, the save and the copy that follows |
| main 226 to 253, `readPuzzlePage` | the page and what is read |
| main 517 and 530, `mergePuzzle` | the two sides and the result |
| main 385, 400, 451, 461, the size budget | what is held, the write and whether it fits |
| live 566 to 610, the solved mark | how it was solved and the state shown |
| live 1309 and 1387, a removed puzzle stays removed | what is done after the removal |
| main 487 and live 1615, a refused file | the file and the words shown |

## Breaks used as proof

| Id | What the player sees | Still caught by |
|---|---|---|
| R1 | the copier does not look at the copy it holds: an older save replaces it and the index loses its puzzles | unit backups: the copier leaves the keys it is told to hold, and an older save never replaces a newer... |
| R2 | a save that changes only its time counts as a move, so a removed puzzle comes back | unit removal: removing a puzzle frees most of what it held, and a marker already stored shrinks and s... |
| R3 | removing a puzzle whose copy is damaged fails | unit: pause and unpause entries are no move: a removed puzzle stays removed after a late Star... |
| R4 | Restore over an older save keeps that save's notes, whatever the caller asks | unit: a restore writes saved progress over what is there, notes that are missing, and merges ... |
| R5 | every tab's count is the number of rows | live: a puzzle not played for more than 90 days is only in Older, and playing it brings it back |
| R6 | the script stores up to 60 MB | live: at the limit a copy is refused and said once, nothing held changes, and once there is r... |
| R7 | the warning comes at 45 MB | live: at the limit a copy is refused and said once, nothing held changes, and once there is r... |
| R8 | the mark that a bar waits for its answer is not saved | live: the bar comes back after a clicked cell and a reload, the backup is kept, and Restore b... |
| R9 | a loaded file replaces what the list holds of a puzzle | live: for a puzzle in both places the newer progress and its notes stay, solved in either sta... |
| R10 | loading a file offers a copy that was never dismissed again | unit backups: loading a file writes only the values that change, and a second load of the same file w... |
| R11 | a loaded copy is offered only for a puzzle the list did not hold | live: opening a loaded puzzle over an older SudokuPad save offers the bar, a move made while ... |
| R12 | a dismissed copy counts as dismissed for every puzzle | unit removal: loading a file offers a copy again whether or not it was dismissed, and with no load a ... |

## Not checked

- Two "Find missing titles" live tests (370 and 512) sometimes fail when the machine is busy: they wait for a fixed time. They were red
  in some runs for bugs that have nothing to do with titles, and those reds are not counted. They may fail on a slow CI run too.
- The bugs the unit tests catch were not run against the live file.
- Bug 2 was not tried in a browser.
- Firefox, `npm run test:tampermonkey`, `npm run test:fuzz` and real SudokuPad.
- Whether each test left in place is worth its time: only what is listed was tested for redundancy.
