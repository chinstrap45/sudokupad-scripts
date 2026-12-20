# Center marks on colored cells (#1635)

2026-12-12, SudokuPad 0.616.0 from the live recording, headless Chromium, board font Tahoma (Windows' own files, loaded into the
page). Taken by `center-marks-on-colored-cells.mjs` in this folder, which makes every picture and number below. A throwaway
prototype: no script changes. It follows `docs/research/digit-outline-halo/README.md`, whose pictures were all on white.

**Verdict:** color is what makes a center mark hard to read on a colored cell, not the outline and mostly not the crowding.
SudokuPad's marks are a mid blue (`rgb(29, 106, 229)`, 4.95:1 on white) and fall under 4.5:1 on 26 of its 27 cell colors, 19 of
them under 3:1. **Build a UI Tweaks "Dark center marks" option: black center marks with a 2px outline on the center marks only.**
On the palette it measures 13.3:1 or better, in two CSS rules and no filter.

## Method

- **Variants**, each on `#cell-candidates` only:
  - `default`: no outline. SudokuPad's **Outlines on digits** setting is off by default, so this is what a new user sees.
  - `stroke 2px`: that setting's stroke (`docs/research/sudokupad-text-stroke.md`).
  - `halo 4px`, `halo 6px`: the blur halo of `digit-outline-halo.mjs`, at the reach of a 4px or 6px stroke.
  - `bold`: `font-weight: 700`, no outline.
  - `black`, `black, stroke 2px`, `black, halo 4px`: black digits. The ticket did not ask for these; they test the color.
- **Backgrounds:** the 27 visible colors of `ToolColor_tool.DefaultPalette` (keys `0`, `a` and `k` are transparent), cells with
  two or three of them, Auto Color Cells' colors, and puzzle underlays. The underlay colors are made up: they are not taken from real
  puzzles.
- **Pictures:** the picture options' viewport and device scale. Each row is center marks of 6, 7, 8 and 9 digits.
- **Contrast:** the WCAG ratio of the digits' ink (median of their solid pixels) to the pixels within one screen pixel of a digit
  and touched by none, read at device scale 4 from the 9-digit mark. So an outline counts as the background where it is. A cell
  shows the median, and after a slash the 10th percentile where the two differ (cells with more than one color). The count of
  digits does not enter the ratio. Bold does not change it either: the ratio says nothing about stroke weight or size.

## Color or crowding

Color. At 6 digits the marks on keys `3`, `d` and `r` are already unreadable, or nearly so, and at 9 digits the mark on white or
yellow still reads (my judgement from the pictures). The ratios are in the tables below.

Crowding is a second, smaller problem, the same on every color: SudokuPad shrinks a mark as it gains digits, and it never leaves
the cell (71 px wide here).

| Digits | 6 | 7 | 8 | 9 |
|---|---|---|---|---|
| Font size, screen px | 17.1 | 15.9 | 14.1 | 12.4 |
| Mark width, px | 60 | 62 | 62 | 60 |
| Mark width in bold, px | 66 | 69 | 71 | 69 |

Widths for UI Tweaks' Center mark size cap (#1646), measured in px on a cell 70.59 px across (same board, regular weight, 100%):
6 digits 59.56, 7 digits 61.77, 8 digits 61.77, 9 digits 59.56, and 10 digits 66.18. A 9x9 board holds no tenth digit, so the
10-digit width is the 9-digit mark's element with `data-count="10"` and the text `0123456789`, at SudokuPad's 65% rule.
Marks of 1 to 5 digits (1.2rem) are 12.13 px a digit: 12.13, 24.27, 36.40, 48.53 and 60.67 px. Under Large digits (1.3rem) they are
13.24, 26.47, 39.71, 52.94 and 66.18 px; the 6 to 10 digit widths read the same with Large digits on (the 9-digit mark's 65% under
Large digits did not change its measured width, so the plain width is used, which can only cap it early).

