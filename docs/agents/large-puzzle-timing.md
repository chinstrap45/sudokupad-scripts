# The large puzzle timing

How fast SudokuPad is on a very large, well filled puzzle, and whether the page freezes by itself, with four sets of scripts: none, only Large Puzzle Tools, all but it, and all. A 9x9 or a headless run
does not answer that: how the browser draws is most of the cost, and it differs.

**Run it** before a promotion that touches a script's drawing or Large Puzzle Tools, and before any claim about how fast a large puzzle is.

## Before you start

- **Chris's word that the screen is free**, for this run, and no other session using the desktop. The run takes over the main screen and the mouse until it ends. Say how long it takes when you ask.
- **A quiet machine**: no hunt, live suite or build in WSL or Windows until it ends. Note anything that ran anyway, with its times.
- **The checkout under test, built** (`npm run build`): the run reads its root `*.user.js` files.

**How long**: opening only (`--open-only`), one round took about 1 minute 45 seconds for all scripts and for Large Puzzle Tools alone (2026-12-27). Nearly finished, one round of a set takes about this long on the made-up board: no scripts and all but Large Puzzle Tools 9 to 10 minutes each, most of it opening; Large Puzzle Tools alone two and a quarter; all, a little over three.
So `--stage nearly-finished` is about 50 minutes, and 27 with `--skip all-but-large-puzzle-tools`. These are the times of 2026-12-26 plus the 100 seconds of the quiet wait and the hidden tab in every round: correct them from the next run.
A set with a compared twin counts twice, and openings that disagree add up to three openings for each such set. The half solved board was not timed there. A set still going after 45 minutes is given up and listed as failed.

## Run

From the checkout, in WSL, in the background under `job-run`, with a time limit past its default hour:

```
job-run --name large-puzzle-timing --timeout 14400 -- node live/large-puzzle-timing/run.mjs --screen-is-free
```

- `node live/large-puzzle-timing/run.mjs` alone prints the flags: rounds, stage, sets to leave out.
- The board is made up (5,103 cells, the same every time) and is answered inside the browser, so nothing is uploaded. `--url <link>` times a real puzzle instead: name that puzzle by its size only, and commit neither its link nor
  its progress. It needs a solution in the link to be nearly finished.
- `--open-only` times the opening and watches for freezes, with no steps: about two minutes a round for a set that opens fast.
- `--compare <folder>` has that folder's `*.user.js` files take turns with this checkout's, round by round: a built checkout of `main` shows whether a change made something slow. Its columns end in "compared", and each script only one of the two has is named under the tables.
- `--headless` tries the script out without the screen. Its times are no record.
- To stop it, Ctrl-C, or `kill` the pid that `job-run --status large-puzzle-timing` prints: it closes its own Chrome and removes its folder. If it was killed outright, Chrome still closes and a `large-puzzle-timing-*` folder stays in Windows' temp folder: remove it.

It is done when it prints a table for each stage and exits 0. Exit 1 means it did not pass: a set failed or was left out by a stop, a page froze, or openings disagree. The lists under the tables say which. A step that changed no cell fails its set, and a feature a script turned off is listed as a page error.

## When it does not pass

**A run that exits 1 is not a result yet: find the cause, or take it to Chris. Never "read it as about".** The two openings of 12.6 and 6.7 s noted as "about 10 s" on 2026-12-26 were left at that, and a day later openings took up to 47 s.

- **A freeze**: the page's main thread did not answer for over 2 s, in a set with scripts, where the set with no scripts has no such freeze in the same part of the run, or one over twice or under half as long. With `--skip none` the set with no scripts excuses nothing.
  With `--compare`, a freeze of a set is also excused when the same set of the other checkout has one over the limit in the same part, neither over twice the other (the compared scripts have it too). It is printed under "Freezes the compared scripts have too" and does not fail the run; a freeze only this checkout's scripts have still does.
  Each round is watched from navigation to its last step, through 90 seconds in which the page is left alone and a tab opened over it once.
- **Openings disagree**: the slowest round took over twice the fastest and over 2 s more. Up to three extra openings are then timed, which show how often it is slow and never clear the run: an opening that is slow now and then is a fault too.
  With no scripts there are no extra openings. One round (`--rounds 1`) shows no disagreement.
- **Busy with** names the ten functions with the most time of their own during that freeze or opening, and how long the main thread was idle. Mostly idle: the wait was Chrome's own, not a script's.
  `(program)` is the browser's own work. Every row has it for the opening, as `busy`, and for each part's freeze over the limit, under `longest`.

## Read the table

- A cell is each round's median, in the order of the rounds: `138 / 114`. Extra openings come last.
- **The opening** ends when the player can play: Start was pressed and the board answered a press. "Until Start could be pressed and the marks were in" is the figure of the runs before #2262, for comparing with them.
- **The longest freeze** is `19.6 at 60.7`: 19.6 s long, from 60.7 s after navigation. The row keeps the three longest. `none` is a page that never froze for 50 ms, `–` one not watched.
- The page's functions are sampled through the whole run, in every set alike, which the runs before #2262 did not do.
- **What anything that draws the board or a picture of it costs is stated only from the visible Chrome.** Headless, the board that took up to 47 s to open opened in about 3 s, and a board picture that froze the page for 20 to 77 s took under half a second.
- **Compare sets inside one run only**, never with another day, machine, board or a headless run. Before and after a change are two checkouts timed back to back.
- Two rounds that disagree by about as much as the sets differ say nothing: run again.
- A wait includes about two frames, so a few milliseconds is the floor and not a cost.
- A median hides one slow action; so the slowest notch of zooming in has its own line.

## Record it

1. Add a dated section to `docs/research/large-puzzle-speed.md`: the tables, the commit of the scripts, and what failed, was left out or ran beside it. The rows are kept at the path the run prints.
2. When Large Puzzle Tools' own figures changed, update the table on `site/large-puzzle-tools.html` and its line in `docs/large-puzzle-tools.md` (§ Speed fixes) from that section, all rows. The page keeps to the rows that gain and says nothing of how it was timed (Chris, 2026-12-27).
