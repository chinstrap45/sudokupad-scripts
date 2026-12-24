# Trial: can planted faults tell us which unit tests are redundant?

2026-12-24, for #2014. Adjustable Grid Labels, unit tests only. Branch `prototype/who-catches-what`, not pushed.

## Bottom line

- **The table alone cannot drive deletions. The kill rule fired.** Of 20 tests it called "never the only catcher" or "caught nothing", I would plainly keep 8 (40%). The limit was two or three in ten.
- **It works as a pointer.** It names likely survivors, shows clusters to fold into a table, and checks a finished cut. Add one realistic break, written by hand, per proposed deletion.
- **Honest percentage for the one file: 37%.** 1,221 lines become 766, measured on a draft that runs green. About 18% is tests deleted outright (217 lines). The rest is folding 388 lines into tables.
- **Run time:** 2 min 43 s for 843 faults, 4 processes. 100 faults take about 20 s.
- **For every script:** about 4 minutes at 100 faults each, or roughly 30 to 60 minutes for every fault (estimate). The reading is the real cost, not the machine.

## What was run

Tests (192): `test/adjustable-grid-labels.test.js` (144), its `-ink` file (3), and `lib/` tests for `grid-labels-marks`, `pen-marks`, `puzzle-index`, `settings-table`. Also two other test files that import the script: `cross-script-names` and `shared-color-set-and-store-errors`. **No `lib/` module is used by this script alone**; I took the four its own test file overlaps with most.

Left out: `test/build.test.js` and the type check. Build goes red on any source change, so it says nothing about a fault.

- **Faults:** `mutants.mjs` fits after blanking `import` and `export` words. Its three kinds gave only 228 of the 735 faults the tests reach in `src/`. I added wrong numbers, sums, text and CSS declarations.
- **Reach:** 1,441 possible faults, 823 in code the tests run. **`page.js` (732 lines, 587 faults) is never run by a unit test**, so I skipped it. A spot check of 20 unreached faults: none caught.
- **Checks:** clean run green first and last in all 4 copies; a known fault turned its known test red in each copy; each planted file was read back as different.
- **Counted apart:** 3 faults that looped until the memory cap stopped them. (The first run, without that cap, was killed for memory.)

The "100" column is 100 faults evenly spaced through the reached source. The full column is every reached fault.

| | 100 faults | All 735 in `src/` | Plus 88 in `lib/` |
|---|---|---|---|
| Caught / nobody / stopped | 88 / 11 / 1 | 630 / 102 / 3 | 715 / 105 / 3 |
| Of the script's 147 tests: caught nothing | 30 | 3 | 1 |
| Caught something, never the only catcher | 94 | 93 | 95 |
| Only catcher of at least one | 23 | 51 | 51 |

**100 faults is too few.** 28 of the 124 tests it flagged turn out to be the only catcher of something in the full run. Per-test numbers for all 192 tests: `node prototype/an.js tests` on that branch (each column is caught/only catcher).

Caught nothing in the full run: `selectionBands: nothing selected bands nothing`. With `src/` faults only, also `forgetPick: Reset removes...` and `forgetPick: an index entry left...`, which test `lib/puzzle-index.js`.

## The table against a careful reader

20 tests, evenly spaced through the 124 flagged at 100 faults. "Proven" means I planted a realistic wrong change by hand and this test alone went red.

| Test | Verdict | Why |
|---|---|---|
| `r1c1OfRange`: malformed range throws | **Keep** | Only guard on bad data from SudokuPad; sole catcher in the full run |
| `labelPlacements`: wider label | **Keep** | Proven: every label placed with the first label's ink |
| `bandRuns`: 4 sides, none | **Keep** | Proven: the guard line removed |
| `upgradeSaved`: unreadable value, earlier default | **Keep** | Proven; protects saved settings |
| `labelPlacements`: a side moves out as one line | **Keep** | Proven. I had read it as redundant; the break changed my mind |
| `cornerName`: nothing to name | **Keep** | Other side of a condition; sole catcher in the full run |
| `savedLabelledRange` | **Keep** | Boundaries of saved data; sole catcher in the full run |
| `cellsName` and `selectionBands`: no label yet | **Keep** | Proven: a missing label counted as a label |
| `bandRects`: outer border's half | Table row | Same steps as the other `bandRects` tests |
| Settings read back what was saved | Table row | One of 11 settings with the same steps |
| Malformed frame or color | Table row | Same |
| `upgradeSaved`: 2 sides, refused mark | Table row | Same steps as the 4-sides test; the draft leaves it alone |
| No `off` or `selectedCells` | Table row | One of five copies of one set-up |
| `cellsName`: one row, one column | Table row | One of seven tests with one call each |
| Saved Highlight on hover carries over | Redundant | Survivor: `Highlight selected rows and columns is kept under its own key`, red for a renamed key |
| `migrateSides`: all four on | Redundant | **Nothing in the product calls `migrateSides`**; only tests do. `upgradeSaved` does the work |
| `forgetPick`: Reset removes the row | Redundant | Survivors: `lib/puzzle-index.test.js` > `forgetIndexed`, and the `saveLabelledRange, loadLabelledRange...` test, red when `forgetPick` does nothing |
| `selectionBands`: one cell | Redundant | Survivor: `several cells band every row and every column` |
| `penSpot`: corner mark | Redundant | Survivors: `penSpot: an edge X` (red for swapped row and column), `lib/pen-marks.test.js` |
| `sideLabels`: no range | Redundant | Survivor: `every row and column of an outer ring`; 29 tests catch all it catches |

