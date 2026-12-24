# Trial: a page helper and tables of cases in two live files (2026-12-24)

**Bottom line.** The repetitive file shrank 35% and the fairly chosen one 18%. No planted fault that the old files caught got past the new ones. Do not multiply 35% out: 105 of the 165 live files have one page-opening call, so the helper has little to remove there. Plan on about 10% for an ordinary file (my judgement, range 5-18%) and almost no time saved.

Branch `prototype/use-page`, commit 0dac92e4, on `e57c51a9` (`origin/dev` has moved since). Not pushed. Lint passes; `npm test` was not run.

## Before and after

| | A: adjustable-grid-labels-band | B: pen-tool-extras-attack-gestures |
|---|---|---|
| Lines | 367 -> 240 (-35%) | 269 -> 221 (-18%) |
| Bytes | 22,349 -> 13,217 (-41%) | 13,642 -> 11,134 (-18%) |
| Tests | 19 -> 12 | 16 -> 15 |
| Page opens (reloads) | 19 (2) -> 12 (2) | 1 (0) -> 1 (0) |
| Chromium seconds, each run | 20.4, 21.9 -> 16.4, 15.9, 15.4 | 20.0, 19.7 -> 20.3, 20.6 |
| Firefox seconds, each run | 31.5 -> 26.5, 22.3 | 24.3 -> 23.5 |

The helper, `live/pages.mjs`, is 34 lines (1,340 bytes) once for all files, not counted above. The draft's 19 lines could not keep one page for a whole file. `live/slider.mjs` also changed by 6 bytes (`errors` is optional). Everything was green in both browsers, old and new.

**How B was chosen.** 31 Text Anywhere and Pen Tool Extras live files have 200-400 lines. B is the median, the 16th by line count, taken before it was opened. It is one file, so it is a sample of one.

**Where B's 48 lines went.** About 10 are page set-up and error checks (the helper). The rest is two tables (five interrupted drags, three interrupted erases), shared small functions, and a "why" text the test name already gives.

## Checks

### A
| Original check | Now |
|---|---|
| Three injection modes: box is the page color, hole first and outside the label group, no white, no error | Same test, per mode |
| Three modes on the ring puzzle: 11x11 hole, no white | Same page as the row above, after it |
| Outer edge pixels | Kept, still names edge, place and color |
| 2 sides: no white, 18 numbers | Table row; the 18 is now asserted (it was only waited for) |
| Art past top, left and right: hole, no white | Table row |
| 2 sides, art past left and bottom: hole, held by the viewBox | Table row |
| Hole shrinks back when art goes | In every table row |
| Second dark color | Kept |
| Light frame: colors, saved key, highlight, reload, Dark again, band default | Kept |
| Dialog: Frame row, two swatch colors, Cancel closes | In the Light frame test |
| Four sides join, no frame | Kept |
| 2 sides: join, stop at the grid, only two bands | One test with the next two |
| 2 sides: runs to the edges, viewBox steady | As above |
| 2 sides with art: runs to the edges | As above |
| Default look: viewBox | Kept |

Dropped: (1) the shrink-back case's own art size (40 units past all sides), since two other art sizes now check the shrink-back; (2) loading the ring puzzle before the labels are known to be drawn, since it now loads after the first checks.

### B
Every check is kept. The separate "page shows no error" test and the error asserts inside tests became the helper's check after every test. An error is therefore reported at the end of its test, not at the step.

Added in both: more tests check for page errors; A's hole rows all check the viewBox and white; B's rows all check the current tool, and Escape in an erase also checks the browser menu.

Cost of merging: a merged test stops at its first failure. With A7, two old red tests on the 2-side bands are one red test now.

## Planted faults

27 faults, one at a time, each built and run against old and new. The scripts were restored byte for byte.

| | Planted | Caught by old and new | Caught by neither | Caught by old only |
|---|---|---|---|---|
| A, picked from the source | 10 | 10 | 0 | 0 |
| A, added later (page error, renamed saved key) | 2 | 2 | 0 | 0 |
| B, picked before B was opened | 9 | 3 | 6 | 0 |
| B, added after reading B | 6 | 6 | 0 | 0 |

A's tests were in my brief, so I had seen them before picking A's faults. B's first nine are the only blind ones.

Red tests, old / new, not counting group lines:

