# Digit outlines: a halo per text layer against SudokuPad's stroke (#1630)

2026-12-12, SudokuPad from the live recording, headless Chromium (software raster). Taken by `digit-outline-halo.mjs` in this
folder, which makes every picture and number below. A throwaway prototype: no script changes. SudokuPad's stroke is
`docs/research/sudokupad-text-stroke.md`, the text sizes `docs/research/sudokupad-digit-size.md`.

**Verdict:** build the UI Tweaks outline-width option on SudokuPad's plain stroke, plus a blur halo on the **center marks only**.
Center marks are where a wide stroke eats digits. One filter on that group cost less than four in the timings below, and four keep
little more ink: the 2.1% that corner marks lose at 6px, and 1 point where corner and center marks share a cell.

A **digit halo** here is a filter's outline under a text group's digits. It is not the halo of `GLOSSARY.md`, which belongs to a
Text Anywhere note and takes the page color.

## Method

- **The halo:** the CSS stroke is off, and an SVG filter on the text group makes a shape from `SourceAlpha`, fills it with
  `--puzzle-outlines` and draws the group on top. Two shapes: `feMorphology` dilate, and a Gaussian blur cut at a threshold.
- **Widths** (2, 4, 6 px) are the stroke's `stroke-width` in board units (a cell is 64). Half a stroke shows outside the glyph, so
  a halo's radius is half the width.
- **Ink lost:** only the digits are drawn, on white, at device scale 4. It is the share of the dark pixels in a picture with no
  outline that the variant paints at least 64 levels lighter.

## 1. Do wide outlines still cut into neighbours?

The stroke does. Neither halo does inside a group. "Center only" is the hybrid: the halo on center marks, the stroke elsewhere.
Ink lost, percent:

| Case | stroke 2px | stroke 4px | stroke 6px | dilate 4px | dilate 6px | blur 4px | blur 6px | blur 4px, center only | blur 6px, center only |
|---|---|---|---|---|---|---|---|---|---|
| Center mark, 6 digits | 0 | 0.3 | 4.5 | 0 | 0 | 0 | 0 | 0 | 0 |
| Center mark, 9 digits | 0.1 | 9.7 | 30.5 | 0 | 0 | 0 | 0 | 0 | 0 |
| 9-digit center marks in adjacent cells | 0.3 | 9.1 | 31.7 | 0 | 0 | 0 | 0 | 0 | 0 |
| 9 corner marks in one cell | 0 | 0 | 2.1 | 0 | 0 | 0 | 0 | 0 | 2.1 |
| Entered digits in adjacent cells | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 9 corner and 9 center marks in one cell (two groups) | 11.1 | 20.2 | 31.8 | 18.8 | 21.6 | 14 | 17.6 | 14 | 18.6 |

Center marks of 7 and 8 digits are in the picture, not in the table. Neighbouring cells add about nothing: the loss there is each
mark's own.

![center marks of 6 to 9 digits](center-marks.png)

![corner marks, corner with center, adjacent digits](corner-marks-and-digits.png)

## 2. Inside one text element, is today's stroke under all its digits?

**No.** A center mark is one `<text>` with a `<tspan>` per digit, and a later digit's stroke paints over an earlier digit's fill:
one 9-digit mark, alone on the board, loses 9.7% at 4px and 30.5% at 6px. So no reordering of elements fixes the stroke. Corner
marks are one `<text>` each, and they sit far enough apart to lose nothing up to 4px.

## 3. Corners: dilate or blur?

**Blur.** Dilate's kernel is square, so at 6px the round digits get flat sides and square corners. Blur follows the glyph much as
the stroke does. Its halo is a little thinner than the stroke around thin ends, and the top of the 6 has a small knob. The big
crops are at device scale 4; the small ones are at the picture options' scale of 1.

![corner shapes](corner-shape.png)

## 4. Cost

A 16x16 with a six-digit center mark and four corner marks in every cell but the last row (2400 digits). Each time is from an
entry, or an Undo, in the last row until a screenshot of the page is back, median of 30. The screenshot forces the raster, so the
"off" row is mostly its own cost: read the difference from it.

| | scale 1 | scale 2 |
|---|---|---|
| Stroke at 4px, no filter | 63–65 ms | 114–138 ms |
| Dilate 4px, four groups | 79–113 ms | 295–494 ms |
| Dilate 6px, four groups | 95–102 ms | 339–529 ms |
| Blur 4px, four groups | 64–83 ms | 201–239 ms |
| Dilate 4px, center marks only | 63–65 ms | 164–165 ms |
| Blur 4px, center marks only | 63–64 ms | 137–148 ms |

- Each cell is a range over entry and Undo and over several runs on a shared box: five for the first four rows, three for the last
  two.
- At scale 1 a halo on the center marks only cannot be told from no filter.
- Headless Chromium rasterizes in software, so these are likely an upper bound. **A real browser with a GPU was not measured.**
- The redraw figures of `docs/research/auto-color-cells/auto-color-cells-redraw-cost.md` time handlers, not raster, so they do not
  compare.

## Between groups

