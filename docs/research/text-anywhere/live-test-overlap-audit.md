# Text Anywhere's live tests: which check the same thing twice (#1279, 2026-11-28)

Question: do `live/text-anywhere/*.live.mjs` make checks another test (live or unit) already makes, so some can go? Verdict: a little. Of the
509 tests, 25 are proposed for removal or merging and 484 are kept. Taking all 25 saves about 20 s of the run's summed time (4.5%), and
about 6 s of its wall clock. The folder is big because it has many different features, not because it repeats itself. Nothing was
deleted or changed: Chris rules on the list below, and the removals are a second ticket.

## Totals

| | Count |
| --- | --- |
| Live test files in the folder | 50 (plus `text-anywhere-fixtures.mjs`, which holds no tests) |
| Tests read (`it(` lines, `grep -cE '^\s*(it\|test)\('` summed) | 509 (530 cases at run time: some `it(` lines loop over sizes, viewports or buttons) |
| Kept | 484 |
| Proposed for removal or merging | 25 (6 sure, 10 medium, 9 weak; the table's last column) |
| Proposed as only a clause trim, no test lost | 1 (saved:76) |

Run time before, one run of `npm run test:live:files -- "live/text-anywhere/*.live.mjs"` with `TESTS_JOBS=4`, on the shared WSL box at a
load of 6-16: **129 s wall clock** (`duration_ms` 128855, 530 tests, 530 pass), the summed time of its 74 `describe` blocks 443 s. The five
biggest files are attacks (42 s), attack-gestures (29 s), saved (28 s), settings (25 s) and touch (21 s).

Where the time is: a test costs a few ms to a few seconds, and a file's browser open about a second. Most of the 129 s is real gestures
and reloads, not repeated setups. The auditors' first guesses of "8 to 15 s" for a browser open were wrong; the `Saves` column is the
test's own measured time in that run (the `beforeEach` of a merged test is not in it, add about a second).

## How it was read

Five readers each read ten files in full, every test, and compared each against all the other live files, the shared live suites
(`live/settings-copy-paste.live.mjs`, `live/settings-shell.live.mjs`) and `test/text-anywhere.test.js`. They ran nothing. I read
the `box`, `settings`, `motion`, `erase`, `finish`, `fade`, `text` and `new-note-size` candidates myself and corrected one reader's
line numbers (new-note-size). The others are the readers' word; read them before the removal ticket acts on one.

A short name `box:193` is `live/text-anywhere/text-anywhere-box.live.mjs` line 193; `text-anywhere:25` is
`live/text-anywhere/text-anywhere.live.mjs`; `unit:N` is `test/text-anywhere.test.js` line N.

## The 25

Confidence: **sure** = every assertion is made elsewhere, or moves into the survivor; **medium** = one clause is made only here or the
twin is a different gesture; **weak** = listed so you can say no.

| # | Test | Other test that makes the same check | What goes unchecked if the claim is wrong | Saves | Conf. |
| --- | --- | --- | --- | --- | --- |
| 1 | box:193 Copy then Paste in a fresh page carries box color and frame (REMOVE) | settings:190 (paste in a fresh page: saved keys, pressed buttons); outline:100 (same shape for outline); unit:676, unit:784 (copy keys, invalid read as Page/off); `live/settings-copy-paste.live.mjs` | That the notes already drawn in the fresh page redraw with or without the frame ring after a Paste (box:193 reads `looks().one.shadow`; settings:190 plants no notes), and the live dialog showing Page/off after an invalid paste. box:193 is the only live test of an invalid paste over saved box and frame values (the shared suite checks an invalid paste only for width, where the value is skipped), so the removal must move that loop and the shadow read into settings:190 (plant notes first). | 3.2 s, and a second browser context | medium |
| 2 | outline:100 Copy then Paste carries the outline, invalid reads as Thick (REMOVE) | settings:190 (outline `thin`, saved key, `outline-pick` pressed); `live/settings-copy-paste.live.mjs`; unit:791 (`readPaste` of `huge` reads `medium`) | The live dialog showing Thick after a paste of an invalid outline, and the value `none` through a paste (settings:190 covers `thin`). Both go through the reader the unit test checks. | 2.5 s, one context | medium |
| 3 | settings:75 the panel's gear opens the same dialog (REMOVE) | settings:106-110 (opens through the gear, counts the same 9 color inputs); every later test in the file opens through the gear | The explicit wait-and-count right after the gear. A gear opening an empty dialog still fails 91, 98 and 106. Its `pickTextAnywhere` call must move to the next test. | 0.4 s | sure |
| 4 | finish:273 Meta+Enter closes the open note (REMOVE) | finish:250 (a dispatched Cmd+Enter keydown closes it); finish:235 (Ctrl+Enter closes and leaves it selected). One condition handles both, `event.key === 'Enter' && (event.ctrlKey \|\| event.metaKey)` | A real `Meta+Enter` key press, and that the note is left selected after a Meta close (273 asserts `selectedTexts() == ['m']`; 250 asserts only that the box closes). Fails only if the Ctrl and Meta paths ever split. | 0.02 s | medium |
| 5 | fade:94 a second faded note is outlined (REMOVE) | select:97-103 (Shift-select counts the outlines, and ending the selection takes every one off); fade:53 (a faded note gets one outline) | An outline missing on a faded note when it is the second of a Shift selection. The test asserts nothing about the fade except through the count. | 0.02 s | medium |
| 6 | motion:127 a deleted note goes at once, right click (REMOVE) | erase:116 (right click, then `texts()` and the saved items straight away) | A deletion that animates out for this route: motion reads the DOM in the same task as the action, as erase:116 does, so it is the same read. The test's name is the rule ("goes at once"); the others check it only by reading straight after. | 0.8 s | medium |
| 7 | motion:134 a deleted note goes at once, trash button (REMOVE) | select:219-224 (the trash button with three notes selected, `texts()` and saved straight after) | The same, for one selected note. The twin has three selected. | 1.0 s | medium |
| 8 | motion:140 a deleted note goes at once, Delete key (REMOVE) | select:215 (Delete on a selected note, `texts()` and the saved note straight after) | The same, Delete key. | 0.8 s | medium |
| 9 | text:133 Tab does nothing in the box (REMOVE) | finish:290 (Tab and Shift+Tab in a reopened note: stays open, types nothing, cells and tool unchanged); text:112 (Backspace on a reopened note removes it) | That a brand-new box (not a reopened one) survives Tab. The code path for the two is the same box. | 0.05 s | medium |
| 10 | order:87 Z X C V B select the same tools (MERGE into the first describe, right after order:40) | order:40 (same `openWithSavedPen`, a different viewport); t-key:98 (X C V Z) | Nothing if it runs before order:45 and order:54, which change the tool list; it would then run at 1280x720 instead of 1200x900 (key presses should not care; not checked). | one open and reload, about 2 s | medium |
| 11 | new-note-size:47 a + on a new 4x4 note saves the next-note size (MERGE into new-note-size:39) | new-note-size:39 measures the same 9x9 note height that :47 reads as `before` | Nothing if the 4x4 step runs after the three heights are read and under a different puzzle id (39 types 'A' at the same point of `new-note-4x4`). | 1-2 s (the test is 3.8 s) | medium |
| 12 | note-undo:51 Ctrl+Shift+Z redoes as Ctrl+Y does (MERGE into note-undo:26) | note-undo:26 (type abc, Ctrl+Z twice, Ctrl+Y): same flow, other redo key | A state leak that hides a break in Ctrl+Shift+Z when it runs after 26's history. Put it last in 26 on a fresh note. | 1.0 s (one reload) | sure |
| 13 | t-key:57 Alt+T leaves the tool alone (MERGE into t-key:31) | t-key:31 has the same `beforeEach` and the same start state | Nothing if the Alt step runs first in 31, before the plain `t` makes Text Anywhere current. | 0.7 s | sure |
| 14 | size-keys:179 with a note selected, + changes that note and is also the next note's size (MERGE into size-keys:31) | size-keys:31 (same first steps: type A, select, +, saved size 21, slider 6.5) | The stored next-note size 6.5 and a new note B saved at 21, if those two assertions are not appended to 31 right after its first +. Unit tests do not cover the real key. | 0.8 s | weak |
| 15 | anchor:134 selected text is tinted in the note's color (MERGE into anchor:120) | anchor:120-132 ends with the same focus, Ctrl+A and tint assertion on the same note | The `::selection` text-shadow-none read, if it is not moved into 120. | 0.03 s | sure |
| 16 | saved:145 the notes Undo brings back after Restart are selected, outlined (MERGE into saved:128) | saved:128-143: the same forget, reload, two typed notes, Restart, Undo flow | Nothing if the selection read goes right after 128's Undo settle, before its reload. | 1.2 s | sure |
| 17 | saved:119 Restart empties the notes, and a reload after it shows none (REMOVE or MERGE into saved:187) | saved:128-136 (texts empty and saved null after Restart); saved:187 (a reload after Restart shows none, saved null) | A direct reload right after a Restart with the notes still saved on disk; 187 reads after an extra Undo that finds nothing. | 1.1 s | weak |
| 18 | edit-mode-end:70 the window losing focus ends it (MERGE into edit-mode-end:48) | edit-mode-end:48 ends with the same `blur` event and `settle(editModeOn, 0)` | The blur path from a mode with no earlier click (48's blur follows a click on a color input); `pickerCount() === 0` must be added to 48. | 1.3 s | weak |
| 19 | background:95 while a note is open, pressing Background turns that note's box on, keeps the box open (MERGE into background:144, pressing Background on an open note whose box is off) | background:144 runs the same flow on the same note | 95's `boxOpen` stays true after the press, and the saved `bg` after `finishNote`; copy them over. | under 0.1 s | weak |
| 20 | background:108 pressing Background again with that note open turns its box off (MERGE into background:131, pressing Background on a note whose box differs from the setting) | background:131: the same flow on a note whose box is on | 108's check that a note boxed then un-boxed has no `bg` key (only a never-boxed note is checked elsewhere, at :38). | under 0.1 s | weak |
| 21 | page:141 an on-board note stays over its cells after a layout without a window resize (MERGE into render:182) | render:182: the same `.game` width 800px and `app.resize()`, then `noteInCells` | The note staying over its cells after the width is restored, and that the cell width really changed; add the restored-width assertion to 182. Another owner's file. | 0.8 s | weak |
| 22 | sliders:101 a move while a note is open changes that note (REMOVE or trim) | open-note:79 (Size slider) and open-note:94 (Opacity slider): open note changes, stays open, next-note value follows | The sliders showing the note's own values (3 and 40) on reopen, the exact saved size 27 for width 9.5, and both sliders moved in one open note. No other test reads the first. | 0.06 s | weak |
| 23 | panel:202 a note made with another size picked is saved with its size and default opacity (MERGE into panel:194) | panel:194 makes that exact note; 202 only reads the saved items after it | The saved default opacity 100: the 3-line assertion must move to the end of 194, not be dropped. | 0 s (3 ms) | sure |
| 24 | t-key:98 Z X C V still select SudokuPad's tools (loop, or drop the loop) | order:87 presses Z X C V B N M with the script installed | Z X C V on a page with the T handler but no pen tool, and `getToolNames()`. Keep its `errors` assertion, the only page-error check in its describe. | 0.7 s | weak |
| 25 | snap:98 a fast drag to 2 px from a cell line passes it freely (MERGE into snap:115) | snap:115: the identical drag, then waits for the guide | The "no pull while fast" read depends on landing before the pull timer; merged, it can flake under load. Also loses 98's release of an unpulled drag (snap:131 keeps one). | 0.2 s | weak |

Counts by confidence: 6 sure (#3, 12, 13, 15, 16, 23), 10 medium (#1, 2, 4-11), 9 weak (#14, 17-22, 24, 25).

**Clause trim, no test lost:** saved:76 asserts `getReplay()` unchanged after a note is made; text:50-61 asserts the same
on the same note. Dropping the clause saves 0.2 s; the test must stay, since later tests use the note it makes.

## Checked and kept (the near misses)

The readers looked at each of these as a duplicate and found an assertion nothing else makes.

- attacks:203 (attack 24, Undo after a typed swap): polish:57 and note-undo:60 cover part; only it checks the redo of a swap, the sign on the
  board, right-click erase and the checklist-line Undo x12.
- attacks:145 (21e): a weaker first half than attacks:81, but its Restart/Undo half is unique.
- nudge:207 (bullets) against format:48, format:67 and unit:1112: only it checks bold inside a bullet, the hanging indent and the reload.
- old-keys:50 against old-keys:35: it adds a second start with the old keys still there.
- select:226 (Clear all with nothing selected): the only check that the button's `aria-label` returns to `Clear all` after a selected
  note is deleted.
- erase:318, :328, :336 (three ways to close the Clear dialog): different close paths, no other Text Anywhere file uses the overlay.
- erase:116 against the smoke test text-anywhere:~144 (a click makes a note and a right click erases it): erase:116 asserts more, so
  the smoke test is the redundant one, if either goes. Not proposed; it is the smoke test.
- saved:266 and :278 against unit:818-825: the live ones go through the real Clear all dialog, Restart and the Framework store.
- resize:103 against resize:176 (the box survives a reload): :103 is the only reload check of the open-note route.
- polish:41-75 against unit:1307-1375: the unit tests cover the mapping, the live ones the real typing, caret and Undo.
- sliders:71 repeats panel:194 and text:175 for size, and is the superset; if anyone trims, the candidates are those two, not 71.

## Structure, not duplicates

These remove no assertion and are for Chris's ruling, not counted above.

- button:26 (every path of the tool button icon is unfilled) has no twin: it is the only icon-fill check. It could move into the `text-anywhere` file, which opens the page
  the same way, saving one browser open (about 1 s). Run it first there, before another test changes the tool state.
- open-note has two `describe`s, each with its own browser open; the second could run on the first's page after the same reset (one open, about 1 s).
- panel runs :35, :55, :72, :83 and its error test at two viewports. :72 and :83 do not depend on the viewport (about 1 s each, run twice). Its third
  describe (digit key mid-gesture, panel:310, :327) could share the page of the colors-and-size describe.
- edit-mode runs both tests at two viewports with identical assertions; dropping one saves about 2 s but stops checking that layout. A coverage choice.
- erase:286 is cleanup between the middle-button tests; its assertion is erase:101's. It could be a plain step.
- controls-space:79, :93, :116 have one shape over different targets and could be one parametrized test.
- outline:47 (no Outline button on the panel) repeats sliders:37; text:241 overlaps outline:55 and unit:1049-1060 but alone reads the halo color and stroke 0.

## What to do next

A second ticket removes what Chris rules out. Start with the sure ones, which are 6 tests and about 3 s. Each moves something into
the test that stays (#3's `pickTextAnywhere` call, #12's redo key, #13's Alt step, #15's shadow read, #16's selection read, #23's saved-items
assertion), as does medium #1 (its invalid-paste loop and shadow read): the diff names each moved line. Afterwards run
`npm run test:live:files -- "live/text-anywhere/*.live.mjs"` once and compare the case count with the 530 here (minus what was
removed). Do not compare the time: the baseline ran on a loaded box (load 6-16) and the expected saving is under 10 s, which load moves more
than the removals do. Run it two or three times and quote the median if a time is wanted.
