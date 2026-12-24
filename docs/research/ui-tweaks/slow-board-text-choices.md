# Which Board text choices slow a very large puzzle (#1652, 2026-12-13)

UI Tweaks can mark a Board text option that slows a big puzzle with a `*` on its label and a note, "* can slow a very large puzzle." The list is
`SLOW_OPTIONS` in `src/ui-tweaks/options.js`; `test/ui-tweaks.test.js` fails when it and the table below disagree. An option is listed when any of its choices adds
more than 100 ms to an entry's redraw (Chris, 2026-12-13), a Halo size at either strength. No option is listed now.

The Halo size rows were taken again on 2026-12-15 for the stroke halo (#1677), which draws the copies with a stroke and the strength as the group's opacity
in place of the blur filter, by the same script against SudokuPad 0.620.0 and UI Tweaks 0.1.116, on a box whose 1-minute load average was about 3 of 32 cores;
the entries with every choice off took 168 to 314 ms (the baseline's median 168 ms). The Digit size, Center mark size and Corner mark size rows are from the
same run. The 2026-12-14 one-layer filter halo read from -133 to 135 ms (#1671, #1668).

## How it was taken

`ui-tweaks-marks-timing.mjs` (run from the repo root: `node docs/research/ui-tweaks/ui-tweaks-marks-timing.mjs 7`) loads Sudokuvania 2: Lineage of
Logic (https://sudokupad.app/sudokuvania/lineage-of-logic, 557 text elements on the board, 18 givens) once from sudokupad.app, through the harness, at device
scale 2, with UI Tweaks injected. It picks the empty cell nearest the middle of the viewport (r23c46). For each choice it saves every choice off through the
dialog, then times 7 entries: a `5` pressed on the selected cell until a screenshot of the board's part of the viewport returns, which waits for a rastered
frame, then a Backspace and another screenshot to clear it. It checks that each entry reached the cell and was cleared. It then saves the choice alone and
times 7 entries the same way. The added time is the choice's median less the median of the entries with every choice off just before it, in whole ms. The
entries with every choice off took 175 to 197 ms (median 183 ms) in the 2026-12-13 run, and 168 to 314 ms (median 168 ms) in the 2026-12-15 one, most of it the screenshot itself.

The numbers are noisy: in the 2026-12-14 run the Halo rows read from -133 to 135 ms, with no order by size below 10 px, and in the 2026-12-13 run the mark sizes read
from -14 to 16 ms. Each was taken once (Chris, 2026-12-13), so the list rests on one run. Headless Chromium rasters in software, so this is an upper bound on
what a GPU costs. The Halo size cost with a GPU is a live check after merge, in Chris's own Chrome.

An earlier version of this note timed a Save (from pressing Save until a 4 x 4 corner was painted), not an entry; it read 100 to 116 ms for every halo row. A
first run of the entry timing that took its screenshot of the entered cell alone, without checking that the digit reached it, read -1 to 1 ms for every choice
and was set aside.

## Added time

The size rows became sliders on 2026-12-15 (#1730). The table keeps the choices timed when they were pulldown steps; each is still a step of its slider, and the steps between them (Halo size 1, 3, 5, 7 and 9 px, Digit size by 1%, the mark sizes past 130%) are not timed.

| Choice | Added ms |
| --- | --- |
| Halo size 2 px at 70% | 42 |
| Halo size 2 px at 100% | 49 |
| Halo size 4 px at 70% | 43 |
| Halo size 4 px at 100% | 48 |
| Halo size 6 px at 70% | 15 |
| Halo size 6 px at 100% | 48 |
| Halo size 8 px at 70% | 34 |
| Halo size 8 px at 100% | 51 |
| Halo size 10 px at 70% | 65 |
| Halo size 10 px at 100% | 58 |
| Digit size 105% | -1 |
| Digit size 110% | 16 |
| Digit size 115% | 15 |
| Digit size 120% | 0 |
| Center mark size 110% | 14 |
| Center mark size 120% | 1 |
| Center mark size 130% | -12 |
| Corner mark size 110% | -13 |
| Corner mark size 120% | 0 |
| Corner mark size 130% | -2 |

The Halo size rows are the second run of 2026-12-15 (below), except 4 px at 100%, which is from the run of 4 px alone: in a whole run the fourth row reads slow.

## What it means

No choice adds more than 100 ms, so none is starred. The stroke halo adds 15 to 65 ms at every size and strength in headless software raster, against the
filter's up to 135 ms there. An entry redraws the copies of the group it changed. Digit size and the Center and Corner mark sizes add at most 16 ms.

The first run of the stroke halo read 111 ms for 4 px at 100%, which starred Halo size until the second run (#1697).

### A second run of the halo rows (2026-12-15)

The same script, 7 rounds, only the Halo size rows (`node docs/research/ui-tweaks/ui-tweaks-marks-timing.mjs 7 "Halo size"`), in ms added:
2 px at 70% 42, 2 px at 100% 49, 4 px at 70% 43, 4 px at 100% 191, 6 px at 70% 15, 6 px at 100% 48, 8 px at 70% 34, 8 px at 100% 51, 10 px at 70% 65,
10 px at 100% 58. The fourth row was slow again, and so was its baseline (264 ms against 168 to 233 ms for the others). Taken alone
(`... 7 "Halo size 4 px"`), 4 px at 70% adds 48 ms and 4 px at 100% adds 48 ms against a 183 ms baseline: the slow row is the fourth row of a run, not
the 4 px choice. The stroke halo adds 15 to 65 ms at every size and strength, under the 100 ms line.

## Starred options

None. `SLOW_OPTIONS` is empty, and the dialog shows no star and no note.

## In Chris's own Chrome (#1672, 2026-12-15)

A second timing, after #1671 put the whole halo in one layer, in Chris's Windows Chrome 158.0.8127.109 (the stream Chrome's build) with GPU raster and
compositing on (RTX 4070 Ti SUPER), on a copy of the stream profile: every script he has installed through Tampermonkey, UI Tweaks 0.1.115, SudokuPad's
Large digits, Compact marks and Outlines on digits on, device scale 1.25, a 2048 x 1064 viewport. The board is Sudokuvania 2 mid-solve: center marks 1-4 in
300 cells and corner marks 5-6 in 150 more, 1157 texts in all. The machine's 1-minute load average was under 2 of 32 cores.

A scratch Node script drove the Chrome over CDP (not the harness, which runs only Linux Chromium). Each round reloads the page once per row, in turn, for 5
rounds. Each row's number is the median of its 5 rounds:

- **Load**: from the document's start until the givens are drawn and two frames have run.
- **Entry**: the median of 5 entries of a `5` into the empty cell nearest the middle, each from the key press until a screenshot of the board returns, as above.
- **Paint**: the median of 3 paintings of color 3 over the 80 cells around that cell, timed the same way.
- **Redraw**: the window shrunk from 1700 x 1100 to 1500 x 1000 until a screenshot returns, a full relayout and redraw of the board (the nearest stand-in
  for a zoom).

"No scripts" is the same profile started with `--disable-extensions`.

| Row | Entry ms | Paint ms | Redraw ms | Load s |
| --- | --- | --- | --- | --- |
| No scripts | 86 | 88 | 105 | 39.0 |
| All scripts, Board text all off | 104 | 183 | 182 | 40.6 |
| Digit size 120% | 104 | 107 | 181 | 40.8 |
| Center mark size 130% | 111 | 126 | 193 | 40.6 |
| Corner mark size 130% | 105 | 140 | 183 | 40.7 |
| Halo size 2 px at 100% | 149 | 139 | 411 | 43.6 |
| Halo size 6 px at 70% | 147 | 132 | 366 | 43.5 |
| Halo size 6 px at 100% | 150 | 131 | 404 | 43.2 |
| Halo size 10 px at 100% | 143 | 134 | 427 | 43.5 |
| Chris's saved (Halo 8 px at 70%, Digit 120%, Center 120%, Corner 110%) | 149 | 147 | 433 | 43.3 |
| All at most (Halo 10 px at 100%, Digit 120%, Center 130%, Corner 130%) | 145 | 137 | 428 | 43.5 |

What it shows:

- **The blur halo** (0.1.115, the filter this run replaced) added about 45 ms to an entry, about 220 ms to a full redraw and about 3 s to a load, whatever its size or
  strength: one filter over one layer cost the same at 2 px as at 10 px. Under the 100 ms entry rule above it would not be starred in this Chrome; its full redraw is over 100 ms.
- **Digit size and the mark sizes** add nothing past the noise, alone or together with the halo (All at most is no slower than the halo alone).
- **Painting** varies more between rounds than between rows (Board text all off ranged 111 to 208 ms): no row is slower than another past that.
- **Everything else installed** (the other scripts and UI Tweaks' other options) adds about 18 ms to an entry, 77 ms to a redraw and 1.6 s to a load over
  no scripts. This run does not split that between the scripts.
- **The 39 s load is wrong** (found 2026-12-23): it is the trace script's own time limit. The board draws in one to two seconds
  (`docs/research/large-puzzle-speed.md`).

### Zoom and pan (#1672)

The same profile copy and Chrome, started headless (`--headless=new`, 2048 x 1064 at 125%, GPU compositing and raster confirmed on the same GPU), with
SudokuPad's Test Large Puzzle UI on and UI Tweaks' wheel mode off, so the wheel zooms. 5 rounds per row, each after a fresh load of the mid-solve board:

- **Notch**: the median of 8 single wheel notches over the board's middle (4 in, then 4 out), each until a screenshot of the board returns.
- **Burst**: 6 notches sent at once until the board has settled and a screenshot returns.
- **Pan**: the median of 6 right-drag moves of 40 px while zoomed in, each until a screenshot returns.

The row for Chris's saved settings is left out: an earlier stopped run had left the profile copy at Board text all off, so it measured that row twice.
A drain build ran on the same machine from the second round on (load average about 2.4).

| Row | Notch ms | Burst ms | Pan ms | Load s |
| --- | --- | --- | --- | --- |
| No scripts | 141 | 246 | 155 | 39.0 |
| All scripts, Board text all off | 153 | 320 | 182 | 41.9 |
| Halo size 2 px at 100% | 186 | 467 | 248 | 44.7 |
| Halo size 10 px at 100% | 168 | 474 | 238 | 44.9 |
| All at most (Halo 10 px at 100%, Digit 120%, Center 130%, Corner 130%) | 227 | 534 | 374 | 44.8 |

What it shows:

- **The blur halo** adds about 25 ms to a wheel notch, about 150 ms to a burst of six and about 60 ms to a pan step on this board. That is visible as a
  slower zoom on a big puzzle, not a stall. #1677 replaces the blur with a stroke; these numbers are the blur's.
- **All at most** is slower again on a pan (374 ms against 238 ms) and its notch rounds ranged 200 to 323 ms: the larger digits and marks make the halo
  layer bigger. Its first round was its slowest.
- **The other scripts** add about 12 ms to a notch, 75 ms to a burst and 25 ms to a pan step over no scripts.