Playwright's Firefox 157 sets the same digits at other widths (#1813), measured the same way, on the recording's board, at viewports
from 800x600 to 2560x1440 and every size from 100 to 150% of SudokuPad's own, the widest reading kept: 1 to 10 digits are 11.92,
23.83, 35.75, 47.67, 59.56, 57.83, 62.63, 63.58, 62.63 and 64.62 px, and under Large digits 1 to 5 are 12.92, 25.83, 38.75, 51.67
and 64.59 and 9 is 58.16. Chromium's widths above are read at 100%; at some other sizes its hinting sets a 7 to 10 digit mark wider.

## What each variant does

- **Outline (stroke or halo):** puts white at 0.7 between the digit and the cell, so the ratio rises to at least 3.1:1 on the
  palette. It cannot pass the 4.95:1 the blue has on white, and 22 or 23 of the 27 colors stay under 4.5:1. Halo 4px and 6px
  and the 2px stroke all fill that pixel, so on a cell of one color they measure the same: the ratio cannot show what a wider
  halo adds. On cells with more than one color they differ by up to 0.16, in both directions. On a black underlay an outline
  lowers the ratio (4.25 to 2.36).
- **Bold:** no change to the ratio. Digits are heavier, and an 8-digit mark fills the cell from line to line.
- **Black alone:** 4.5:1 or better on 26 of 27 palette colors (key `3` is 3.66). On a black underlay the mark disappears.
- **Black with an outline:** 13.3:1 or better on the palette with the 2px stroke, 13.75:1 with the 4px halo; on black, 9.4:1 and
  10:1. The stroke is as good to within 0.5 everywhere on the palette.

## Pictures

![white](white.png)

![palette page 1](palette-page-1.png)

![palette page 2](palette-page-2.png)

![palette page 3](palette-page-3.png)

![two or more colors](two-or-more-colors.png)

