# A press that only closes a layer (#1249, 2026-11-28)

Color by Digit's profile menu and edit mode (`installHoldToEdit`, `lib/color-picker.js`) end on the first outside press, on `document` in the
capture phase. Pen Tool Extras' right/middle press line erase and its slid-click mark fallback listen on `window` in the capture phase, which runs
first, so that press still erased a line or placed a mark under the layer it closed.

The ruling (Chris, 2026-11-28): move no closer to `window`, since two `window` capture listeners run in the order Tampermonkey ran the scripts, so
Pen Tool Extras would still win whenever it loaded first. Instead `lib/press-claim.js` keeps one marker on `<html>`
(`data-sudokupad-scripts-press-claimed`, a count of the open layers). A layer calls `claimPress()` when it opens and the function it returns when it
closes; Pen Tool Extras' two listeners return at once while `pressIsClaimed()`. An older Color by Digit that never sets the marker behaves as before.

Any later mode that takes one press off the grid (Adjustable Grid Labels' "Pick r1c1", #1264) claims the press the same way.

Checked live: `live/auto-color-cells/auto-color-cells-press-claim.live.mjs` (both scripts loaded; menu and edit mode; right press over a drawn line and
a slid left click).
