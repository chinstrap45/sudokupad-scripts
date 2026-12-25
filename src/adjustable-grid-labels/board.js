import { LIGHT_TEXT, parseColor, textColorFor } from '../../lib/color-math.js'
import { darkPageColor } from '../../lib/page-style-watch.js'
import { BOARD_SELECTOR, FRAME_ID } from './labels.js'
import { GROUP_ID, SOLVER_LAYER_IDS, SUDOKUPAD_LABELS_ID, SVG_NS } from './names.js'

// A page color that takes light text, by Dark Page's own test, is a dark page. No variable, or one that is not a color, is no Dark Page.
export function darkPage () {
  const color = darkPageColor()
  return color !== '' && parseColor(color) !== null && textColorFor(color) === LIGHT_TEXT
}

// SudokuPad's `clearAllLayers` on a puzzle load empties the group but leaves it in place; it is made again if anything removed it.
/**
 * @param {SVGSVGElement} svg
 * @returns {SVGGraphicsElement}
 */
export function labelGroup (svg) {
  /** @type {Element | null} */
  let group = document.getElementById(GROUP_ID)
  if (!group || group.parentNode !== svg) {
    group?.remove()
    group = document.createElementNS(SVG_NS, 'g')
    group.id = GROUP_ID
    svg.appendChild(group)
  }
  return /** @type {SVGGraphicsElement} */ (group)
}

// What the puzzle draws in the board SVG, as boxes in board units: not the solver's marks, the script's group or SudokuPad's own (hidden) row and column labels. A
// board with no screen matrix (not rendered) reads as nothing drawn, and a child with none is left out.
/** @param {{ children: Iterable<Element>, getScreenCTM: () => { inverse: () => { multiply: (matrix: DOMMatrix) => DOMMatrix } } | null }} svg the board's SVG, or a stand-in that has these two members */
export function drawnBoxes (svg) {
  const toBoard = svg.getScreenCTM()?.inverse()
  if (!toBoard) return []
  const skipped = [GROUP_ID, FRAME_ID, SUDOKUPAD_LABELS_ID, ...SOLVER_LAYER_IDS]
  // Not every child is graphics: the filter below drops one with no `getBBox`.
  return /** @type {SVGGraphicsElement[]} */ ([...svg.children]).filter((child) => !skipped.includes(child.id) && typeof child.getBBox === 'function').flatMap((child) => {
    const { x, y, width, height } = child.getBBox()
    const own = child.getScreenCTM()
    if (!own) return []
    const matrix = toBoard.multiply(own)
    const corners = [[x, y], [x + width, y], [x, y + height], [x + width, y + height]].map(([cx, cy]) => new window.DOMPoint(cx, cy).matrixTransform(matrix))
    const xs = corners.map((c) => c.x)
    const ys = corners.map((c) => c.y)
    return [{ x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) }]
  })
}

// Half the width of the puzzle's outer border, in board units: the widest stroke SudokuPad draws in its grid layer, which is the box's border, centred on the grid's
// edge.
/** @param {SVGSVGElement} svg */
export function halfOuterBorder (svg) {
  const widths = [...(svg.querySelector('#cell-grids')?.querySelectorAll('[stroke-width]') ?? [])].map((element) => Number.parseFloat(element.getAttribute('stroke-width') ?? ''))
  return Math.max(0, ...widths.filter(Number.isFinite)) / 2
}

// SudokuPad's Screenshot copies the whole board SVG (docs/research/sudokupad-screenshot-tool.md), so what the script draws there would be in every screenshot.
// The copy's root has no id, so a rule scoped to `svg:not(#svgrenderer)` hides the labels and the Dark Page frame there only; the style travels inside the
// group, which the copy keeps whole.
const SCREENSHOT_CSS = `svg:not(${BOARD_SELECTOR}) #${GROUP_ID}, svg:not(${BOARD_SELECTOR}) #${FRAME_ID} { display: none; }`
export function screenshotRule () {
  const style = document.createElementNS(SVG_NS, 'style')
  style.textContent = SCREENSHOT_CSS
  return style
}
