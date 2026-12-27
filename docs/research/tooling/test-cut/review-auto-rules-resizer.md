# Test review: Auto Rules Resizer

Part of the review in #2014, done on 2026-12-26 at `4f2bd040`. A second reader checked the deletion list, kept one test and changed two rows (§ The second reader). The deletions are approved (Chris, 2026-12-26; #2212). The text and line numbers below are of `4f2bd040`.

## Result

- 110 bugs were planted, each alone. 95 are caught: 21 by unit tests only and 74 by live tests. 9 were caught by nothing. 6 have no effect a player can see.
- Each of the 9 misses now has a test: 3 new live tests, and 3 older ones made longer.
- 2 more live tests were made stronger. One could no longer fail (§ The misses).
- One minor real bug was found (§ Bugs in the script), filed as #2213.
- 4 unit tests (34 lines, no time to speak of) were redundant, and so were 1 live test and 27 rows of parameterized tests (25 lines, 45.4 seconds of 149.9). They are deleted.
- With the auditor's whole list out in a scratch copy, the kept test among it, 101 bugs and 4 of the breaks used as proof were planted again. Each turned a remaining test red, and the clean script passes. The other three caught bugs (S8, P18, B1925) are caught in live files the list does not touch, so they were not planted again.
- Seconds are each test's own time in one clean run. Lines leave out the blank line after each test.

## Bugs in the script

1. **"This puzzle's size was reset." shows when the saved size could not be removed.** Press the small A once. Make `Framework.removeData` throw. Press Reset puzzle size in the dialog. It says the size was reset, and the text goes back from 25 px to 26 px. The saved size is still in the browser, so the next load shows 25 px again. `resetSizeIn` (`src/auto-rules-resizer/limits-dialog.js`) looks only at whether the fit is off, not the feature that saves sizes. This is minor: the failure was made by hand, and with the browser's storage really full the reset works. The notice "saved sizing is off because SudokuPad changed" does show. #1851 fixed the same message for a failing fit; a search found no ticket for this case. The second reader reproduced it from scratch, on `origin/dev` too, and found no way for a player to meet it in ordinary use.

## How it was done

The list of bugs was written from the site page, the docs, the closed bug issues and the code, before the tests were opened. Each bug was planted in `src/`, the script was built, and the edit was confirmed in the built file. Every bug then ran against eight unit files and the whole of `live/auto-rules-resizer/auto-rules-resizer.live.mjs`. What was still uncaught also ran against other live files that load the script: the welcome bar, settings and Help link files (all but P11 and P20), and the attack files (all but S1, S2, S10, S11 and P18).

Ids: P is a promise on a help page, B a past bug by its issue number, S a way of losing or spoiling saved settings, R a break made as proof. All live runs used the recording, offline, in headless Chromium.

