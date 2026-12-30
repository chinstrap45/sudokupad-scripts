# What every script shares

The parts the SudokuPad scripts have in common: the settings dialog, the color block, the guard that turns off a part SudokuPad
has broken, and how a saved value is read. Each script's own page has the rest: [Pen Tool Extras](pen-tool-extras.md), [Text
Anywhere](text-anywhere.md), [Auto Color Cells](auto-color-cells.md), [Auto Rules Resizer](auto-rules-resizer.md), [Dark
Page](dark-page.md), [Adjustable Grid Labels](adjustable-grid-labels.md), [Puzzle History](puzzle-history.md) and [Large Puzzle Tools](large-puzzle-tools.md). UI Tweaks' is the README's script notes. The words are defined in `GLOSSARY.md`.

## The settings dialog

- **The settings entry**: each script adds a row to SudokuPad's own settings dialog, in the **scripts' section**, that
  opens the script's dialog (`addSettingsEntry` of `lib/settings-dialog.js`). The first script to start adds the section, labelled
  "ChinStrap's Script Settings", below Experimental and open; SudokuPad keeps it as the solver leaves it. When SudokuPad will not take the
  section, the entry goes in Experimental and nothing turns off. The entry and the dialog run under one feature of
  the guard, so a SudokuPad without what they need leaves the entry out.
- **The keyboard**: a dialog takes the focus when it opens, and Tab and Shift+Tab go round inside it until it closes. Enter and
  Space press the focused button, Save, Cancel and Restore defaults included (Chris, 2026-12-03); a held Enter presses it once.
  SudokuPad's own dialogs do none of this. Escape closes the dialog and drops the draft, as in SudokuPad's, and the keys then reach
  the puzzle. A screen reader is told of a dialog with its script's name.
- **Drafts**: while a dialog is open, an edit changes the draft only. Save writes the settings changed in this tab, and Cancel drops them. A tab opened earlier and not reloaded does not put back what another tab saved since (Chris, Q36); the other tab's change shows after a reload. Pen Tool Extras' groups of boxes (marks, slider boxes, line styles) and the nine colors of Pen Tool Extras and Text Anywhere are kept box by box and color by color in the same way, by the dialog and by hold to edit; a picked color preset sets all nine. Restore defaults and Paste settings still set every setting they show or carry. Every dialog writes this way, the Puzzle Megapack's switches included. A Restore
  defaults press and a Paste settings also fill the draft. A slider in a pen panel is no draft: it saves at once. Three dialogs
  show their draft on the page while open: Dark Page, because a page color can only be judged on the page; Adjustable Grid
  Labels, on its labels and selection highlight, because the labels follow the Size slider as it is dragged (Chris, 2026-11-28)
  and the dialog's other settings follow the same rule; and UI Tweaks, whose Board text rows show on the board as they are changed
  (its Keys and buttons switches and color pages wait for Save). Cancel or Escape draws the saved look again. Every other dialog changes
  nothing on the page until Save.
- **Restore defaults**, in the dialog's button row, sets the draft of every setting back to its default and saves nothing: Save or
  Cancel decides. What it leaves is each script's own: Auto Rules Resizer's
  saved sizings, its dialog only emptying the two limit boxes. An extra button of a dialog, such as Reset puzzle
  size, is no Restore defaults. Restore defaults asks nothing first, since Cancel drops it, even where it drops Custom colors.
  Auto Color Cells alone asks, before it removes profiles you made: a profile holds a name and its groups, more than a color picked again.
  The Puzzle Megapack's dialog has no Restore defaults: its switches have "All scripts", which turns every one on or off.
