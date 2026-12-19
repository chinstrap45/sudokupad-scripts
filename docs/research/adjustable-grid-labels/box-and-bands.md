# The board's box and the label bands (#1304)

Run live on the recorded SudokuPad 0.616.0 with `npm run look`, 2026-11-28, Adjustable Grid Labels with 2 sides.

- **The box is fitted in 16-unit steps, 4 units clear.** Each edge of the board SVG's viewBox is the first multiple of 16 out from the grid that is at least 4 units past
  the drawing: a band ending 588 units from the grid's left edge on a 9x9 (576 wide) fits at 592, one ending at 589 fits at 608. So a rect ending on the box's edge asks
  for the next step out on the next fit, and the viewBox grew 16 units a time (`-16 -16 608 608`, then `672`, then more).
- **With only the top and left bands the box ends 16 units past the grid** (`-64 -64 656 656` with the bands' outer edge at -50.5), and the bands stopped at the grid's
  end, 576, leaving 16 units of white at the right and the bottom.
- **What the fit counts** (#1810, 2026-12-19). SudokuPad's `getContentBounds` (`script.js`) takes `getBBox({ fill: true, stroke: true, markers: true })` of every element
  in the board SVG. Chromium ignores those options and reads geometry; Firefox honours them, so a stroke or a marker is counted there. The first runs were lines
  stroked much wider than the board and painted by a gradient: unseen by Chromium's fit, but Firefox fitted the box to them and drew the puzzle at half size
  (`viewBox="-112 -112 1376 1376"` against Chromium's `-48 -48 640 640`, default look, 9x9). A filter's region is counted by neither: the run is an unstroked line
  down the band's far end with a `userSpaceOnUse` filter whose `feFlood` paints from a unit before the end to past the board, clipped by the SVG's own
  `overflow: hidden`. On 2026-11-28 a `clip-path` on the line, and a nested `<svg>`, were counted by the fit (the viewBox ran to 2032 units) and are not used.
- **Where the line stops short.** The near end is left as it was: the two bands join at the top-left corner flush at the bands' outer edge, 13.5 units inside the box's
  top and left edges, as on 4 sides. A band that ran on to the box's edge there left a notch beside the other band.
