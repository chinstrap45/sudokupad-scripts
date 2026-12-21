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
13.24, 26.47, 39.71, 52.94 and 66.18 px; with digits rounded, the 6 to 10 digit widths read the same with Large digits on (the
9-digit mark's 65% under Large digits did not change its measured width).

Playwright's Firefox 157 sets the same digits at other widths (#1813), measured the same way, on the recording's board, at viewports
from 800x600 to 2560x1440 and every size from 100 to 150% of SudokuPad's own, the widest reading kept: 1 to 10 digits are 11.92,
23.83, 35.75, 47.67, 59.56, 57.83, 62.63, 63.58, 62.63 and 64.62 px, and under Large digits 1 to 5 are 12.92, 25.83, 38.75, 51.67
and 64.59 and 9 is 58.16. Chromium's widths above are read with digits rounded to whole pixels; § The Chromium sweep has the wider ones it sets without.

## The Chromium sweep (#1826)

2026-12-20, SudokuPad 0.616.0 from the recording, `center-mark-width-sweep.mjs` in this folder: center marks of 6 to 10 digits, with
and without Large digits, at every UI Tweaks step from 105 to 150%, at window sizes from 400x400 to 3840x2160 (cells 23.55 to
212.03 px).

- **The window size changes nothing.** A mark's width over its cell's is the same at every one: Chromium sets the text in board units
  and scales the board.
- **Digit rounding does.** Headless Chromium on Linux rounds each digit to a whole pixel, which is what the first widths were read
  with. Without rounding (`--font-render-hinting=none`), Roboto's 6 to 10 digit marks are 57.80, 62.49, 63.56, 62.51 and 64.42 px in
  a 70.59 px cell (under Large digits 9 is 58.01), against 59.56, 61.77, 61.77, 59.56 and 66.18 rounded. The caps from the first widths let a 9-digit mark run 4.4% past its cell (1.5% in Tahoma).
- **Windows Chrome does not round.** Read in Chris's installed Chrome (headless, Tahoma, forced scale factors 0.67 to 2, one run of text
  per mark, not in the script): 6 to 10 digits are 0.794, 0.860, 0.874, 0.860 and 0.887 of the cell at every factor, and the first
  step that spills is 126, 117, 115, 117 and 113%. The old 9-digit cap, 118%, was past it.

**The caps now** take, for each of 6 to 10 digits, the wider of the two Roboto readings: 118, 112, 111, 112 and 106% (under Large
digits 9 is 118%). The widest mark at each window size, in CSS px, with those caps:

| Window | Roboto, rounded | Tahoma, rounded | Roboto, not rounded | Tahoma, not rounded |
|---|---|---|---|---|
| 400x400 | 23.55 in 23.55 (8 digits at 110%) | 23.55 in 23.55 (8 digits at 110%) | 23.51 in 23.55 (8 digits at 115%) | 22.82 in 23.55 (8 digits at 115%) |
| 500x800 | 52.10 in 52.10 (8 digits at 110%) | 52.10 in 52.10 (8 digits at 110%) | 51.99 in 52.10 (8 digits at 115%) | 50.47 in 52.10 (8 digits at 115%) |
| 600x600 | 35.26 in 35.26 (8 digits at 110%) | 35.26 in 35.26 (8 digits at 110%) | 35.20 in 35.26 (8 digits at 115%) | 34.16 in 35.26 (8 digits at 115%) |
| 800x600 | 47.04 in 47.04 (8 digits at 110%) | 47.04 in 47.04 (8 digits at 110%) | 46.95 in 47.04 (8 digits at 115%) | 45.57 in 47.04 (8 digits at 115%) |
| 1000x700 | 58.82 in 58.82 (8 digits at 110%) | 58.82 in 58.82 (8 digits at 110%) | 58.70 in 58.82 (8 digits at 115%) | 56.98 in 58.82 (8 digits at 115%) |
| 1024x768 | 60.22 in 60.22 (8 digits at 110%) | 60.22 in 60.22 (8 digits at 110%) | 60.11 in 60.22 (8 digits at 115%) | 58.34 in 60.22 (8 digits at 115%) |
| 1200x900 | 70.59 in 70.59 (8 digits at 110%) | 70.59 in 70.59 (8 digits at 110%) | 70.45 in 70.59 (8 digits at 115%) | 68.39 in 70.59 (8 digits at 115%) |
| 1280x720 | 68.03 in 68.03 (8 digits at 110%) | 68.03 in 68.03 (8 digits at 110%) | 67.90 in 68.03 (8 digits at 115%) | 65.91 in 68.03 (8 digits at 115%) |
| 1366x768 | 72.77 in 72.77 (8 digits at 110%) | 72.77 in 72.77 (8 digits at 110%) | 72.63 in 72.77 (8 digits at 115%) | 70.49 in 72.77 (8 digits at 115%) |
| 1600x900 | 86.02 in 86.02 (8 digits at 110%) | 86.02 in 86.02 (8 digits at 110%) | 85.85 in 86.02 (8 digits at 115%) | 83.33 in 86.02 (8 digits at 115%) |
| 1920x1080 | 104.00 in 104.00 (8 digits at 110%) | 104.00 in 104.00 (8 digits at 110%) | 103.80 in 104.00 (8 digits at 115%) | 100.75 in 104.00 (8 digits at 115%) |
| 2560x1440 | 140.03 in 140.03 (8 digits at 110%) | 140.03 in 140.03 (8 digits at 110%) | 139.76 in 140.03 (8 digits at 115%) | 135.66 in 140.03 (8 digits at 115%) |
| 3840x2160 | 212.03 in 212.03 (8 digits at 110%) | 212.03 in 212.03 (8 digits at 110%) | 211.62 in 212.03 (8 digits at 115%) | 205.41 in 212.03 (8 digits at 115%) |

