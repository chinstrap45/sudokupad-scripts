# The stroke SudokuPad gives board text

Read from the recorded page (SudokuPad 0.616.0, `style.css` and `sudokupad-colors.css`), 2026-11-28; Chris saw a white outline on Adjustable Grid Labels' numbers in light mode.

- `style.css`: `#svgrenderer text { stroke-width: var(--text-stroke-width); stroke-linecap: butt; stroke-linejoin: miter; paint-order: stroke fill; }`
- `sudokupad-colors.css`: `#svgrenderer text { fill: var(--color-black); stroke: var(--puzzle-outlines); }`, with `--puzzle-outlines` white at 0.7 alpha on a light page (`rgba(255, 255, 255, 0.7)`) and dark in dark mode.
- `--text-stroke-width` is `0` by default and `2px` under `.setting-outlinesondigits`, the class SudokuPad puts on the page when its **Outlines on digits** setting (`Framework.setSetting('outlinesondigits', true)`) is on.

So every text in `#svgrenderer`, a script's label group included, has a white stroke drawn behind its fill, 2px wide with the setting on and none with it off. The harness leaves it off, which is why a label's computed `stroke-width` is `0px` there while its `stroke` still reads `rgba(255, 255, 255, 0.7)`.

Adjustable Grid Labels sets `stroke: none; stroke-width: 0; paint-order: normal`, all `!important`, on the text of its numbers' group, so the setting, SudokuPad's rule and any later rule of equal specificity leave the numbers unstroked.

Rechecked on SudokuPad 0.616.0 (2026-12-11): the rule is unchanged, and the width is set by `.setting-outlinesondigits { --text-stroke-width: 2px; }`
in `sudokupad-colors.css`, with `--text-stroke-width: 0` in its `:root` block. An override must beat that class rule, such as
`.setting-outlinesondigits { --text-stroke-width: 4px !important; }`, since the class sits on an element below `:root`.
