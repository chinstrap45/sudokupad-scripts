# Test review: UI Tweaks

The sixth script of the review in #2014, done on 2026-12-26 at `91d11958`. A second reader checked the deletion list, and five checks
moved into other tests (§ The second reader). The deletions are approved (Chris, 2026-12-26; #2193). `dev` had moved on meanwhile: at
`cf9b8fe0`, #2186 had changed `halo.js` and the halo-work test. None of the misses, new tests or listed tests is in either file, and only
the two real bugs were run there.

## Result

- 216 bugs were written down and 88 of them planted. The other 128 were left out to save time (§ Bugs left out).
- 60 are caught: 18 by the unit tests and 42 by the live tests. 16 were caught by nothing. 2 more turned a test red only by
  chance, through the way the bug was planted. 9 have no effect a player can see. One (B2124) needs the Tampermonkey test, which was
  not run.
- Each of the 18 misses now has a test: 6 new live tests, and 8 older ones made longer.
- Two real bugs were found in the script (§ Bugs in the script), filed as #2192.
- 9 tests and 5 rows of a parameterized test were redundant, five of the tests once a check of theirs had moved, and are deleted: 5 unit tests (18 lines, no time to speak of), and 4 live tests
  with the 5 rows (33 lines, 16.4 seconds of about 241).
- With those out in a scratch commit, 78 of the bugs and the 12 breaks used as proof were planted again. Each turned a remaining test
  red, and the script's own files pass clean without the listed tests (307 tests).
- Lines are the tests' own, without the blank line after each. Seconds are each test's own time in one clean run, one file at a time.

## Bugs in the script

Both need two tabs with UI Tweaks, the older one opened first and not reloaded. Both were seen in headless Chromium on the recording.
A search of the issues found neither, and a second reader reproduced both from scratch, at `cf9b8fe0` too.

1. **Restore defaults leaves another tab's color page.** In the newer tab: Add color page, Save. In the older tab: Restore defaults,
   Save. The page is still saved. If the older tab already showed an added page, the same steps remove both. In `restoreDefaults`
   (`src/ui-tweaks/page.js`) `pages` stays null when this tab's palette has no added page, so `pagesChanged()` is false and
   `savePalette` never runs.
2. **Add, Remove, Add wipes another tab's recolored page.** In the newer tab: Add color page, Save, give its first color (key `u1`)
   another color. In the older tab: Add, Remove, Add, Save. `u1` is `rgb(128, 0, 0)`, the first color of the second preset, not the
   color the page started with: the page was removed and one built again in its place. The removal is replayed on the saved
   palette by its keys, u0 to u9, which there belong to the other tab's page. The color was set through the color tool's own palette
   and save, not with the color picker.

## How it was done

The list of bugs was written from the site page, the README, the closed bug issues and the code. The unit test file was opened before
the list was finished, which the method says not to do; the live files were opened only after. Each bug was planted alone in `src/` and
the script built. The unit tests ran first: the script's file and seven that read its sources. When they stayed green, the live tests
most likely to catch it ran. What was still uncaught ran against all ten live files of the script, and `settings-copy-paste`,
`attacks-storage` and `settings-shell`.

Ids: P is a promise on a help page, B a past bug by its issue number, S a way of losing or spoiling saved settings, R a break made as
proof for the list. All live runs used the recording of SudokuPad, offline, in headless Chromium.

Each run of one bug had a limit of 3 minutes, and two ran into it. Neither bug makes the page hang:

- B2099a: the name filter took every test out of `ui-tweaks-halo-work.live.mjs`, and that file then never ends. The clean script does
  the same (stopped after 60 seconds). Without that filter, the tests of both files pass in about a minute with the bug planted.
- P84: `dragging the slider shows each step` was red, and the run was cut off after it. Run alone it is red in 4 seconds, so P84 is
  counted as caught.

`reads no text when a check takes the class conflict off every text` went red once, with B2099a in, reading 1 text for 0. It then
passed 8 times of 8 with the bug and 8 of 8 without. The nightly run had the same red (#2185), which #2186 closed on `dev`.

The four bugs to look for first, found in the scripts before this one:

- A paste of one setting resets the others, or saves what was only ticked: missed (S4, S5, S6).
- Save in one tab writes back what another tab changed: caught (S1, S2, S3), but Restore defaults had gaps (S25b, S27) and the two real
  bugs are of this kind.
- Two tabs writing the color pages: caught (S10, S11).
- A write that throws halfway: missed (S7, S9). S8 and S26 were caught.

## The bugs planted

"First red test" is from the run that caught the bug, at `91d11958`. The last column names a test that fails for the bug with the new
tests in and the listed ones out. A name in front of a colon is the test file: `unit` is `test/ui-tweaks.test.js`, and the others
are in `live/ui-tweaks/`, `live/`, `lib/` or `test/`.

| Id | What the player sees | Caught by | First red test | Still caught by |
|---|---|---|---|---|
| S1 | Save writes every option, so an older tab wipes what another tab saved | live | older-tab: keeps the option the newer tab saved, and a reload shows both | older-tab: keeps the option the newer tab saved, and a reload shows both |
| S2 | Restore defaults then Save leaves an option another tab saved | live | older-tab: Restore defaults still sets every option the dialog shows, the one the newer tab ... | older-tab: Restore defaults still sets every option the dialog shows, the one the newer tab ... |
| S3 | a paste leaves an option another tab saved when this tab already has the pasted value | live | older-tab: Paste settings still sets every option it carries | older-tab: Paste settings still sets every option it carries, shows them in the dialog and i... |
| S10 | Save of a page writes this tab's palette over the one another tab saved | live | older-tab: a page added in the older tab is added to the saved palette, not to its own copy ... | older-tab: a page added in the older tab is added to the saved palette, not to its own copy ... |
| S11 | Remove takes away a page another tab added, not the one shown | live | older-tab: removes the page the older tab showed, not the one the newer tab added since | older-tab: removes the page the older tab showed, not the one the newer tab added since |
| S18 | Halo strength takes any saved number | unit | unit: Halo strength: 70 is the default, each listed strength reads back, and anything e... | unit: Halo strength: 70 is the default, each listed strength reads back, and anything e... |
| S4 | a paste also saves what was ticked in the dialog and not saved | **nothing** |  | older-tab: Paste settings still sets every option it carries, shows them in the dialog and i... |
| S5 | after a paste the dialog still holds the old value and the next Save puts it back | **nothing** |  | older-tab: Paste settings still sets every option it carries, shows them in the dialog and i... |
| S6 | a paste drops the unsaved edits of the other settings | **nothing** |  | older-tab: Paste settings still sets every option it carries, shows them in the dialog and i... |
| S7 | after a failed Save the page keeps the new look | **nothing** |  | color-pages: a page that cannot be written takes the whole Save back: the options saved, shown... |
| S8 | a Save that fails halfway leaves some of the options saved | live | settings-copy-paste: says the paste failed, and the keys, the open dialog and the dialog opened again ... | settings-copy-paste: says the paste failed, and the keys, the open dialog and the dialog opened again ... |
| S9 | after a failed save of the color pages the color tool keeps the new pages | **nothing** |  | color-pages: a page that cannot be written takes the whole Save back: the options saved, shown... |
| S12 | a saved palette that is damaged breaks Add color page | live | color-pages: Add color page then Save adds a fourth page and saves the palette | color-pages: Add color page then Save adds a fourth page and saves the palette |
| S13 | Cancel leaves the dragged sizes on the board | live | marks: dragging the slider shows each step on the board and the sample at once, the read... | marks: dragging the slider shows each step on the board and the sample at once, the read... |
| S14 | Add color page saves at once, and Cancel does not take it back | live | color-pages: Add color page then Cancel adds no page, and Remove is off until the draft has one | color-pages: Add color page then Cancel adds no page, and Remove is off until the draft has one |
| S15b | Save never saves the color pages | live | color-pages: Add color page then Save adds a fourth page and saves the palette | color-pages: Add color page then Save adds a fourth page and saves the palette |
| S16 | Restore defaults resets the disabled Wrap buttons | live | options: Wrap buttons is off to the touch, its note says why, and its saved value is kept ... | options: Wrap buttons is off to the touch, its note says why, and its saved value is kept ... |
| S17 | Copy settings copies what this tab holds, not what is saved | **by chance only** | attacks-storage: attack 79: Copy settings with a blocked storage says it could not copy, copies no... | older-tab: Copy settings in the older tab copies what the newer one saved |
| S19 | a renamed key loses the saved Halo size | unit | puzzle-megapack-transfer: what Copy writes pastes into another browser, and a second Copy there is the same... | puzzle-megapack-transfer: what Copy writes pastes into another browser, and a second Copy there is the same... |
| S20 | the saved options are not read at startup | live | options: each saved option is in force with no dialog open | options: each saved option is in force with no dialog open |
| S21 | the Tab option forgets a saved letters mode at each load | unit | unit: opensOnDigits: a saved "undefined" under either option, any saved letters when on... | unit: opensOnDigits: a saved "undefined" under either option, any saved letters when on... |
| S22 | a broken saved letter mode is not mended | nothing: no effect |  |  |
| S23 | Remove last added page takes a page the player imported | unit | unit: removeColorPage: a key another page shows stays, and a page the solver made is no... | unit: removeColorPage: a key another page shows stays, and a page the solver made is no... |
| S25 | Restore defaults leaves the added pages | live | color-pages: Restore defaults removes the added pages from the draft, so Cancel keeps them | color-pages: Restore defaults removes the added pages from the draft, so Cancel keeps them |
| S25b | Restore defaults then Save leaves a page another tab added to those shown | **nothing** |  | older-tab: Restore defaults removes the pages the older tab shows and the one the newer tab ... |
| S26 | with the color tool's palette gone, Save of a page says nothing | live | color-pages: Save says it did not save, and keeps the dialog open | color-pages: Save says it did not save, and keeps the dialog open |
| S27 | Restore defaults then Save does nothing when this tab shows the defaults | **nothing** |  | older-tab: Restore defaults still sets every option the dialog shows, the one the newer tab ... |
| S30 | a renamed key loses its place on the page | unit | unit: paintablePalette: a key SudokuPad cannot paint with is renamed to a free added ke... | unit: paintablePalette: a key SudokuPad cannot paint with is renamed to a free added ke... |
| S31 | the renamed palette is not saved | nothing: no effect |  |  |
| S35 | a changed color of an added page is lost when another page is added | **nothing** |  | color-pages: three pages can be added, and Save after removing them drops their keys, leaving ... |
| P24 | the wheel steps the wrong way | live | wheel: with the option on, a wheel notch down over the board selects the next button in ... | wheel: with the option on, a wheel notch down over the board selects the next button in ... |
| P3 | turning the option off needs a reload | live | options: Tab never switches to letters: off, Tab switches the number pad as SudokuPad does... | options: Tab never switches to letters: off, Tab switches the number pad as SudokuPad does... |
| P6 | a held Tab moves the focus off the puzzle | live | tab: a held Tab (repeat keydowns) is prevented too, leaves the pad on digits, and leav... | tab: a held Tab (repeat keydowns) is prevented too, leaves the pad on digits, and leav... |
| P7c | a held Tab is stopped with the Tab option off | nothing: no effect |  |  |
| B1419a | a held Alt then released saves a broken mode, so the next page opens on letters | unit | sudokupad-changes: docs/sudokupad-changes.md lists every SudokuPad member a script replaces or write... | sudokupad-changes: docs/sudokupad-changes.md lists every SudokuPad member a script replaces or write... |
| B1419b | Alt+Tab to another window leaves the pad on letters | live | letters: a window blur while Alt is held leaves the pad on digits, and so does the late keyup | letters: a window blur while Alt is held leaves the pad on digits, and so does the late keyup |
| B1419d | the letter button pressed while Alt is held is undone at the release | unit | unit: setLetterModeUnder ends a temporary switch on a saved one, keeps it on an unswitc... | unit: setLetterModeUnder ends a temporary switch on a saved one, keeps it on an unswitc... |
| B1419e | losing the window with the button-only option alone throws the mode | live | letters: a window blur while Alt is held leaves the pad on letters, as SudokuPad does | letters: a window blur while Alt is held leaves the pad on letters, as SudokuPad does |
| P10 | / cannot be typed in a text field | unit | unit: letterKeyHandlers with only the button switching: "/" and Tab turn letters off bu... | unit: letterKeyHandlers with only the button switching: "/" and Tab turn letters off bu... |
| P12 | with only the button allowed, a puzzle opens on letters | unit | unit: opensOnDigits: a saved "undefined" under either option, any saved letters when on... | unit: opensOnDigits: a saved "undefined" under either option, any saved letters when on... |
| P14 | the two letter options read at load only: a held Alt after a Save | **by chance only** | tab: one console warning names the saved options and the welcome bar, and the bar says... | letters: once "only the button switches" is saved, a held Alt leaves the pad on digits wit... |
| P15 | Hide the Select button hides nothing | unit | unit: buildCss: Hide the Select button hides only that button, in the bottom row | unit: buildCss: Hide the Select button hides only that button, in the bottom row |
| B1524 | Wrap buttons is not disabled beside a script that wraps already | live | options: Wrap buttons is off to the touch, its note says why, and its saved value is kept ... | options: Wrap buttons is off to the touch, its note says why, and its saved value is kept ... |
| P18 | the right-drag pans at zoom 1 with the option on | live | right-drag: a right-drag leaves the board where it was | right-drag: a right-drag leaves the board where it was |
| P20 | turning the option on leaves the board off center | live | right-drag: puts a board panned at zoom 1 back at the centre | right-drag: puts a board panned at zoom 1 back at the centre |
| P25 | the wheel does nothing over the tool buttons | live | wheel: the wheel over the column of tool buttons steps too | wheel: the wheel over the column of tool buttons steps too |
| P27 | a plain wheel zooms the board too | **nothing** |  | wheel: a plain wheel over the board never zooms, even with Large Puzzle UI on |
| P28 | Shift+wheel does not zoom | live | wheel: Shift+wheel over the board zooms and changes no mode | wheel: Shift+wheel over the board zooms and changes no mode |
| P30 | Ctrl+wheel (the browser zoom) steps the tool | **nothing** |  | wheel: Ctrl+wheel, the browser's own zoom, steps no mode |
| P33 | the steps follow page order, not the screen | **nothing** |  | wheel: past the last button the wheel wraps round to the first, and up from the first to... |
| P35 | the wheel stops on a hidden button | nothing: no effect |  |  |
| P37c | the state is not kept from one wheel event to the next | **nothing** |  | wheel: small turns, as a trackpad sends them, add up to one step |
| B2124 | in the Megapack the wheel turns itself off on the first notch | not run (Tampermonkey test) |  |  |
| P44 | Digit size overrides a custom puzzle font | unit | unit: Digit size scales givens and entered digits, on the board and in the sample | unit: Digit size scales givens and entered digits, on the board and in the sample |
| B2033 | Digit size does not reach the Screenshot | unit | unit: Digit size scales givens and entered digits, on the board and in the sample | unit: Digit size scales givens and entered digits, on the board and in the sample |
| P47 | a long center mark runs past its cell at the larger sizes | unit | unit: centerMarkScale: every count from 1 to 10, in Chrome and Firefox, with and withou... | unit: centerMarkScale: every count from 1 to 10, in Chrome and Firefox, with and withou... |
| P49 | a thick center mark runs past its cell | unit | unit: Mark weight: every center mark fits the cell with its stroke at the maximum weigh... | unit: Mark weight: every center mark fits the cell with its stroke at the maximum weigh... |
| P51 | a thick conflicting mark has no conflict color | unit | unit: Mark weight: a conflicting mark strokes in the conflict color, with the halo on o... | unit: Mark weight: a conflicting mark strokes in the conflict color, with the halo on o... |
| P60 | a setter's own text stroke is lost with the halo on | unit | unit: buildCss: any Halo size strokes the halo layer's copies in the outline color, rou... | unit: buildCss: any Halo size strokes the halo layer's copies in the outline color, rou... |
| P62 | the halo lies under the pen lines | live | marks: beside a given a pen line through it shows the halo, and the given's ink shows ov... | marks: beside a given a pen line through it shows the halo, and the given's ink shows ov... |
| P63 | a given is hidden by its own halo | live | marks: after Save at 8 px every kind of board text carries the halo and no stroke, no fi... | marks: after Save at 8 px every kind of board text carries the halo and no stroke, no fi... |
| P65 | the halo of a turned text sits elsewhere | nothing: no effect |  |  |
| B1787 | the halo of corner marks is off its mark in the Screenshot under Large digits | live | marks: with Large digits and Compact marks | marks: with Large digits and Compact marks |
| P66c | a see-through shape over a clue takes its halo | **nothing** |  | marks: an underlay's text under an opaque overlay gets no copy, and one under a see-thro... |
| P67 | the halo shows clues through fog | live | marks: a fogged given and cage total look the same at 8 px as with the halo Off | marks: a fogged given and cage total look the same at 8 px as with the halo Off |
| P67b | a faded layer keeps a full halo | live | marks: a style sheet that changes a group's opacity makes the copies again, and so does ... | marks: a style sheet that changes a group's opacity makes the copies again, and so does ... |
| P68 | the halo takes the presses on the board | nothing: no effect |  |  |
| P70 | a deleted digit leaves its halo | live | marks: an entry in one cell adds its own copy and leaves the others in its group the sam... | marks: an entry in one cell adds its own copy and leaves the others in its group the sam... |
| P70c | a changed given or cage text keeps its old copy over the halo | nothing: no effect |  |  |
| P73 | another puzzle opened in the page has no halo | nothing: no effect |  |  |
| P77 | a digit that SudokuPad draws as an emoji leaves the halo stale | live | marks: a copy that SudokuPad replaced with a picture leaves no picture in the halo | marks: a copy that SudokuPad replaced with a picture leaves no picture in the halo |
| P80 | an update that changes the board's layers leaves the text with no outline at all | **nothing** |  | marks: a board with no layer of corner marks turns the digit halo off and keeps SudokuPa... |
| B2099a | each entry copies every mark again | nothing: no effect |  |  |
| B2145a | a Save of another option makes every halo again | live | halo-work: keeps every copy through a Save of another option and of the halo's strength | halo-work: keeps every copy through a Save of another option and of the halo's strength |
| B2110 | the see-through halo is many drawing layers and every action is slow | live | see-through-halo: has about as many drawing layers as with the halo off, with every script but Larg... | see-through-halo: has about as many drawing layers as with the halo off, with every script but Larg... |
| B2104 | the clear rect behind the halo makes SudokuPad fit the board wider | live | marks: beside a given a pen line through it shows the halo, and the given's ink shows ov... | marks: beside a given a pen line through it shows the halo, and the given's ink shows ov... |
| P84 | the slider is followed only when let go | live | marks: dragging the slider shows each step on the board and the sample at once, the read... | marks: dragging the slider shows each step on the board and the sample at once, the read... |
| P86 | the sample does not follow the sliders | live | marks: each slider redraws it, the real board shows the same step while the dialog is op... | marks: each slider redraws it, the real board shows the same step while the dialog is op... |
| P87 | the sample is not redrawn at Restore defaults | **nothing** |  | marks: each slider redraws it, the real board shows the same step while the dialog is op... |
| P87b | the sample and board are not redrawn at a paste | **nothing** |  | older-tab: Paste settings still sets every option it carries, shows them in the dialog and i... |
| P88 | the sample does not follow Compact marks | live | marks: at 100% center and 100% corner marks, with compactmarks on, each text, the cage a... | marks: at 100% center and 100% corner marks, with compactmarks on, each text, the cage a... |
| P91 | Restore defaults changes nothing you can see until Save | live | options: Restore defaults puts the defaults in the boxes as a draft: Cancel keeps what was... | options: Restore defaults puts the defaults in the boxes as a draft: Cancel keeps what was... |
| P95 | the bars at the page's foot cover the dialog's buttons | live | tab: the bar stays up over SudokuPad's dialogs, and is at the top of the page while UI... | tab: the bar stays up over SudokuPad's dialogs, and is at the top of the page while UI... |
| P101 | the buttons of an added page are blank | unit | unit: colorPageCss: an extra key gets a button rule that outranks SudokuPad's blank one... | unit: colorPageCss: an extra key gets a button rule that outranks SudokuPad's blank one... |
| P104 | a palette imported in play is not mended until a reload | live | color-pages: renames an uppercase key of a palette set after startup, as Import does | color-pages: renames an uppercase key of a palette set after startup, as Import does |
| P105 | a palette read before the script ran has no rules | live | color-pages: a reload keeps the buttons and the painted cells | color-pages: a reload keeps the buttons and the painted cells |
| B1911 | added colors are gray in pictures | unit | unit: colorPageCss: a :root rule names every extra key's variable, so SudokuPad's pictu... | unit: colorPageCss: a :root rule names every extra key's variable, so SudokuPad's pictu... |
| P99 | the welcome bar does not come up | live | welcome-bar: a fresh install shows it, naming where the options are, until it is answered | welcome-bar: a fresh install shows it, naming where the options are, until it is answered |

No effect a player can see was found for these, so they have no test:

- S22 (a broken saved letter mode is not mended): the letter tool saves its own mode over the broken one.
- S31 (the renamed palette is not saved): the names are the same at each load, so nothing changes.
- P7c (a held Tab is stopped with the Tab option off): SudokuPad stops the held Tab itself.
- P35 (the wheel stops on a hidden button): SudokuPad takes a tool button that is off out of the page, so there is no hidden one.
- P65 (the halo of a turned text sits elsewhere): a copy has the turn from its own attributes.
- P68 (the halo takes the presses on the board): the board already passes presses over its texts.
- P70c (a changed given or cage text keeps its old copy over the halo): no play was found that changes one given or cage total alone.
- P73 (another puzzle opened in the page has no halo): another puzzle opens on the same board element.
- B2099a (each entry copies every mark again): the same copies are made again, which costs time and shows nothing.

## The 18 misses

Each test was red with its bug planted and passes without it.

| Id | The test that now catches it |
|---|---|
| S4, S5, S6, P87b | older-tab: "Paste settings still sets every option it carries", made longer: a box ticked before the paste, two more pasted options, the sample, and a Save after |
| S17 | older-tab: new, "Copy settings in the older tab copies what the newer one saved". Before, only attack 79 of `attacks-storage` (a blocked storage) was red |
| S25b | older-tab: new, "Restore defaults removes the pages the older tab shows and the one the newer tab added since" |
| S27 | older-tab: "Restore defaults still sets every option the dialog shows", made longer: a second Restore with nothing else to save |
| S7, S9 | color-pages: new, "a page that cannot be written takes the whole Save back" |
| S35 | color-pages: "three pages can be added", one more line: the picked color is still there |
| P14 | letters: new, "once "only the button switches" is saved, a held Alt leaves the pad on digits with no reload". Before, only tests with unreadable settings were red |
| P27 | wheel: "a plain wheel over the board never zooms" turned the wheel down, which cannot zoom at zoom 1, so it could not fail. It turns up now |
| P30 | wheel: new, "Ctrl+wheel, the browser's own zoom, steps no mode" |
| P33 | wheel: the setup switches the pen off and on, so its button comes after Text Anywhere's in the page and before it on the screen |
| P37c | wheel: new, "small turns, as a trackpad sends them, add up to one step" |
| P66c | marks: "an underlay's text under an opaque overlay gets no copy" has a second text, under a see-through one |
| P80 | marks: "a board with no layer of ..." compares the outline's color too; its width stays 2px when it is off |
| P87 | marks: "each slider redraws it" presses Restore defaults before Cancel |

## Redundant live tests

A number is the line in `live/ui-tweaks/ui-tweaks-marks.live.mjs` at `91d11958`.

| Test | Name | Lines | Seconds | What covers it | Proof |
|---|---|---|---|---|---|
| 317 | Off removes the filter and gives SudokuPad's stroke back | 8 | 0.7 | 1224, whose Cancel compares the board with the one before the halo, and 1268 | R10 |
| 913 | the dialog has a slider from 100 to 150 percent in steps of 5 for each | 8 | 0.7 | unit "the size rows are sliders", `lib/dialog-rows.test.js`:13, and 923, which moves both sliders | R4, R6 |
| 944 | at 100 percent again the page has no sizing rule | 7 | 0.7 | 923 (its second row starts from 130 percent), 1224, 1268 | R3, R7 |
| 1121 | each choice grows givens and entered digits on the board and in the sample | 10 | 7.1 | 1160 (two steps on board and sample), 1148 (130% on the board), 1172 (120% after a Save) | R9, R11, P44 |
| 1084, the 5 rows at 130% | the sample's geometry against the board's | 0 | 7.2 | the 100% and 150% rows, with the same settings | R8, P88 |

R3, R4, R6, R8, R11 and P44 turned a unit test red, so the live tests were not run for them. R7, R9, R10 and P88 are live proof.

With 944 out, the constant `NINE_DIGIT_PX` was unused and went too.

## Redundant unit tests

A number is the line in `test/ui-tweaks.test.js`. Each takes under 5 ms.

| Test | Name | Lines | What covers it | Proof |
|---|---|---|---|---|
| 83 | buildCss: both rules together; Tab adds none | 6 | live options:173 (both on after a reload) | R1 |
| 372 | buildCss: Halo size Off adds no rule | 3 | "buildCss: the defaults add no rule": the same input | R2 |
| 433 | Mark sizes: 100 to 150 percent in steps of 5 | 3 | "the size rows are sliders" | R4 |
| 458 | buildCss: both mark sizes at 100 add nothing | 3 | "buildCss: the defaults add no rule": the same input | R3 |
| 487 | centerMarkScale: a mark that fits at the step takes it in full | 3 | the next test, and live marks:923 for the steps under 150 percent | R5, R5b |

## The second reader

A second reader planted bugs of their own against each listed test, aimed at what it alone checks. Five tests each held a check that no
other test had, so the check moved before the test went:

| Test | The bug only it caught | Where the check is now |
|---|---|---|
| unit 433 | `MARK_SIZES` in steps of 10 while the slider stays at 5: a saved 115% reads back as 100% (R4 changed the range both share, which hid this) | unit "the size rows are sliders" |
| unit 487 | the center mark scale rounded down to tens: 105% does nothing | unit "every count from 1 to 10": each scale is the full step or the largest that fits |
| marks 317 | after Off, the overlay's and underlay's texts do not get their outline back | marks 1224, which compares `state(p)` before the dialog and after Cancel |
| marks 913 | the two mark sliders with a step of 1 or a minimum of 80 | marks "the dialog has a Board text heading ..." |
| marks 1121 | the dialog opens with the sample at 100% though another size is saved; a Save rounds Digit size to tens | marks 1160 (as the dialog opens) and 1172 (117% after a reload) |

With the listed tests out and the checks moved, nine of these bugs were planted again and each turned a remaining test red. Marks 923,
1160, 1224 and 1268 cover the others and must stay. Two bugs that only a deleted test caught were judged contrived and are not covered:
a rule written when the Tab option is off (unit 83), and a shift of the sample's corner marks strictly between 100% and 150% (the 130%
rows of 1084).

The reader also found that the new "small turns" wheel test failed when 400 ms or more passed between two turns, where the script drops a
part-turn. It now stops the page's clock while it turns the wheel, and passes with 600 ms between turns.

## Breaks used as proof

| Id | The break | Red with the listed tests out |
|---|---|---|
| R1 | with both options on, only the wrap rule is written | options: each saved option is in force with no dialog open |
| R2 | Halo size Off writes its rule | unit: buildCss: the defaults add no rule |
| R3 | mark sizes at 100 percent write their rules | unit: buildCss: the defaults add no rule |
| R4 | mark sizes go in steps of 10 | unit: the size rows are sliders: halo size 0 to 10 by 1, halo strength 20 to 100 by 5, ... |
| R5 | a one or two digit center mark is one percent too small | unit: centerMarkScale: every count from 1 to 10, in Chrome and Firefox, with and withou... |
| R5b | the same below 150 percent only | marks: without Large digits, after Save each step scales the 1-digit center mark and the... |
| R6 | the size sliders have no step | dialog-rows: a slider row takes its range from the slider, and a star only when asked |
| R7 | back at 100 percent the sizing rule stays | marks: with Large digits, after Save each step scales the 1-digit center mark and the co... |
| R8 | the sample draws the center marks smaller than the board above 100 percent | unit: sampleBoardSvg: the mark sizes are the rules buildCss gives the board, on the sam... |
| R9 | a dragged Digit size does not redraw the sample | marks: dragging the slider shows each step on the board and the sample at once, the read... |
| R10 | the halo copies stay when Halo size goes to Off | marks: each slider redraws it, the real board shows the same step while the dialog is op... |
| R11 | Digit size sizes no entered digit | unit: Digit size scales givens and entered digits, on the board and in the sample |

## Tests that could be joined

Not on the list, since each checks something of its own. The 11 rows of marks:743 (a style sheet that changes ...) open a page each and
take 29.6 seconds in all. One page shared by the rows would save most of that. It was not tried.

## Bugs left out

Most of these are a second or third bug for a promise that is already in the table, or one that an existing test names outright. They
were dropped to save time and not planted, so nothing here says that they are caught.

- S15: Save drops a color page when no option was changed
- S15c: the added page is on the tool and not saved: gone after a reload
- S17b: Copy settings copies the draft
- S19b: a renamed key loses the saved Only the letter button
- S19c: a renamed key loses the saved Mark weight
- S24: Restore defaults takes only the last added page
- S29: an added page writes over the colors of keys the palette holds
- S32: a renamed key takes the place of one the palette holds
- S33: two uppercase keys get swapped colors between loads: names from the end
- S34: a Save puts another tab's palette with an unpaintable key on the tool as it is
- P1: Tab switches to letters: the option is off at first
- P2: Tab switches to letters with the option on
- P4: turning the option on needs a reload
- P5: Tab moves the focus off the puzzle
- P7: a held Tab is stopped in a dialog too
- P7b: a held Tab is stopped with the letter tool off
- B1419c: a broken saved mode opens on letters
- B1419f: with the letter tool already on letters at startup the pad stays on letters
- B1419g: the pad is not redrawn: letters show, digits are typed
- P8: / turns letters on with only the button allowed
- P9: / no longer turns letters off
- P11: a held Alt or Shift turns letters on with only the button allowed
- P13: the letter button does not work with only the button allowed
- P16: Wrap buttons wraps nothing
- P17: Hide the Select button is lost to a SudokuPad rule
- B1524b: UI Tweaks' own wrap disables its switch
- P19: the right-drag limit cannot be turned off
- P21: the option is off at first
- P22: the option turned on recenters with the option still read as off
- P23: the wheel steps with the option off
- P26: the wheel steps anywhere on the page
- P29: Shift+wheel changes the mode as well
- P31: the wheel takes the scroll from a note under the pointer
- P32: on a short window that scrolls the wheel over the tool bar does nothing
- P33b: the steps go across and not down
- P34: the wheel sticks on a button that picks no tool
- P36: past the end the wheel stops
- P37: a trackpad steps at every event
- P37b: what is left of a notch is lost, so a slow trackpad never steps
- P38: Firefox's wheel in lines never steps
- P39: a sideways swipe steps
- P40: Shift+wheel does not work where the browser turns it sideways
- P41: the press the wheel makes is at (0, 0), which SudokuPad ignores
- P42: Shift+wheel over the tool bar steps
- P42b: Shift+wheel zooms at the corner of the window, not the pointer
- P43: Digit size leaves entered digits as they are
- P45: Center mark size does nothing under Large digits
- P46: Corner mark size does nothing under Large digits
- P47b: a 9-digit center mark runs past its cell under Large digits
- B1813: in Firefox a long center mark runs past its cell
- B1826: a 10-digit center mark runs past its cell at some board sizes
- P48: Center mark size changes the corner marks
- P50: Mark weight thickens center marks only
- P52: a thick given mark is stroked in the color of an entered one
- P53: Mark weight in px, not hundredths: 0.75 reads as 75 px
- P54: with halo and weight the mark's stroke is gone
- P55: the halo of a thick mark shows less than that of a plain one
- P56: the halo is off whatever the size
- P57: SudokuPad's own outline stays under the halo
- P58: the halo is black, not the outline color
- P59: Halo strength does nothing
- P59b: overlapping halos show darker where they cross
- P61: the halo lies over the entered digits
- P63b: a cage total is hidden by its own halo
- P64: corner marks have no halo
- P64b: cage totals have no halo
- P64c: the text of underlays has no halo
- P65b: the halo has another font than its text where a rule sets it by group
- P66: a clue covered by a shape comes back through its halo
- P66b: a clue over an earlier shape has no halo
- P66d: a round shape beside a clue takes its halo
- P66e: a hidden shape over a clue takes its halo
- P69: a hidden text gets a halo
- P70b: a digit that changes keeps the halo of the old one
- P71: a new text's halo goes to the end of the group, over later texts
- P71b: a new copy over the halo goes to the end of its group
- P72: the halo does not follow the board: digits entered later have none
- P74: a class or style that restyles the texts leaves old halos
- P74b: a class on <html> or <body> is not seen (a puzzle font, conflict check)
- P74c: a style added to the head is not seen
- P74d: a page style that hides or shows a covering shape leaves the clue's halo as it was
- P75: a new shape over a clue does not take the clue's halo away
- P75b: a shape recolored over a clue does not take the clue's halo away
- P76: a fog change on a group is not carried to its halo
- B2135a: after a conflict check the halo copies lose their class and their place
- B2135b: a conflict check makes every halo again
- B2099b: a class on the page that restyles nothing copies every text again
- B2099c: a mark whose markup is the same but whose look changed is kept
- B2093: each clue is held against every shape on the board
- B2145b: a class on the page reads every text on the board
- B1928: one digit asks after every text in its group
- B2066: snow and the minimap redraw without stopping with the halo on
- B1975: the halo answers its own copies
- P78: the halo set to Off stays on the board
- P79: the halo reaches the board only after a reload
- P80b: a board with no marks layer throws in the page
- P81: the copies carry the ids of their texts
- P82: copies made before SudokuPad's stroke is off keep it
- P83: a dragged slider shows on the board only after Save
- P83b: a dragged slider also applies an unsaved switch to the board
- P85: the value beside a slider does not follow it
- P89: the white box of the sample's cage total has no size
- P90: the dialog opens with switches and sliders not at the saved values
- P92: Add color page can be pressed a fourth time
- P93: Remove can be pressed with no page to remove
- P94: the buttons do not follow a press
- P96: the dialog is one long column
- P97: the help link goes to the homepage
- P98: the settings entry is gone
- P99b: the welcome bar's button opens nothing
- P100: a cell painted from an added page shows black
- P102: the root rule turns the added colors off on the page
- P103: an uppercase key is left as it is
- P106: the color rules are not written when the palette changes
- P107: the three added pages have the same colors
- P108: the added page starts with no clear slot
- P109: the sample shows no halo
- P110: the sample shows another strength than the board
- B1670: the sample's center marks sit higher than the board's
- P111: the sample does not follow Large digits' and alt marks' places
- P112: the sample shows no Mark weight
- P113: an update without the wheel's tool list turns the whole script off
- P114: a letter tool without its Tab binding fails in silence
- P115: the right-drag limit never starts: SudokuPad loads the feature late
- P116: the script does not start
- P117: one text of each kind says its kind is shown, at a draw too
- P118: a copy's fill is read once for the kind: a white clue's halo
- P119: a restyle that reached the text and not its copy is not seen

## Not checked

- The 128 bugs above.
- Firefox, `npm run test:tampermonkey`, `npm run test:fuzz` and real SudokuPad. B2124 is a bug that the Tampermonkey test has a check
  for (`live/tampermonkey/megapack.tampermonkey.mjs`).
- The full `npm test` with the listed tests out. Only the script's own files ran then.
- The bugs the unit tests catch were not run against the live files.
- What B2099a costs in time.
- Whether each test left in place is worth its time: only what is listed was tested for redundancy.