With the caps before #1826:

| Window | Roboto, rounded | Tahoma, rounded | Roboto, not rounded | Tahoma, not rounded |
|---|---|---|---|---|
| 400x400 | 23.55 in 23.55 (8 digits at 110%) | 23.55 in 23.55 (8 digits at 110%) | 24.58 in 23.55 (9 digits at 120%) | 23.91 in 23.55 (9 digits at 120%) |
| 500x800 | 52.10 in 52.10 (8 digits at 110%) | 52.10 in 52.10 (8 digits at 110%) | 54.37 in 52.10 (9 digits at 120%) | 52.88 in 52.10 (9 digits at 120%) |
| 600x600 | 35.26 in 35.26 (8 digits at 110%) | 35.26 in 35.26 (8 digits at 110%) | 36.81 in 35.26 (9 digits at 120%) | 35.80 in 35.26 (9 digits at 120%) |
| 800x600 | 47.04 in 47.04 (8 digits at 110%) | 47.04 in 47.04 (8 digits at 110%) | 49.10 in 47.04 (9 digits at 120%) | 47.75 in 47.04 (9 digits at 120%) |
| 1000x700 | 58.82 in 58.82 (8 digits at 110%) | 58.82 in 58.82 (8 digits at 110%) | 61.39 in 58.82 (9 digits at 120%) | 59.71 in 58.82 (9 digits at 120%) |
| 1024x768 | 60.22 in 60.22 (8 digits at 110%) | 60.22 in 60.22 (8 digits at 110%) | 62.86 in 60.22 (9 digits at 120%) | 61.14 in 60.22 (9 digits at 120%) |
| 1200x900 | 70.59 in 70.59 (8 digits at 110%) | 70.59 in 70.59 (8 digits at 110%) | 73.68 in 70.59 (9 digits at 120%) | 71.66 in 70.59 (9 digits at 120%) |
| 1280x720 | 68.03 in 68.03 (8 digits at 110%) | 68.03 in 68.03 (8 digits at 110%) | 71.01 in 68.03 (9 digits at 120%) | 69.06 in 68.03 (9 digits at 120%) |
| 1366x768 | 72.77 in 72.77 (8 digits at 110%) | 72.77 in 72.77 (8 digits at 110%) | 75.95 in 72.77 (9 digits at 120%) | 73.87 in 72.77 (9 digits at 120%) |
| 1600x900 | 86.02 in 86.02 (8 digits at 110%) | 86.02 in 86.02 (8 digits at 110%) | 89.77 in 86.02 (9 digits at 120%) | 87.32 in 86.02 (9 digits at 120%) |
| 1920x1080 | 104.00 in 104.00 (8 digits at 110%) | 104.00 in 104.00 (8 digits at 110%) | 108.54 in 104.00 (9 digits at 120%) | 105.57 in 104.00 (9 digits at 120%) |
| 2560x1440 | 140.03 in 140.03 (8 digits at 110%) | 140.03 in 140.03 (8 digits at 110%) | 146.15 in 140.03 (9 digits at 120%) | 142.15 in 140.03 (9 digits at 120%) |
| 3840x2160 | 212.03 in 212.03 (8 digits at 110%) | 212.03 in 212.03 (8 digits at 110%) | 221.30 in 212.03 (9 digits at 120%) | 215.24 in 212.03 (9 digits at 120%) |

**Not covered: rounded digits at other device scale factors.** Forced on headless Chromium (0.5 to 3 in steps of 0.05, Roboto),
rounding goes up at some factors and down at others. UI Tweaks' steps then reach 1.125 of the cell (at factor 0.5; 1.000 at factor
1, which the harness runs at), and SudokuPad's own 10-digit mark is 1.042 of it at factor 0.6. No cap above 100% holds at every
factor, so the caps are not set from these. Whether a desktop Linux Chrome rounds this way was not checked. macOS was not measured.

## Windows Firefox (#1825)

2026-12-21, Firefox 162.0 on Windows (headless, driven over WebDriver BiDi by Windows' own Node), the live sudokupad.app (0.621.1)
on the recording's puzzle, board font Tahoma (Windows' own). Taken by `windows-firefox-probe.mjs` in this folder, with the rules
`windows-firefox-css.mjs` prints: UI Tweaks' own center-mark CSS at every step from 105 to 150%, with its Firefox caps
(`FIREFOX_CENTER_MARK_WIDTHS`, measured on Linux in #1813). The marks are the sweep's own: 6 to 9 digits, and 10 as a copy of the
9-digit mark. Window sizes 800x600, 1024x768, 1200x900, 1600x900, 1920x1080 and 2560x1440, at device scales 1, 1.25, 1.5, 1.75
and 2, with and without Large digits: 3,000 readings. At 1366x768 the browser never answered the resize, at every scale, so that
size is missing.

**No mark runs past its cell.** The widest, all at 800x600 and scale 1 (a 47.03 px cell), as a share of the cell:

| Digits | 6 | 7 | 8 | 9 | 9, Large digits | 10 |
|---|---|---|---|---|---|---|
| Text width (`getComputedTextLength`) | 0.969 | 0.963 | 0.969 | 0.963 | 0.966 | 0.966 |
| Drawn box (`getBoundingClientRect`) | 0.994 | 0.988 | 0.994 | 0.989 | 0.991 | 0.992 |

Windows Firefox sets these digits about 3% narrower than Playwright's Firefox did on Linux (10 digits at their 109% cap: 0.966
of the cell here, 0.998 by the Linux widths), so the Linux caps leave room: the tightest is 0.6% of the cell, in the drawn box. Not covered: a headed window (the scale is BiDi's override, not Windows' own
display scaling), 1366x768, and Firefox on macOS.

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
