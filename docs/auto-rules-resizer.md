# Auto Rules Resizer

> [!WARNING]
> **This script can break at any time, and there are no guarantees.** It relies on SudokuPad's internals, which aren't a public API, so any SudokuPad update can break it without notice.

The full reference. How the pane fits, the small A and large A buttons, the drag corners and the dialog's two limits are in the README's
script notes; this page adds what is saved. What every script shares, the settings dialog and the guard, is in [What every script
shares](shared.md).

After install a bar says the script is on and opens its dialog: [The welcome bar](shared.md#the-welcome-bar).

## The font offset

The px the A buttons add to or take from the automatic font size, one a press, the font kept between 70% and 150% of SudokuPad's own.
Held past 0.3 s, a button repeats its step, 1 px every 0.1 s, until you let go, the pointer moves off the button,
the window loses focus or the font reaches the end of its range; the font is saved once, when the hold ends.
A button whose end the font is at is grayed, and a press on it does nothing. The last press before an end can move the font by
a fraction of a px, so an offset stopped at either can be one.

## A puzzle's sizing

Each puzzle keeps its own sizing of the rules pane: its font offset and its dragged box (how far the two drag corners grew or
shrank the pane, and moved the controls column).

- It is saved under `AutoRulesResizer_sizing_<puzzle>` (the puzzle's id, else its page URL) as `{ nudgePx, box }`, `nudgePx` being
  the font offset's stored name.
- Only the A buttons, a corner drag, a double-click on a corner or Reset puzzle size changes it. A corner drag fits on each move but
  saves once, on release; Escape or a lost pointer restores the box as it was at the press and saves nothing, and a press with
  no move saves nothing. A double-click on a corner clears the box only (the pane returns to the automatic fit, inside the
  limits) and keeps the font offset. A window too small for all of it, or an automatic size already at
  the cap, applies less of it and leaves what is saved alone.
- A puzzle never resized has no key and starts at the default, no offset and no drag.
- Sizings are kept for the last 50 puzzles only, the way Text Anywhere caps its notes: opening a puzzle with a sizing counts
  as using it, so the 50 are the last opened or resized, not the last resized. `AutoRulesResizer_index` lists the puzzles with a
  sizing, oldest first; saving or opening a puzzle's sizing moves it to the newest end, and a 51st puzzle removes the
  sizing of the oldest. Sizings saved before the index existed are listed the first time the script runs, in no known age order,
  and none is removed then: the next save or open of a sizing trims the list to 50, so with more than 50 old sizings the ones removed are not
  necessarily the oldest.
- Reset puzzle size in the dialog clears the current puzzle's at once. The dialog's Restore defaults only empties the two limit
  boxes, for Save or Cancel to decide.
