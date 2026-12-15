# Which Board text choices slow a very large puzzle (#1652, 2026-12-13)

UI Tweaks marks the Board text options that can slow a big puzzle with a `*` on the label and a note, "* can slow a very large puzzle." The list is
`SLOW_OPTIONS` in `ui-tweaks.user.js`; `test/ui-tweaks.test.js` fails when it and the table below disagree. An option is listed when any of its choices adds
more than 100 ms to an entry's redraw (Chris, 2026-12-13), a Halo size at either strength.

The Halo size rows were taken again on 2026-12-14 for the one-layer halo (#1671), by the same script against SudokuPad 0.620.0, on a box whose 1-minute
load average was about 11 of 32 cores; their entries with every choice off took 219 to 384 ms. The Digit size rows were added that day too (#1668), and the
mark size rows are the 2026-12-13 run.

## How it was taken

`ui-tweaks-marks-timing.mjs` (run from the repo root: `node docs/research/ui-tweaks/ui-tweaks-marks-timing.mjs 7`) loads Sudokuvania 2: Lineage of
Logic (https://sudokupad.app/sudokuvania/lineage-of-logic, 557 text elements on the board, 18 givens) once from sudokupad.app, through the harness, at device
scale 2, with UI Tweaks injected. It picks the empty cell nearest the middle of the viewport (r23c46). For each choice it saves every choice off through the
dialog, then times 7 entries: a `5` pressed on the selected cell until a screenshot of the board's part of the viewport returns, which waits for a rastered
frame, then a Backspace and another screenshot to clear it. It checks that each entry reached the cell and was cleared. It then saves the choice alone and
times 7 entries the same way. The added time is the choice's median less the median of the entries with every choice off just before it, in whole ms. The
entries with every choice off took 175 to 197 ms (median 183 ms), most of it the screenshot itself.

The numbers are noisy: in the 2026-12-14 run the Halo rows read from -133 to 135 ms, with no order by size below 10 px, and in the 2026-12-13 run the mark sizes read
from -14 to 16 ms. Each was taken once (Chris, 2026-12-13), so the list rests on one run. Headless Chromium rasters in software, so this is an upper bound on
what a GPU costs: the halo is an SVG filter, which a GPU does far faster. The Halo size cost with a GPU is a live check after merge, in Chris's own Chrome.

An earlier version of this note timed a Save (from pressing Save until a 4 x 4 corner was painted), not an entry; it read 100 to 116 ms for every halo row. A
first run of the entry timing that took its screenshot of the entered cell alone, without checking that the digit reached it, read -1 to 1 ms for every choice
and was set aside.

## Added time

| Choice | Added ms |
| --- | --- |
| Halo size 2 px at 70% | 75 |
| Halo size 2 px at 100% | 41 |
| Halo size 4 px at 70% | 14 |
| Halo size 4 px at 100% | -29 |
| Halo size 6 px at 70% | -133 |
| Halo size 6 px at 100% | 17 |
| Halo size 8 px at 70% | 32 |
| Halo size 8 px at 100% | -46 |
| Halo size 10 px at 70% | 99 |
| Halo size 10 px at 100% | 135 |
| Digit size 105% | 3 |
| Digit size 110% | 19 |
| Digit size 115% | 12 |
| Digit size 120% | 27 |
| Center mark size 110% | -8 |
| Center mark size 120% | -1 |
| Center mark size 130% | -13 |
| Corner mark size 110% | -14 |
| Corner mark size 120% | 16 |
| Corner mark size 130% | -14 |

## What it means

Halo size 10 px at 100% adds 135 ms, so Halo size is starred. One filter covers the whole halo layer, and an entry redraws the copies of the group it
changed. Digit size and the Center and Corner mark sizes add at most 27 ms and are not listed.

## Starred options

Halo size.
