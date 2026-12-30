# Auto Rules Resizer

> [!WARNING]
> **This script can break at any time, and there are no guarantees.** It relies on SudokuPad's internals, which aren't a public API, so any SudokuPad update can break it without notice.

The full reference. How the pane fits, the small A and large A buttons, the drag corners and the dialog's two limits are in the README's
script notes; this page adds what is saved. What every script shares, the settings dialog and the guard, is in [What every script
shares](shared.md).

After install a bar says the script is on and opens its dialog: [The welcome bar](shared.md#the-welcome-bar).

## When the pane is fitted

The pane gets its place and size once, when the puzzle opens. Opening lasts until your first press or key while no dialog is open, so what
SudokuPad adds to the rules before it (a support link, emoji pictures) still counts, and pressing Start Puzzle does not end it.

After that, rules that change, as in a puzzle that swaps them with the selected cell, change neither the pane's place and size nor the
controls column's place. The text is fitted inside the pane: it takes the largest size that fits, from 70% to 150% of SudokuPad's own, with
the font offset on it, and scrolls when the smallest does not fit.

A puzzle can hold several sets of rules, one for each area of the board, and SudokuPad shows the set of the selected cell under the rules
that hold everywhere. The pane then gets the size at which each set fits, one at a time with those rules: the size the longest set needs,
whichever is shown, or the widest the fit goes (40% of the window, or your max auto width) when a set needs more. It then takes all the
height there is too, so a set that fits at SudokuPad's size is never shown smaller because of a longer one. A short set leaves empty space
in it. SudokuPad shows two sets when the selected cells lie in two areas, and those can scroll.

These fit the pane again, in the same way:

- a change of the window's size;
- a change of the height of the buttons under the pane, as a row gained or lost;
- a Save (or a paste) that changes the dialog's limits;
- a double-click on a corner, or Reset puzzle size;
- another puzzle.

A pane you dragged keeps its drag on top of the new fit, except after a double-click or Reset puzzle size, and comes back
there after a reload.

Zooming or moving the board with SudokuPad's Test Large Puzzle UI changes nothing: the pane is kept clear of the board as it stands at zoom 1.

## The font offset

The px the A buttons add to or take from the automatic font size, one a press, the font kept between 70% and 150% of SudokuPad's own.
Held past 0.3 s, a button repeats its step, 1 px every 0.1 s, until you let go, the pointer moves off the button,
the window loses focus or the font reaches the end of its range; the font is saved once, when the hold ends.
A button whose end the font is at is grayed, and a press on it does nothing. The last press before an end can move the font by
a fraction of a px, so an offset stopped at either can be one. The offset changes the text only, never the pane: a larger text can scroll.

A corner drag keeps the size you picked. The text changes only by what the dragged box itself calls for, as it does with no A press:
it shrinks when the box is too small for it and may grow when the box is made taller, held to the same 70% to 150%. A drag that only
changes the width leaves the picked size, and in a box that has been dragged one A press is still 1 px.

## A puzzle's sizing

Each puzzle keeps its own sizing of the rules pane: its font offset and its dragged box (how far the two drag corners grew or
shrank the pane, and moved the controls column).

- It is saved under `AutoRulesResizer_sizing_<puzzle>` (the puzzle's id, else its page URL) as `{ nudgePx, box }`, `nudgePx` being
  the font offset's stored name.
- `box` is the drag, an amount added to the automatic fit, and `box.base` is the last fit it was put on: the pane's place and size, and the
  window, limits and controls column it was made for. With the same ones the puzzle opens on that base, so a dragged pane comes back
  exactly where it was, whichever rules were shown then, also when a version that fitted the pane to the set shown saved it. In another window, and for a drag saved before the base was, the drag is
  added to a new automatic fit, which on a puzzle with several sets is the longest set's.
- A new fit of a dragged pane saves its `base`. Else only the A buttons, a corner drag, a double-click on a corner or Reset puzzle size changes it. A corner drag fits on each move but
  saves once, on release; Escape or a lost pointer restores the box as it was at the press and saves nothing, and a press with
  no move saves nothing. A double-click on a corner clears the box only (the pane returns to the automatic fit, inside the
  limits) and keeps the font offset. A window too small for all of it, or a text size already at
  the cap, applies less of it and leaves what is saved alone.
- The font offset and the drag are saved apart: a tab saves only the one it changed, over what is saved now, so a tab opened earlier
  and not reloaded does not put back the text size or the box another tab saved. The other tab's change shows after a reload. Reset
  puzzle size clears both; a double-click on a corner clears only the drag.
- A puzzle never resized has no key and starts at the default, no offset and no drag.
- Sizings are kept for the last 50 puzzles only, the way Text Anywhere caps its notes: opening a puzzle with a sizing counts
  as using it, so the 50 are the last opened or resized, not the last resized. `AutoRulesResizer_index` lists the puzzles with a
  sizing, oldest first; saving or opening a puzzle's sizing moves it to the newest end, and a 51st puzzle removes the
  sizing of the oldest. Sizings saved before the index existed are listed the first time the script runs, in no known age order,
  and none is removed then: the next save or open of a sizing trims the list to 50, so with more than 50 old sizings the ones removed are not
  necessarily the oldest.
- Reset puzzle size in the dialog clears the current puzzle's at once. The dialog's Restore defaults only empties the two limit
  boxes, for Save or Cancel to decide.
