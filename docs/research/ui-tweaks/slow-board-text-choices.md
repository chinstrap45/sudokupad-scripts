# Which Board text choices slow a very large puzzle (#1652, 2026-12-13)

UI Tweaks marks the Board text choices that can slow a big puzzle with a `*` and a note, "* can slow a very large puzzle." The list is
`SLOW_CHOICES` in `ui-tweaks.user.js`; `test/ui-tweaks.test.js` fails when it and the table below disagree. A choice is listed when it adds more than 100 ms to
an entry's redraw (Chris, 2026-12-13), and a Halo size when it does at either strength.

## How it was taken

`ui-tweaks-marks-timing.mjs` (run from the repo root: `node docs/research/ui-tweaks/ui-tweaks-marks-timing.mjs 7`) loads Sudokuvania 2: Lineage of
Logic (https://sudokupad.app/sudokuvania/lineage-of-logic, 557 text elements on the board, 18 givens) once from sudokupad.app, through the harness, at device
scale 2, with UI Tweaks injected. It picks the empty cell nearest the middle of the viewport (r23c46). For each choice it saves every choice off through the
dialog, then times 7 entries: a `5` pressed on the selected cell until a screenshot of the board's part of the viewport returns, which waits for a rastered
frame, then a Backspace and another screenshot to clear it. It checks that each entry reached the cell and was cleared. It then saves the choice alone and
times 7 entries the same way. The added time is the choice's median less the median of the entries with every choice off just before it, in whole ms. The
entries with every choice off took 175 to 197 ms (median 183 ms), most of it the screenshot itself.

The numbers are noisy: the same Halo size reads 65 ms at one strength and 210 ms at the other, with no order by size or strength, and the mark sizes read from
-14 to 16 ms. They were taken once (Chris, 2026-12-13), so the list rests on this one run. Headless Chromium rasters in software, so this is an upper bound on
what a GPU costs: the halo is an SVG filter, which a GPU does far faster. The Halo size 8 px at 100% cost with a GPU is a live check after merge, in Chris's own
Chrome.

An earlier version of this note timed a Save (from pressing Save until a 4 x 4 corner was painted), not an entry; it read 100 to 116 ms for every halo row. A
first run of the entry timing that took its screenshot of the entered cell alone, without checking that the digit reached it, read -1 to 1 ms for every choice
and was set aside.

## Added time

| Choice | Added ms |
| --- | --- |
| Halo size 2 px at 70% | 210 |
| Halo size 2 px at 100% | 65 |
| Halo size 4 px at 70% | 200 |
| Halo size 4 px at 100% | 87 |
| Halo size 6 px at 70% | 86 |
| Halo size 6 px at 100% | 272 |
| Halo size 8 px at 70% | 67 |
| Halo size 8 px at 100% | 102 |
| Center mark size 110% | -8 |
| Center mark size 120% | -1 |
| Center mark size 130% | -13 |
| Corner mark size 110% | -14 |
| Corner mark size 120% | 16 |
| Corner mark size 130% | -14 |

## What it means

Every Halo size adds more than 100 ms at one strength or the other (2 px 210 ms, 4 px 200 ms, 6 px 272 ms, 8 px 102 ms), so every Halo size from 2 to 8 px is
starred; 8 px is listed by 2 ms. The filter sits on each text group, so an entry redraws its group's halo. The Center and Corner mark sizes add nothing that
rises above the noise and are not listed.

## Starred choices

Halo size: 2, 4, 6, 8. Center mark size: none. Corner mark size: none.
