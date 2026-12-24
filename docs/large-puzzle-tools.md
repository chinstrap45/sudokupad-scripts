# Large Puzzle Tools

> [!WARNING]
> **This script can break at any time, and there are no guarantees.** It relies on SudokuPad's internals, which aren't a public API, so any SudokuPad update can break it without notice.

The full reference. What a solver sees is in the README's script notes; this page adds how it does it. What every script shares,
the settings dialog and the guard, is in [What every script shares](shared.md). It is the first part of spec #1929; its later parts
(faster reopening and conflict checks, mark tiles, a minimap) each add their own section here.

## Test Large Puzzle UI, once

At its first run the script turns on SudokuPad's `largepuzzle` setting through `Framework.setSetting` and `Framework.saveSettings` (which does not wait the 500 ms `setSetting` waits, so a page left at once keeps the setting), then saves the marker
`LargePuzzleTools_turnedOn` (`true`) through `Framework.setData`, in that order, so a refused turn-on is tried again at the next run. A saved
marker means the script never turns the setting on again. The marker is no setting: Copy settings leaves it out and Restore defaults keeps it.
This feature is `firstRun` in the guard.

## The board lock

The board lock is `limitRightDrag` of `lib/right-drag.js`, always on (its `isOn` is `() => true`). It is the same code as UI Tweaks' right-drag option
(research: `docs/research/large-puzzle-ui-right-drag.md`): a wrapper on the Large Puzzle feature's `handleMousemove` stops a move while `zoomLevel`
is 1 or less, and one on `handleZoomInOut` puts `panPos` back at `[0, 0]` after a zoom that returns to 1. Each script's wrapper calls the other's
through `stock`, so with both installed a move is stopped when either is on, and UI Tweaks' option off lets nothing through. This feature is
`boardLock` in the guard, a late one: it waits for the Large Puzzle feature's methods. When it fails, SudokuPad's own drag runs.

## The dialog

One line, saying whether Test Large Puzzle UI is on. It has no setting to save, so Save changes nothing, Copy copies `{}` and the script is in
`NO_SETTINGS_SCRIPTS` of `script-registry.js` until a later part adds its first setting.
