# Repeated code across the scripts (2026-12-26)

Asked by Chris: "audit for more ways we can simplify duplication across scripts". What is still written more than once in `src/`, now that
`lib/` holds the shared code, and what is worth sharing?

**Answer: the saved settings and the dialogs that edit them. One settings object and one dialog draft would take out about 170 lines, and
the copies had already drifted: Pen Tool Extras and Text Anywhere missed a rule the other dialogs follow (fixed since, #2159).** Everything else is small.
In all about 270 lines could go, near 1% of `src/`, so the gain is one place for each rule and not size.

## How it was looked for

At `dev` `71b7881b`, over the tracked `.js` files of `src/` and `lib/` without their tests:

- runs of 28 or more equal tokens in two scripts (32 found), and of 50 or more once names and values are blanked (317 found, most of them
  export lists and lists of CSS rules);
- functions and constants of one name in two or more scripts;
- the longest 60 matches of each kind and the same-named functions were then read. Matches further down the lists were not all read. Tests, `live/` and `site/` were not looked at (#1982 has the live helpers).

Line counts are estimates from reading, not from a change that was tried.

## A rule that had drifted

This section is as it was at `71b7881b`. Both scripts follow the rule since #2159.

Restore defaults and Paste should save every setting they set, also one that looks unchanged in this tab, since another tab may have
saved something else. `saveChangedTable` (`lib/settings-table.js`) takes those as `forced`.

| Dialog | Restore defaults, then Save | Paste |
|---|---|---|
| UI Tweaks, Large Puzzle Tools, Adjustable Grid Labels, Auto Rules Resizer | saves all it set | saves all it holds |
| Pen Tool Extras | saves only what differs in this tab | the same |
| Text Anywhere's looks | saves only what differs in this tab | saves all it holds |

What a player would see: with two tabs open, turn Pen Tool Extras' outline off in one, then Restore defaults and Save in the other. The
outline stays off at the next load. Pen Tool Extras' Restore defaults was seen by calling its settings module, with UI Tweaks beside it as the one that is
right. Its Paste and Text Anywhere's row were from reading the code. All three were then seen in a browser.

## Worth sharing

1. **One settings object, `settingsOf(rows)`, in `lib/settings-table.js`** (about 100 lines). Six scripts wrap the same table functions around their
   own rows under their own names: `src/large-puzzle-tools/options.js` and `src/ui-tweaks/options.js` (34 lines the same, word for word),
   `src/adjustable-grid-labels/saved.js`, `src/auto-rules-resizer/limits.js`, `src/pen-tool-extras/settings.js`, `src/dark-page/page-color.js`. The object holds
   `read`, `save`, `saveChanged`, `defaults`, `readers`, `copied` and `pasted`.
2. **One draft for a settings dialog** (about 70 lines). `src/large-puzzle-tools/dialog.js`, `src/ui-tweaks/page.js` and `src/adjustable-grid-labels/page.js` each write out the same
   steps: the draft, the names Restore defaults set, `changed`, the snapshot, Save, what a Paste leaves, and Restore. Auto Rules Resizer has most of
   them. Pen Tool Extras and Text Anywhere would take the settings part and keep their colors, so the drift above cannot come back. A script passes how a
   row is drawn and what happens after a change. UI Tweaks' Restore skips a disabled switch, so that stays its own choice.
3. **One `settingsFeature()`, as `welcomeBarFeature` is** (about 60 lines). Each SudokuPad script declares the same `settings` feature: what the dialog needs, and
   closing the dialog when it turns off. Four are the same 13 lines. Pen Tool Extras also refreshes its panel, so the function takes that step.

## Small, only when the file is open anyway

- `HALO_LAYER_ID` is typed out in Adjustable Grid Labels and Large Puzzle Tools and built in UI Tweaks. Renamed in one, the other two stop finding the
  halo and say nothing. A shared constant, as `lib/grid-labels-marks.js` has for the labels.
- The state of the button under the number pad (`aria-pressed`, switch, name, off note): `showButtonState` in Adjustable Grid Labels, `labelButton` in Auto Color Cells.
- A checkbox row: Adjustable Grid Labels' own `checkbox` and `switchRow` of `lib/dialog-rows.js`.
- A press outside a plain dialog: `src/logic-masters-list-tools/controls.js` and `src/puzzle-megapack/plain-dialog.js`.
- `SVG_NS` in four scripts: goes with the shared `element()` (#2158).

## Alike, and best left

- The start-up files (`<script name>.js`): export lists and a `FEATURES` table, which say what differs.
- The CSS lists of the dialogs: the shape repeats, the rules do not.
- The two Logic Masters scripts' requests: one asks unprompted and waits its turn, the other asks on a click and shows a refusal.
- The canvas text measurement in Adjustable Grid Labels and Auto Rules Resizer: three lines alike, two different answers.
- Auto Color Cells' dialog: it edits profiles, not a table of settings.
