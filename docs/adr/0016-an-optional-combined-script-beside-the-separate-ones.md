# An optional combined script is published beside the separate ones

Status: accepted, 2026-12-24 (Chris, homepage and install grilling). Built (spec #1933); the homepage and every page's menu
offer it (#2010). It reverses the ruling of 2026-12-15 on #1684, which was kept in
`.out-of-scope/script-suite-bundle.md`.

One public userscript will carry every script this repo publishes, with a switch for each: the SudokuPad scripts, Puzzle History included, the
Logic Masters scripts and Penpa+ Redirect (Chris, 2026-12-24; it was the SudokuPad scripts only until later that day). The separate scripts stay
published at their own addresses, and nobody is moved off them. Puzzle History already takes the script to Logic Masters, and Penpa+ Redirect's
source moves into this repo (ADR 0017), so no part is a second copy of anything.

Why: with eight SudokuPad scripts and more to come, one Tampermonkey row per script is too many (Chris). No user had asked for it.

**A part never runs twice, and the Megapack wins** (Chris, 2026-12-24). A separate copy that finds the Megapack running its part does not start, and starts
again once the Megapack is gone. A copy too old to look keeps running, and the Megapack leaves that part off until the copy is updated or
removed. Either way the Megapack tells the user which separate copies to remove. No script can switch off another in Tampermonkey
(`docs/research/tooling/tampermonkey-control-other-scripts.md`), so the separate scripts have to do this themselves.

**Its name is ChinStrap's Puzzle Megapack** (Chris, 2026-12-24), since it runs on more sites than SudokuPad. Tampermonkey tells scripts apart by name and namespace, so the name stays.

**What is on after install** (Chris, 2026-12-24): the parts whose separate copy is installed are switched on, and the rest are off. The switches are
in one list, opened by a button at the top of the scripts' section of SudokuPad's settings, the parts for other sites too. A page sees only the
separate copies running on it, so the Megapack looks again on the first visit to Logic Masters. Penpa+ Redirect leaves the page before anything can be
looked for, and two copies of it do the same thing, so its part gets no look: it starts off.

**Where the switches are** (Chris, 2026-12-25, #2125, #2131): in one list, opened from the button in SudokuPad's settings and from a Tampermonkey menu item, "Choose scripts",
on SudokuPad, Logic Masters and Penpa+ (the Megapack's header alone asks for `GM_registerMenuCommand`; no separate script does). On Logic Masters and Penpa+, and on SudokuPad
while another dialog is open there, the list is a dialog of the Megapack's own, saved to the same storage. Each switch has a one-line summary, kept in `src/puzzle-megapack/sites.js` beside the part's name, and "All scripts" above them turns every
script on or off (it is no setting: Save stores the scripts' own switches only, so a script added later keeps its own default). Copy and Paste in SudokuPad's dialog move the switches and
every script's settings to another browser (`src/puzzle-megapack/transfer.js`): the scripts' own copies side by side, each value through its script's reader. What stays behind is
named in the dialog: Logic Masters List Tools' lists (Logic Masters' own storage, which SudokuPad's page cannot read), Puzzle History, notes and the error log.

What it costs: that check in every separate script, a real Tampermonkey run and a live test of the switches for one more built file, and a choice between two ways to
install on the homepage. One bad release of the combined script reaches every part of it.

Puzzle History keeps its copies in Tampermonkey's storage, which belongs to the installed script, so they do not follow a user from one form to the
other: they are moved with its Save all and Load a file. It was in no promotion when this was decided and is not released before the
combined script, so it gets no message or handling of its own (Chris, 2026-12-24).

**It gets a message after all** (Chris, 2026-12-27). Both reached `main` in the same push, but the separate script is offered on its own, so a player can use it for months
and install the Megapack later, and the Megapack's bars then say the separate scripts can be removed, which deletes the list and its backups. When Puzzle History is
among the copies, each bar now says to use Save all in the separate script first, then Load a file in the Megapack, and to switch the Megapack's part off first where the
separate one stands aside. Handing the copies over through the page while both are installed was not chosen: it is no work for the player, and much more code.

**A script for setting puzzles is never a part** (Chris, 2026-12-31, spec #1977). SudokuMaker Linked Cosmetics is a tool for setting puzzles, not for solving
them, so the Megapack never holds it, while it is in `DEV_SCRIPTS` and after a promotion. `script-registry.js` names such scripts in `SETTING_SCRIPTS`, which
`partFiles()` leaves out, and `test/puzzle-megapack.test.js` expects every published script but those and the Megapack to be a part. The side menu and the site still
list the script, outside the Puzzle Megapack box, and no text on the site or in the Megapack's header says or implies that the Megapack or "Install all" includes it.

## Considered Options

- **Separate installs only** (the 2026-12-15 ruling): no user had asked, and two forms of every script were judged to cost real work: building,
  Tampermonkey testing and promoting each twice, and a user with both forms running a script twice. The build (ADR 0013) makes both
  forms from one source and a promotion moves the whole repo at once, which leaves the double run, and the check above answers it.
- **One script that replaces the separate ones:** every user has to be moved. Several installed scripts updating into one is untested, and
  Tampermonkey asked the user to accept a changed update address when it was driven by hand (ADR 0012).
- **A combined script on the dev site only:** needs no homepage choice, but helps nobody except Chris.
- **A browser extension:** needs no Tampermonkey, but brings store listings, store reviews and packaging for two browsers.