![Auto Color Cells' colors](auto-color-cells.png)

![puzzle underlays](puzzle-regions.png)

## Contrast

"Cell color" is the color on screen, read from the pictures: SudokuPad draws a cell color at 0.6 over the board. It drew these
underlays at half strength, except black, which it drew solid (seen, not traced in its source). Auto Color Cells' colors are
palette keys, so their ratios are those keys' rows: its Each digit profile uses `j e h m 5 6 7 8 9` for 1 to 9.

| Color key | cell color | default | stroke 2px | halo 4px | halo 6px | bold | black | black, stroke 2px | black, halo 4px |
|---|---|---|---|---|---|---|---|---|---|
| white | #ffffff | 4.95 | 4.95 | 4.95 | 4.95 | 4.95 | 21 | 21 | 21 |
| 1 | #e6e6e6 | 3.96 | 4.62 | 4.62 | 4.62 | 3.96 | 16.83 | 19.6 | 19.6 |
| 2 | #b0b0b0 | 2.28 | 4 | 4 | 4 | 2.28 | 9.68 | 16.98 / 16.67 | 16.98 |
| 3 | #666666 | 1.16 | 3.24 | 3.24 | 3.24 | 1.16 | 3.66 | 13.75 / 13.34 | 13.75 |
| 4 | #d1efa5 | 3.91 | 4.6 | 4.6 | 4.6 | 3.91 | 16.6 | 19.52 | 19.52 |
| 5 | #f1b0f6 | 2.89 | 4.22 | 4.22 | 4.22 | 2.89 | 12.28 | 17.9 / 17.72 | 17.9 |
| 6 | #efc084 | 2.95 | 4.26 | 4.26 | 4.26 | 2.95 | 12.54 | 18.08 / 17.8 | 18.08 |
| 7 | #f98987 | 2.11 | 3.84 | 3.84 | 3.84 | 2.11 | 8.96 | 16.32 / 16.09 | 16.32 |
| 8 | #fdf38b | 4.33 | 4.72 | 4.72 | 4.72 | 4.33 | 18.37 | 20.05 | 20.05 |
| 9 | #8ac2f9 | 2.63 | 4.11 | 4.11 | 4.11 | 2.63 | 11.17 | 17.43 / 17.25 | 17.43 |
| b | #e08570 | 1.83 | 3.74 | 3.74 | 3.74 | 1.83 | 7.76 | 15.86 / 15.52 | 15.86 |
| c | #70ad84 | 1.88 | 3.8 | 3.8 | 3.8 | 1.88 | 8 | 16.13 / 15.79 | 16.13 |
| d | #668edb | 1.52 | 3.62 | 3.62 | 3.62 | 1.52 | 6.46 | 15.36 / 14.95 | 15.36 |
| e | #f5c2cc | 3.17 | 4.33 | 4.33 | 4.33 | 3.17 | 13.47 | 18.38 | 18.38 |
| f | #ffff75 | 4.67 | 4.83 | 4.83 | 4.83 | 4.67 | 19.81 | 20.52 | 20.52 |
| g | #f690f6 | 2.41 | 3.98 | 3.98 | 3.98 | 2.41 | 10.24 | 16.89 / 16.68 | 16.89 |
| h | #c69c78 | 1.99 | 3.85 | 3.85 | 3.85 | 1.99 | 8.43 | 16.34 / 16.06 | 16.34 |
| i | #84d6f5 | 3.04 | 4.26 | 4.26 | 4.26 | 3.04 | 12.92 | 18.09 | 18.09 |
| j | #bd78d2 | 1.6 | 3.63 | 3.63 | 3.63 | 1.6 | 6.78 | 15.42 / 15.04 | 15.42 |
| l | #f98987 | 2.11 | 3.84 | 3.84 | 3.84 | 2.11 | 8.96 | 16.32 / 16.09 | 16.32 |
| m | #93cf96 | 2.73 | 4.15 | 4.15 | 4.15 | 2.73 | 11.61 | 17.64 / 17.43 | 17.64 |
| n | #8ac2f9 | 2.63 | 4.11 | 4.11 | 4.11 | 2.63 | 11.17 | 17.43 / 17.25 | 17.43 |
| o | #fbb7b6 | 2.96 | 4.24 | 4.24 | 4.24 | 2.96 | 12.55 | 18.01 / 17.8 | 18.01 |
| p | #bfe3c0 | 3.52 | 4.46 | 4.46 | 4.46 | 3.52 | 14.96 | 18.93 | 18.93 |
| q | #c5e0fc | 3.64 | 4.5 | 4.5 | 4.5 | 3.64 | 15.44 | 19.09 | 19.09 |
| r | #cc6d6b | 1.41 | 3.51 | 3.51 | 3.51 | 1.41 | 5.97 | 14.92 / 14.56 | 14.92 |
| s | #82a583 | 1.8 | 3.75 | 3.75 | 3.75 | 1.8 | 7.66 | 15.94 / 15.72 | 15.94 |
| t | #6b9bcc | 1.69 | 3.69 | 3.69 | 3.69 | 1.69 | 7.19 | 15.65 / 15.34 | 15.65 |

| Keys | cell color | default | stroke 2px | halo 4px | halo 6px | bold | black | black, stroke 2px | black, halo 4px |
|---|---|---|---|---|---|---|---|---|---|
| 8+9 | #fdf38b | 4.33 / 2.63 | 4.67 / 4.11 | 4.72 / 4.11 | 4.72 / 4.11 | 4.33 / 2.63 | 18.37 / 11.17 | 19.84 / 17.43 | 20.05 / 17.43 |
| 7+m | #f98887 | 2.1 | 3.84 | 3.84 | 3.84 | 2.1 | 8.9 | 16.32 | 16.32 |
| d+f | #668edb | 1.52 | 3.66 | 3.62 | 3.62 | 1.52 | 6.46 | 15.52 / 15.36 | 15.36 |
| 1+3 | #e6e6e6 | 3.96 / 1.16 | 4.54 / 3.24 | 4.62 / 3.24 | 4.62 / 3.24 | 3.96 / 1.16 | 16.83 / 3.66 | 19.26 / 13.75 | 19.6 / 13.75 |
| j+9 | #8ac2f9 | 2.63 / 1.6 | 4.11 / 3.63 | 4.11 / 3.63 | 4.11 / 3.63 | 2.63 / 1.6 | 11.17 / 6.78 | 17.43 / 15.42 | 17.43 / 15.42 |
| 7+4+9 | #d1c2a5 | 2.63 / 2.1 | 4.27 / 3.84 | 4.11 / 3.84 | 4.11 / 3.84 | 2.63 / 2.1 | 11.17 / 8.9 | 18.12 / 16.32 | 17.43 / 16.32 |

| Underlay | cell color | default | stroke 2px | halo 4px | halo 6px | bold | black | black, stroke 2px | black, halo 4px |
|---|---|---|---|---|---|---|---|---|---|
| #cfcfcf | #e7e7e7 | 4 | 4.66 | 4.66 | 4.66 | 4 | 16.98 | 19.77 / 19.6 | 19.77 |
| #ffff00 | #ffff7f | 4.68 | 4.84 | 4.84 | 4.84 | 4.68 | 19.86 | 20.56 | 20.56 |
| #00ff00 | #7fff7f | 3.89 | 4.54 | 4.54 | 4.54 | 3.89 | 16.51 | 19.26 | 19.26 |
| #ff0000 | #ff7f7f | 2.02 | 3.81 | 3.81 | 3.81 | 2.02 | 8.59 | 16.18 / 15.84 | 16.18 |
| #0000ff | #7f7fff | 1.5 | 3.61 | 3.61 | 3.61 | 1.5 | 6.38 | 15.32 / 14.92 | 15.32 |
| #eb7532 | #f5ba98 | 2.91 | 4.24 | 4.24 | 4.24 | 2.91 | 12.36 | 17.98 / 17.73 | 17.98 |
| #800080 | #bf7fbf | 1.65 | 3.7 | 3.7 | 3.7 | 1.65 | 7 | 15.7 / 15.31 | 15.7 |
| #333333 | #999999 | 1.74 | 3.75 | 3.75 | 3.75 | 1.74 | 7.37 | 15.91 / 15.61 | 15.91 |
| #000000 | #000000 | 4.25 | 2.36 | 2.36 | 2.36 | 4.25 | 1 | 10.02 / 9.36 | 10.02 |

## Recommendation

A UI Tweaks option, off by default, **Dark center marks**: black digits and SudokuPad's 2px outline on the center marks.

```css
#svgrenderer #cell-candidates tspan:not(.conflict) { fill: #000; }
#svgrenderer #cell-candidates text { stroke: var(--puzzle-outlines); stroke-width: 2px; }
```

These are the rules the `black, stroke 2px` column measures, word for word, with no `!important`.

- **A conflicting mark must stay red**, hence `:not(.conflict)` (`docs/research/sudokupad-color-tool.md` § Conflicting marks keep
  the digit color). Run here with a given 5 in the row: the mark 4 computes to black and the conflicting 5 stays
  `rgb(179, 58, 58)`.
- **Stroke, not halo:** the stroke needs no filter, and with black digits it measures within 0.5 of the halo on the palette. The
  halo reaches further, which this ratio does not measure. At 2px the stroke takes 0.1% of the ink of a 9-digit
  mark (`digit-outline-halo/README.md` § 1).
- **Color by Digit** colors center marks too. Which of the two wins is for the spec.
- **Not bold,** and no bigger font: an 8- or 9-digit mark has no room to grow.
- **Not measured:** Chris's own screen and browser, a real puzzle's colored regions, and Dark Page.