- **Copy settings** carries the saved settings only. **Paste settings** saves the pasted keys at once and puts only those into the
  dialog's draft, so an unsaved edit of any setting the pasted text lacks stays there for Save or Cancel. Auto Color Cells' paste
  rule for profiles and mode is on its page. UI Tweaks' copy carries its added color pages too, which are kept in SudokuPad's palette:
  a paste adds each one that is not there and removes none (the README's script notes). Text that is no copy of settings, a copy cut off part way included, is refused as
  "not a copy of these settings", and a copy of another script's settings is answered with that script's name.
- **A failed Save, Copy or Paste**: any throw in a dialog's Save, Copy or Paste, whether a write or the script's own step, leaves
  its feature on. The dialog stays open and its status line names the failure, after a Save or Paste has put every key back.
  With the feature that saves the settings off, a Save of a change, a Copy and a Paste of settings are refused the same way, naming that feature.
  A typed value that Save refuses is no failure of that kind: it is explained under its own box, which has a red border until it
  is edited.
- **The off line**: every dialog names its script's features that are off in one line under its title, "Off because SudokuPad
  changed: …", and shows nothing when all is well.
- **A setting with no effect**: a row another setting of the dialog leaves with nothing to do is hidden and keeps its room (Pen Tool Extras'
  rows under a box, UI Tweaks' Halo strength while Halo size is Off). A switch that another running script leaves with nothing to do is
  disabled, says why and keeps its saved value (UI Tweaks' Wrap buttons and Right-drag pans only when zoomed in). UI Tweaks' Screenshot button switch is disabled the same way when SudokuPad has no Screenshot feature.
- **The controls** are one set in every dialog (`dialogFieldsCss` of `lib/settings-dialog.js`, #1473). A plain on/off row is
  SudokuPad's own toggle switch (a checkbox with SudokuPad's `setting-toggle` class, #1538). A checkbox stays where a row of ticks
  belongs together: Pen Tool Extras' marks table. A SudokuPad without the switch leaves the
  dialog plain checkboxes. A checkbox sits inside its label, which is its click area. Every dropdown is outlined in SudokuPad's
  purple. A click area is at least 24 px each way. A field starts at the edge of its column, and one under another is 46 px in,
  where a switch's label starts. A label that is hard to understand has one line of small text under it. Row spacing is each
  dialog's own: Pen Tool Extras, Text Anywhere and Adjustable Grid Labels keep close rows, the first two to keep Save in view at
  1366x650 and the third to leave the labels it previews in sight.
- **The help row**: under its buttons, each dialog has one help link, which opens in a new tab: Help: the (script) page for
  a script with its own details page, Help (the homepage) for one with none. The Puzzle Megapack's selector reads Homepage in its place, in SudokuPad's dialog and in its own (beside Save and Cancel) (#2197). The version and "by ChinStrap"
  are at the right end of the row (#1538). Puzzle History's Help goes to `#puzzle-history` on the homepage, which leads to its page, and it has one bottom
  row, Help and the version at the left and Close at the right (#1886). Beside the link, while the error log has entries, are a Copy error log button (the
  whole log, newest first, as text) and a Clear error log button. An empty log shows neither, and a log that cannot be read
  counts as having entries, so it can be cleared.

## The color block and edit mode

- **The color block** is the part of a dialog that `lib/color-block.js` draws for Pen Tool Extras, Text Anywhere and Auto
  Color Cells: a pulldown (the presets or the cell color page) above a grid of swatches, three to a row. Text Anywhere's and Pen Tool
  Extras' swatches are color inputs, one per pen or ink color. The block's palette mode, used by Auto Color Cells, makes them
  buttons.
- **Edit mode** starts with a hold of 1000 ms on a color button, the delay SudokuPad's color tool uses, which
  `lib/hold-to-edit.js` turns into edit mode for a script's panel: a color picker sits over each of the nine buttons. A press that slides more than 10 px off the button before the delay is up is no hold. A second
  hold, leaving the tool, Escape, a press outside the panel, the window losing focus or a pen page change ends it. SudokuPad's
  color tool has the same state for its cell color buttons.

## When SudokuPad changes

The guard is `lib/sudokupad.js`.

- **Features**: a script declares its features, each with the label the console warning and the notice bar call it and the
  SudokuPad internals it needs. A feature that lacks one at startup, or whose own code throws, turns off alone while the rest of
  the script keeps working. Its calls into SudokuPad run under it, so one that throws turns it off; off, it acts as if the script
  lacked it, until the page reloads. Its saved settings go through the guard's store for it.
- **Startup**: every script starts through the guard (`start`; Dark Page, which starts at document-start, through its
  `catchStartup`), so a throw at startup outside every feature turns off one more, labelled startup, under the script's name, and
  the features that had started stay on.
- **Two failures leave a feature on**: a refused write, and a throw in a settings dialog's Save, Copy or Paste (above).
- **The skip line**: a feature that turns off logs `<script>: <feature> skipped because SudokuPad has no <internal>`, or
  `<script>: <feature> skipped because SudokuPad changed:` with the error. The live harness collects every one into `errors`, so a
  suite that asserts `errors` is empty fails on one; a suite that breaks a feature on purpose declares the ones it expects
  (`expectedSkips`). More in `live/README.md` § Errors and skip lines.
- **The notice bar** sits at the bottom of the page, in the one purple every script's bar uses (Pen Tool Extras' and the site's
  accent): "<script>: <features> is/are off because SudokuPad changed.", a **Check for an update** link to the script's install
  address (a newer version is what usually fixes this), a Report link to a new issue filled in with the script,
  each feature, its missing internal or error, and SudokuPad's version, and a × that dismisses it. A dismissal is saved per
  SudokuPad version, so a new version shows the bar again; until dismissed it shows on every page load. Where it cannot be saved
  (a page with no SudokuPad version, or a Framework whose saved data is missing or throws) a dismissal holds for the page load
  only.
- **A grayed button**: a script's tool button whose own feature is off is grayed (`lib/off-button.js`), and its tooltip and
  accessible name are the notice bar's sentence for that feature; pressing it changes nothing. Its corner arrow stays as it was,
  so a menu that still works stays reachable. Text Anywhere's is a SudokuPad tool button, so it is grayed as its tool turns off
  (or added grayed, when the tool never started) and its press is stopped before SudokuPad; the others skip their own press.
  UI Tweaks' Screenshot button is grayed when a press cannot open SudokuPad's dialog.
  Pen Tool Extras' page button is grayed with its pen pages. Auto Color Cells', Adjustable Grid Labels', Text Anywhere's and Pen Tool
  Extras' pages say what each button runs. A button whose own wiring failed (a `button` feature, or
  UI Tweaks' `screenshotButton` before the button is in place) is taken off the page instead.
- **The error log** records every feature the guard turns off, shown on the notice bar or not: one list in the page's
  `localStorage` shared by every script, the newest 50 records, each with the time, script and version, SudokuPad's version, the
  feature, the page address and either the missing internal or the error's message and stack. A missing internal already recorded
  for the same script version and SudokuPad version is not recorded again.
- **A refused write** is a save the browser refuses with `QuotaExceededError` (a full `localStorage`). It is the browser's doing,
  not a SudokuPad change: the guard warns once in the console and puts up a second, plain bar in the notice bar's place,
  "<script>: the browser has no room left, so <feature> could not be saved.", with a × and no Report link, once per page load. The
  feature keeps saving once space frees.

## SudokuPad's snow

SudokuPad's December and January snow and its button are off on a page where a script runs, on its own or as a Megapack part that is
on (Chris, 2026-12-25; `onSudokuPad` of `lib/boot.js`). A Megapack with every part off leaves them. No SudokuPad setting is changed, so the
snow is back on the next load without the scripts. When SudokuPad's own switch-off is gone or throws, the script starts all the same and the console has a warning.

## The welcome bar

UI Tweaks, Auto Rules Resizer and Large Puzzle Tools put nothing on the page until you use them, so after install a bar at the bottom says they are on,
and Puzzle History has it to point at its button (`lib/welcome-bar.js`). With one script waiting it reads "<script> is on. Its options: Settings › ChinStrap's Script Settings ›
<script>", with an **Open options** button that opens its dialog and a × that dismisses it. With two or more waiting they share one bar:
"Auto Rules Resizer and UI Tweaks are on.", a **<script> options** button for each, and one × that answers them all. A script's button
answers it alone, and the bar goes back to the other's. Large Puzzle Tools has the bar too, with a sentence that names the SudokuPad setting it
turned on; the sentence stays when the bar is shared.

A press on the board hides the bar until the next load. It comes back on every load until answered and never after: a button or the ×
saves the answer under `<script>-welcome-bar`, which Restore defaults and Copy settings leave alone. A copy installed before the bar
existed shows it once too. It hides while a SudokuPad dialog is open, so it comes up after Start Puzzle. With Framework's `getData`
or `setData` missing, or the settings dialog off, it does not show. Inside the Megapack no part shows one (`insideMegapack()` of
`lib/boot.js`); the Megapack's own two bars (below) hide on a press on the board in the same way.

## The Megapack on the site

`sync-menu.js` heads the menu's box "Puzzle Megapack" with an "Install all" button on every page, and the homepage has the
Megapack's name, one line and a large Install button (`.megapack`, `site/index.html`). All of them link
`puzzle-megapack.user.js`, which the dev site's builder points at the dev copy, and the homepage's `<head>` lists it like any
script for the stream rig. Each separate script keeps its menu line, page and Install button.

## The Megapack's switches

The Megapack starts only the parts its switches name `true`, and a part they do not name, or a saved value that is not an
object, is off (`src/puzzle-megapack/switches.js`). They are kept in Tampermonkey's storage
(`GM_getValue('megapack-switches')`), so every SudokuPad address and the other sites read the same ones. On SudokuPad the first
entry of the scripts' section, "ChinStrap's Puzzle Megapack", and Tampermonkey's "Choose scripts" item (`GM_registerMenuCommand`, which only the
Megapack's header grants; where it is missing nothing is added) open a dialog (`src/puzzle-megapack/dialog.js`, on
`showSettingsDialog`) with an "All scripts" switch and a switch for every part, the parts for other sites too, each with a one-line summary
(`summary` in `PARTS`, `sites.js`); a change takes effect after a reload. "All scripts" is no setting: Save stores the parts' own switches only.
On Logic Masters and Penpa+, and on SudokuPad while another of its dialogs is open (Start Puzzle, on every load: SudokuPad shows no second one), the item
opens the same rows in a dialog of the Megapack's own (`plain-dialog.js`), saved to the same storage. Chosen again with the switches open, it leaves them as they are.
A part that throws while it starts is logged and the others still start.

Copy and Paste in the SudokuPad dialog (`transfer.js`, #2131) carry the switches (`megapack_switches`, every part true or false) and the scripts' own
copies side by side: each script's keys start with its own name, so one text holds them all, and each value goes through that script's reader
(`SCRIPTS` lists them). UI Tweaks' added color pages go into SudokuPad's saved palette, as its own Paste puts them. A paste is written at once, the switches in Tampermonkey's storage and the settings in SudokuPad's, and a failure
puts back both. A paste that holds a grid label setting runs the labels' own upgrade first (`before` in `SCRIPTS`), whose mark keeps their next load from taking the
pasted settings for an old install and giving them the earlier bold look. A new script that keeps settings is added to `SCRIPTS`; `test/puzzle-megapack-transfer.test.js` fails on a key two scripts read.
Left out, and named in the dialog: Logic Masters List Tools' lists (Logic Masters' own storage), Puzzle History, notes and the error log.

## The Megapack's first run

On its first visit to SudokuPad with no switch saved, and once more on its first visit to Logic Masters (a page sees only the
copies running on it), the Megapack starts every part off, and `SETTLE_MS` after the page is up looks for separate copies there
(`firstLook`, `src/puzzle-megapack/first-run.js`): the copies that show the sign, running or idle, and the older ones found by
their entry or controls, as above. Settings a removed script left behind count for nothing, since the look reads what is
running. The parts found are saved as switches, added to the page's note (`addToPartsNote` of `lib/separate-copy.js`), and the
bar (`.megapack-welcome-bar`) names them and says the copies can be removed in Tampermonkey; they run from the next load. Which
sites have had their look is kept in Tampermonkey's storage (`megapack-looked`), so a part the solver switches off later is
never switched on again. Penpa+ Redirect has no look.

With none found everything stays off and the bar opens the switches (on Logic Masters in the page's own dialog, and the text says
they are in Tampermonkey's menu too). It is on every load until its button or its × answers it (`megapack-answered`), and not while any part is on.

## A separate copy beside the Megapack

The Megapack wins (ADR 0016). Every script's start goes through `launch(id, start)` of `lib/boot.js`; on its own it calls
`startUnlessMegapack` of `lib/separate-copy.js` first, and only Penpa+ Redirect passes `{ alone: true }` to skip it. The two
forms meet on the page:

- The Megapack sets `data-megapack-parts` on the page's root to the parts it starts on this load, and keeps a note of every part
  it would run in the page's own storage (`puzzle-megapack-parts`).
- A copy sets its id in `data-separate-running` when it starts and in `data-separate-idle` when it stands aside. A copy that
  finds its part in `data-megapack-parts` stands aside. One that finds its part in the note and not on the page waits for
  DOMContentLoaded, or for the loaded page (`readyState` `complete`) when it came after that. If the Megapack has not shown
  itself by then it starts and clears its part of the note, so the next load has no wait. One that finds no note starts at once.
- A copy that has started first holds the Megapack's part back for that load (`copiesRunning`), and the note brings the copy to
  stand aside on the next.
- A copy older than the check has no sign, so the Megapack looks about a second after the page is up (`SETTLE_MS`): more
  settings entries of a part than the Megapack's own (`Framework.settingsOpts`, by the entry names of
  `src/puzzle-megapack/sites.js`), or on Logic Masters more of its controls (`#lm-list-tools`; for Logic Masters Puzzle Preview,
  any `.puzzle-preview` while its part is held back, since the Megapack's own cannot be told from the copy's). The parts found
  are kept in Tampermonkey's storage (`megapack-old-copies`) and held back on later loads, until a look finds the copy gone or a
  sign of the same script updated. The part of a copy that is gone starts right after that look, so the first load without the copy has the script, about a second late. Puzzle History on Logic Masters has no look.
- One bar (`.megapack-copies-bar`) names the parts that are on and have a copy, running or idle, or an older one found.
- With Puzzle History among the copies, this bar and the first run's each end with how to move its list before the separate script is
  removed (`historyWarning`, `src/puzzle-megapack/first-run.js`): its copies are in its own Tampermonkey storage. Where the list on
  the page is the separate script's (the first run on SudokuPad), Save all there, a reload and Load a file are enough; elsewhere the
  Megapack's part has to be switched off first, since the separate script stands aside for it (Chris, 2026-12-27). The second bar's
  **Show the steps** button opens them in `docs/puzzle-history.md`, since no bar shows while the part is off.
- On Logic Masters the bars sit above Logic Masters List Tools' corner (`CORNER_TOP_PX` of its `controls.js`), which would cover their
  buttons.

## Saved values

- **Versioned values**: Auto Color Cells' profiles, Auto Rules Resizer's two limits and sizings, Text Anywhere's notes, and
  Adjustable Grid Labels' settings, picked r1c1 cells and labelled ranges are saved as `{ v, data }`. A value saved before that
  is version 0, and a version above the script's own is unreadable.
- **An unreadable value** is one its script's reader refuses (`lib/store.js`), as a later version's shape would be after a
  downgrade. The script goes on with its defaults, and the value as it was is copied under the same key with `_unreadable` added
  (`_unreadable2` and on for a second, different one) before any save can write over it. A kept copy is never replaced.
- With an unreadable value, Text Anywhere shows no notes and saves none on that puzzle until Clear all or Restart, and Auto
  Color Cells' dialog shows one line saying saved profiles could not be read and are kept, for as long as a copy is kept.