- S18 and S19 are red only through a wait that runs out. Run alone they are red the same way: the message under the height box never comes.
- B1925 turned one unit test red, which only searches the stylesheet's text. That does not count. `live/large-board-work.live.mjs` is red for it too, by counting the restyled elements (187, at most 35).
- `50 Undo back to the start gives the starting state` in `attacks-sudokupad` is a known failure, marked `todo` (#606), and is left out of the counts.

The four bugs to look for first, found in the scripts before this one:

- A paste of one setting resets the others, or saves what was only typed: missed (S1, S2, S4).
- Save in one tab writes back what another tab changed: caught (S3, S5, S32, S33, S50, S52).
- A paste is not shown or applied at once: missed (S10, S11).
- A write that throws halfway: caught (S8). S7 has no effect.

## The bugs planted

A name in front of a colon is the test file: `unit` is `test/auto-rules-resizer.test.js`, `live` is `live/auto-rules-resizer/auto-rules-resizer.live.mjs`, and the others are in `live/`. The last column names a test that fails with the new tests in and the listed ones out.

| Id | What the player sees | Caught by | First red test | Still caught by |
|---|---|---|---|---|
| S1 | Pasting one limit clears the other | **nothing** |  | live: Paste settings of one limit sets it at once and shows it, and leaves the other limit as saved, not a... |
| S2 | Pasting one limit also saves what was only typed in the other box | **nothing** |  | live: Paste settings of one limit sets it at once and shows it, and leaves the other limit as saved, not a... |
| S3 | Save in an older tab wipes the limit another tab saved | live | live: a Save of the max height keeps the max width the newer tab saved | live: a Save of the max height keeps the max width the newer tab saved |
| S4 | Paste of one limit in an older tab wipes the other limit another tab saved | **nothing** |  | live: Paste settings still sets the limit it carries, though this tab already shows it, and keeps the othe... |
| S5 | Restore defaults then Save leaves a limit another tab saved | live | live: Restore defaults and Save still clear a limit the newer tab saved | live: Restore defaults and Save still clear a limit the newer tab saved |
| S6 | A paste of the value this tab already shows does not replace what another tab saved | live | live: Paste settings still sets the limit it carries, though this tab already shows it | live: Paste settings still sets the limit it carries, though this tab already shows it, and keeps the othe... |
| S7 | After a Save that failed, the unsaved limits stay in force in this tab | nothing: no effect |  |  |
| S8 | A Save that fails on the second limit leaves the first one saved | live | settings-copy-paste: says the paste failed, and the keys, the open dialog and the dialog opened again all show what they ... | settings-copy-paste: says the paste failed, and the keys, the open dialog and the dialog opened again all show what they ... |
| S9 | A saved limit does nothing until a reload or resize | live | live: Save keeps the limits and applies them at once | live: Save keeps the limits and applies them at once |
| S10 | A pasted limit does nothing until a reload or resize | **nothing** |  | live: Paste settings of one limit sets it at once and shows it, and leaves the other limit as saved, not a... |
| S11 | A paste leaves the old numbers in the boxes, and the next Save puts them back | **nothing** |  | live: Paste settings of one limit sets it at once and shows it, and leaves the other limit as saved, not a... |
| S12 | A saved limit is not used in this tab: the pane is unchanged and the dialog opens on the old value | live | live: Save keeps the limits and applies them at once | live: Save keeps the limits and applies them at once |
| S13 | Saved limits are forgotten on a reload | unit, live | live: dl dragged 80 px vertically still grows the pane | live: dl dragged 80 px vertically still grows the pane |
| S14 | A limit saved before the floor was raised is dropped, not raised | unit | unit: Auto Rules Resizer refuses a limit under its floor or not whole pixels, and reads a saved one under ... | unit: readLimits reads a saved limit below its floor as the floor, silently and with no copy kept aside |
| S15 | A limit below the least is accepted and makes the pane a strip | unit, live | live: a height under the drag floor, a negative, a zero, a fraction and a non-number are refused: Not save... | live: a height under the drag floor, a negative, a zero, a fraction and a non-number are refused: Not save... |
| S16 | Paste raises a limit below the least and does not say so (#1234) | unit | unit: a paste skips and counts a limit below its floor, as the dialog refuses a typed one; the floor itsel... | unit: a paste skips and counts a limit below its floor, as the dialog refuses a typed one; the floor itsel... |
| S17 | Letters typed in a limit box count as blank: Save clears the limit (#962) | live | live: a height under the drag floor, a negative, a zero, a fraction and a non-number are refused: Not save... | live: a height under the drag floor, a negative, a zero, a fraction and a non-number are refused: Not save... |
| S18 | Save marks only the first of two bad boxes (#1513) | live | live: a refused value is explained directly under its box, which has a red border until it is edited | live: a refused value is explained directly under its box, which has a red border until it is edited |
| S19 | The reason for a bad height is under the width box | live | live: a height under the drag floor, a negative, a zero, a fraction and a non-number are refused: Not save... | live: a height under the drag floor, a negative, a zero, a fraction and a non-number are refused: Not save... |
| S20 | Restore defaults empties only the first box | live | live: a refused value is explained directly under its box, which has a red border until it is edited | live: a refused value is explained directly under its box, which has a red border until it is edited |
| S21 | The max auto width is ignored | unit, live | live: the automatic width stops at the max, and the text shrinks to stop the scroll | live: the automatic width stops at the max, and the text shrinks to stop the scroll |
| S22 | The max auto height does not hold the pane | unit, live | live: shrinks the font to 70% of SudokuPad's, no further, and holds the pane to the max | live: shrinks the font to 70% of SudokuPad's, no further, and holds the pane to the max |
| S23 | The text is fitted to the whole height, not to the max auto height, so it scrolls | nothing: no effect |  |  |
| S24 | Reset puzzle size says it was reset when it failed (#1851) | unit | unit: resetSizeIn: the success line only when the restore ran; off, throwing, or a throw its own fit caugh... | unit: resetSizeIn: the success line only when the restore ran; off, throwing, or a throw its own fit caugh... |
| S25 | Reset puzzle size keeps the text size | live | live: Reset puzzle size in the dialog clears the puzzle's sizing at once, and Restore defaults does not | live: Reset puzzle size in the dialog clears the puzzle's sizing at once, and Restore defaults does not |
| S26 | A reset puzzle size or double-clicked box comes back on a reload | live | live: Reset puzzle size in the dialog clears the puzzle's sizing at once, and Restore defaults does not | live: Reset puzzle size in the dialog clears the puzzle's sizing at once, and Restore defaults does not |
| S27 | Copy settings leaves the height out | unit | unit: copiedSettings: both limits in force, null for no limit | unit: copiedSettings: both limits in force, null for no limit |
| S28 | Save closes the dialog and does not save a typed limit | live | live: Save keeps the limits and applies them at once | live: Save keeps the limits and applies them at once |
| S29 | Restore defaults then Save does not clear a limit another tab saved | live | live: Restore defaults and Save still clear a limit the newer tab saved | live: Restore defaults and Save still clear a limit the newer tab saved |
| S30 | The dialog opens with empty boxes over saved limits, so a Save clears them | live | live: shows the saved values on reopening, and Restore defaults then Save removes the keys and lifts the c... | live: shows the saved values on reopening, and Restore defaults then Save removes the keys and lifts the c... |
| S31 | A dragged box is not saved | live | live: a dragged pane is saved, and a page that starts with it saved shows the pane and the controls where ... | live: a dragged pane is saved, and a page that starts with it saved shows the pane and the controls where ... |
| S32 | A corner drag in an older tab wipes the text size another tab saved (#2043) | live | live: a corner drag in the older tab keeps the text size the newer tab set | live: a corner drag in the older tab keeps the text size the newer tab set |
| S33 | An A press in an older tab wipes the box another tab saved (#2043) | live | live: an A press in the older tab keeps the drag the newer tab made | live: an A press in the older tab keeps the drag the newer tab made |
| S34 | A text size picked with the mouse is not saved | live | live: the large A saves the font offset under the puzzle's key, and a page that starts with it saved fits ... | live: the large A saves the font offset under the puzzle's key, and a page that starts with it saved fits ... |
| S35 | A text size picked with Enter or Space is not saved | live | live: Enter on a focused A button in the older tab keeps the drag the newer tab made | live: Enter on a focused A button in the older tab keeps the drag the newer tab made |
| S36 | A press the end cancelled is counted: the way back takes extra presses | unit | unit: stepSizing: a capped step saves what the fit applied; a fit that bails saves nothing and keeps the s... | unit: stepSizing: a capped step saves what the fit applied; a fit that bails saves nothing and keeps the s... |
| S37 | A press while the pane has no room is saved as a new size (#980) | unit, live | live: a pointer press on the small A while the fit bails saves nothing over the saved sizing either (#1235... | live: a pointer press on the small A while the fit bails saves nothing over the saved sizing either (#1235... |
| S38 | One puzzle's size carries to the next puzzle in the tab, and is saved there (#701) | live | live: a puzzle resized, then another opened in the same tab: the other starts at the default, and the firs... | live: a puzzle resized, then another opened in the same tab: the other starts at the default, and the firs... |
| S39 | A puzzle opened often loses its size after 50 others were resized | unit | unit: openSizing: opening an old puzzle moves it to the newest end, so the next new puzzle removes the one... | unit: openSizing: opening an old puzzle moves it to the newest end, so the next new puzzle removes the one... |
| S40 | Only 10 puzzles keep their size | unit | lib/puzzle-index.test.js: touchIndex: the 51st puzzle drops the oldest; an old puzzle moves to the newest end | lib/puzzle-index.test.js: touchIndex: the 51st puzzle drops the oldest; an old puzzle moves to the newest end |
| S41 | Each load lists the puzzles anew in any order, so a recent size is dropped for an old one | unit | unit: adoptSizings: an existing index is left alone | unit: adoptSizings: an existing index is left alone |
| S42 | A size set aside as unreadable is listed as a puzzle, and is deleted in time | unit | unit: adoptSizings: sizings saved before the index existed are indexed on the first run and keep their dat... | unit: adoptSizings: sizings saved before the index existed are indexed on the first run and keep their dat... |
| S43 | A puzzle put back to the default still takes one of the 50 places | unit, live | live: Reset puzzle size in the dialog clears the puzzle's sizing at once, and Restore defaults does not | live: Reset puzzle size in the dialog clears the puzzle's sizing at once, and Restore defaults does not |
| S44 | A text size stopped at its end (a fraction of a px) is lost on a reload | unit | unit: stepSizing: a capped step saves what the fit applied; a fit that bails saves nothing and keeps the s... | unit: stepSizing: a capped step saves what the fit applied; a fit that bails saves nothing and keeps the s... |
| S45 | A box dragged smaller, or to the left, is lost on a reload | unit, live | live: a dragged pane is saved, and a page that starts with it saved shows the pane and the controls where ... | live: a dragged pane is saved, and a page that starts with it saved shows the pane and the controls where ... |
| S46 | Every size saved before the update is lost | unit, live | live: the large A saves the font offset under the puzzle's key, and a page that starts with it saved fits ... | live: the large A saves the font offset under the puzzle's key, and a page that starts with it saved fits ... |
| S47 | A smaller window for a moment changes the saved box for good | live | live: a pointer press on the small A while the fit bails saves nothing over the saved sizing either (#1235... | live: a pointer press on the small A while the fit bails saves nothing over the saved sizing either (#1235... |
| S48 | Escape in a drag leaves the box as dragged (#1229) | live | live: Escape mid-drag puts the pane back and saves nothing, even after the release (#1229) | live: Escape mid-drag puts the pane back as it was at the press, an earlier drag kept, and saves nothing, ... |
| S49 | Escape in a drag throws away the box as it was before the drag | **nothing** |  | live: Escape mid-drag puts the pane back as it was at the press, an earlier drag kept, and saves nothing, ... |
| S50 | A press on a corner with no move in an older tab wipes the box another tab saved | unit | unit: watchCornerDrag: release after a move ends committed; release with no move, Escape and a lost pointe... | unit: watchCornerDrag: release after a move ends committed; release with no move, Escape and a lost pointe... |
| S51 | A double-click on a corner also drops the text size | live | live: a double-click on a corner returns to the automatic fit, keeps the font offset and saves it (#1229) | live: a double-click on a corner returns to the automatic fit, keeps the font offset and saves it (#1229) |
| S52 | A double-click in an older tab wipes the text size another tab saved | live | live: a double-click on a corner in the older tab clears the drag and keeps the text size the newer tab se... | live: a double-click on a corner in the older tab clears the drag and keeps the text size the newer tab se... |
| S53 | A drag the browser cancels is saved | unit | unit: watchCornerDrag: release after a move ends committed; release with no move, Escape and a lost pointe... | unit: watchCornerDrag: release after a move ends committed; release with no move, Escape and a lost pointe... |
| S54 | A saved size is not used on opening the puzzle | live | live: the large A saves the font offset under the puzzle's key, and a page that starts with it saved fits ... | live: the large A saves the font offset under the puzzle's key, and a page that starts with it saved fits ... |
| B1235a | Holding an A button does not repeat | unit, live | live: holding a button to the end of its range grays it and stops the repeat, and the other button then st... | live: holding a button to the end of its range grays it and stops the repeat, and the other button then st... |
| B1235b | The text goes on changing after the button is let go | unit, live | live: holding the large A grows the font a px at a time, and it stops growing on release, with one save fo... | live: holding the large A grows the font a px at a time, and it stops growing on release, with one save fo... |
| B1235c | A hold goes on when the window loses focus | unit, live | live: a hold ends when the pointer moves off the button, and when the window loses focus, with room left t... | live: a hold ends when the pointer moves off the button, and when the window loses focus, with room left t... |
| B1235d | A hand's drift ends a hold once the pane has moved the button | unit | unit: watchFontHold: the pointer moving off the button, a cancelled pointer and a window blur each end the... | unit: watchFontHold: the pointer moving off the button, a cancelled pointer and a window blur each end the... |
| B1235e | A hold goes on with the pointer far off the button | unit, live | live: a hold ends when the pointer moves off the button, and when the window loses focus, with room left t... | live: a hold ends when the pointer moves off the button, and when the window loses focus, with room left t... |
| B1235f | A right click on an A button changes the text | unit | unit: watchFontHold: a press on a grayed button, or on another mouse button, does nothing; a button that g... | unit: watchFontHold: a press on a grayed button, or on another mouse button, does nothing; a button that g... |
| B2044a | The A buttons move from under the mouse after a click | live | live: six clicks on the small A with the mouse still give six steps, the bar stays under the mouse, and it... | live: six clicks on the small A with the mouse still give six steps, the bar stays under the mouse, and it... |
| B2044b | The A buttons do not rejoin the box when the mouse leaves | live | live: six clicks on the small A with the mouse still give six steps, the bar stays under the mouse, and it... | live: six clicks on the small A with the mouse still give six steps, the bar stays under the mouse, and it... |
| B2044c | After a resize the A buttons stay where they were clicked | live | live: a new puzzle places the bar at the box even while the mouse is over it (#2044) | live: a new puzzle places the bar at the box even while the mouse is over it (#2044) |
| B2043a | A corner drag after A presses changes the picked text size | unit, live | live: five small A presses, then a drag 60 px down: the text is the picked size plus what the box calls fo... | live: five small A presses, then a drag 60 px down: the text is the picked size plus what the box calls fo... |
| B2043b | A sideways drag makes the text grow | live | live: ur wider by 120 px with 0 px of drift, no spare room below | live: ur wider by 120 px with 3 px of drift, no spare room below |
| B1851a | A right press on a corner starts a drag | unit | unit: watchCornerDrag: a right press starts no drag, and a second press while one is under way stacks noth... | unit: watchCornerDrag: a right press starts no drag, and a second press while one is under way stacks noth... |
| B1851b | A drag stays stuck to the mouse when the button was let go outside | unit | unit: watchCornerDrag: a move with no button held, and a window blur, end the drag uncommitted | unit: watchCornerDrag: a move with no button held, and a window blur, end the drag uncommitted |
| B1851c | A drag goes on after Alt+Tab | unit | unit: watchCornerDrag: a move with no button held, and a window blur, end the drag uncommitted | unit: watchCornerDrag: a move with no button held, and a window blur, end the drag uncommitted |
| B1925 | Marking many cells on a big board is slow | live | large-board-work: stays about the board's size with every script on, the halo on and the welcome bar up | large-board-work: stays about the board's size with every script on, the halo on and the welcome bar up |
| B601a | A sideways drag with a slight drift makes the pane taller | unit, live | live: ur wider by 120 px with 3 px of drift, spare room below | live: ur wider by 120 px with 3 px of drift, no spare room below |
| B601b | A sideways drag makes the pane shorter as the lines get fewer | live | live: ur narrower by -120 px with 0 px of drift, spare room below | live: ur wider by 120 px with 3 px of drift, no spare room below |
| B828 | The large A makes rules scroll in place of widening the pane | unit, live | live: the large A widens the pane when the bigger font would scroll, and the small A back to the fit narro... | live: the large A widens the pane when the bigger font would scroll, and the small A back to the fit narro... |
| B602a | Rules that fit get the widest pane anyway | unit, live | live: ur wider by 120 px with 0 px of drift, spare room below | live: keeps the column inside the window, and the button's arrow opens the menu |
| B602b | The text shrinks before the pane widens | unit, live | live: ur wider by 120 px with 0 px of drift, no spare room below | live: ur wider by 120 px with 3 px of drift, no spare room below |
| B602c | Long rules shrink to 50% of the size | unit, live | live: 1920 x 1080, rules that scroll: a gap of 1 px or more, the bar clear of the title ribbon, and the dr... | live: rules that scroll: a gap of 1 px or more, the bar clear of the title ribbon, and the dra... |
| B602d | Short rules grow to 200% of the size | unit, live | live: on short rules the large A grays once the font is at 150%, and a press on it leaves the page as it w... | live: on short rules the large A grays once the font is at 150%, and a press on it leaves the page as it w... |
| B625a | After a resize the whole controls column is shrunk | live | live: keep the line at the top at the top after a resize | live: keeps the column inside the window, and the button's arrow opens the menu |
| B625b | The pane does not use the free height of the page | live | live: ur wider by 120 px with 0 px of drift, no spare room below | live: ur wider by 120 px with 3 px of drift, no spare room below |
| B239a | The A buttons vanish when the mouse is on them | unit, live | live: on short rules the large A grays once the font is at 150%, and a press on it leaves the page as it w... | live: keeps the column inside the window, and the button's arrow opens the menu |
| B239b | The corners and buttons stay up when the mouse leaves the window | unit | unit: watchHover: onLeaveBar runs when the pointer is over anything but the font bar, and when it leaves t... | unit: watchHover: onLeaveBar runs when the pointer is over anything but the font bar, and when it leaves t... |
| B542a | Rules that fit have an empty scroll track | unit, live | live: is gone when the rules fit, and SudokuPad's scroll stays when they still scroll | live: is gone when the rules fit, and SudokuPad's scroll stays when they still scroll |
| B542b | The A buttons cover the copy icon | live | live: keeps the font bar off SudokuPad's copy icon | live: keeps the font bar off SudokuPad's copy icon |
| B542c | Rules that change after opening are not fitted again | live | live: refits when the rules change with no resize, as a support link or emoji images do | live: refits when the rules change with no resize, as a support link or emoji images do |
| B542d | A resize or an A press loses your place in long rules | live | live: keep the line at the top at the top after a resize | live: keep the line at the top at the top after a resize |
| B542e | Line spacing is not the promised one | live | live: widen the pane just enough to stop scrolling at SudokuPad's font size, short of the right edge | live: widen the pane just enough to stop scrolling at SudokuPad's font size, short of the right edge |
| B1394 | A scrolled line passes under the A buttons | unit, live | live: 1366 x 768, rules that scroll: a gap of 1 px or more, the bar clear of the title ribbon, and the dra... | live: rules that scroll: a gap of 1 px or more, the bar clear of the title ribbon, and the dra... |
| B1394b | The A buttons cover the first line of rules | live | live: the font bar overlaps neither the title ribbon nor a line of the rules | live: the font bar overlaps neither the title ribbon nor a line of the rules |
| B957 | Words are split with hyphens in a wide pane | live | live: no line of the rules ends in a split word | live: no line of the rules ends in a split word |
| B1514 | The wrong A button is grayed at an end | live | live: on short rules the large A grays once the font is at 150%, and a press on it leaves the page as it w... | live: on short rules the large A grays once the font is at 150%, and a press on it leaves the page as it w... |
| P1 | In portrait the script changes the pane | nothing: no effect |  |  |
| P2 | Turned to portrait, the pane keeps its landscape fit | nothing: no effect |  |  |
| P3 | Turned to portrait, the corners and A buttons still show | nothing: no effect |  |  |
| P4 | A drag puts the pane over the board | unit, live | live: the bottom-left corner grows the pane left, and stops at the board | live: the bottom-left corner grows the pane left, and stops at the board |
| P5 | A drag pushes the controls off the top of the window | unit, live | live: a corner dragged far past the window stops with the controls column inside it | live: a corner dragged far past the window stops with the controls column inside it |
| P6 | A drag puts the pane past the right edge of the window | unit | unit: clampDrag: the pane stops at the board, and the controls column at the window's top and bottom | unit: clampDrag: the pane stops at the board, and the controls column at the window's top and bottom |
| P7 | A drag puts the controls past the bottom of the window | unit | unit: clampDrag: the pane stops at the board, and the controls column at the window's top and bottom | unit: clampDrag: the pane stops at the board, and the controls column at the window's top and bottom |
| P8 | A drag can shrink the pane to a strip | **nothing** |  | live: a dl corner dragged far past the least width stops the pane there, its right edge where it was |
| P9 | The bottom-left corner grows the pane to the right, away from the mouse | unit, live | live: the bottom-left corner grows the pane left, and stops at the board | live: a dl corner dragged far past the least width stops the pane there, its right edge where it was |
| P10 | A corner takes a press on its 16 px only, not 24 | live | live: each corner takes a press over at least 24 x 24 px, none of it on a line of the rules or the title r... | live: each corner takes a press over at least 24 x 24 px, none of it on a line of the rules or the title r... |
| P11 | A click on an A button also selects a cell of the board | **nothing** |  | live: adds no pen mark, the box dragged to the board: the pen tool used to draw an X on the grid's right e... |
| P12 | One click on an A button moves the text two steps | live | live: the large A widens the pane when the bigger font would scroll, and the small A back to the fit narro... | live: the large A widens the pane when the bigger font would scroll, and the small A back to the fit narro... |
| P13 | On a scaled page the pane does not follow the mouse | unit, live | live: narrows the pane and keeps the column 8 px inside the window at the most, with Auto Color Cells's bu... | live: narrows the pane and keeps the column 8 px inside the window at the most, with Auto Color Cells's bu... |
| P14 | The widened pane runs past the right edge of the window | unit, live | live: narrows the pane and keeps the column 8 px inside the window at the most, with Auto Color Cells's bu... | live: narrows the pane and keeps the column 8 px inside the window at the most, with Auto Color Cells's bu... |
| P15 | Very long rules get lines as wide as the window | live | live: are widened to 90 characters a line or fewer, and still scroll | live: are widened to 90 characters a line or fewer, and still scroll |
| P16 | Shrinking the box pushes a wide controls column off the right edge | unit, live | live: narrows the pane and keeps the column 8 px inside the window at the most, with Auto Color Cells's bu... | live: narrows the pane and keeps the column 8 px inside the window at the most, with Auto Color Cells's bu... |
| P17 | A puzzle with no rules shows corners and A buttons over nothing | nothing: no effect |  |  |
| P18 | The Help link opens another page than the script's own (#1957) | live | help-link: opens the script's own page | help-link: opens the script's own page |
| P19 | No welcome bar after install | unit, live | welcome-bar: a fresh install shows it, naming where the options are, until it is answered | welcome-bar: a fresh install shows it, naming where the options are, until it is answered |
| P20 | When the fit fails, the pane is left half fitted | **nothing** |  | live: a fit that fails gives the pane back to SudokuPad, with no font buttons or corners |
| P21 | After small A presses in a box dragged shorter, the controls end past the bottom of the window | unit | unit: fitRulesPane: a shrink the pane's height floor holds back gives back the column's move, so the colum... | live: keeps the column inside the window, and the button's arrow opens the menu |

These have no effect a player can see, so they have no test:

- S7 (after a failed Save the unsaved limits stay in force): the write throws before the tab's own copy changes. The failed-paste test in `settings-copy-paste` reads the reopened dialog and stays green.
- S23 (the text is fitted past the max auto height): the pane's own height is already held to the max, and the fit reads that too. 20 pairs of height and length gave the same pane and text size.
- P1, P2, P3 (the pane, its fit or its buttons in portrait): SudokuPad hides the rules pane in portrait. A window turned upright, with a lifted and dragged pane and the mouse on it, looked the same.
- P17 (a puzzle with no rules shows buttons): the hidden pane has no size, so the mouse is never on it.

## The 9 misses

Each test was red with its bug planted and passes without it. All are in the `live` file.

| Id | The test that now catches it |
|---|---|
| S1, S2, S10, S11 | new, "Paste settings of one limit sets it at once and shows it, and leaves the other limit as saved, not as typed" |
| S4 | "Paste settings still sets the limit it carries, though this tab already shows it", made longer: the newer tab's height is kept |
| S49 | "Escape mid-drag puts the pane back", made longer: a second drag, with the first one kept |
| P8 | new, "a dl corner dragged far past the least width stops the pane there, its right edge where it was" |
| P11 | "adds no pen mark": the box is dragged to the board first. At its automatic width the button was too far from the grid for the press to draw, so the test could not fail |
| P20 | new, "a fit that fails gives the pane back to SudokuPad, with no font buttons or corners" |

Two more changes, not for misses:

- "keeps the column inside the window, and the button's arrow opens the menu" (the fuzz's seed 1198984770) stayed green with its own bug, P21, planted. Its rules start at the smallest text now, so the A presses did nothing. It has shorter rules now, and P21 turns it red. Unit tests caught P21 before.
- "a drag that only widens the box leaves the picked size as it was" checks the height too, which lets live 214 go.

## Redundant live tests

A number is the line in `live/auto-rules-resizer/auto-rules-resizer.live.mjs` at `4f2bd040`.

| Test | Name | Lines | Seconds | What covers it | Proof |
|---|---|---|---|---|---|
| 195, 20 of 24 rows | a sideways corner drag | 6 | 31.2 | the 4 rows left: ur wider +3 px and dl narrower +3 px with no spare room, ur narrower -3 px and dl wider -3 px with spare room. Each corner, way, drift and room is still there, and one row narrows a pane that the fit had widened | B601a, B601b, B602a, B602b, B625b, B2043b, R8, R9 |
| 214 | dl wider after a small-A press still holds the smaller font's pane height and font | 17 | 1.5 | 1862, made longer | B601b |
| 256, second row | narrows the pane, with nothing wider than the pane in the column | 0 | 1.7 | the row with Auto Color Cells' button | P13, P14 |
| 367, 4 of 6 rows | the font bar and the first line, at 1920 x 1080 and 1366 x 768 | 0 | 4.5 | the two rows at 1000 x 600, the smallest scale | B1394, B1394b, B602c, R3, R4 |
| 1852, 2 of 4 rows | five small A presses, then a drag sideways, and one of only 8 px | 2 | 6.5 | the rows at 60 px and "three large A presses", and 1862 | B2043a, P12 |

## Redundant unit tests

A number is the line in `test/auto-rules-resizer.test.js`. Each takes under 5 ms.

| Test | Name | Lines | What covers it | Proof |
|---|---|---|---|---|
| `test/auto-rules-resizer-limits.test.js`:9, the whole file | refuses a limit under its floor | 20 | 291, 318 and 331 | S14, S15 |
| 223 | autoPaneFit: rules that fit at SudokuPad's width keep it | 5 | 80, 131 and 191 | B602a, B602d |
| 340 | fitRulesPane: rules that scroll even when widened and shrunk end at 70% | 5 | 184 and 236 | B602c |
| 1251 | the corners and the font bar show on a body class, with no :has() | 4 | `large-board-work` counts the restyled elements. This test reads only the stylesheet's text | B1925 |

With 1251 out nothing reads `STYLE` from the script's entry file, so its export there went too.

## The second reader

They planted bugs of their own against every entry, in a worktree of their own. The deciding ones:

| Entry | Verdict | The bug that decided it |
|---|---|---|
| 195, 20 of 24 rows | move | "Narrowing a pane the fit had widened is not taken as sideways": none of the auditor's four rows did that. The two dl rows swapped rooms, and `dl narrower` is then red, alone in the whole live file |
| 214 | delete, once 1862 is longer | "The height is held only on a pane the fit had widened": 1862 is red |
| 256, second row | delete, once the new "past the least width" test is in | "The edge check runs only with a wide button, and the shrink moves too far": the new test is red |
| 367, 4 rows | delete | Room for the A buttons only where SudokuPad shrinks the column: live 315 and 472 are red. Two padding bugs on a mid-size window: unit 472 and 486 are red |
| 1471, three clicks on the large A | **keep** | "The bar stays under the mouse for the small A only": 1471 alone is red. #2044 names the large A |
| 1852, 2 rows | delete | #2043 for sideways drags only: 1862 is red. #2043 for drags under 10 px only: the 60 px row is red |
| unit, 4 tests | delete | 21 bugs in limits, the font's cap and floor, and the `:has()` rule of #1925: another test is red |

- **A gap found on the way:** a narrowing sideways drag that never shrinks the text leaves a box that scrolls, and every test stayed green. The sideways rows now check that the pane does not scroll.
- **Left uncovered, contrived:** a word taken in the width box alone (both boxes share one function), one width bug that only 223 caught, and a padding bug at the 1366 x 768 scale alone.
- All 8 new and longer tests are red for their stated reason and pass with a 700 ms stall before each awaited step.

## Breaks used as proof

R3, R4, R8 and R9 were planted again with the listed tests out. The others were run once, with every test in.

| Id | The break | First red test | Red with the listed tests out |
|---|---|---|---|
| R1 | A press while the fit bails saves the press all the same | unit: stepSizing: a capped step saves what the fit applied; a fit that bails saves nothing and keeps the s... | not planted again |
| R3 | The corners are 28 px squares over the text (#957) | live: 1366 x 768, rules that fit: a gap of 1 px or more, the bar clear of the title ribbon, and the drag c... | live: rules that fit: a gap of 1 px or more, the bar clear of the title ribbon, and the drag c... |
| R4 | The corners are 28 px and the text makes no room for them | live: 1366 x 768, rules that fit: a gap of 1 px or more, the bar clear of the title ribbon, and the drag c... | live: rules that fit: a gap of 1 px or more, the bar clear of the title ribbon, and the drag c... |
| R5 | The fit comes a moment after each SudokuPad layout | live: never shows SudokuPad's size once the script is in: the fit runs in the same task as the layout | not planted again |
| R6 | The corners show with the mouse on the board | live: the drag corners show only while the pointer is over the rules pane | not planted again |
| R7 | A corner never moves the pane up or down | unit: watchCornerDrag: follows move and release on the window, so a fast drag past the corner holds | not planted again |
| R8 | A sideways drag with a slight upward drift changes the height | live: ur narrower by -120 px with -3 px of drift, spare room below | live: ur narrower by -120 px with -3 px of drift, spare room below |
| R9 | A sideways drag with a slight downward drift changes the height | unit: watchCornerDrag: vertical drift under 4 px from the press is ignored, and past it all of the vertica... | unit: watchCornerDrag: vertical drift under 4 px from the press is ignored, and past it all of the vertica... |
| R10 | Taking the fit off leaves the controls moved | unit: fitRulesPane: in a pane dragged shorter, the offset and the end are those of the shown font, not of ... | not planted again |
| R11 | Taking the fit off leaves the widened box | unit: fitRulesPane: the small A leaves the width where the fit put it | not planted again |
| R13 | SudokuPad measures the fitted pane at the start and shrinks the controls | unit: a Framework without getApp turns the fit and the refit off with one warning naming getApp, the bar n... | not planted again |
| R18 | The script stands down beside the stream script's bar | live: fits the rules pane and shows its font buttons with the sync script's bar id on the page | not planted again |

## Tests that could be joined

Not on the list, since each checks something of its own. The four older-tab tests about sizing (1918 to 1943) open two pages each and take 7.3 seconds in all. It was not tried.

## Bugs left out

Thought of and not planted, so nothing here says that they are caught:

- another puzzle opened in the middle of a corner drag
- a reload in the middle of a held A button
- the paths in `lib/` for a setting that cannot be read, beyond those the table names
- a held A button that speeds up or slows down
- wrong button titles, labels and hint texts

## Not checked

- The Tampermonkey test and the fuzz, and in Firefox all but the 18 new and changed live tests, which pass.
- The live files for the settings footer, the keyboard and presses on a dialog.
- S1, S2, S10 and S11 against the attack files, and P11 and P20 against the settings files.
- The auditor's other proof bugs (P12, P13, P14, B2044a, B239a, B602a to d, B1394, R3, R4, S14, S15) with the list as it was applied.
- Six bugs of the second reader's that turned nothing red (M1a, M8, M9, M25, M26, M31). They did not work out whether a player would see any of them.
