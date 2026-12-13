# Which Board text choices slow a very large puzzle (#1652, 2026-12-13)

UI Tweaks marks the Board text choices that can slow a big puzzle with a `*` and a note, "* can slow a very large puzzle." The list is
`SLOW_CHOICES` in `ui-tweaks.user.js`; `test/ui-tweaks.test.js` fails when it and the table below disagree. A choice is listed when it adds more than 100 ms.

## How it was taken

`ui-tweaks-marks-timing.mjs` (run from the repo root: `node docs/research/ui-tweaks/ui-tweaks-marks-timing.mjs 7`) loads Sudokuvania 2: Lineage of
Logic (https://sudokupad.app/sudokuvania/lineage-of-logic, 557 text elements on the board, 18 givens) once from sudokupad.app, through the harness, at device
scale 2, with UI Tweaks injected. For each choice it opens the dialog, sets the choice, presses Save inside the page and waits for a screenshot of a 4 x 4 corner
to return, since that waits for a rastered frame: the time from the press to the paint. Each choice is taken after a Save of every choice off, 7 times, and the
median is used. The baseline is the same press with every choice off (median 30 ms); the added time is the choice's median less it, in whole ms.

Headless Chromium rasters in software, so this is an upper bound on what a GPU costs: the halo is an SVG filter, which a GPU does far faster. The numbers carry a
few ms of noise (a second run gave 100 to 116 ms for the halo rows). The Halo size 8 px at 100% cost with a GPU is a live check after merge, in Chris's own Chrome.

## Added time

| Choice | Added ms |
| --- | --- |
| Halo size 2 px at 70% | 115 |
| Halo size 2 px at 100% | 115 |
| Halo size 4 px at 70% | 114 |
| Halo size 4 px at 100% | 115 |
| Halo size 6 px at 70% | 115 |
| Halo size 6 px at 100% | 115 |
| Halo size 8 px at 70% | 100 |
| Halo size 8 px at 100% | 116 |
| Center mark size 110% | 0 |
| Center mark size 120% | 3 |
| Center mark size 130% | 0 |
| Corner mark size 110% | 0 |
| Corner mark size 120% | 4 |
| Corner mark size 130% | 2 |

## What it means

The halo costs about the same at every size and strength: the filter is applied to every text group once, and the size changes only its blur radius. Any size
over 100 ms at either strength is listed, so every Halo size from 2 to 8 px is starred, 8 px at 70% reading 100 only by rounding. The Center and Corner mark sizes
add no measurable time and are not listed.

## Starred choices

Halo size: 2, 4, 6, 8. Center mark size: none. Corner mark size: none.
