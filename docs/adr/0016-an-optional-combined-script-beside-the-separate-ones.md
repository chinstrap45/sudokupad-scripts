# An optional combined script is published beside the separate ones

Status: accepted, 2026-12-24 (Chris, homepage and install grilling). Not built yet. It reverses the ruling of 2026-12-15 on #1684, which was kept in
`.out-of-scope/script-suite-bundle.md`.

One public userscript will carry every SudokuPad script, with a switch for each, Puzzle History included. The separate scripts stay
published at their own addresses, and nobody is moved off them. The scripts for other sites (Logic Masters, Penpa+) stay separate only.

Why: with eight SudokuPad scripts and more to come, one Tampermonkey row per script is too many (Chris). No user had asked for it.

**A part never runs twice.** When a separate copy of a part is installed too, only one of the two runs, and the combined script tells the user to
remove the separate one.

What it costs: that check, a real Tampermonkey run and a live test of the switches for one more built file, and a choice between two ways to
install on the homepage. One bad release of the combined script reaches every part of it.

Puzzle History keeps its copies in Tampermonkey's storage, which belongs to the installed script, so they do not follow a user from one form to the
other: they are moved with its Save all and Load a file. It was in no promotion when this was decided, so both forms are to go public together and
nobody has to move at the start.

## Considered Options

- **Separate installs only** (the 2026-12-15 ruling): no user had asked, and two forms of every script were judged to cost real work: building,
  Tampermonkey testing and promoting each twice, and a user with both forms running a script twice. The build (ADR 0013) makes both
  forms from one source and a promotion moves the whole repo at once, which leaves the double run, and the check above answers it.
- **One script that replaces the separate ones:** every user has to be moved. Several installed scripts updating into one is untested, and
  Tampermonkey asked the user to accept a changed update address when it was driven by hand (ADR 0012).
- **A combined script on the dev site only:** needs no homepage choice, but helps nobody except Chris.
- **A browser extension:** needs no Tampermonkey, but brings store listings, store reviews and packaging for two browsers.