| Fault | Old | New |
|---|---|---|
| A1 opposite sides do not share the reach | 3 art tests | 2 art rows |
| A2 hole drawn over the puzzle | 7 tests, by 10 s timeouts (90 s run) | 3 mode tests, under 1 s each (14 s run) |
| A3 old frame read as art | shrink-back | 2 art rows |
| A4 no runs past the grid | 2 run tests | the 2-side bands test |
| A5 left band misses the corner | both join tests | both join tests |
| A6 light sliver on the box edge | edge pixels | edge pixels |
| A7 board never refitted | left-bottom art, 2 run tests, edge pixels | left-bottom art row, 2-side bands, edge pixels in 3 of 6 runs |
| A8 light numbers on a Light frame | Light frame | Light frame |
| A9 wrong swatch color | dialog | Light frame |
| A10 light bands on the dark frame | second color, Light frame | the same two |
| A11 page error on every draw | 12 of 19 | 12 of 12 |
| A12 frame saved under another key | Light frame | Light frame |
| B1 Escape does not cancel an erase | 8a | 8a |
| B4 blur does not cancel an erase | 8c | 8c |
| B8 tool key does not cancel an erase | 9 | 9 |
| B10 short press opens the pickers | both hold tests, and the no-error test | both hold tests |
| B11 hold opens pickers over another tool | second hold test, and the no-error test | second hold test |
| B12 slider keeps the focus | both slider tests | both slider tests |
| B13 page error on every press | all 16 | all 15 |
| B14 erase erases nothing | 8b | 8b |
| B15 menu never refused | 8c, 8b, 9 | 8a, 8c, 9 |
| B2, B3, B5, B6, B7, B9 | none | none |

**A7, one weaker spot.** The old edge-pixel test went red in 6 of 6 runs, the new one in 3 of 6. The checks read the same pixels; I did not find the cause, and timing is a guess. Two other new tests caught A7 in all 6 runs.

## The six faults neither version caught

All six change what a player sees. None is a bad plant. They are outside what file B is about (gestures cut short).

| Fault | What the player sees | Unit tests | Live file |
|---|---|---|---|
| B2 | Erasing a line also takes touching lines of other pens | 3 red, "connectedLine stops at a segment of another pen..." | pen-tool-extras-erase: "a right click erases the whole line with its branch, leaves a crossing from another pen..." on pages 1-3 |
| B3 | A fast right-drag jumps over lines | 4 red, "crossTo samples a long jump..." | none of the 23 others |
| B5 | On Windows, the browser menu opens when an erase drag ends off the grid | none | **none** |
| B6 | A drag over another line type removes nothing first | 2 red, "lineReplaceActs takes off the segments..." | pen-tool-extras-line-replace, 5 red |
| B7 | A digit key jumps back to pen page 1 | none | pen-tool-extras-pages: "a digit key 1 to 9 picks that pen on the page showing..." |
| B9 | In an arrow drag that runs both ways, one way is lost | 2 red, "splitLineActs splits one value..." | pen-tool-extras-arrow-lines, 9 red |

**Count: 5 caught elsewhere, 1 caught by nothing (B5), 0 changed nothing.**

"Unit tests" are `test/pen-tool-extras*.test.js`. B2, B6, B7 and B9 are shown by the tests that go red. B3 is read from the code and its unit tests. For B5 I sent the events by hand: the off-grid menu was refused without the fault and not refused with it. Real Windows was not used. Linux raises the menu on the press, so the tests here never reach the release path. No test was added.

## How the faults were chosen, and a better way

I read the source modules that B's title pointed at and broke one line for each behavior that looked important. That spreads over the script, not over the file: 6 of 9 fell outside B's subject, so they said little about the rewrite. The six picked after reading B did test it, but knowing the tests biases them.

Better, in this order:
1. One fault per promise in the file's own test titles. This tests the rewrite.
2. One per promise in the script's docs page for that feature. This finds gaps. B5 is one: `docs/pen-tool-extras.md` says a cancelled erase still refuses the menu on the release.
3. One per past bug, by undoing its fix. For this feature: #1228 (blur or a tool key left the erase running, near B4 and B8) and #1249 (a press that only closes a layer reached the erase; not planted here).
4. Have someone who has not read the tests write the list, and run every fault against the script's unit tests and all its live files, not one file.

## What this means for the other live files

- Set-up and error-check lines a helper could replace: about 1,361 of 38,601, or 3.5%; the median file 3.8% (counted by pattern, before the lines the helper needs).
- Page-opening calls per file, by pattern: one in 105 files, two or three in 34, four or more in 18, none matched in 8. File A has the most, 15.
- At about 10% the live suite would lose roughly 3,900 lines. That agrees with the research note's 3,000-5,000, but rests on one fair file. A second and third median file would firm it up.
- Time falls only where page opens fall: file A lost 7 opens and about 5 s; B lost nothing.

**Gain:** files with four or more opens, and near-copies that differ in one action or value.
**Little or no gain:** files that already share one page; files already written as loops; long tests that follow one path; short files; files whose lines are mostly page readers or assertions.

## Not verified

- The 10% figure, and whether B is typical beyond its length.
- Why A7's edge check is less steady in the new file.
- B5 on real Windows.
- `npm test` on the branch, and anything against today's `origin/dev`.
- `usePage` with two pages opened in one test: it would track only the last. Neither file does that.
