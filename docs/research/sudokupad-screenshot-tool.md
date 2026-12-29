# SudokuPad's screenshot tool copies what a script draws in the board SVG

Read 2026-11-30 from SudokuPad 0.616.0's served `puzzletools.js` and `feature-screenshot.js` (the live recording's copy), and run once
on the recorded page in headless Chromium through the harness (`openWith`) with Adjustable Grid Labels 0.6.0. Asked by Chris: the
grid labels show up in SudokuPad's screenshots, and they should not.

**Verdict:** the screenshot is a copy of the whole board SVG, so anything a script appends inside `#svgrenderer` is in it. A `<style>`
inside the script's own group, scoped with `svg:not(#svgrenderer)`, hides the group in the screenshot and nowhere else.

## How a screenshot is made

- The Screenshot dialog (`FeatureScreenshot`) calls `PuzzleTools.puzzleToSvg({ width, height, trim, showselection })`. Project 9x9's
  feature and the thumbnails use the same function.
- `puzzleToSvg` serializes `Framework.app.svgRenderer.svgElem` with `XMLSerializer`. Before it serializes, it strips the root's
  `id`, `class`, `style`, `width`, `height` and `viewBox`, then sets its own; it puts them back afterwards. Every child stays, the
  script's groups included.
- It prepends one `<style>` to the SVG's `defs`, made from the page's style rules that match a fixed set of patterns, with
  `#svgrenderer` rewritten to `svg`. A rule a script adds to the page's head does not come along unless it matches those patterns: its text must start with a cell class such as
  `.cell-given` (UI Tweaks' Digit size, #2033), and it is dropped when nothing in the SVG matches it. The map and Puzzle History's pictures call the same function.
- SudokuPad hides its own cell selection the same way: with Show Selection off, it adds `#cell-highlights { display: none; }` to that
  style.
- The dialog then adds the page's classes for four settings (`nogrid`, `dashedgrid`, `hidecolours`, `selection`) to the picture's root, by a text
  replace that runs to the last quote on the first line of the serialized board (read 2026-12-28 from SudokuPad 0.621.1, #2303). SudokuPad's own
  board has a line break after its root tag, so that quote ends the root's `class`. An element a script puts first in the board with no line break
  before it takes the classes in its own last attribute, and the picture shows a grid the page hides. Adjustable Grid Labels' frame under Dark
  Page did, so it has a line break before it. A puzzle load in the tab removes the board's elements and leaves its text nodes, so the script
  keeps hold of that line break and moves the one node.

## Run on the page

| Check | Result |
| --- | --- |
| Labels on the page | 36 `text` elements in `#adjustable-grid-labels` |
| That group in `puzzleToSvg`'s output | yes |
| The serialized root | no `id`, an empty `class`, `viewBox="-64 -64 704 704"` |
| Dark pixels in a 400×400 render of the screenshot | 10034 |
| The same, with `<style>svg:not(#svgrenderer) #adjustable-grid-labels { display: none; }</style>` prepended inside the group | 8952 |
| The same, with the group itself set to `display: none` | 8952 |
| The group's computed `display` on the page with that style in place | `inline` (still shown) |
| `svgRenderer.getContentBounds()`, which Trim Whitespace uses | the same with the group shown and hidden, so a hidden group still leaves its room in a trimmed picture (§ Trim Whitespace) |

So the scoped style removes exactly what hiding the group removes, and the page keeps its labels. A `<style>` element inside an
inline SVG applies to the whole document, so the selector must name the group; `svg:not(#svgrenderer)` keeps it off the live board,
whose root keeps its id.

## Trim Whitespace

Read and run 2026-12-29 on SudokuPad 0.621.1, 9x9, labels on 2 sides (#2314).

- With `trim`, `puzzleToSvg` sets the copy's `viewBox` from `svgRenderer.getContentBounds()`, called after it took the root's `id` off, plus 1.5 units on each side. Without it the copy keeps the page's `viewBox`.
- `getContentBounds` joins the `getBBox` of the root and of every element in it. Chromium gives what is inside a group under `display: none` its size (a shape that is itself `display: none` is 0x0), so hiding the group is
  not enough: the trimmed 512 px picture had a blank strip of 26 px at the top and the left, and of 39 px on every side with labels on 4 sides. Firefox left none.
- It passes over an element with no `getBBox` method, so Adjustable Grid Labels wraps it and takes that method off its own hidden elements for the length of one measurement, and off SudokuPad's own row and column labels,
  which the script hides (12 px at the left and 15 px at the top with them on).
- The dialog takes the picture's shape (width to height) from the same bounds, but on the page, where the labels show and count, so on a grid that is not square the trimmed drawing was centered between two strips: 20 px
  above and below on a 4x12 with labels on 4 sides, 48 px at the left and right on a 12x4, in both browsers. It sets the shape in the dialog's `setOption`, at its opening and with a new width or height, not when Trim
  is switched. The script wraps that too: with Trim on, the labels are hidden while the shape is taken, and it is taken again when Trim is switched.
- Taking the root's `id` off to measure the board as the copy is measured does not work outside `puzzleToSvg`: SudokuPad's `#svgrenderer` styles go with it, and a digit's box then reaches 9 units past the grid.

## Not checked

- Whether other scripts' drawings reach the screenshot. Text Anywhere's notes, Pen Tool Extras' marks and Color by Digit's colors
  may be wanted there; nobody has ruled.
- The PNG download path end to end (`downloadSvgToFormat`); it starts from the same `puzzleToSvg` string.
