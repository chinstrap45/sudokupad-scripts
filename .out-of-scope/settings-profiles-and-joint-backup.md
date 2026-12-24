# Setting profiles across scripts, and one backup for all of them

No script switches several scripts' settings at once (a "Stream" and a "Solo" setup, say), and none copies or restores every
script's settings in one go. Each script's dialog has its own Copy settings and Paste settings (#1538).

## Why this is out of scope

Chris ruled on 2026-12-15 (triage of #1692):

- **The switcher:** Chris does not change sizes and colors between streaming and solving often enough for a one-click switch to be
  used.
- **The joint backup:** moving to a new machine or browser takes one copy and paste per script, seven today. That is rare and short,
  and a joint backup would need an eighth script that reads every other script's saved keys. SudokuPad's own Export Settings covers
  only its toggles, not the scripts' values (`docs/research/other-sudokupad-userscripts.md`).
- The home the request proposed, a bundle of every script, was out of scope then. It was accepted on 2026-12-24
  (`docs/adr/0016-an-optional-combined-script-beside-the-separate-ones.md`), which does not reopen the switcher or the joint backup.

The cost accepted: a new browser gets its settings one script at a time.

## Prior requests

- #1692 — "Add Stream vs. Solo one-click profile switcher and cross-script JSON backup"
