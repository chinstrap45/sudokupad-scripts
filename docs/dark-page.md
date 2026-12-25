# Dark Page

> [!WARNING]
> **This script can break at any time, and there are no guarantees.** It relies on SudokuPad's internals, which aren't a public API, so any SudokuPad update can break it without notice.

The full reference. What a solver sees is in the README's script notes; this page adds how it does it. What every script shares,
the settings dialog and the guard, is in [What every script shares](shared.md).

Dark Page paints the page outside the board the page color, black unless the solver picks another, and darkens the control
buttons, the two tool panels, Auto Color Cells' chips while its coloring is off and the dialog's dimmed background. It starts at
document-start. A dark page means Dark Page; SudokuPad's own dark mode is not supported.

## When its rules apply

Only on a page with a board: the script puts the class `dark-page-board` on the page's root as the parser adds `#svgrenderer`, which
is in SudokuPad's own HTML, and every rule starts with it. No rule starts `body:has(…)`: beside Adjustable Grid Labels, UI Tweaks,
Puzzle History or Auto Rules Resizer, that makes the browser work out the whole page's styles again for every mark (#2085).

## The board box

The board box is the `#svgrenderer` box. Dark Page paints it SudokuPad's own page background (`--body-bg`), so the board stays
white, and the page is the page color outside it. The box clips everything the puzzle draws.

## The page color

Black until a solver picks another in the Dark Page dialog, saved under `DarkPage_color`. The dialog shows a row of six
swatches (black, navy, green, plum, brown and slate, each dark and a different hue) and a **Custom…** button that opens the
browser's color picker. The page behind the dialog is the preview: a click on a swatch, or a move in the picker, paints the page
at once, and Cancel or Escape puts the saved color back. The swatch for the current color is ringed; a saved color that is no
swatch rings **Custom…**. The page's own text is light or dark, whichever contrasts more with the color.

![Dark Page's dialog with the six swatches and Custom…, plum picked, the page behind it plum](research/dark-page/dark-page-color.png)
