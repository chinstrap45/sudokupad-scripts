# What changed in SudokuPad 0.620.0

Read on 2026-12-13 by comparing every versioned `.js` and `.css` file in the 0.616.0 recording with the same path at `?v=0.620.0`
on sudokupad.app (65 files). Three files changed. A file 0.620.0 loads that 0.616.0 did not, and `index.html`, were not compared.

## `feature-fog.js` (most of the change)

- **New puzzle properties:** `fogcolor` sets the fog's fill, as any CSS color, `none`, or a `url(data:image/...)` that becomes
  an SVG `<pattern>` (`#fog-pattern`), capped at 40000 characters. `fogedge: 'sharp'` turns off the soft edge. The fog cover's
  fill is now `var(--fog-color)`, which defaults to `#afafaf`.
- **`initFog` is now async, and calls `svgRenderer.getElem()` first, before its early return** for a fog already drawn. A fog
  update therefore always reaches `getElem`. That is what trips the planted error in Adjustable Grid Labels' off-button
  live test (#1660): it was a test assumption, not a script change.
- **The feature's stylesheet** is attached when the fog feature is turned on and removed when it is turned off, no longer
  inside the async init. A source comment warns that "styling flash may occur" when that init awaits.
- **Teardown** now unhooks `act` from the puzzle instead of the app, and stops deleting `cell.layer` and the cells' rendered
  colours.
- The peeking Sven's `animationend` listener is guarded (`svenpeekEl?.`).

## `script.js`

- **Anti-king and anti-knight detected from the rules text** now count only when the puzzle's solution (if there is one, with
  every row and column) has no two equal digits a king's or knight's move apart. An explicit global rule still wins.
- `App.VERSION` is `0.620.0`.

## `feature-marksolveddigits.js`

- A cell with `hideclue` now counts its value as placed when marking solved digits; before, it read as empty.

## Dark Page's white first frame

Dark Page's live test saw a white first frame on 0.620.0 (#1660). None of the three diffs touches the page background. The
cause is Chrome leaving `body` unrestyled for `:has()` while the page is parsed (`dark-page/load-flash.md`).