SudokuPad paints givens, pen, corner marks, center marks, entered digits, in that order. A later group's halo covers an earlier
group's digits, as its stroke does today. It shows where corner and center marks share a cell (the table's last row). The blur
halo there loses less than the stroke at the same width (4px: 14% against 20.2%), but more than SudokuPad's 2px setting does today
(11.1%). Halos on pen lines and across other groups were not measured.

## Dark Page

Dark Page leaves the board light: it darkens the page around it. A halo in `--dark-page-color`, as the ticket proposed, puts black
rings around black digits. **The halo takes SudokuPad's outline color on Dark Page too.**

![Dark Page: stroke, page-color halo, outline-color halo](dark-page.png)

## Recommendation

- **Outline width:** a UI Tweaks option that sets `--text-stroke-width` (`docs/research/sudokupad-text-stroke.md` § the override),
  with a blur halo in place of the stroke on `#cell-candidates` when the width is above SudokuPad's 2px.
- **Before it ships:** try it in Chris's own browser on a large puzzle, for the cost a GPU gives, and check what SudokuPad's
  screenshot tool copies.
- **Digit size** (`.cell-given`, `.cell-value` at `3rem`): a separate setting. No larger size was tried here; at `3rem` adjacent
  digits lose nothing up to 6px.

## The outline color is translucent (#1668, 2026-12-14)

SudokuPad 0.620.0's `sudokupad-colors.css` sets `--puzzle-outlines` to `rgba(255,255,255,0.7)`, and to `rgba(26,26,26,0.7)` in the
dark set. A filter flooding with that color and a `flood-opacity` multiplies the two, so UI Tweaks' Halo strength 100% drew at 0.7 and
70% at 0.49. The script floods (since #1677, strokes and fills) with `rgb(from var(--puzzle-outlines) r g b / 1)`, so the strength is the halo's whole alpha. The `/ 1`
is needed: a relative color with no alpha given keeps the origin's (Chromium computed `color(srgb 1 1 1 / 0.7)` without it).
`live/ui-tweaks/ui-tweaks-marks.live.mjs` reads the pixel.

## One layer (#1671, 2026-12-14)

A filter on each text group drew that group's halo and text together, so a later group's halo painted over an earlier group's
digits (§ Between groups): a center mark's halo cut the corner mark beside it. UI Tweaks now draws every halo as one layer, just
under `#cell-givens` (just under `#cell-pencilmarks` since #1720, § Over the pen), from copies of the text, with a filter that keeps only the halo (#1677, 2026-12-15: the copies are now stroked in the halo color, with the
strength as the group's opacity, and no filter; the timing is `docs/research/ui-tweaks/slow-board-text-choices.md`). `#cages`, `#overlay` and `#underlay` lie
under that layer, so their texts are copied over it as well (and the givens' since #1720).

`<use>` copies do not work: SudokuPad's text rules are scoped to `#svgrenderer`, which no selector reaches from inside a `<use>`,
and on the recording each `<use>` of a text group landed off its group (by 13 units across and 12 up for the givens). The script
clones each text, and a MutationObserver redraws the groups that changed. A copy keeps its text's class, so SudokuPad's rules place
and size it, and only its paint is written inline; a shape style is written inline only when the class did not give it (#1787: the
screenshot copies only some of the page's rules, so a copy with its computed position inline came off its text there). Pen lines,
which SudokuPad draws between the givens and the marks, painted over every halo until #1720 (§ Over the pen).

A copy is outside its layer, so it takes what the layer is hidden by: SudokuPad's fog masks `#underlay`, `#cages`, `#overlay` and
`#cell-givens`, and the copies carry the same `mask`. A cage, overlay or underlay text whose middle an opaque shape covers gets no
copy. SudokuPad 0.620.0 draws a shape half transparent unless its color carries an alpha (`applyLegacyOpacity`), so an opaque cover
is a color such as `#ffffffff`.

## Over the pen (#1720, 2026-12-15)

SudokuPad's board groups run `#overlay`, `#cell-givens`, `#cell-pen`, `#cell-pencilmarks`, `#cell-candidates`, `#cell-values`
(read on the recording through the live harness). With the layer just under `#cell-givens`, every pen line painted over every halo,
and over the givens' and marks' glyphs. The layer now sits just under `#cell-pencilmarks`, so it is over the pen, Pen Tool Extras'
drag hint beside it included, and the halo cuts a pen line round each given, entered digit, center mark and corner mark. A copy is
filled as well as stroked, so the layer would cover the givens' glyphs: the givens' texts are copied over the halo, as the texts of
`#cages`, `#overlay` and `#underlay` already were, and those copies carry the fog's mask the same way.

Taken by the harness at Halo size 8 px, strength 100%, with a pen line along row 5 and column 5. Before, on `dev` at 0.1.118:

![pen over the halo](pen-over-halo-before.png)

After:

![the halo cutting the pen lines round each number](halo-under-pen.png)

`live/ui-tweaks/ui-tweaks-marks.live.mjs` (Halo size over a pen line) reads the pixels beside a given a pen line crosses.
