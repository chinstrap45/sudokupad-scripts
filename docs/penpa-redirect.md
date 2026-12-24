# Penpa+ Redirect

The full reference. For a quick look, see the [details page](https://chinstrap45.github.io/sudokupad-scripts/penpa-redirect.html).

It runs on Penpa+ and not SudokuPad, has no settings, and is listed in Tampermonkey as **Penpa+ to ChinStrap**.

- **What it catches**: every page under `https://swaroopg92.github.io/penpa-edit/` (Penpa+) and `https://zwegner.github.io/penpa-edit/` (Zach
  Wegner's copy of it).
- **Where a link goes**: the same page under `https://chinstrap45.github.io/penpa-edit/`, ChinStrap's version, with its query and `#` data
  unchanged. A solve link, one with `m=solve` in its query or `#` data, opens on `solve.html` whatever page it named.
- **What it leaves alone**: a link with `ui=penpa` in its query or `#` data. The Penpa+ button on ChinStrap's version adds it, so the puzzle
  it opens on Penpa+ stays there.
- **Back**: the redirect replaces the Penpa+ address in the tab's history, so Back does not return to it.
