# Test review: Pen Tool Extras

The third script of the review in #2014, done on 2026-12-25 at `1c8c0938`. Of the 55 tests listed, a second reader took 9 off and
44 of the 46 left are deleted (Chris, 2026-12-25, #2132). The other 11 stay, because a bug was found that only they catch
(§ Tests on the list that stay).

## Result

- 176 bugs planted. 51 are caught by the unit tests, 102 by the live tests, 18 by nothing. The last 5 turned nothing red because
  they have no effect a player can see.
- Each of the 18 misses now has a test: 7 new ones catch 9 of them, and older tests made longer catch the other 9. No bug was
  found in the script itself.
- 55 tests were listed as redundant: 36 unit and 19 live. A second reader took 9 off and the last check 2 more. The other 44 are
  deleted: 31 unit and 13 live, 385 lines.
- With those 55 out of a scratch copy, 171 of the bugs and the 64 breaks used as proof were planted again. Each turned a remaining
  test red, and the copy without them passes clean (749 unit and 496 live tests).
- Lines are the tests' own, without the blank line after each. Seconds are the sum of each test's own time in one clean run. Four
  files run at once (479 seconds took 200), so a run saves less than half of that.

## How it was done

The list of bugs was written from the site page, `docs/pen-tool-extras.md`, the closed bug issues and the code before any test was
opened. Each bug was planted alone in a scratch copy of `src/` and the script was built. The unit tests ran first (the script's
files, two shared ones and `lib/`: 784 tests). When they stayed green, the live files most likely to catch it ran one at a time,
up to the first red. What was still uncaught then ran against all the live files of the script, several bugs in one build, and a
red run was taken apart bug by bug. Those bugs also ran against 35 live files outside the script's folder.

Ids: P is a promise on a help page, B a past bug by its issue number, S a way of losing or spoiling saved work.

All live runs used the recording of SudokuPad, offline, in headless Chromium. #2028 (Undo turns an earlier line another color) is
open and known, so it is not on the list. `attacks-sudokupad:74` is a known todo (#606) and its red is not counted.

## The bugs planted

"Red" is how many tests failed in the run that caught it, which is often one file and not all of them. The last column names a
remaining test that fails for the bug with the 55 out. A name in front of a colon is the test file, `main` is
`pen-tool-extras.live.mjs`, `pen-tool-extras` is the unit file, and `../` is a file in `live/` itself.

| Id | What the player sees | Caught by | Red | First red test | Still caught by |
|---|---|---|---|---|---|
| P1 | the pen tool stays off on a fresh install | live | 4 | pen-on: on a fresh install with the pen tool off, the pen button is there with no bar | pen-on: on a fresh install with the pen tool off, the pen button is there with no bar |
| P2 | the settings button also changes the selected pen to page 1 | **nothing** | 0 |  | settings-button: a click on the button opens the dialog and leaves the pen tool and its color ... |
| P3 | SudokuPad's own line mode pulldown shows in the panel too | live | 1 | panel: SudokuPad's line mode pulldown is hidden | panel: SudokuPad's line mode pulldown is hidden |
| P4 | Cancel keeps a slider moved in the dialog | live | 3 | panel: the dialog holds both sliders at the values the panel shows, a change takes e... | panel: the dialog holds both sliders at the values the panel shows, a change takes e... |
| P5 | a dialog slider's number does not follow the slider | live | 2 | arrow-lines: the Arrow spacing slider (3 to 12, 5 by default) is a draft until Save, then ... | arrow-lines: the Arrow spacing slider (3 to 12, 5 by default) is a draft until Save, then ... |
| P6 | the install save does not happen: a fresh install keeps SudokuPad's colors | live | 28 | main: a fresh install saves Darker page 1 once, with its preset name, and swatches ... | main: a fresh install saves Darker page 1 once, with its preset name, and swatches ... |
| P7 | a color saved in the dialog before the install save is written over | live | 2 | main: picking SudokuPad colors and saving while the script waits outranks the insta... | main: picking SudokuPad colors and saving while the script waits outranks the insta... |
| P8 | picking a preset changes nothing on Save | live | 21 | main: picking a preset fills the pickers as a draft: Cancel drops it, Save keeps it... | main: picking a preset fills the pickers as a draft: Cancel drops it, Save keeps it... |
| P9 | a hand-edited color in the dialog is not saved | live | 21 | main: Save recolors a stroke drawn before the edit, a new stroke and the button swa... | main: Save recolors a stroke drawn before the edit, a new stroke and the button swa... |
| P10 | opening the dialog and pressing Save before the install save stores SudokuPad's colors | **nothing** | 0 |  | main: Save with no pick and no edit writes no colors, alone or with a setting changed |
| P11 | a color picked over a pen button is not saved | live | 11 | main: a picker input event alone recolors the swatch and strokes live and saves the... | main: a picker input event alone recolors the swatch and strokes live and saves the... |
| P12 | a recolor leaves the lines of page 2 and 3 in the old color | unit | 2 | pen-tool-extras: every page 2 color character strokes in the color of its page 1 partner, so o... | pen-tool-extras: every page 2 color character strokes in the color of its page 1 partner, so o... |
| P13 | a turn of the pen page leaves the color pickers open | live | 5 | main: turning the pen page ends edit mode | main: turning the pen page ends edit mode |
| P14 | a panel slider's value is gone after a reload | live | 7 | panel: a real drag on Thickness changes the line's computed width and saves at once,... | panel: a real drag on Thickness changes the line's computed width and saves at once,... |
| P15 | moving Opacity in the panel changes Thickness | live | 7 | panel: a real drag on Opacity changes the line's computed opacity and saves at once,... | panel: a real drag on Opacity changes the line's computed opacity and saves at once,... |
| P16 | + changes the thickness with the Thickness slider hidden | live | 1 | thickness-keys: does nothing while the Thickness slider is hidden from the panel | thickness-keys: does nothing while the Thickness slider is hidden from the panel |
| P17 | + changes the thickness behind an open dialog | live | 3 | thickness-keys: a hold stops when a dialog opens | thickness-keys: a hold stops when a dialog opens |
| P18 | a held + steps once | live | 5 | thickness-keys: a held key steps once on the press, then repeats after the pause, and stops w... | thickness-keys: a held key steps once on the press, then repeats after the pause, and stops w... |
| P19 | a held + goes on after the key is let go | live | 2 | thickness-keys: a held key steps once on the press, then repeats after the pause, and stops w... | thickness-keys: a held key steps once on the press, then repeats after the pause, and stops w... |
| P20 | a held + goes on after the window loses focus | live | 1 | thickness-keys: a hold stops when the window loses focus | thickness-keys: a hold stops when the window loses focus |
| P21 | Ctrl and + changes the thickness as well as the zoom | unit | 1 | pen-tool-extras: thicknessKeyStep: + and = step Thickness up and - steps it down, by its step ... | pen-tool-extras: thicknessKeyStep: + and = step Thickness up and - steps it down, by its step ... |
| P22 | + on a keyboard where it needs Shift does nothing | live | 1 | thickness-keys: +, = and the keypad's + step the slider up, - and the keypad's - down, each b... | thickness-keys: +, = and the keypad's + step the slider up, - and the keypad's - down, each b... |
| P23 | edge marks do not grow on a thick line, so an X hides under it | unit | 4 | pen-tool-extras: edge marks and corner marks keep today's size up to the default thickness of ... | pen-tool-extras: edge marks and corner marks keep today's size up to the default thickness of ... |
| P24 | a mark is hidden under a line drawn later | live | 1 | marks: every edge mark, grid-corner mark and cell circle, cross and dot is drawn abo... | marks: every edge mark, grid-corner mark and cell circle, cross and dot is drawn abo... |
| P25 | the marks layer is buried after a new line is drawn | live | 1 | marks: every edge mark, grid-corner mark and cell circle, cross and dot is drawn abo... | marks: every edge mark, grid-corner mark and cell circle, cross and dot is drawn abo... |
| P26 | the preview of a dashed pen is solid | unit | 1 | pen-tool-extras: buildFeedbackCss dashes the hint of the page 2 pens only, for the hint's widt... | pen-tool-extras: buildFeedbackCss dashes the hint of the page 2 pens only, for the hint's widt... |
| P27 | the preview of an arrow pen has no arrowheads | live | 3 | feedback: page 3: an arrow pen's hint has arrowheads that point the way of the drag, an... | feedback: page 3: an arrow pen's hint has arrowheads that point the way of the drag, an... |
| P28 | an erasing drag shows arrowheads | live | 1 | feedback: page 3: an arrow pen's erasing drag has the red solid hint and no arrowheads | feedback: page 3: an arrow pen's erasing drag has the red solid hint and no arrowheads |
| P29 | the arrowheads of the preview stay on the board after the release | live | 1 | feedback: page 3: an arrow pen's hint has arrowheads that point the way of the drag, an... | feedback: page 3: an arrow pen's hint has arrowheads that point the way of the drag, an... |
| P30 | the preview fades with the Opacity setting and gets the outline | live | 2 | feedback: an arrow pen's drag hint shows the same color where an arrowhead overlaps the... | feedback: an arrow pen's drag hint shows the same color where an arrowhead overlaps the... |
| P31 | crossing and joining strokes darken where they overlap | unit | 1 | pen-tool-extras: buildOpacityCss at 80 fades the pen layer to SudokuPad's own 0.8 as one group... | pen-tool-extras: buildOpacityCss at 80 fades the pen layer to SudokuPad's own 0.8 as one group... |
| P32 | an unticked Slider in panel box leaves the slider in the panel until a reload | live | 1 | panel: the slider boxes are ticked by default, and a slider hidden in the dialog sti... | panel: the slider boxes are ticked by default, and a slider hidden in the dialog sti... |
| P33 | with one slider hidden the other moves up into its place | unit | 3 | pen-tool-extras: the panel markup has Thickness above Opacity, each with the range and value o... | pen-tool-extras: the panel markup has Thickness above Opacity, each with the range and value o... |
| P34 | unticking White outlines leaves the outline until a reload | unit | 1 | pen-tool-extras: buildOutlineCss is empty when the outline is off and filters the pen layer an... | pen-tool-extras: buildOutlineCss is empty when the outline is off and filters the pen layer an... |
| P35 | a new Outline width shows only after a reload | unit | 1 | pen-tool-extras: an effect two rows share runs once | pen-tool-extras: an effect two rows share runs once |
| P36 | the slider under an unticked box stays in the dialog | unit | 2 | pen-tool-extras: an unticked line style is drawn unticked and the stylesheet hides its slider ... | pen-tool-extras: an unticked line style is drawn unticked and the stylesheet hides its slider ... |
| P37 | the page button does nothing | live | 30 | pages: the page button turns to page 2: the same buttons carry a to i in data-value,... | pages: the page button turns to page 2: the same buttons carry a to i in data-value,... |
| P38 | Shift+Tab turns the page too | nothing, no effect | 0 |  | not planted again |
| P39 | the wheel up over the page button turns forward | live | 2 | pages: the mouse wheel over the page button turns the page: down forward, up back; o... | pages: the mouse wheel over the page button turns the page: down forward, up back; o... |
| P40 | the wheel anywhere on the pen panel turns the page | live | 2 | pages: the mouse wheel over the page button turns the page: down forward, up back; o... | pages: the mouse wheel over the page button turns the page: down forward, up back; o... |
| P41 | on page 2, key 3 picks page 1's pen | live | 6 | pages: a digit key 1 to 9 picks that pen on the page showing, also with Keypad Flipp... | pages: a digit key 1 to 9 picks that pen on the page showing, also with Keypad Flipp... |
| P42 | a digit with Ctrl held picks a pen | unit | 1 | pen-tool-extras: digitKeyPen: a bare digit 1 to 9 picks that pen on the page showing, and noth... | pen-tool-extras: digitKeyPen: a bare digit 1 to 9 picks that pen on the page showing, and noth... |
| P43 | a digit typed into a text field picks a pen | unit | 1 | pen-tool-extras: digitKeyPen: a bare digit 1 to 9 picks that pen on the page showing, and noth... | pen-tool-extras: digitKeyPen: a bare digit 1 to 9 picks that pen on the page showing, and noth... |
| P44 | a changed page keeps the old pen buttons' pictures | live | 2 | pages: a page 2 swatch is a dashed line cut out of the button's square, and a page 1... | pages: a page 2 swatch is a dashed line cut out of the button's square, and a page 1... |
| P45 | the page button shows the page in force, not the next | live | 8 | pages: the dialog's dash length starts at 3, which draws dashes; 0 draws dots, and a... | pages: the dialog's dash length starts at 3, which draws dashes; 0 draws dots, and a... |
| P46 | the page buttons' colors stay on page 2 in the color tool | live | 2 | pages: leaving the pen tool puts the buttons back on 1 to 9, and returning shows pag... | pages: leaving the pen tool puts the buttons back on 1 to 9, and returning shows pag... |
| P47 | an unticked line style's page is still turned to | unit | 2 | pen-tool-extras: the page button turns to the next enabled page and has a dot for each enabled... | pen-tool-extras: the page button turns to the next enabled page and has a dot for each enabled... |
| P48 | the pen stays on a page just unticked | live | 4 | pages: Dashed lines unticked: Save moves a page 2 pen to page 1, the button, Tab and... | pages: Dashed lines unticked: Save moves a page 2 pen to page 1, the button, Tab and... |
| P49 | a saved pen on an unticked page comes back at the pen tool's opening | **nothing** | 0 |  | pages: Dashed lines unticked: Save moves a page 2 pen to page 1, the button, Tab and... |
| P50 | with both styles unticked Tab is still swallowed | live | 2 | pages: with both line styles unticked the page button is gone, Tab and the wheel are... | pages: with both line styles unticked the page button is gone, Tab and the wheel are... |
| P51 | a dash too long for a cell draws a solid line | unit | 2 | pen-tool-extras: every dash length at every thickness fits whole periods in a cell and a diago... | pen-tool-extras: every dash length at every thickness fits whole periods in a cell and a diago... |
| P52 | dashes break at the joins of cells | unit | 2 | pen-tool-extras: every dash length at every thickness fits whole periods in a cell and a diago... | pen-tool-extras: every dash length at every thickness fits whole periods in a cell and a diago... |
| P53 | a Dash length of 0 draws no dot at a line's end | unit | 2 | pen-tool-extras: the dot spacing is two line widths, snapped so a cell of 64 holds whole dots ... | pen-tool-extras: the dot spacing is two line widths, snapped so a cell of 64 holds whole dots ... |
| P54 | the page button does not show a new Dash length | **nothing** | 0 |  | pages: the dialog's dash length starts at 3, which draws dashes; 0 draws dots, and a... |
| P55 | arrows point against the drag when dragged left or up | unit | 4 | marks-and-pen-colors: Pen Tool Extras keeps its saved pen values, its one color-character map, its ... | marks-and-pen-colors: Pen Tool Extras keeps its saved pen values, its one color-character map, its ... |
| P56 | a new Arrow spacing leaves the lines already drawn | live | 1 | arrow-lines: the Arrow spacing slider (3 to 12, 5 by default) is a draft until Save, then ... | arrow-lines: the Arrow spacing slider (3 to 12, 5 by default) is a draft until Save, then ... |
| P57 | a new Thickness leaves arrow lines already drawn thin | live | 2 | arrow-lines: the Thickness slider scales the arrow lines already drawn: a wider line and f... | arrow-lines: the Thickness slider scales the arrow lines already drawn: a wider line and f... |
| P58 | an arrow line dragged one way over the same line does not erase it | unit | 1 | pen-tool-extras: holdsLineOfType matches a segment by its value and the line type of its pen, ... | pen-tool-extras: holdsLineOfType matches a segment by its value and the line type of its pen, ... |
| P59 | a drag that starts on another line type erases it | live | 4 | line-replace: a solid line over a dashed line replaces it, and one undo brings it back | line-replace: a solid line over a dashed line replaces it, and one undo brings it back |
| P60 | a drag over another line type skips those segments | live | 6 | line-replace: a solid line over a dashed line replaces it, and one undo brings it back | line-replace: a solid line over a dashed line replaces it, and one undo brings it back |
| P61 | a replaced line stays under the new one | live | 7 | line-replace: a solid line over a dashed line replaces it, and one undo brings it back | line-replace: a solid line over a dashed line replaces it, and one undo brings it back |
| P62 | an edge click steps X, arrows, circle, not X, circle, arrows | unit | 6 | pen-tool-extras: the pen values saved inside puzzles stay: each edge cycles X, circle, directi... | pen-tool-extras: the pen values saved inside puzzles stay: each edge cycles X, circle, directi... |
| P63 | an unticked mark still comes up on a click | unit | 6 | pen-tool-extras: an unticked type is skipped | pen-tool-extras: an unticked type is skipped |
| P64 | the top edge's arrows point left and right | unit | 1 | pen-tool-extras: addedMark draws the arrow each edge character names, per edge, and nothing fo... | pen-tool-extras: addedMark draws the arrow each edge character names, per edge, and nothing fo... |
| P65 | on small cells the corner zone shrinks under 10 px | unit | 2 | pen-tool-extras: hitRadiusAt keeps the cell-unit radius on a big cell, floors it at 10 px on a... | pen-tool-extras: hitRadiusAt keeps the cell-unit radius on a big cell, floors it at 10 px on a... |
| P66 | with both Corner boxes off a click near a corner does nothing | live | 1 | marks: with both corner boxes unticked a click on a corner is the edge click it was ... | marks: with both corner boxes unticked a click on a corner is the edge click it was ... |
| P67 | the grid's top right corner's mark is drawn at the wrong corner | unit | 3 | pen-tool-extras: every grid corner is stored on one cell inside the grid, and no two corners s... | pen-tool-extras: every grid corner is stored on one cell inside the grid, and no two corners s... |
| P68 | a click that slides 10 px does nothing | live | 6 | cycle-slide: cell centre: clicks to the last shape, then a 7 px slide erases it, and one u... | cycle-slide: cell centre: clicks to the last shape, then a 7 px slide erases it, and one u... |
| P69 | a press that ends on another edge marks the first | live | 2 | cycle-slide: a slide from a cell centre that ends on the edge beside it changes nothing | cycle-slide: a slide from a cell centre that ends on the edge beside it changes nothing |
| P70 | a drag that draws a line also steps a mark | live | 1 | cycle-slide: with the corner boxes unticked, a line along one cell side draws the line and... | cycle-slide: with the corner boxes unticked, a line along one cell side draws the line and... |
| P71 | the cell dot is drawn in no color | unit | 1 | pen-tool-extras: DOT_FILL_CSS fills the dot in its pen's color on every page, forward and reve... | pen-tool-extras: DOT_FILL_CSS fills the dot in its pen's color on every page, forward and reve... |
| P72 | an unticked Cell row still puts SudokuPad's circle | live | 2 | marks: with nothing ticked an edge click and a cell click do nothing, and existing m... | marks: with nothing ticked an edge click and a cell click do nothing, and existing m... |
| P73 | Drag from a line uses its color does nothing | live | 4 | drag-color: a drag off a solid line draws in its pen, in one undo step, and leaves the se... | drag-color: a drag off a solid line draws in its pen, in one undo step, and leaves the se... |
| P74 | a drag from a line leaves its pen selected | live | 5 | drag-color: a drag off a solid line draws in its pen, in one undo step, and leaves the se... | drag-color: a drag off a solid line draws in its pen, in one undo step, and leaves the se... |
| P75 | a click on a line draws its mark in the line's color | live | 2 | drag-color: a press on a line released without leaving it clicks with the selected pen, a... | drag-color: a press on a line released without leaving it clicks with the selected pen, a... |
| P76 | after a drag from a line the next one from an empty spot keeps its color | **nothing** | 0 |  | drag-color: the box unticked after a drag from a line: the next drag draws in the selecte... |
| P77 | Right click erase off still erases | live | 2 | erase: with the Right click erase box unticked the right button erases nothing and p... | erase: with the Right click erase box unticked the right button erases nothing and p... |
| P78 | a right click erases one cell's piece, not the whole line | unit | 1 | pen-tool-extras: crossPoint on a line takes the whole connected line of the same pen, and not ... | pen-tool-extras: crossPoint on a line takes the whole connected line of the same pen, and not ... |
| P79 | a right click takes a line of another pen joined to it | unit | 3 | pen-tool-extras: connectedLine stops at a segment of another pen, and a crossing of the same p... | pen-tool-extras: connectedLine stops at a segment of another pen, and a crossing of the same p... |
| P80 | a right click on an arrow line leaves the pieces dragged the other way | **nothing** | 0 |  | pen-tool-extras: connectedLine counts both direction characters of an arrow pen as one pen |
| P81 | a right click on a mark erases nothing | live | 2 | erase: a right click on a line leaves a cell circle, a cross and an edge X; on the e... | erase: a right click on a line leaves a cell circle, a cross and an edge X; on the e... |
| P82 | a mark drawn before its box was unticked cannot be erased | live | 1 | polish: keeps a corner click, the right click that erases that corner mark and a righ... | polish: keeps a corner click, the right click that erases that corner mark and a righ... |
| P83 | a right click on an empty corner beside a marked edge erases nothing | **nothing** | 0 |  | marks: a right click in the zone of an empty corner removes the edge mark there |
| P84 | a right-drag erases only what it started on | live | 1 | erase: a bent drag erases what it crosses on the way, not only on the straight run f... | erase: a bent drag erases what it crosses on the way, not only on the straight run f... |
| P85 | a fast right-drag steps over lines between two moves | unit | 4 | erase-sweep: Pen Tool Extras' erase sweep: a line beats a mark at one point, and a long ju... | pen-tool-extras: crossTo on a diagonal over a mark and a line erases both |
| P86 | Escape during a right-drag still erases on release | live | 2 | attack-gestures: 8a: held, then Escape, then released leaves the line and makes no undo step | attack-gestures: 8a: held, then Escape, then released leaves the line and makes no undo step |
| P87 | the browser's menu opens over the grid after a right click | live | 1 | erase: a right press over the grid in the pen tool is default-prevented and its menu... | erase: a right press over the grid in the pen tool is default-prevented and its menu... |
| P88 | the browser's menu stays shut off the grid | live | 2 | erase: with the Right click erase box unticked the right button erases nothing and p... | erase: with the Right click erase box unticked the right button erases nothing and p... |
| P89 | the right button erases with another tool current | live | 1 | erase: a right press over the grid in the pen tool is default-prevented and its menu... | erase: a right press over the grid in the pen tool is default-prevented and its menu... |
| P90 | the line mode button does not change what a drag draws | live | 3 | panel: the line mode button names the mode, steps it through SudokuPad, and the line... | panel: the line mode button names the mode, steps it through SudokuPad, and the line... |
| P91 | the line mode is forgotten at a reload | live | 5 | panel: the line mode button names the mode, steps it through SudokuPad, and the line... | panel: the line mode button names the mode, steps it through SudokuPad, and the line... |
| P92 | Restore defaults leaves the sliders and boxes | live | 2 | panel: the slider boxes are ticked by default, and a slider hidden in the dialog sti... | panel: the slider boxes are ticked by default, and a slider hidden in the dialog sti... |
| P93 | Restore defaults leaves the colors | live | 20 | main: Restore defaults then Save picks Darker page 1 from the palette in force, whi... | main: Restore defaults then Save picks Darker page 1 from the palette in force, whi... |
| P94 | one failed part turns the settings button into a dead one | live | 2 | settings-button: the panel shows no settings button and keeps the others | settings-button: the panel shows no settings button and keeps the others |
| P95 | when pen pages turn off, the pen stays on a page the panel cannot leave | **nothing** | 0 |  | guard: the panel and the selected pen go back to page 1 |
| P96 | a dash or arrow line's saved picture on a page button is the plain swatch | unit | 7 | pen-tool-extras: a page 2 swatch is a single dashed line in the pen color of its button, as a ... | pen-tool-extras: a page 2 swatch is a single dashed line in the pen color of its button, as a ... |
| P97 | the tray and buttons stay in the panel of the next tool | live | 3 | panel: the sliders exist only with the pen tool: another tool takes them away and th... | panel: the sliders exist only with the pen tool: another tool takes them away and th... |
| P98 | a grayed Custom is not offered: an older set of colors reads as a preset | live | 27 | main: editing a picker turns the pulldown to Custom, which cannot be picked; Cancel... | main: editing a picker turns the pulldown to Custom, which cannot be picked; Cancel... |
| P99 | the dialog does not say which pens a page has no color for | unit | 2 | pen-tool-extras: the missing-color note names the page the colors came from and the pens that ... | pen-tool-extras: the missing-color note names the page the colors came from and the pens that ... |
| P100 | the panel's Opacity slider does not follow a value saved in the dialog | live | 3 | panel: the dialog holds both sliders at the values the panel shows, a change takes e... | panel: the dialog holds both sliders at the values the panel shows, a change takes e... |
| P101 | the panel's Thickness slider does not follow the + key | live | 5 | thickness-keys: +, = and the keypad's + step the slider up, - and the keypad's - down, each b... | thickness-keys: +, = and the keypad's + step the slider up, - and the keypad's - down, each b... |
| P102 | a drag from a dashed or arrow line over its own line draws instead of erasing | live | 1 | line-replace: with line color pickup on, a drag from a line takes its type, so it erases th... | line-replace: with line color pickup on, a drag from a line takes its type, so it erases th... |
| P103 | a dragged color's arrow line is stored without its direction | unit | 2 | pen-tool-extras: splitLineActs gives a drag that runs one way a single action whose pen value ... | pen-tool-extras: splitLineActs gives a drag that runs one way a single action whose pen value ... |
| P104 | a mark wins over the line under the pointer in an erase | unit | 4 | erase-sweep: Pen Tool Extras' erase sweep: a line beats a mark at one point, and a long ju... | pen-tool-extras: crossPoint takes a mark only where no line is, and a line beats a mark at the... |
| P105 | a right click on an empty spot adds an undo step | live | 1 | erase: a right-drag that crosses nothing, and a right click on nothing, change nothi... | erase: a right-drag that crosses nothing, and a right click on nothing, change nothi... |
| P106 | a page the palette has not is offered as a darker page | live | 6 | main: a page with fewer than nine usable colors keeps SudokuPad's pen colors for th... | main: a page with fewer than nine usable colors keeps SudokuPad's pen colors for th... |
| P107 | with no color tool the colors are never saved | **nothing** | 0 |  | guard: SudokuPad's own colors are saved, under their name |
| P108 | a color tool that is slow to load leaves SudokuPad's colors at once | live | 1 | guard: one console warning names the step, or none comes when nothing broke | guard: one console warning names the step, or none comes when nothing broke |
| P109 | the dialog does not say which parts are off | **nothing** | 0 |  | dialog: is named in the dialog's note at once |
| P110 | Copy with saved settings off copies the defaults as if they were saved | live | 1 | ../attacks-storage: attack 79: Copy settings with a blocked storage says it could not copy, copie... | ../attacks-storage: attack 79: Copy settings with a blocked storage says it could not copy, copie... |
| P111 | a saved Dash length of 0 (dots) comes back as 3 | unit | 2 | pen-tool-extras: the dash setting keeps a saved whole number from 0 to 8, a saved 0 included, ... | pen-tool-extras: the dash setting keeps a saved whole number from 0 to 8, a saved 0 included, ... |
| P112 | the same pen number does not stay selected across pages | live | 31 | pages: the page button turns to page 2: the same buttons carry a to i in data-value,... | pages: the page button turns to page 2: the same buttons carry a to i in data-value,... |
| P113 | a click on a grid corner puts SudokuPad's edge X beside the corner X | live | 35 | marks: inner (4,4): clicks cycle X, circle, empty, and draw each, centred on the corner | marks: inner (4,4): clicks cycle X, circle, empty, and draw each, centred on the corner |
| P114 | a hold on a pen button opens no pickers | live | 14 | main: a left-button hold shows a picker over each of the nine buttons, in the swatc... | main: a left-button hold shows a picker over each of the nine buttons, in the swatc... |
| P115 | the Outline width row stays shown with White outlines unticked | unit | 2 | pen-tool-extras: Other: the White outlines box has its own line with Outline width under it, h... | pen-tool-extras: Other: the White outlines box has its own line with Outline width under it, h... |
| P116 | page 3's line is thinner than page 1's | unit | 1 | pen-tool-extras: the line under the arrows is as thick as a page 1 line at every slider value,... | pen-tool-extras: the line under the arrows is as thick as a page 1 line at every slider value,... |
| P117 | the page button has a dot for an unticked page | unit | 1 | pen-tool-extras: the page button turns to the next enabled page and has a dot for each enabled... | pen-tool-extras: the page button turns to the next enabled page and has a dot for each enabled... |
| P118 | a click on a dialog box of a line style changes nothing on Save | live | 6 | pages: Dashed lines unticked: Save moves a page 2 pen to page 1, the button, Tab and... | pages: Dashed lines unticked: Save moves a page 2 pen to page 1, the button, Tab and... |
| P119 | Tab does nothing in the pen tool | live | 5 | pages: Tab turns the page forward through all three and round, keeping the color num... | pages: Tab turns the page forward through all three and round, keeping the color num... |
| P120 | a held + ramps past an open dialog of another script | live | 9 | thickness-keys: a hold stops when the pen tool is no longer the tool | thickness-keys: a hold stops when the pen tool is no longer the tool |
| P121 | the first puzzle's marks layer is kept for the next puzzle in the tab, so its marks are not drawn | **nothing** | 0 |  | marks: its marks are drawn, and no part is turned off |
| P122 | on small cells a line is hit only within a fifth of a cell, under 10 px | unit | 1 | pen-tool-extras: crossPoint widens its line hit radius for a small cell: 0.22 off a line misse... | pen-tool-extras: crossPoint widens its line hit radius for a small cell: 0.22 off a line misse... |
| B2027 | Ctrl after a click on the page button makes the pen panel vanish | live | 6 | pages: the page button, then Ctrl+Z and Shift: the line is undone, the held key swit... | pages: the page button, then Ctrl+Z and Shift: the line is undone, the held key swit... |
| B1927 | every mark on the board searches the whole page again | unit | 1 | panel: a mark added or taken away runs no search of the page, and the pulldown, the ... | panel: a mark added or taken away runs no search of the page, and the pulldown, the ... |
| B1854 | the page watcher goes on after the panel is turned off | unit | 1 | panel: with the pen panel off, a page mutation reaches no panel code and the watcher... | panel: with the pen panel off, a page mutation reaches no panel code and the watcher... |
| B1785 | a drag from a mark takes the mark's color | live | 2 | drag-color: a drag from a cell circle and no line draws in the selected pen | drag-color: a drag from a cell circle and no line draws in the selected pen |
| B1526 | the page button is gone, not grayed, when pen pages turn off | live | 1 | guard: the steps that are not skipped still work | guard: the steps that are not skipped still work |
| B1391 | Restore defaults leaves the mark boxes as they are | live | 1 | marks: Restore defaults ticks every mark box as a draft: Cancel keeps the saved mark... | marks: Restore defaults ticks every mark box as a draft: Cancel keeps the saved mark... |
| B1249a | a right press that closes a menu or the pickers also erases a line | live | 2 | ../auto-color-cells/auto-color-cells-press-claim: a press on the grid that closes the profile menu erases no line and places no... | ../auto-color-cells/auto-color-cells-press-claim: a press on the grid that closes the profile menu erases no line and places no... |
| B1249b | a slid press that closes a menu or the pickers also marks | live | 2 | ../auto-color-cells/auto-color-cells-press-claim: a press on the grid that closes the profile menu erases no line and places no... | ../auto-color-cells/auto-color-cells-press-claim: a press on the grid that closes the profile menu erases no line and places no... |
| B1249c | a press that closes a menu lends the line's color to the next drag | nothing, no effect | 0 |  | not planted again |
| B1228a | a right-drag cut short by a lost window still erases | live | 1 | attack-gestures: 8c: held, then the window blurred, then released leaves the line and makes no... | attack-gestures: 8c: held, then the window blurred, then released leaves the line and makes no... |
| B1228b | a tool key during a right-drag still erases | live | 1 | attack-gestures: 9: held, then a tool hotkey, then released leaves the new tool current, the l... | attack-gestures: 9: held, then a tool hotkey, then released leaves the new tool current, the l... |
| B1070 | holding left Alt with a digit picks a pen | unit | 1 | pen-tool-extras: digitKeyPen: a bare digit 1 to 9 picks that pen on the page showing, and noth... | pen-tool-extras: digitKeyPen: a bare digit 1 to 9 picks that pen on the page showing, and noth... |
| B969 | a hand edit hides the note about the pens left out | live | 5 | main: a page with fewer than nine usable colors keeps SudokuPad's pen colors for th... | main: a page with fewer than nine usable colors keeps SudokuPad's pen colors for th... |
| B960 | ticking a box changes the dialog's height, so Save moves | unit | 2 | pen-tool-extras: an unticked line style is drawn unticked and the stylesheet hides its slider ... | pen-tool-extras: an unticked line style is drawn unticked and the stylesheet hides its slider ... |
| B859 | the page without getApp stores colors for good | unit | 2 | pen-tool-extras: without Framework.getApp, exactly colors, colorSave, pages, arrowLines, dragH... | pen-tool-extras: without Framework.getApp, exactly colors, colorSave, pages, arrowLines, dragH... |
| B795 | the settings button stays when the settings dialog is off | live | 1 | settings-button: a click that cannot open the dialog turns the step off, and the button goes w... | settings-button: a click that cannot open the dialog turns the step off, and the button goes w... |
| B580 | the preview's arrowheads are darker where they cross the line | unit | 1 | pen-tool-extras: buildFeedbackCss fades the hint layer as one picture: 0.6 on the layer, the d... | pen-tool-extras: buildFeedbackCss fades the hint layer as one picture: 0.6 on the layer, the d... |
| B521 | a press on the left of a panel button marks the grid | live | 3 | panel-buttons: on the line mode button changes the mode and reaches no board | panel-buttons: on the line mode button changes the mode and reaches no board |
| B492 | a click SudokuPad queues but never sends does nothing, for good | live | 5 | guard: one console warning names the step, or none comes when nothing broke | guard: one console warning names the step, or none comes when nothing broke |
| B698 | a corner click is undone together with the step before it | nothing, no effect | 0 |  | not planted again |
| B1213 | a tap on the settings button opens the dialog twice | live | 3 | panel: a touch tap steps the mode once, even though SudokuPad cancels the touch even... | panel: a touch tap steps the mode once, even though SudokuPad cancels the touch even... |
| B1050 | a tap on a panel button does nothing | live | 1 | settings-button: a tap on the button opens the dialog once | settings-button: a tap on the button opens the dialog once |
| B146 | a circle box unticked under its old name reads as ticked | unit | 4 | marks-and-pen-colors: Pen Tool Extras keeps its saved pen values, its one color-character map, its ... | marks-and-pen-colors: Pen Tool Extras keeps its saved pen values, its one color-character map, its ... |
| B1657 | an erase is undone together with the step before it | nothing, no effect | 0 |  | not planted again |
| B1976 | an erase after a broken-off drag splits along that drag's path | live | 2 | erase: a right click erases a page 3 line after a drag was cut short by a key, with ... | erase: a right click erases a page 3 line after a drag was cut short by a key, with ... |
| S1 | a paste of one setting resets the others | **nothing** | 0 |  | dialog: the others keep what is saved and what is unsaved in the dialog, and pasted c... |
| S2 | a paste throws away an unsaved edit of another setting | **nothing** | 0 |  | dialog: the others keep what is saved and what is unsaved in the dialog, and pasted c... |
| S3 | a paste throws away an unsaved color edit it does not hold | **nothing** | 0 |  | dialog: the others keep what is saved and what is unsaved in the dialog, and pasted c... |
| S4 | a Save in one tab puts back the settings another tab changed | unit | 3 | pen-tool-extras: saving one mark unticked writes the key, and saving every box ticked removes ... | pen-tool-extras: saving what changed updates the values in force and names what changed |
| S4b | a Save in the dialog writes every setting, so it puts back what another tab changed | live | 3 | panel: a real drag on Thickness changes the line's computed width and saves at once,... | ../attacks-storage: attack 75: settings changed in one tab while another tab has the puzzle open ... |
| S5 | a settings Save in one tab puts back the pen colors another tab changed | **nothing** | 0 |  | main: Save with no pick and no edit writes no colors, alone or with a setting changed |
| S6 | pasted colors are not saved | live | 1 | ../settings-copy-paste: says the paste failed, and the keys, the open dialog and the dialog opened ag... | ../settings-copy-paste: says the paste failed, and the keys, the open dialog and the dialog opened ag... |
| S7 | a save that fails halfway leaves some settings changed | live | 1 | save-failure: a Save whose settings step throws leaves the stored pen colors and thickness ... | save-failure: a Save whose settings step throws leaves the stored pen colors and thickness ... |
| S8 | a refused Save leaves the panel showing the refused settings | **nothing** | 0 |  | save-failure: a Save whose settings step throws leaves the stored pen colors and thickness ... |
| S9 | a refused Save leaves the new colors on the board | live | 1 | save-failure: a Save whose settings step throws leaves the stored pen colors and thickness ... | save-failure: a Save whose settings step throws leaves the stored pen colors and thickness ... |
| S10 | a refused Save keeps the refused settings in force | live | 1 | save-failure: a Save whose settings step throws leaves the stored pen colors and thickness ... | save-failure: a Save whose settings step throws leaves the stored pen colors and thickness ... |
| S11 | the selected pen of page 2 is forgotten at a reload | live | 10 | pages: ToolPen_color keeps the color number, never a letter, and the pen is saved un... | pages: ToolPen_color keeps the color number, never a letter, and the pen is saved un... |
| S12 | a page 2 pen saved as SudokuPad's own breaks SudokuPad once the script is gone | live | 35 | pages: ToolPen_color keeps the color number, never a letter, and the pen is saved un... | pages: ToolPen_color keeps the color number, never a letter, and the pen is saved un... |
| S13 | a pen picked with the script gone is replaced by the old one | **nothing** | 0 |  | pages: with the script gone, stock SudokuPad opens the pen tool on the saved digit w... |
| S14 | dashed lines come back as solid after a reload's pen restore: the saved pen is lost when the pen tool opens | live | 6 | pages: the mouse wheel over the page button turns the page: down forward, up back; o... | pages: the mouse wheel over the page button turns the page: down forward, up back; o... |
| S15 | the arrows drawn before a reload come back as plain lines | nothing, no effect | 0 |  | not planted again |
| S16 | the marks drawn before a reload are missing after it | live | 4 | marks: a corner mark survives a reload of the page | marks: every edge mark, grid-corner mark and cell circle, cross and dot is drawn abo... |
| S17 | marks saved before the cell boxes existed lose their cell clicks | unit | 18 | marks-and-pen-colors: Pen Tool Extras keeps its saved pen values, its one color-character map, its ... | marks-and-pen-colors: Pen Tool Extras keeps its saved pen values, its one color-character map, its ... |
| S18 | saved settings are not read at the start | live | 5 | panel: the saved values survive a reload and show on the sliders and the marks | panel: the saved values survive a reload and show on the sliders and the marks |
| S19 | saved colors are not used at the start | live | 27 | main: a preset set survives a palette change and a reload unchanged, still under it... | main: a preset set survives a palette change and a reload unchanged, still under it... |
| S20 | the install save replaces the colors at every load | live | 23 | main: a preset set survives a palette change and a reload unchanged, still under it... | main: a preset set survives a palette change and a reload unchanged, still under it... |
| S21 | Copy leaves the pen colors out | unit | 1 | pen-tool-extras: copiedSettings: every setting at the value in force, the pen colors once save... | pen-tool-extras: copiedSettings: every setting at the value in force, the pen colors once save... |
| S22 | a right click on a line also erases a mark stored in the same cell | unit | 2 | pen-tool-extras: eraseActs removes each value from its own cells as one select and one bare pe... | pen-tool-extras: eraseActs removes each value from its own cells as one select and one bare pe... |
| S23 | the old key's Right click erase off is read as on | unit | 3 | dialog-rows: every Pen Tool Extras step names a requirement, the dialog draws each slider ... | dialog-rows: every Pen Tool Extras step names a requirement, the dialog draws each slider ... |
| S24 | a dot saved by an earlier version of the edge marks draws as nothing | unit | 1 | pen-tool-extras: addedMark draws the arrow each edge character names, per edge, and nothing fo... | pen-tool-extras: addedMark draws the arrow each edge character names, per edge, and nothing fo... |
| S25 | a drag that turns loses the direction of its second half | unit | 1 | pen-tool-extras: splitLineActs splits one value that was dragged both ways into two actions, i... | pen-tool-extras: splitLineActs splits one value that was dragged both ways into two actions, i... |
| S26 | Undo of an arrow drag that turned takes back half of it | unit | 1 | pen-tool-extras: splitLineActs splits one value that was dragged both ways into two actions, i... | pen-tool-extras: splitLineActs splits one value that was dragged both ways into two actions, i... |
| S27 | with White outlines off, a reload turns them on again | unit | 5 | settings-table: Pen Tool Extras' settings table is the one source of its defaults, its save r... | settings-table: Pen Tool Extras' settings table is the one source of its defaults, its save r... |
| S28 | a second color edit over a button puts the first one back | **nothing** | 0 |  | main: a picker input event alone recolors the swatch and strokes live and saves the... |

The five with no effect:

- B698 and B1657 (a click or an erase undone together with the step before it): SudokuPad's own `actSend` groups each send, so the
  script's `actStart` before it only empties a list that is already empty. The rule itself was planted as R3 and R16.
- S15 (arrow lines drawn plain after a reload): another redraw at the start does the same work. arrow-lines:184 checks the reload.
- P38 (Shift+Tab turns the page): a held Shift has already switched the tool, so the page never sees the key. This was read from
  the code and not tried by hand.
- B1249c (a press that closes a menu lends its color): the next press resets the lent pen.

## The 18 misses

| Id | What happens | The test that catches it now |
|---|---|---|
| S1 | a paste of one setting puts the others back to their defaults | dialog, new: "the others keep what is saved and what is unsaved..." |
| S2 | a paste throws away an unsaved edit of another setting | the same test |
| S3 | a paste throws away an unsaved color edit | the same test |
| S5 | a Save of a setting in one tab puts back the pen colors another tab changed | main: "Save with no pick and no edit writes no colors, alone or with a setting changed" |
| P10 | opening the dialog and pressing Save with a setting changed writes the colors too; before the install save, Darker page 1 then never arrives | the same test, and main, new: "a Save of only a changed setting while the script waits..." |
| S8 | a Save that fails leaves the panel's slider at the refused value | save-failure: its one test also opens the pen tool and reads the slider |
| S13 | a pen picked while the script was gone loses to the old saved one | pages: "with the script gone..." also picks a pen and comes back |
| S28 | a second color edit over a button puts the first one back | main: "a picker input event alone..." edits a second pen |
| P2 | the settings button also changes the selected pen | settings-button: "a click on the button..." starts from pen 4 of page 2 and compares the pen itself |
| P49 | a saved pen on an unticked page comes back when the pen tool opens | pages: "Dashed lines unticked..." saves pen c behind the script and opens the tool again |
| P54 | the page button does not show a new Dash length | pages: "the dialog's dash length..." reads the button after a Save |
| P76 | with "Drag from a line uses its color" unticked after such a drag, the next drag keeps that color | drag-color, new: "the box unticked after a drag from a line..." |
| P80 | a right click on an arrow line that starts on a piece dragged the other way leaves the rest | unit: "connectedLine counts both direction characters..." also starts from the other way |
| P83 | a right click beside an empty corner erases nothing, though an edge mark is there | marks, new: "a right click in the zone of an empty corner..." |
| P95 | when pen pages turn off on page 2, the pen stays on a page the panel cannot leave | guard, new: "the panel and the selected pen go back to page 1" |
| P107 | with no color tool, SudokuPad's own colors are never saved | guard, new: "SudokuPad's own colors are saved, under their name" |
| P109 | a part that turns off while the dialog is open is not named in it | dialog, new: "is named in the dialog's note at once" |
| P121 | the marks of the second puzzle loaded in the same page are not drawn | marks, new: "its marks are drawn, and no part is turned off" |

Each was run red with its bug and green without. The new dialog test also makes S6 (pasted colors are not saved) red in the
script's own folder. Before, only `../settings-copy-paste` caught it.

The two bugs to look for first, found in the scripts before this one:

- A paste of one setting resets the others: missed here too (S1 to S3).
- Save in one tab writes back what another tab changed: `../attacks-storage` catches it for the settings (S4b). For the colors
  nothing did (S5).

## The six checks on the list

Each test on the list was read against the six gaps found in the Text Anywhere list. For two of them a remaining test gained
a line:

- marks:926 (Restore defaults and the saved opacity). panel:383 ran with the opacity already at its default, so it could not see
  it. It now sets 100 first and reads the saved value and the line after Cancel, so marks:926 is deleted.
- outline:209 (Restore defaults from an unticked White outlines). outline:133 only ever restored a ticked box. It now unticks it
  first. outline:209 stays all the same (§ Tests on the list that stay).


## Redundant live tests

A test is named `<file>:<line>`, with the line at `1c8c0938`.

| Test | Name | Lines | Seconds | What covers it | Proof |
|---|---|---|---|---|---|
| marks:302 | a right click on a corner keeps the browser menu closed and removes the corner mark | 13 | 0 | marks:316 (the same corner, menu and mark), marks:256 | R2 |
| marks:365 | a corner mark survives a reload of the page | 12 | 0.6 | marks:417 (every kind of mark over a reload), marks:579 (a clicked mark over a reload) | R1 |
| marks:469 | one undo reverses one click and redo restores it | 13 | 0.1 | marks:612 (undo and redo of one click), marks:483, marks:134 | R3 |
| marks:568 | settings saved before the Cell row existed tick all three cell boxes | 10 | 1.4 | marks:777 (a set with no Cell row, saved with all three ticked) | R4 |
| marks:642 | getReplay() encodes the moves | 8 | 0 | marks:345 and marks:579 (the encoded actions), marks:907 | R5 |
| marks:651 | The dialog has eight mark boxes (three for edges, two for corners, three for cells), all ticked on a fresh ... | 6 | 0.7 | marks:797, which ends on a reload with nothing saved | R6 |
| marks:658 | Cancel saves nothing and changes nothing | 10 | 0.7 | attacks:177 (every value changed, then Cancel) | R7 |
| marks:926 | Restore defaults sets the dialog's opacity slider to 80 for Save: Cancel afterwards leaves the saved opacit... | 17 | 1.5 | panel:383, which now also reads the saved opacity | R8 |
| main:126 | the pulldown lists one darker page per palette page, then SudokuPad colors, and no Custom while the set is ... | 5 | 0.7 | main:186 (the same list and Custom), main:324 (no Custom) | R10, R10b |
| main:315 | cycling the color page mid-solve leaves the pen alone | 8 | 0.2 | main:251 (each page), main:654 | R11 |
| main:493 | the buttons are one row under a divider: Save (filled purple), then Cancel and Restore defaults, plain, the... | 22 | 0.7 | ../settings-shell:25 (the same checks for every script), dialog:90 (the line above), dialog:295 | R12 |
| attacks:73 | attack 36: a cell mark cycles circle, cross, dot, empty, and undo all takes each step back | 16 | 1.4 | marks:612, marks:483 | R3, R5, R15 |
| attacks:90 | attack 37: erase a long connected line with a right click, then undo and redo | 19 | 1.9 | erase:43 (undo, redo and replay on each page) | R3, R16 |

## Tests on the list that stay

| Test | The bug only it catches |
|---|---|
| marks:944 corrupt saved opacity | a saved opacity that is not allowed reaches the page at startup |
| main:516 corrupt saved thickness | the same for the thickness |
| feedback:88 Escape cancels the erase | Escape lets go of the line already marked, but the drag goes on erasing |
| outline:209 Restore defaults, White outlines | Restore defaults leaves off a box that was saved as off |
| attacks:110 line mode through all three | the pen draws nothing once the mode is back at "Center and edge" |
| attacks:137 Thickness and Opacity at their limits | the cell circle is invisible at Thickness 16 |
| unit 991 slider labels | the Thickness row in the dialog is labelled "Opacity" |
| unit 1234 `arrowLineWayOf` | a line stored with a color no pen has is drawn as an arrow line |
| unit 1434 an arrow line dragged the other way | it loses its line and shows only arrowheads |
| unit 214 and unit 1226 | bugs that, from reading the code, no player can meet; kept all the same |

After the deletion the bugs whose code or covering test dev had changed since were planted again (20), and so was one bug for each of
the 13 live tests that had only been read. A remaining test went red for each.

## Redundant unit tests

Lines without a file are in `test/pen-tool-extras.test.js`; the others are in `test/pen-tool-extras-<name>.test.js` or `lib/`.

| Line | Lines | Test | What covers it | Proof |
|---|---|---|---|---|
| 168 | 4 | lines are never scaled | :151 | U1 |
| 230 | 4 | settings saved under the old names dot and cornerDot load as circle and cornerCircle with the same values | marks live: settings saved under the old names dot and cornerDot. No unit test sees the two names swapped | U3 |
| 253 | 9 | with everything ticked the cycle is X, circle, direction, other direction, empty | :240 | U4 |
| 280 | 5 | a mark whose type is unticked moves to the next ticked mark, or to empty | :263, :311 | U5 |
| 286 | 14 | each edge has its own characters, none shared with another edge or with SudokuPad's lines | :240, :404 | U6 |
| 305 | 5 | with nothing ticked the click does nothing, and an existing mark stays | :622, :382, :609 (one rule for the three cycles) | U7 |
| 370 | 3 | settings saved before the Cell row existed read back with all three cell marks ticked | marks-and-pen-colors:17 | U8 |
| 479 | 6 | cornerAt leaves an edge midpoint and a cell middle to the edge and cell marks | :452, :474 | U9 |
| 583 | 12 | the corner characters are lowercase letters SudokuPad does not use and the edge marks do not use, two per kind | :240, :559, lib/pen-marks | U10 |
| 596 | 5 | addedMark draws a corner character at its kind's corner, the X as x and the circle as o | :1940, :404 | U11 |
| 602 | 6 | the corner cycle is X, circle, empty, and a click on an empty corner adds the X | :240, :609 | U12, U12b |
| 627 | 4 | corner marks are half the thickness, like edge marks | :151, :161 | U13 |
| 737 | 6 | the page 2 swatch follows the dash length: dots at 0, longer dashes as it grows, a dash at each end of the ... | :1299 | U14 |
| 817 | 9 | both sliders show unless saved as hidden, and saved data without the setting shows both | :1869, settings-table:9 | U25b |
| 894 | 3 | the pulldown lists only the pages the palette has | :898 | U15 |
| 969 | 3 | a Slider in panel sub-line is indented | :1035, :1095 | U16 |
| 1195 | 6 | the sliders carry no line pictures, and keep their hover labels | :200, lib/slider-row, live panel:160 | R20 |
| 1220 | 5 | a page 3 pen's two characters are the 18 from j to z and 0, two to a pen, the first for the way a line is s... | :636 | U19 |
| 1459 | 9 | the arrows and the line scale with the thickness: larger arrows, a wider line, fewer arrows | :1469, :1483, :1493 | U23, U23b, U23c |
| 1479 | 3 | the arrow sizes are the ruled ones: halfWidth 2.125 and halfLength 1.4375 of the head scale, one spacing of 5 | :1283, :2216 | U24, U24b |
| 1603 | 7 | both line styles are enabled unless saved as the boolean false, each on its own; saved junk enables both | :1869, :1778 | U25, U25b |
| 1662 | 4 | the right edge of one cell and the left edge of the next are the same two points | :1645 | U26 |
| 1667 | 7 | lineIdentityOf makes both direction characters of an arrow pen one pen, and keeps other pens apart | marks-and-pen-colors:17, :1724, :1385 | U27, U27b |
| 1768 | 9 | every settings table row with a section is drawn in the dialog, so a section whose rows went astray fails here | :1022, :973, :1095 | U28 |
| 1795 | 9 | the marks a save writes read back the same, and so do marks saved under the old circle names | marks-and-pen-colors:17, settings-table:9 | U3, U25b |
| 1805 | 9 | saving one mark unticked writes the key, and saving every box ticked removes it so the next read is all ticked | marks-and-pen-colors:17, lib/settings-table | U2, U29 |
| 1815 | 10 | a slider row built from a range normalizes and saves by that range alone | lib/settings-table, lib/panel:161 | U29b, U30 |
| 1877 | 10 | readSettings normalizes what is saved under each key and falls back for the rest | settings-table:9, lib/settings-table | U31 |
| 1888 | 7 | changedSettings names only the settings whose value differs, reading flags by value | lib/settings-table:53, :1830 | U32 |
| 1896 | 21 | saveRow removes the key of a value at its default and sets any other | lib/settings-table, settings-table:9 | U29, U29b |
| erase-sweep:9 | 12 | Pen Tool Extras' erase sweep: a line beats a mark at one point, and a long jump across a line takes it | :2237, :2279 | E1, E2 |

## What a deletion leaves unused

Gone with the 44 tests:

- attacks: `penValuesAt`, `CELL_CYCLE`
- `test/pen-tool-extras.test.js`: `slider` (with its export from `pen-tool-extras.js`, which nothing else read), `changedSettings`,
  `lineIdentityOf`
- `test/pen-tool-extras-erase-sweep.test.js`: the whole file

No later test leans on a listed one: with all of them out every remaining test of the script passes on a clean build.

## Tests kept that looked redundant

- panel:195 (half steps by mouse): the only test that the panel's slider saves a half step.
- main:268 (Restore defaults then Cancel): the only one that sees the colors saved too early.
- main:217 and main:223 (an unedited color, undo in color): the second needs the line the first one draws, and it takes 0.5
  seconds for both.
- erase:338 (a middle press off the grid and in another tool): erase:148 looks only at the grid.
- marks:899 (the opacity slider leaves the colors alone): no other test reads the colors after that slider.
- unit 1109 (the right click erase box): the only one with that box unticked.
- unit 273 (Directions is one box): the only one that steps between the two directions with the X unticked.
- unit 301 (a mark on another edge stays), 568 and 575 (which cell a corner is stored on): these pin what is saved inside puzzles.
  The round trip test stays green when a corner moves to another cell.
- unit 763 (dots on the page button): the other tests of that button use one dash length.
- unit 1724 (both ways of an arrow pen): it now holds the check for P80.
- unit 1949 (a cell with no pen): no other unit test has one.

## Tests that should become rows of one parameterized test

Not done here.

| Now | Rows |
|---|---|
| unit 452 to 497, `cornerAt` (6 tests) | the point, the grid, the radius and the corner |
| unit 301 to 315, 375 to 395, 602 to 622, the three click cycles | the marks held, the boxes ticked and the plan |
| unit 75 to 91, 173 to 181, 777 to 781, 1574 to 1598, the readers of saved settings | the setting, the saved value and the value read |
| unit 1695 to 1732, `connectedLine` (5 tests) | the segments, the start and the line found |
| unit 1354 to 1407, `splitLineActs` and `lineReplaceActs` | the acts in and the acts out |
| unit 330 to 351, 421, 632, `shapePath` | the shape and its size |
| unit 2172 to 2210, `whenReady` (7 tests) | what the check gives and when |
| marks 120 and 135 over 6 edges, 241 and 257 over 10 corners (32 tests) | all share the storage rule that the unit tests cover for every cell, so one edge of each kind and one corner of each kind would do |
| cycle-erase with every box ticked | the same walks as the marks cycles |
| pages, the whole group a second time with UI Tweaks (about 25 seconds) | only Tab and the wheel can differ between the two |

## Breaks used as proof

| Id | What the player sees | Still caught by |
|---|---|---|
| R1 | corner marks are gone after a reload | marks: every edge mark, grid-corner mark and cell circle, cross and dot is drawn abo... |
| R2 | the browser menu opens on a right click at a grid corner | marks: a right click inside the corner zone where SudokuPad sees neither an edge nor... |
| R3 | one undo takes back half a click | erase: page 1: a right click erases the whole line with its branch, leaves a crossin... |
| R4 | boxes added to the marks table later come up unticked for settings saved before them | marks-and-pen-colors: Pen Tool Extras keeps its saved pen values, its one color-character map, its ... |
| R5 | a mark is drawn and is not in the replay or the undo list | marks: interior right (4,4)\|(4,5): a right click removes the mark at each step of t... |
| R6 | a fresh install has the cell dot box unticked | marks-and-pen-colors: Pen Tool Extras keeps its saved pen values, its one color-character map, its ... |
| R7 | a box ticked in the dialog is saved at once, so Cancel does not take it back | attacks: attack 40: change every value and Cancel, then change and Save, then reload |
| R8 | Restore defaults saves the opacity at once | panel: Restore defaults sets the dialog's sliders to the defaults for Save: Cancel a... |
| R9 | a saved slider value out of range is used as it is | settings-table: Pen Tool Extras' settings table is the one source of its defaults, its save r... |
| R10 | the pulldown lacks Darker page 3 | main: picking a preset fills the pickers as a draft: Cancel drops it, Save keeps it... |
| R10b | Custom is listed while the set is a preset | pen-tool-extras: the Pen colors section has a preset pulldown above the grid, its options in o... |
| R11 | a change of the color tool's page recolors pen 4 | main: Restore defaults then Save picks Darker page 1 from the palette in force, whi... |
| R12 | the dialog's Cancel is filled like Save | lib/settings-dialog: the button row is one right-aligned row; Save is filled purple and Cancel and... |
| R15 | the cell click's cycle starts with the cross | pen-tool-extras: the cell cycle is circle, cross, dot, empty, in the pen values 5, 6 and z |
| R16 | an erase takes one undo for each value erased | erase: page 1: a right click erases the whole line with its branch, leaves a crossin... |
| R17 | the line mode button saves no mode | panel: the line mode button names the mode, steps it through SudokuPad, and the line... |
| R17b | the line mode button never reaches Edge only | pen-tool-extras: the line mode button steps Center and edge, Center only, Edge only and back r... |
| R18 | a line at Thickness 16 is not drawn | panel: a real drag on Thickness changes the line's computed width and saves at once,... |
| R18b | Opacity stops at 30 | pen-tool-extras: buildOpacityCss writes the fraction of the percent, and 1 at 100 |
| R19 | Restore defaults leaves White outlines unticked | outline: the Outline width slider is 0.5 to 4 at 1 by default; Cancel leaves the width... |
| R21 | an erase goes on after Escape with what the drag crosses from there | attack-gestures: 8a: held, then Escape, then released leaves the line and makes no undo step |
| R20 | the panel's sliders have no hover label | lib/slider-row: a shown slider row is the element the CSS styles, `.x-slider input`, holding ... |
| E1 | an erase over a line and a mark takes the mark too | pen-tool-extras: crossPoint takes a mark only where no line is, and a line beats a mark at the... |
| E2 | a fast erase drag steps over a line | pen-tool-extras: crossTo on a diagonal over a mark and a line erases both |
| U1 | lines grow longer with the thickness | marks-and-pen-colors: Pen Tool Extras keeps its saved pen values, its one color-character map, its ... |
| U2 | a fresh install has the cell dot unticked | marks-and-pen-colors: Pen Tool Extras keeps its saved pen values, its one color-character map, its ... |
| U3 | marks saved under the old circle names come up ticked | marks-and-pen-colors: Pen Tool Extras keeps its saved pen values, its one color-character map, its ... |
| U4 | the edge cycle puts the directions before the circle | pen-tool-extras: the pen values saved inside puzzles stay: each edge cycles X, circle, directi... |
| U5 | a click on a mark whose type is unticked erases it | pen-tool-extras: an unticked type is skipped |
| U6 | the left edge's marks are the right edge's | lib/pen-marks: the edge X values are SudokuPad's own, right, bottom, left and top, each with... |
| U7 | with nothing ticked a click takes the mark there off | pen-tool-extras: an unticked cell mark is skipped, and with all three unticked a cell click do... |
| U8 | boxes added to the marks table later come up unticked | marks-and-pen-colors: Pen Tool Extras keeps its saved pen values, its one color-character map, its ... |
| U9 | a click on an edge near a corner marks the corner | pen-tool-extras: cornerAt finds the grid corner within the radius, inner and outer, and nothin... |
| U10 | two kinds of corner share a pen value | lib/pen-marks: the edge X values are SudokuPad's own, right, bottom, left and top, each with... |
| U11 | a corner's X and circle are drawn as each other | pen-tool-extras: addedMark draws an edge mark at its edge, a corner x as x and the other corne... |
| U12 | a corner's circle never goes | marks-and-pen-colors: Pen Tool Extras keeps its saved pen values, its one color-character map, its ... |
| U12b | the corner cycle starts with the circle | pen-tool-extras: the pen values saved inside puzzles stay: each edge cycles X, circle, directi... |
| U13 | corner marks do not follow the thickness | marks-and-pen-colors: Pen Tool Extras keeps its saved pen values, its one color-character map, its ... |
| U14 | the swatch's dashes do not follow the dash length | pen-tool-extras: the page button shows dots at dash 0 and dashes as long as the setting from t... |
| U15 | a page the palette lacks is listed | pen-tool-extras: a set in force that is no pickable preset is listed first, selected and not p... |
| U16 | the sub-lines are not indented | pen-tool-extras: Line styles: each style's box sits before its label, with no Enable caption, ... |
| U17 | every slider in the dialog starts at 0 | pen-tool-extras: the dialog always holds the thickness, opacity, dash, arrow spacing and outli... |
| U17b | a slider in the dialog has another's label | dialog-rows: every Pen Tool Extras step names a requirement, the dialog draws each slider ... |
| U18 | the panel's sliders have no name | lib/slider-row: a shown slider row is the element the CSS styles, `.x-slider input`, holding ... |
| U19 | two arrow pens store each other's way back | pen-tool-extras: the pages are a list: SudokuPad's 1 to 9, then a to i drawn dashed, then arro... |
| U20 | a line dragged back is stored as dragged forward | marks-and-pen-colors: Pen Tool Extras keeps its saved pen values, its one color-character map, its ... |
| U21 | an arrow line's stored way is read the wrong way round | marks-and-pen-colors: Pen Tool Extras keeps its saved pen values, its one color-character map, its ... |
| U22 | arrows always point the forward way | pen-tool-extras: arrows point along a diagonal and along a vertical line as well |
| U23 | arrows do not grow with the thickness | pen-tool-extras: the line under the arrows is as thick as a page 1 line at every slider value,... |
| U23b | thicker lines have as many arrows as thin ones | pen-tool-extras: the arrow count on a cell side at the default spacing of 5 is the worked one:... |
| U23c | an arrow line keeps one width | pen-tool-extras: the line under the arrows is as thick as a page 1 line at every slider value,... |
| U24 | the arrows are half as long as ruled | pen-tool-extras: the page 3 swatch has two arrows, centred a quarter and three quarters along ... |
| U24b | the arrows are narrower than ruled | pen-tool-extras: the page 3 swatch has two arrows, centred a quarter and three quarters along ... |
| U25 | a line style saved as off comes back on | pen-tool-extras: a box ticked in the dialog sets its setting in the draft through the table, a... |
| U25b | a flag saved as off reads as on | marks-and-pen-colors: Pen Tool Extras keeps its saved pen values, its one color-character map, its ... |
| U26 | a cell's right edge is drawn on its left | pen-tool-extras: lineSegment names the value, cell and way of every kind of segment, as Sudoku... |
| U27 | the two ways of an arrow pen are two pens | marks-and-pen-colors: Pen Tool Extras keeps its saved pen values, its one color-character map, its ... |
| U27b | a dashed line is the same pen as the solid one of its color | marks-and-pen-colors: Pen Tool Extras keeps its saved pen values, its one color-character map, its ... |
| U28 | the Other section is empty | dialog-rows: every Pen Tool Extras step names a requirement, the dialog draws each slider ... |
| U29 | every box ticked again leaves the old set saved | lib/settings-table: saveRow writes a value off its default and removes the key for a value at it |
| U29b | a value put back to its default is written | lib/settings-table: saveTable saves each row from its value by name, a value at its default remov... |
| U30 | a slider value between the steps is taken | lib/panel: savedSliderValue takes a value on one of the slider's steps and refuses one o... |
| U31 | the saved settings are not read | lib/color-set: copiedSettingsWithColors copies every row at the value in force and the color... |
| U32 | every setting counts as changed | lib/settings-table: sameValue compares a primitive by value and a plain object by its entries |

## Not checked

- The live files outside `live/pen-tool-extras/` were run only for the bugs nothing in the folder had caught.
- Firefox, `npm run test:tampermonkey`, `npm run test:fuzz` and real SudokuPad.
- P38 was judged from the code, with no key pressed.
- Whether each test left in place is worth its time: only what is listed was tested for redundancy.
