# The large puzzle timing

How fast SudokuPad is on a very large, well filled puzzle, with four sets of scripts: none, only Large Puzzle Tools, all but it, and all. A 9x9 or a headless run
does not answer that: how the browser draws is most of the cost, and it differs.

**Run it** before a promotion that touches a script's drawing or Large Puzzle Tools, and before any claim about how fast a large puzzle is.

## Before you start

- **Chris's word that the screen is free**, for this run, and no other session using the desktop. The run takes over the main screen and the mouse until it ends. Say how long it takes when you ask.
- **A quiet machine**: no hunt, live suite or build in WSL or Windows until it ends. Note anything that ran anyway, with its times.
- **The checkout under test, built** (`npm run build`): the run reads its root `*.user.js` files.

**How long**: nearly finished, one round of a set took this long on the made-up board (2026-12-26): no scripts and all but Large Puzzle Tools about 7 to 8 minutes each, most of it opening; Large Puzzle Tools alone half a minute; all, a minute and a half.
So `--stage nearly-finished` is about 35 minutes, and 17 with `--skip all-but-large-puzzle-tools`. The half solved board was not timed there. A set still going after 45 minutes is given up and listed as failed.

## Run

From the checkout, in WSL, in the background under `job-run`, with a time limit past its default hour:

```
job-run --name large-puzzle-timing --timeout 9000 -- node live/large-puzzle-timing/run.mjs --screen-is-free
```

- `node live/large-puzzle-timing/run.mjs` alone prints the flags: rounds, stage, sets to leave out.
- The board is made up (5,103 cells, the same every time) and is answered inside the browser, so nothing is uploaded. `--url <link>` times a real puzzle instead: name that puzzle by its size only, and commit neither its link nor
  its progress. It needs a solution in the link to be nearly finished.
- `--headless` tries the script out without the screen. Its times are no record.
- To stop it, Ctrl-C, or `kill` the pid that `job-run --status large-puzzle-timing` prints: it closes its own Chrome and removes its folder. If it was killed outright, Chrome still closes and a `large-puzzle-timing-*` folder stays in Windows' temp folder: remove it.

It is done when it prints a table for each stage and exits 0. Exit 1 means a set failed or was left out by a stop: the lists under the tables say which. A step that changed no cell fails its set, and a feature a script turned off is listed as a page error.

## Read the table

- A cell is each round's median, in the order of the rounds: `138 / 114`.
- **Compare sets inside one run only**, never with another day, machine, board or a headless run. Before and after a change are two checkouts timed back to back.
- Two rounds that disagree by about as much as the sets differ say nothing: run again.
- A wait includes about two frames, so a few milliseconds is the floor and not a cost.
- A median hides one slow action; so the slowest notch of zooming in has its own line.

## Record it

1. Add a dated section to `docs/research/large-puzzle-speed.md`: the tables, the commit of the scripts, and what failed, was left out or ran beside it. The rows are kept at the path the run prints.
2. When Large Puzzle Tools' own figures changed, update the table on `site/large-puzzle-tools.html` and its line in `docs/large-puzzle-tools.md` (§ Speed fixes) from that section, all rows and the date.
