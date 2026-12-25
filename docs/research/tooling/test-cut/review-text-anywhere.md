# Test review: Text Anywhere

The second script of the review in #2014, done on 2026-12-24 and 2026-12-25 at `82c99933`. The deletions are
approved (Chris, 2026-12-25, #2077), and this note says what was deleted.

## Result

- 125 bugs planted. 12 are caught by the unit tests, 103 by the live tests (two of those in Firefox only), 9 by nothing. One more
  (B797) turned nothing red because it has no effect a player can see.
- Each of the 9 misses now has a test: 5 new ones (4 live, 1 unit) and 4 live tests made longer.
- 39 redundant tests are deleted: 15 unit tests (83 lines, well under 1 second) and 24 live tests (270 lines, 32.7 seconds of test time
  out of about 702).
- With the 39 gone, 124 of the bugs and the 80 breaks used as proof were planted again. Each but P27 turned a remaining test red, so no
  deleted test came back.
- P27 (a puzzle opened after hiding shows no notes) got through that run, and no deleted test covered it. Its own test,
  `hide-notes:162`, is kept and catches it in 4 of 6 runs: a second line of the script (`setNotesHidden(false)` in
  `src/text-anywhere/saving.js`) usually shows the notes again. With both lines out the test is red.
- `attacks:360` is now the only cover of a slider click being one mark: a later cut keeps it.
- Lines are the tests' own, without the blank line after each. Seconds are the sum of each test's own time in one clean run. Four
  files run at once (702 seconds took 255), so a run saves about a third of that.

## How it was done

The list of bugs was written from the site page, the docs, ADR 0010, the closed bug issues and the code before any test was
opened. Each bug was planted alone in a scratch copy of `src/`, the script was built, and the unit tests ran (the script's 10
files, two shared ones and `lib/`: 808 tests). When they stayed green, the live files most likely to catch it ran one at a time,
up to the first red. What was still uncaught then ran against all 62 live files of the script, several bugs in one build: a green
run clears them all, and a red one was taken apart bug by bug. Those bugs also ran against ten live files outside the script's
folder.

Ids: P is a promise on a help page, B a past bug by its issue number, S a way of losing or spoiling saved work.

Two plants were rewritten after the list was made, because the first form did not do what its line says: S21 and S31.

All live runs used the recording of SudokuPad 0.611.0, offline, in headless Chromium, and in headless Firefox for B1811 and B1812.

## The bugs planted

"Red" is how many tests failed in the run that caught it, which is often one file and not all of them. The last column names a
remaining test that fails for the bug with the 42 first listed out. A name in front of a colon is the test file, `main` is
`text-anywhere.live.mjs`, and `../` is a file in `live/` itself.

| Id | What the player sees | Caught by | Red | First red test | Still caught by |
|---|---|---|---|---|---|
| P1 | a new note starts half a line below the click | live | 1 | text: a click opens a text box; typing 15 and Escape leaves the text 15 there, with... | text: a click opens a text box; typing 15 and Escape leaves the text 15 there, with... |
| P2 | a double click on a note only selects it | live | 7 | open-note: opening a green note marks green on the panel, and the next-note color stays ... | open-note: opening a green note marks green on the panel, and the next-note color stays ... |
| P3 | Escape on an open note leaves it unselected | live | 7 | finish: Escape closes the open note and leaves it selected, so an arrow key nudges it... | finish: Escape closes the open note and leaves it selected, so an arrow key nudges it... |
| P4 | Ctrl+Enter does not finish the open note | live | 5 | finish: Ctrl+Enter closes the open note like Escape, with no extra line, and leaves i... | finish: Ctrl+Enter closes the open note like Escape, with no extra line, and leaves i... |
| P5 | a big header is drawn at the normal text size | unit | 1 | text-anywhere: a note of headers is boxed taller and wider than the same text plain | text-anywhere: a note of headers is boxed taller and wider than the same text plain |
| P6 | -> and != are not swapped while typing | live | 5 | polish: typing a->b in an open note leaves a→b, with the caret after the arrow | polish: typing a->b in an open note leaves a→b, with the caret after the arrow |
| P7 | a note ending in sum keeps the word when it closes | live | 1 | polish: deleting text after a typed arrow, or a note closing on the word sum, leaves ... | polish: deleting text after a typed arrow, or a note closing on the word sum, leaves ... |
| P8 | a ticked checkbox is not saved | unit | 1 | one-mark: ticking a check box while an arrow is held ends the nudge first, so the relea... | one-mark: ticking a check box while an arrow is held ends the nudge first, so the relea... |
| P9 | a checked line is not struck through | **nothing** | 0 |  | strike: a done checklist line keeps its letters whole with a Thick or Thin halo |
| P10 | the wheel does not scroll a long note under another tool | live | 4 | scroll: with a digit tool current the wheel over the tall note scrolls it, and a clic... | scroll: with a digit tool current the wheel over the tall note scrolls it, and a clic... |
| P11 | scrolling a long note also turns the digit pad mode (the wheel reaches SudokuPad) | live | 5 | scroll: the wheel over the tall note scrolls its text and never reaches SudokuPad, un... | scroll: the wheel over the tall note scrolls its text and never reaches SudokuPad, un... |
| P12 | a long note shows no scroll bar | live | 1 | scroll: a note that scrolls always shows its scroll bar, in its own color, with the T... | scroll: a note that scrolls always shows its scroll bar, in its own color, with the T... |
| P13 | a corner drag moves the opposite corner | live | 19 | resize: dragging the handle sets the box with its top left kept, the text wraps and s... | resize: dragging the handle sets the box with its top left kept, the text wraps and s... |
| P14 | a double click on a handle does not give the auto size back | live | 2 | resize: a double-click on a handle sends a selected note back to auto size, which sur... | resize: a double-click on a handle sends a selected note back to auto size, which sur... |
| P15 | a picked color on selected notes is not the next note's | live | 4 | select: a color picked with three notes selected recolors only those three, and the n... | select: a color picked with three notes selected recolors only those three, and the n... |
| P16 | + sets every selected note to the first one's size | live | 1 | size-keys: with notes of different sizes selected, + and - step each from its own size, ... | size-keys: with notes of different sizes selected, + and - step each from its own size, ... |
| P17 | the next note's size drifts on a big grid after a change to a selected note | live | 1 | new-note-size: a + on a new 4x4 note saves the next-note size in 9x9 units, so the next 9x9 ... | new-note-size: a + on a new 4x4 note saves the next-note size in 9x9 units, so the next 9x9 ... |
| P18 | a new note is too big on a 16x16 | live | 1 | new-note-size: a note typed on a 4x4, a 9x9 and a 16x16 is about the same height on screen | new-note-size: a note typed on a 4x4, a 9x9 and a 16x16 is about the same height on screen |
| P19 | Shift+click on a selected note does not take it out of the selection | live | 1 | select: a drag on empty space draws a rectangle and selects every note it touches, Sh... | select: a drag on empty space draws a rectangle and selects every note it touches, Sh... |
| P20 | a Shift+drag box drops the notes already selected | live | 2 | select: a rectangle dragged without Shift outlines only what its release selects, not... | select: a rectangle dragged without Shift outlines only what its release selects, not... |
| P21 | the notes a drag box touches are not outlined until the release | live | 2 | select: while a rectangle is dragged it outlines the notes it touches, and a rectangl... | select: while a rectangle is dragged it outlines the notes it touches, and a rectangl... |
| P22 | Shift does not lock a move to one axis | live | 1 | snap: with Shift held the locked axis is not pulled: only the free axis snaps | snap: with Shift held the locked axis is not pulled: only the free axis snaps |
| P23 | Shift+arrow moves a note 1 pixel, not 10 | live | 2 | nudge: an arrow key moves the selected note about 1 px and Shift+arrow about 10, aga... | nudge: an arrow key moves the selected note about 1 px and Shift+arrow about 10, aga... |
| P24 | a held arrow moves a note once | live | 5 | nudge: a held ArrowRight keeps nudging the note past a single nudge, and saves once ... | nudge: a held ArrowRight keeps nudging the note past a single nudge, and saves once ... |
| P25 | a new note typed while the notes are hidden stays hidden | live | 6 | hide-notes: a click where a hidden note was selects nothing: it shows the notes and opens... | hide-notes: a click where a hidden note was selects nothing: it shows the notes and opens... |
| P26 | a right click erases notes the eye has hidden | live | 8 | hide-notes: a right click where a note was erases nothing | hide-notes: a right click where a note was erases nothing |
| P27 | a puzzle opened after hiding shows no notes | live | 1 | hide-notes: loading another puzzle in place shows its notes though the last one's were hi... | hide-notes: loading another puzzle in place shows its notes though the last one's were hi... |
| P28 | a right-drag erases only the note it starts on | live | 10 | erase: a right-drag across one of two notes deletes it whole and keeps the other, an... | erase: a right-drag across one of two notes deletes it whole and keeps the other, an... |
| P29 | Escape during a right-drag still erases on release | live | 6 | erase: Escape while the right button is held cancels the erase: the release removes ... | erase: Escape while the right button is held cancels the erase: the release removes ... |
| P30 | Backspace does not delete the selected notes | live | 2 | select: a right-click erase keeps the rest selected, a group move keeps every note in... | select: a right-click erase keeps the rest selected, a group move keeps every note in... |
| P31 | the trash button with notes selected asks to delete every note | live | 3 | select: Delete deletes only the selected notes, and Clear all with a selection delete... | select: Delete deletes only the selected notes, and Clear all with a selection delete... |
| P32 | a t typed into a field on the page switches the tool | live | 1 | t-key: with focus in a field and no dialog open, T types into the field and the tool... | t-key: with focus in a field and no dialog open, T types into the field and the tool... |
| P33 | t in the Letter tool switches the tool | live | 1 | t-key: with the Letter tool current and a cell selected, T enters the letter and Let... | t-key: with the Letter tool current and a cell selected, T enters the letter and Let... |
| P34 | on Dark Page a note dragged off the board keeps the board's look until it is dropped | live | 4 | dark-page: a drag onto the board gives the note its own color while it is held there, an... | dark-page: a drag onto the board gives the note its own color while it is held there, an... |
| P35 | a note beside the board is dark on Dark Page | live | 6 | dark-page: a note in the default color off the board is drawn in a light ink; the note o... | dark-page: a note in the default color off the board is drawn in a light ink; the note o... |
| P36 | the default color is a mid gray, not the light ink, on Dark Page | live | 1 | dark-page: a note in the default color off the board is drawn in a light ink; the note o... | dark-page: a note in the default color off the board is drawn in a light ink; the note o... |
| P37 | the shade does not follow Dark Page's color | live | 3 | dark-page: the shade follows a change of Dark Page's color: a white page leaves the dark... | dark-page: the shade follows a change of Dark Page's color: a white page leaves the dark... |
| P38 | Background on a mixed selection turns every box off | live | 1 | select: the Size slider and Background change the selected notes and are also the nex... | select: the Size slider and Background change the selected notes and are also the nex... |
| P39 | Restore defaults and Save leave the old colors | live | 1 | settings: Restore defaults fills the draft with the starting colors and the default loo... | settings: Restore defaults fills the draft with the starting colors and the default loo... |
| P40 | Restore defaults leaves size, opacity, halo and box | live | 3 | settings: Restore defaults fills the draft with the starting colors and the default loo... | settings: Restore defaults fills the draft with the starting colors and the default loo... |
| P41 | unticking Slider in panel leaves the slider until a reload | live | 3 | settings: Copy settings then Paste settings in a fresh page restores the colors, size, ... | settings: Copy settings then Paste settings in a fresh page restores the colors, size, ... |
| P42 | + changes the size with the Size slider hidden | live | 1 | size-keys: with the Size slider out of the panel, + and - change no size, as Pen Tool Ex... | size-keys: with the Size slider out of the panel, + and - change no size, as Pen Tool Ex... |
| P43 | a changed font shows only after the next redraw | live | 3 | font: Fixed width and Save puts every note in the monospace stack, a selected note'... | font: Fixed width and Save puts every note in the monospace stack, a selected note'... |
| P44 | a drag on the open note's edge does not move it | live | 2 | open-drag: a drag from the open note's edge moves it | open-drag: a drag from the open note's edge moves it |
| P45 | no guide line shows where a note snaps | live | 7 | snap: a note dragged to 2 px from a cell line lands with its outline on the line an... | snap: a note dragged to 2 px from a cell line lands with its outline on the line an... |
| P46 | notes stay behind when SudokuPad moves the board | live | 1 | beside-board: stays beside the same cells after the window resizes, and is saved in board u... | page: after a window resize that leaves it in reach an off-board note and an on-boa... |
| P47 | a note past a smaller window's edge cannot be reached | live | 2 | reach: narrowed until its point is past the edge, the note is drawn wholly inside th... | reach: narrowed until its point is past the edge, the note is drawn wholly inside th... |
| P48 | a click away from an open note starts another note | live | 14 | finish: a click on empty space only finishes the open note, and the next click there ... | finish: a click on empty space only finishes the open note, and the next click there ... |
| P49 | a note opened by a double click in another mode leaves the solver in Text | live | 3 | double-click-note: closing it goes back to Normal, with no note left selected | double-click-note: closing it goes back to Normal, with no note left selected |
| P50 | the notes stay readable while SudokuPad is paused | live | 3 | pause: pausing blurs the note over the board and the one beside it and they take no ... | pause: pausing blurs the note over the board and the one beside it and they take no ... |
| P51 | Enter does not reopen the selected note | live | 12 | finish: Enter reopens the one selected note with the caret at its end, and starts no ... | finish: Enter reopens the one selected note with the caret at its end, and starts no ... |
| P52 | a double click puts the caret at the end, not where clicked | live | 3 | anchor: a double-click in the middle of a word puts the caret at that letter and sele... | anchor: a double-click in the middle of a word puts the caret at that letter and sele... |
| P53 | the Opacity slider does not change the selected notes | live | 3 | sliders: with notes selected the sliders show the first note's values, and a move chan... | sliders: with notes selected the sliders show the first note's values, and a move chan... |
| P54 | a failed tool leaves its button looking usable | live | 2 | off-button: stays, grayed, and says why in its tooltip and accessible name | off-button: stays, grayed, and says why in its tooltip and accessible name |
| P55 | the halo stays the page color in a boxed note, fuzzing its letters | unit | 1 | text-anywhere: noteStyle for a note with a background: box pad, radius, fill and frame, and ... | text-anywhere: noteStyle for a note with a background: box pad, radius, fill and frame, and ... |
| P56 | a code block shows its language tag | unit | 2 | text-anywhere: a fence line opens a code block, whose lines show as typed, and the next fenc... | text-anywhere: a fence line opens a code block, whose lines show as typed, and the next fenc... |
| P57 | a move ends where the pointer is, not on the snapped line shown | live | 7 | snap: a note dragged to 2 px from a cell line lands with its outline on the line an... | snap: a note dragged to 2 px from a cell line lands with its outline on the line an... |
| P58 | a held Size key goes on after the notes are let go (no undo step at the release) | live | 2 | size-keys: with the Size slider out of the panel, + and - change no size, as Pen Tool Ex... | size-keys: with the Size slider out of the panel, + and - change no size, as Pen Tool Ex... |
| B1956 | deleting a note mid-nudge leaves two copies on Undo | unit | 1 | one-mark: deleting a selected note while an arrow is held ends the nudge first, so the ... | one-mark: deleting a selected note while an arrow is held ends the nudge first, so the ... |
| B1946 | a note with no undo mark does not come back after Restart and Undo | unit | 2 | undo-marks: Restart empties the starting set and keeps the changes: the Undo after it, wh... | undo-marks: Restart empties the starting set and keeps the changes: the Undo after it, wh... |
| B1847a | a refused Save leaves the slider rows as the refused settings had them | live | 2 | one-gesture: a Save that hid a slider and then threw puts the slider back in the panel | one-gesture: a Save that hid a slider and then threw puts the slider back in the panel |
| B1847b | the press that leaves color edit mode also closes the open note | live | 1 | one-gesture: a press a layer has claimed leaves an open text box open | one-gesture: a press a layer has claimed leaves an open text box open |
| B1847c | a move ended with the board not laid out turns the tool off | **nothing** | 0 |  | one-gesture: a board that loses its screen matrix in the middle of a move leaves the note ... |
| B1812 | Firefox: a slider drag ended by a tool hotkey is lost | live, Firefox | 2 | attack-gestures: 17: a Size slider drag with a tool hotkey mid-drag ends the drag: the saved v... | attack-gestures: 17: a Size slider drag with a tool hotkey mid-drag ends the drag: the saved v... |
| B1811 | Firefox: Ctrl+Z in an open note undoes the whole run of typing | live, Firefox | 3 | attacks: attack 21c: the saves while typing add no SudokuPad undo step and leave the n... | note-undo: Ctrl+Z twice after typing abc leaves a, Ctrl+Y gives ab, and SudokuPad's undo... |
| B1430 | Delete let go under a held Shift leaves the tool | live | 3 | select: Delete or Backspace released under a held Shift removes the selected note and... | select: Delete or Backspace released under a held Shift removes the selected note and... |
| B1246 | a held + goes on behind a dialog | live | 1 | size-keys: a held + stops when a dialog opens, and the size stays where it stopped | size-keys: a held + stops when a dialog opens, and the size stays where it stopped |
| B1576 | Undo after Restart brings back no notes | live | 1 | saved: a note typed after Restart, then Undo twice with no reload: the notes shown a... | saved: a note typed after Restart, then Undo twice with no reload: the notes shown a... |
| B1574a | a resize is no undo step | live | 2 | undo-gestures: a resize drag is one mark | undo-gestures: a resize drag is one mark |
| B1574b | one slider drag on a selected note is many undo steps | live | 3 | undo-gestures: a size slider drag of many input events is one mark | undo-gestures: a size slider drag of many input events is one mark |
| B1574c | typing a note is no undo step | live | 3 | undo-gestures: typing in a text box is one mark, however many 500 ms saves it made, and Undo... | undo-gestures: typing in a text box is one mark, however many 500 ms saves it made, and Undo... |
| B1064 | Backspace after a symbol swap deletes the symbol | live | 3 | note-undo: the first Backspace right after each symbol swap undoes it | note-undo: the first Backspace right after each symbol swap undoes it |
| B1244 | a digit pressed during a move recolors the note and is then lost | live | 2 | panel: a digit key pressed in the middle of a move leaves the note's color and the p... | panel: a digit key pressed in the middle of a move leaves the note's color and the p... |
| B1242a | a move interrupted by a lost window is saved | live | 8 | erase: a move cut short by the window losing focus puts the note back and saves nothing | erase: a move cut short by the window losing focus puts the note back and saves nothing |
| B1242b | a resize interrupted by a lost window is saved | live | 1 | resize: a resize cut short by the window losing focus puts the note back at its size ... | resize: a resize cut short by the window losing focus puts the note back at its size ... |
| B541 | Ctrl pressed during a move throws the move away | live | 12 | one-gesture: Ctrl in the middle of a resize ends it where it is, with its one mark, and th... | one-gesture: Ctrl in the middle of a resize ends it where it is, with its one mark, and th... |
| B1209 | a double click on a note also selects the matching digits | live | 7 | double-click-note: a double click on the note in Normal opens it in the tool, with only its own ... | double-click-note: a double click on the note in Normal opens it in the tool, with only its own ... |
| B1144 | the Tint box is near black beside the board on Dark Page | unit | 11 | text-anywhere: the box is filled with the page background, white, the yellow, a tint of the ... | text-anywhere: the box is filled with the page background, white, the yellow, a tint of the ... |
| B636 | Ctrl+C with a note selected throws in SudokuPad | live | 1 | ../attacks-input: attack 71: Ctrl+A, Ctrl+C and Ctrl+V with notes selected, or none, change no ... | ../attacks-input: attack 71: Ctrl+A, Ctrl+C and Ctrl+V with notes selected, or none, change no ... |
| B632 | the empty space of the control panel takes no note | live | 2 | controls-space: a press on empty space inside the controls box opens a note there | controls-space: a press on empty space inside the controls box opens a note there |
| B829 | a press on another script's pop-up menu opens a note | **nothing** | 0 |  | page: a click on another script's pop-up menu over the board starts no note |
| B608 | a note deleted during a move comes back at the drop | live | 1 | attack-gestures: 11: a move drag, Delete mid-drag, then the mouse-up leaves the note deleted, ... | select: Delete while a Shift press is held on the first of two notes leaves the other... |
| B1308 | Ctrl+Z during a note move takes off the step before it | live | 2 | held-keys: Ctrl+Z and Ctrl+Y during a resize leave SudokuPad's undo stack alone, and Ctr... | held-keys: Ctrl+Z and Ctrl+Y during a resize leave SudokuPad's undo stack alone, and Ctr... |
| B584 | a drag inside the open note draws a selection box, not a text selection | live | 1 | note-undo: a click that moves the caret makes Backspace an ordinary delete | note-undo: a click that moves the caret makes Backspace an ordinary delete |
| B674 | a struck word is not crossed out | live | 1 | strike: the line runs unbroken across a gap between struck words, past the halo of th... | strike: strikethrough keeps its letters whole with a Thick or Thin halo |
| B540 | Escape during a move does not put the note back | live | 1 | attack-gestures: 10: a move drag, Escape mid-drag, then the mouse-up puts the note back where ... | finish: Escape during a drag puts the notes back and ends the drag, and the release d... |
| B528 | a resize cannot take a one-letter note back to its own width | live | 3 | resize: a note narrower than three characters widened by a handle shrinks back to its... | resize: a note narrower than three characters widened by a handle shrinks back to its... |
| B657 | Ctrl+Z in an open note undoes the whole run of typing | live | 4 | note-undo: Ctrl+Z twice after typing abc leaves a, Ctrl+Y gives ab, and SudokuPad's undo... | note-undo: Ctrl+Z twice after typing abc leaves a, Ctrl+Y gives ab, and SudokuPad's undo... |
| B797 | Ctrl and + changes the size as well as the zoom | nothing, no effect | 0 |  | not planted again |
| B756 | the color pulldown shows Custom, not the preset in force | live | 10 | settings: the first use on a fresh install saves Darker page 1, and the dialog opens on it | settings: the presets are Pen colors, a Darker page for each page the palette has, and ... |
| B1493 | a fresh install starts in the pen colors | live | 4 | start-colors: a fresh install starts with Darker page 1: the first note is the dark gray, n... | start-colors: a fresh install starts with Darker page 1: the first note is the dark gray, n... |
| B1525 | a tool that could not start has no button to say so | live | 1 | guard: the script's other features still work | guard: the script's other features still work |
| B1848 | a second button pressed in a gesture starts another one | **nothing** | 0 |  | one-gesture: a right press in the middle of a drag erases no note the drag crosses |
| B757 | the panel keeps the last selected note's size after the selection ends | live | 4 | sliders: with notes selected the sliders show the first note's values, and a move chan... | sliders: with notes selected the sliders show the first note's values, and a move chan... |
| S1 | a crash while typing loses the whole note | live | 6 | attacks: attack 21: a note being typed in is saved while typing, so a reload keeps it,... | attacks: attack 21: a note being typed in is saved while typing, so a reload keeps it,... |
| S2 | a reload within half a second of typing loses the last words | live | 2 | attacks: attack 21b: typing and reloading at once keeps the text, and the pagehide and... | attacks: attack 21b: typing and reloading at once keeps the text, and the pagehide and... |
| S3 | a tab hidden with an arrow held loses the undo step of the nudge | **nothing** | 0 |  | one-gesture: a hidden page stops a held arrow and sends the nudge's mark, which a closed t... |
| S4 | a saved note the script cannot read is deleted by the next save | unit | 3 | note-session: notes saved through the guarded store load back for their puzzle, and an old ... | text-anywhere: note session: an entry that cannot be read is kept, saved after the notes, an... |
| S5 | saved notes that cannot be read are written over | unit | 1 | text-anywhere: note session: notes that cannot be read are never saved over until replaceUnr... | text-anywhere: note session: notes that cannot be read are never saved over until replaceUnr... |
| S6 | after a reload Undo takes back none of the note changes | live | 2 | undo-marks: a reload shows the same notes, and Undo after it still takes the move back | undo-marks: a reload shows the same notes, and Undo after it still takes the move back |
| S7 | a note made just before a reload is gone after it | live | 3 | saved: Restart removes the notes and leaves the stored stroke and shape as they were | saved: Restart removes the notes and leaves the stored stroke and shape as they were |
| S8 | notes saved by an older version of the script vanish | live | 1 | saved: saved notes the changes record does not describe start afresh: the record goe... | saved: saved notes the changes record does not describe start afresh: the record goe... |
| S9 | progress that loads after the notes leaves Undo out of step with them | live | 1 | undo-marks: an unmarked note, a digit, two Restarts and an Undo bring the note back, and ... | undo-marks: an unmarked note, a digit, two Restarts and an Undo bring the note back, and ... |
| S10 | an update from before 0.45 loses every note and setting | live | 2 | old-keys: the update shows the old notes and settings, saved under the new keys, and ke... | old-keys: the update shows the old notes and settings, saved under the new keys, and ke... |
| S11 | the 51st puzzle leaves the oldest one's note history in storage for good | unit | 1 | text-anywhere: the changes of a puzzle follow the 50-puzzle index with its notes: a 51st puz... | text-anywhere: the changes of a puzzle follow the 50-puzzle index with its notes: a 51st puz... |
| S12 | a paste of one setting resets the others | **nothing** | 0 |  | settings: a paste leaves an unsaved edit of a setting it does not hold in the draft and... |
| S13 | a paste throws away an unsaved edit of another setting | live | 2 | settings: a paste leaves an unsaved edit of a setting it does not hold in the draft, an... | settings: a paste leaves an unsaved edit of a setting it does not hold in the draft and... |
| S14 | the picked color is forgotten at a reload | live | 1 | panel: the colors, the color picked and the size come back after a reload | panel: the colors, the color picked and the size come back after a reload |
| S15 | the Background button's state is forgotten at a reload | live | 10 | background: pressing Background turns it on, remembers it, and leaves the existing note a... | background: pressing Background turns it on, remembers it, and leaves the existing note a... |
| S16 | a save that fails says nothing | live | 3 | saved: saved data that cannot be read shows no notes, warns, and is never written ov... | saved: saved data that cannot be read shows no notes, warns, and is never written ov... |
| S17 | a change made right after Undo brings back what Undo took off | live | 1 | attacks: attack 22c: an Undo that reaches SudokuPad with a note open and no key or pre... | attacks: attack 22c: an Undo that reaches SudokuPad with a note open and no key or pre... |
| S18 | an Undo while a note is open drops what was typed | live | 1 | attacks: attack 22c: an Undo that reaches SudokuPad with a note open and no key or pre... | attacks: attack 22c: an Undo that reaches SudokuPad with a note open and no key or pre... |
| S19 | Undo does not bring back the notes after Clear all | live | 1 | delete-undo: Clear all is one mark, and Undo brings every note back | delete-undo: Clear all is one mark, and Undo brings every note back |
| S20 | a Save in one tab puts back the settings another tab changed | **nothing** | 0 |  | settings: Save writes only the settings edited in this dialog, so one saved in another ... |
| S21 | a note saved in one tab drops the puzzles noted in another tab from the kept list | **nothing** | 0 |  | saved-notes: a save counts the puzzles another tab has saved since this one's last save, s... |
| S22 | the notes stay after Restart | live | 9 | saved: Restart empties the notes, and a reload after it shows none | saved: Restart empties the notes, and a reload after it shows none |
| S23 | a nudge is neither saved nor undoable | live | 3 | nudge: an arrow key moves the selected note about 1 px and Shift+arrow about 10, aga... | nudge: an arrow key moves the selected note about 1 px and Shift+arrow about 10, aga... |
| S24 | a tool key pressed in an open note's place loses what was typed | live | 1 | attacks: attack 22b: Ctrl+Z with a note open and the focus on the size slider finishes... | attacks: attack 22b: Ctrl+Z with a note open and the focus on the size slider finishes... |
| S25 | an erase during a held arrow leaves the nudge to undo the erase | live | 1 | one-gesture: an erase started while an arrow is held stops the nudge | one-gesture: an erase started while an arrow is held stops the nudge |
| S26 | a Restart during a nudge brings the notes back at the key's release | **nothing** | 0 |  | nudge: Restart while the key is held drops the unsaved nudge, so Undo brings the not... |
| S27 | an undone note is back after a reload | live | 5 | undo-marks: a drag move sends one undo mark; Undo and Redo, by button and Ctrl+Z, step it... | undo-marks: a drag move sends one undo mark; Undo and Redo, by button and Ctrl+Z, step it... |
| S28 | opening a puzzle does not keep its notes among the 50 kept | unit | 4 | text-anywhere: note session: opening a puzzle with notes makes it the newest in the index an... | text-anywhere: note session: opening a puzzle with notes makes it the newest in the index an... |
| S29 | a second puzzle in the tab shows the first one's notes | live | 2 | saved: the notes show again when the script starts at DOMContentLoaded, before the p... | saved: the notes show again when the script starts at DOMContentLoaded, before the p... |
| S30 | deleting the last note leaves the puzzle in the kept list for good | unit | 2 | text-anywhere: a malformed index is kept aside and saving no notes removes the puzzle's save... | text-anywhere: a malformed index is kept aside and saving no notes removes the puzzle's save... |
| S31 | a window made small for a moment moves notes for good | live | 2 | reach: narrowed until its point is past the edge, the note is drawn wholly inside th... | reach: narrowed until its point is past the edge, the note is drawn wholly inside th... |

B797: Ctrl, Alt and Meta each switch the tool away, so the key never reaches the check that was taken out. `size-keys:146` checks
the outcome.

## The 9 misses

| Id | What happens | The test that catches it now |
|---|---|---|
| P9 | a ticked checklist line loses its line-through | strike: "a done checklist line keeps its letters whole..." also reads the struck word |
| S3 | the page is hidden with an arrow held: the nudge gets no undo step until the key comes up, so a tab closed then loses the step | one-gesture: "a hidden page stops a held arrow..." also counts the mark |
| S12 | a paste of one setting puts the others back to their defaults | settings: "a paste leaves an unsaved edit..." also checks a saved size |
| S20 | Save in one tab writes back the settings another tab changed | settings, new: "Save writes only the settings edited in this dialog..." |
| S21 | a note saved in one tab takes the puzzles noted in another tab off the kept list, so their notes are never cleaned up | unit saved-notes, new: "a save counts the puzzles another tab has saved..." |
| S26 | Restart with an arrow held: letting go adds an undo step after the Restart | nudge: "Restart while the key is held..." also counts the marks |
| B829 | a press on another script's pop-up menu over the board opens a note under it | page, new: "a click on another script's pop-up menu..." |
| B1847c | the board stops being laid out in the middle of a move: the release turns the tool off | one-gesture, new: "a board that loses its screen matrix..." |
| B1848 | a right press in the middle of a move erases the note under the pointer | one-gesture, new: "a right press in the middle of a drag..." |

Each was run red with its bug and green without. B829's menu is a made-up element with `role="menu"`, not a real script's menu. In
B1847c `getScreenCTM` is made to return null, as an older test of the same file does.

S9 of the first review (a paste of one setting resets the others) was a miss in Adjustable Grid Labels too, so the next scripts
should be checked for it first.

## The independent check of the list

The list first held 42 tests. A second reader, with breaks of their own, found 7 that left a gap the proof above had not shown:

- **Three stay:** attack-gestures:113 (Delete in the middle of a move; the unit test covers the helper and not its call), finish:336
  (the only real Meta+Enter press, release included) and unit 890 (the only bad note beside an old stroke, so the only check of the
  number of lost notes).
- **Four can go because a remaining test gained their check:** select:217 (the trash button's name after a selection, now in
  select:201), attack-gestures:101 (nothing saved after Escape, now in finish:230), move:76 (a moved note keeps its box, now in
  select:176) and box:193 (the only page-error check of its describe, now a test of its own).

The tables below hold the 39 that are left. The lesson for the next script: a cover that tests a helper does not cover the call,
and a describe's only page-error check can sit in the test that looks redundant.

## Redundant live tests

Each break under "Proof" turns the test red and a remaining one too.

| File:line | Test | Lines | Seconds | What covers it | Proof |
|---|---|---|---|---|---|
| main:84 | after a window resize each note still sits over the cells it was typed on | 9 | 0.4 | page:128 (an off-board and an on-board note stay beside their cells over two window sizes) | R1 |
| beside-board:38 | stays beside the same cells after the window resizes, and is saved in board units | 16 | 1.1 | page:60 (stored in board units) and page:128 | R1, R2, P46 |
| motion:128 | goes at once on a right click | 6 | 1.4 | erase:92 and erase:107 (the note is gone at the release) | R3 |
| motion:135 | goes at once on the trash button | 5 | 1.6 | select:201, delete-undo:88 | R3b |
| motion:141 | goes at once on the Delete key | 5 | 1.7 | select:201, select:229 | R3a |
| undo-gestures:157 | a slider click is one mark | 6 | 1.9 | attacks:360 (attack 30); undo-gestures:152 covers a drag only | R5c |
| undo-gestures:202 | a second note is untouched by the first one's gestures | 5 | 1.5 | finish:62 on; it makes no gesture, so it checks only that two notes can be typed | R4 |
| box:193 | Copy then Paste in a fresh page carries the box color and the frame, and an invalid pasted value reads as P... | 36 | 4.2 | settings:189 (all looks carried), outline:104 and ../settings-copy-paste:50 (an invalid value), font:101 (notes redrawn) | R6a, R6c, R6d, R6f, T1 |
| attacks:235 | attack 24: every symbol shortcut and a checklist line type in, and the note's own Undo gives the typed char... | 29 | 2.4 | polish:63, note-undo:60 and :73, attacks:265, finish:298 | R9a, R9b, R9c |
| text:130 | Tab does nothing in the box: it stays open, and Escape then finishes it | 13 | 0.1 | finish:353, which also types after the Tab and presses Shift+Tab | R10a |
| text:172 | the Size slider sets the next text's size to the size picked; the earlier text is unchanged, and every note... | 10 | 0.1 | panel:188, sliders:70 | R13a |
| text:183 | the text and the size come back after a reload | 7 | 0.9 | panel:237, saved:86 | R13b |
| text:191 | a bad saved size reads as the default | 6 | 1.4 | panel:251 | R13c |
| finish:95 | digits typed after the click away pick a color, as with no note open | 10 | 0.1 | panel:176, panel:237 | R10c |
| open-note:77 | the Size slider resizes the open note, and the size picked is also the next-note size | 14 | 0.3 | sliders:100, open-note:116, open-note:163 | R12a, R12d |
| panel:196 | a note made with another size picked is saved with its size and the default opacity | 5 | 0 | panel:188, sliders:70 | R13a |
| settings:84 | Cancel after picking a preset saves nothing | 7 | 0.4 | settings:270, settings:307 | R14b |
| settings:92 | the first use on a fresh install saves Darker page 1, and the dialog opens on it | 6 | 0.3 | start-colors:40 (saved), settings:99 (the dialog opens on it) | R14c, B756 |
| resize:167 | the size a corner drag set is saved and survives a reload | 10 | 0.9 | resize:96, resize:125 | R15, T11 |
| move:76 | a note made with Background on keeps its box with it when moved, and a reload shows the box in the new place | 13 | 1.9 | background:53 on | R17 |
| touch:202 | still only closes the note when the press is on empty space | 8 | 1.8 | finish:77, touch:168 | R18b |
| attack-gestures:101 | 10: a move drag, Escape mid-drag, then the mouse-up puts the note back where it was | 11 | 3.7 | finish:230, finish:260 | R19 |
| attack-gestures:176 | 12: a move drag, Ctrl+Z mid-drag, then the mouse-up moves the note once and sends one undo mark | 22 | 4.3 | held-keys:69, attack-gestures:166 | R23 |
| select:217 | Clear all with nothing selected asks to clear every note | 11 | 0.3 | panel:140 (its name), erase:317 (Cancel), delete-undo:95 | R24, T13a, T13b |

## Redundant unit tests

Lines without a file are in `test/text-anywhere.test.js`; the others are in `test/text-anywhere-<name>.test.js` or `lib/`.

| Line | Lines | Test | What covers it | Proof |
|---|---|---|---|---|
| 76 | 5 | saving notes for a 51st puzzle drops the oldest puzzle and keeps the other 50 | lib/puzzle-index:18, :140 | U1 |
| 101 | 5 | a malformed index is kept aside and the note saves | :336, :107 | U3b |
| 126 | 5 | saving a puzzle already in the index makes it the newest and drops nothing | lib/puzzle-index:18, :921 | U2 |
| 132 | 5 | an index with no saved data is empty, and one that is not a list of keys throws | lib/puzzle-index:11 | U3, U3b |
| 162 | 5 | saving a record of no changes removes the puzzle's changes | :168, which asserts the whole store | U4 |
| 438 | 6 | copyOldKeys: new keys only, nothing changes | :445 | U9, U9b |
| 700 | 6 | changedRows lists the rows whose draft differs from the value in force | lib/settings-table:53 | U10, U10b |
| 845 | 5 | Paste settings returns the box color and the frame, and an invalid value reads as Page and as off | :685 (invalid), :716 (each preset, own color) | U13, U13b, U13c, U13d |
| 851 | 4 | Paste settings returns the outline, and an invalid one reads as Thick without counting as skipped | :685, :1109 | U12, U12b |
| 1859 | 6 | lockedAxis is the axis of lesser movement, and y on a tie, so x keeps moving | :1852 | U17, U17b |
| 1894 | 4 | Paste settings returns the font, and an invalid one reads as Proportional without counting as skipped | :685, :1881 | U14, U14b |
| 2042 | 5 | a paste changes only the pasted looks in the draft; the others keep their edits | lib/settings-table:60 | U11, U11b |
| 2056 | 3 | a pasted color set is read as a whole record, with no missing pens and no preset they came from | note-list-and-colors:21, the same expression | U18 |
| note-session:21 | 10 | notes saved through the guarded store load back for their puzzle, and an old stroke rides aside, never draw... | :878, :346 | U7, U7b |
| note-session:46 | 9 | a remove that fails turns saving off by the guard's one policy, and nothing throws to the session's caller | :325, :370 | U5 |

## What a deletion leaves unused

Found by running the linter on the copy without the tests:

- beside-board: `SMALL`, `WIDE`, `sameSpot`, `readUntil`, `typeText`
- box: `actButton`, `STATUS`, the `errors` of its last describe
- motion: `lingersAfter`, `savedTexts`, `CLEAR_BUTTON`, and the whole describe "a deleted note"
- move: `SECOND_AT`, `dragBy`, `bgBoxes`, `BACKGROUND_BUTTON`
- text: `slideTo`, `plantUnchecked`, `settle`, `SIZE_SLIDER`
- main: `noteInCells`, `cellWidth`, `stable`
- attack-gestures: `stable`; touch: `gridPoint`
- `test/text-anywhere.test.js`: `lockedAxis`, `readIndex`, `touchIndex`, `withPasted`; note-session: `readNotes`, `oldStroke`,
  `RESTARTED_PREFIX`

## Tests kept that looked redundant

- erase:164 (a right press, Escape and a release), erase:268 (a middle-drag) and panel:169 (a color button marks it): the tests
  after them in the same file need the note they erase or make, or the tool they pick. With one of them out, two to eleven later
  tests fail on a clean script. Their own checks are covered (R7, R8, R10c), so they can go once those files no longer lean on
  them.
- text:144 (a keypad color with a box open): the later tests list its note by name.
- open-note:92: the only live test that a note reopened and only faded is saved (R12c). A unit test checks the helper, not the
  call.
- open-note:163: the only test that the sliders change a new open note, not just a reopened one (T7).
- text:155: the only test that a press on a button closes the note (R10b). finish:148 looks the same but stayed green for R10b and
  T14.
- undo-gestures:164 and :174 (one tap of a size key, of an arrow): the held versions stay green when only the tap loses its step
  (R5d, R5e).
- touch:239: the only test of a drag that starts outside the note's box (R18a).
- attack-gestures:239 (attack 15): the only test of a tool key during a selection box (R21).
- outline:104: one test of an invalid pasted look in the dialog stays, so box:193 can go.
- settings:76: it makes Text Anywhere the current tool for the tests after it.
- 1104 and 1323 (unit): each was the only unit test red for its break (U15, U16).

## Tests that should become rows of one parameterized test

Not done here.

| Now | Rows |
|---|---|
| unit 1731 to 1813, `snapAxis` (17 tests) | the note's box, the other notes, the snapped place and the guide |
| unit 1153 to 1375, `parseMarkdown` (about 25 tests) | the raw line and its runs |
| unit 1381 to 1449, `symbolJustTyped` and `closedSymbols` (7 tests) | the text, the caret and the symbol |
| unit 1925 to 1946, `followKept` (5 tests) | what is open, what was removed and where it points after |
| unit 43 to 56, `wantsTextTool` (3 tests) | the key event, the page's state and the answer |
| unit 502 to 945, the readers of saved looks | the reader, the saved value and the value read |
| undo-gestures 77 to 192, "is one mark" | the gesture |
| delete-undo 70 to 95, "is one mark" | the way of deleting |
| one-gesture 242, 255, 265, Enter in the middle of a gesture | drag, erase, resize |
| motion 175 to 204, whole device pixels | the gesture |
| size-keys 68, 81, 106, 124, a held + | what is selected and what ends it |

## Breaks used as proof

| Id | What the player sees | Still caught by |
|---|---|---|
| R1 | notes stay where they were when the window changes size | page: after a window resize that leaves it in reach an off-board note and an on-boa... |
| R2 | a note right of the board is kept at its screen point, so it stays there when the board moves | page: a click right of the controls and one below the board each start a note there... |
| R3 | a deleted note stays for 150 ms, as the fade that was taken out did | erase: a right-drag across one of two notes deletes it whole and keeps the other, an... |
| R3a | the Delete key works 150 ms late | select: Delete deletes only the selected notes, and Clear all with a selection delete... |
| R3b | the trash button works 150 ms late | select: Delete deletes only the selected notes, and Clear all with a selection delete... |
| R4 | a new note takes the place of the last one | text-anywhere: notesAfterClose: empty text removes the note, -1 appends, otherwise the text ... |
| R5a | a size key leaves no undo step | undo-gestures: a size key tap is one mark |
| R5b | an arrow nudge leaves no undo step | nudge: an arrow key moves the selected note about 1 px and Shift+arrow about 10, aga... |
| R5c | a slider change leaves no undo step | undo-gestures: a size slider drag of many input events is one mark |
| R5d | a quick tap of an arrow leaves no undo step, a held one does | finish: Escape closes the open note and leaves it selected, so an arrow key nudges it... |
| R5e | a quick tap of a size key leaves no undo step, a held one does | size-keys: with the Size slider out of the panel, + and - change no size, as Pen Tool Ex... |
| R6a | pasted settings do not redraw the notes | font: Paste settings in a fresh page applies the font to the dialog, the store and ... |
| R6b | Copy leaves the outline out | colors-size-and-settings: Text Anywhere's Size slider range and text size, a missing opacity read as so... |
| R6c | a pasted outline and box color are taken as they are, valid or not | outline: Copy then Paste in a fresh page carries the outline, and an invalid pasted on... |
| R6d | the dialog does not show the pasted looks | font: Paste settings in a fresh page applies the font to the dialog, the store and ... |
| R6e | a look set back to its default keeps its key | text-anywhere: saveLook: a look put back at its fallback removes its key, as every script's ... |
| R6f | Copy leaves the box color out | colors-size-and-settings: Text Anywhere's Size slider range and text size, a missing opacity read as so... |
| R7 | Escape does not cancel an erase | erase: Escape while the right button is held cancels the erase: the release removes ... |
| R8 | the middle button erases as the right one does | erase: a middle click on a note leaves it, and a reload shows the same |
| R9a | Undo does not give the typed characters of a symbol back | note-undo: the first Backspace right after each symbol swap undoes it |
| R9b | Shift+Enter adds no line | finish: Ctrl+Enter closes the open note like Escape, with no extra line, and leaves i... |
| R9c | Ctrl+Y redoes nothing in an open note | attacks: attack 22: Undo and Redo pressed over and over inside a note, and Undo from t... |
| R10a | Tab leaves the open note | finish: Tab in an open note does nothing: the note stays open and nothing reaches the... |
| R10b | a click on a control leaves the note open | text: with a box open, opening SudokuPad's settings finishes it, and a key typed in... |
| R10c | a digit picks a color only with a note selected | panel: clicking a color button marks it, and the next note is in it |
| R10d | Cmd+Enter does not finish a note | finish: Ctrl+Enter and Cmd+Enter keydowns in the open note are default-prevented, and... |
| R11 | a click on a color closes the open note | open-note: a color button recolors the open note at once, keeps it open with its caret, ... |
| R12a | a look picked for an open note is not the next note's | open-note: a color button recolors the open note at once, keeps it open with its caret, ... |
| R12c | a note reopened and only faded is not saved | text-anywhere: noteChanged: text, color, size, opacity, background and box each count; an un... |
| R12d | a press on a slider closes the open note | open-note: the Opacity slider fades the open note, and the opacity picked is also the ne... |
| R13a | the Size slider does nothing to the next note | panel: the Size slider sets the next note's size only: earlier notes keep theirs |
| R13b | the size and the other looks are forgotten at a reload | panel: the colors, the color picked and the size come back after a reload |
| R13c | a bad saved size is taken as it is | test/shared-color-set-and-store-errors: a refused saved row reads as its fallback, and a refused pasted one is skipped |
| R14a | the gear opens nothing | box: by default the boxes are the page background, there is no frame, and a note w... |
| R14b | a preset picked in the dialog is saved at once, so Cancel keeps it | settings: Restore defaults fills the draft with the starting colors and the default loo... |
| R14c | the first use saves no colors | start-colors: a fresh install starts with Darker page 1: the first note is the dark gray, n... |
| R15 | a corner drag on a selected note is not saved | resize: a double-click on a handle of the open note sends it back to auto size |
| R17 | a moved note loses its background | text-anywhere: a note placed on the board is stored in board units, rounded to a hundredth, ... |
| R18a | a press within 4 px outside a note selects it but does not drag it | touch: drags the note from a press 3 px outside its box |
| R18b | the press that closes a note on empty space also acts | finish: a click on empty space only finishes the open note, and the next click there ... |
| R19 | Escape during a move does not put the note back | finish: Escape during a drag puts the notes back and ends the drag, and the release d... |
| R20 | a note deleted during a move comes back at the drop | select: Delete while a Shift press is held on the first of two notes leaves the other... |
| R21 | a selection rectangle stays when a key switches the tool | attack-gestures: 15: a rectangle-select drag with a tool hotkey mid-drag takes the rectangle a... |
| R23 | Ctrl+Z in a move takes the step before off | attack-gestures: 12c: Ctrl+Y during a right-button erase leaves the redo alone (\#1308) |
| R24 | Clear all with nothing selected clears without a question | delete-undo: Clear all is one mark, and Undo brings every note back |
| T1 | the dialog pastes any value it is given, valid or not | ../settings-copy-paste: skips and counts a value its reader refuses, and saves nothing for it |
| T7 | the sliders do not change a new open note, only a reopened one | open-note: a size change resizes the new note and becomes the next-note size |
| T11 | a note's box is lost at a reload | text-anywhere: a saved size reads back, and a note without one has none |
| T13a | the trash button always says Delete the selected notes | panel: with Text Anywhere current the keypad shows Aa in each color, digits hidden, ... |
| T13b | Cancel in the Clear all question clears all the same | erase: Clear all asks "Delete all 2 notes? Undo brings them back.", and Cancel keeps... |
| T15 | Cmd+Enter leaves the closed note unselected | finish: Ctrl+Enter and Cmd+Enter keydowns in the open note are default-prevented, and... |
| U1 | a 51st puzzle is kept | lib/puzzle-index: touchIndex: the 51st puzzle drops the oldest; an old puzzle moves to the newe... |
| U2 | a puzzle saved again is in the index twice | lib/puzzle-index: touchIndex: the 51st puzzle drops the oldest; an old puzzle moves to the newe... |
| U3 | a saved index that is no list of puzzle keys is taken as it is | lib/puzzle-index: readIndex: nothing saved is an empty list, a list of keys is itself, anything... |
| U3b | a saved index that is no list is taken as empty | lib/puzzle-index: readIndex: nothing saved is an empty list, a list of keys is itself, anything... |
| U4 | a record of no changes leaves the old one saved | text-anywhere: saving a record of no changes keeps the index entry of a puzzle whose notes a... |
| U5 | the notes an earlier version kept for Restart stay in storage | text-anywhere: note session: a remove that throws past the store is caught by the session, r... |
| U7 | an earlier version's strokes are lost at the next save | saved-notes: Text Anywhere keeps its notes per puzzle, drops the oldest past 50 puzzles, k... |
| U7b | an earlier version's strokes are drawn as notes | saved-notes: Text Anywhere keeps its notes per puzzle, drops the oldest past 50 puzzles, k... |
| U9 | a start writes an empty value for each setting never saved | old-keys: a board saved by 0.44.14 starts with its notes and settings under the new key... |
| U9b | a start writes the old settings over the new ones | text-anywhere: saveLook then copyOldKeys: a look put back at its fallback stays there throug... |
| U10 | Save writes the first changed setting only | lib/settings-table: changedRows lists the rows whose draft differs from the value in force, a fla... |
| U10b | Save writes every setting, changed or not | lib/settings-table: changedRows lists the rows whose draft differs from the value in force, a fla... |
| U11 | a paste takes the unsaved edits of the other settings | lib/settings-table: withPasted puts the pasted rows' values into the draft and leaves every other... |
| U11b | a paste does not show in the dialog | lib/settings-table: withPasted puts the pasted rows' values into the draft and leaves every other... |
| U12 | an invalid pasted halo is taken as it is | text-anywhere: a pasted size or opacity that is off its slider is skipped, and a pasted outl... |
| U12b | a pasted halo is ignored | old-keys: a board saved by 0.44.14 starts with its notes and settings under the new key... |
| U13 | an invalid box color is taken as it is | text-anywhere: a pasted size or opacity that is off its slider is skipped, and a pasted outl... |
| U13b | a box color of one's own is not kept | text-anywhere: the box color setting reads a preset or a \#rrggbb color and anything else as... |
| U13c | a pasted frame is on for any value | saved-notes: Text Anywhere keeps its notes per puzzle, drops the oldest past 50 puzzles, k... |
| U13d | a preset box color is not kept | old-keys: a board saved by 0.44.14 starts with its notes and settings under the new key... |
| U14 | an invalid pasted font is taken as it is | text-anywhere: a pasted size or opacity that is off its slider is skipped, and a pasted outl... |
| U14b | the fixed font is not kept | old-keys: a board saved by 0.44.14 starts with its notes and settings under the new key... |
| U15 | a new note ignores the Opacity slider | text-anywhere: a new note carries the opacity it is given, and 100 when none is |
| U16 | ticking a nested item takes its indent away | text-anywhere: toggledCheck ticks an indented item |
| U17 | a Shift-drag locks the wrong direction | text-anywhere: a locked move keeps the axis of greater movement and zeroes the other; a tie ... |
| U17b | a Shift-drag at 45 degrees goes up and down | text-anywhere: a locked move keeps the axis of greater movement and zeroes the other; a tie ... |
| U18 | a pasted color preset reads as Custom | test/shared-color-set-and-store-errors: both scripts read one saved color set the same way: Custom is the string cust... |
| U19 | Restore defaults leaves the opacity | text-anywhere: the dialog defaults are the default of every look, the sliders' size and opac... |
| U20 | an earlier version's strokes are told as notes that could not be read | text-anywhere: note session: the strokes and shapes of an earlier version round-trip unchang... |

Three more breaks turned nothing red in the files they were run on, and prove nothing: R12b (the panel is not refreshed when a
note closes; every live file stayed green, so the call in `finishText` looks unneeded), T3 (the tool takes the middle button too;
the middle-drag tests stayed green) and T14 (a press on the top bar leaves the note open).

## Not checked

- The live files outside `live/text-anywhere/` were run only for the bugs nothing in the folder had caught, and without four of
  the fourteen that load the script: the slideshow, the harness's own page-error test, the replay file and the puzzle-shapes file.
- Firefox was run for B1811 and B1812 only, on the likely files.
- `npm run test:tampermonkey`, `npm run test:fuzz` and real SudokuPad.
- The unit tests were also run against 331 one-token changes of the pure modules (252 caught, 2 never ended) to find tests that
  never fail alone. That run only pointed at candidates; the 79 changes nothing caught were not looked into.
- Whether each test left in place is worth its time: only what is listed was tested for redundancy.