- **Agreement: 6 of 20 (30%)** if the table means "delete". **12 of 20 (60%)** if folding into a table counts too.
- With every fault planted, 4 of the 20 leave the list. Of the 16 left, 5 are plain keeps (31%): still over the limit.
- A stricter rule, "one other test catches everything this one catches", lists 39 tests. At least 9 of those (23%) alone caught a hand-written break. That is a floor: I did not try to break the rest.
- Greedy deletion by the full table removes 79 of 147 tests and loses none of the 715 catches. It then misses 15 of the 19 hand-written breaks a test had caught. I aimed those breaks at suspect tests, so 15 of 19 is a warning, not a rate.

**Why it misleads.** Planted faults are one-character slips. Loud ones turn 20 tests red at once. The tests worth keeping guard ideas: ink measured per label, rows and columns decided apart, a refused copy. No one-character slip looks like that.

## Faults nobody caught

The 100-fault run left 11, sorted by reading; I ran no browser test.

| Fault | Sort |
|---|---|
| `look.js:49` default page color `''` | Changes nothing: neither value reads as a color |
| `ink.js:13` `'canvas'` | Browser only |
| `labels.js:67` 30/19 band ratio | Browser only |
| `look.js:93` the word "Light" | Browser only |
| `look.js:130`, `:132` icon cell and digit places | Browser only (a picture) |
| `look.js:137` menu arrow's title | Browser only |
| `look.js:151` gap, `:157` padding | Browser only |
| `names.js:2` the script's name | Browser only |
| `names.js:13` `'cell-candidates'` missing from the skipped layers | **Real gap:** a solver's own marks would push the labels outward |

Two more real gaps from the full run and the breaks:
- `labels.js:129`: no `fitDecision` test has labels grow on one side while another side stays put.
- `lib/puzzle-index.js`: a stale index entry is guarded only by this script's `forgetPick` test. It belongs in `lib/puzzle-index.test.js`.

## The whole file, judged

| | Tests | Lines |
|---|---|---|
| Now | 144 | 1,221 |
| Kept as they are | 61 | about 600, with shared helpers |
| Deleted, a named survivor or dead code | 32 | -217 |
| Folded into tables or shorter tests | 51 | -388, replaced by about 165 |
| **Draft** | **126** | **766 (-37%)** |

Characters fall 36% too, so this is not longer lines.

Largest savings: 12 settings tests become one table of 11 rows; 11 `cellsName` and `sideLabels` tests become two tables; five copies of the missing-SudokuPad-call set-up become six rows; pick storage tests go where `lib/puzzle-index.test.js` covers them; the `migrateSides` tests go with the unused function.

**Checked by re-running everything on the draft.** Of 715 faults caught before, 21 are now missed. All are deliberate: 17 in the button icon's drawing, 4 in dialog wording. Of the hand-written breaks, one is newly missed (the stale index entry, about 5 lines to add to `lib/`), and one that nobody caught before is now caught.

The icon test is a judgement call. Keeping it whole costs about 15 lines and makes the cut 36%.

## Recommendation

1. Do not generate a deletion list from the table.
2. Per file: read by the rubric, draft the cut, write one realistic break per deletion, then run the full fault set before and after and explain every lost catch. That last step is where the script earns its place.
3. Do not carry 37% to other files. This one is mostly pure functions with many small tests, which suits tables.

## Not verified

- One script, one reader. I wrote the breaks and the draft, and wrote the draft after seeing the breaks.
- Whether live tests catch the "browser only" faults. The dialog wording for corner name and letters is asserted in `live/`; the rest I did not check.
- The cost for other scripts scales this run by lines of test code; slower test files would take longer.
- The draft was not reviewed, type-checked or run through the full `npm test`. StandardJS passes on it.
- Agreement used "plainly keep" as I judged it. Moving two borderline keeps to table rows gives 30%, right at the limit.

Data and draft: `prototype/` on the local branch `prototype/who-catches-what`.
