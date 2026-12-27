import { LIGHT_TEXT, isTransparent, parseColor, textColorFor } from '../../lib/color-math.js'
import { darkPageColor } from '../../lib/page-style-watch.js'
import { BOARD_SELECTOR, FRAME_ID } from './labels.js'
import { HALO_LAYER_ID } from '../../lib/ui-tweaks-halo.js'
import { GIVENS_LAYER_ID, GROUP_ID, SOLVER_LAYER_IDS, SUDOKUPAD_LABELS_ID, SVG_NS } from './names.js'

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

// Whether the puzzle drew a shape to be seen. A color or a stroke's width is the one written on the shape, else its computed one, which also carries a group's. Opacity, `display` and `visibility` count only as
// written on the shape or the groups around it, up to `topmost`: SudokuPad's Hide Colours makes colored cells transparent through the page's style sheet, and they come back with no redraw of the labels (#2170).
const PAINTED_TAGS = ['rect', 'circle', 'ellipse', 'path', 'polygon', 'polyline', 'line', 'text']
/**
 * @param {Element} element
 * @param {Element} topmost
 */
function drawnToBeSeen (element, topmost) {
  const written = (/** @type {Element} */ at, /** @type {string} */ name) => /** @type {SVGElement} */ (at).style.getPropertyValue(name) || at.getAttribute(name)
  const isZero = (/** @type {Element} */ at, /** @type {string} */ name) => Number.parseFloat(written(at, name) ?? '') === 0
  for (let at = /** @type {Element | null} */ (element); at; at = at === topmost ? null : at.parentElement) {
    if (written(at, 'display') === 'none' || written(at, 'visibility') === 'hidden' || isZero(at, 'opacity')) return false
  }
  if (!PAINTED_TAGS.includes(element.tagName)) return true
  const drawn = (/** @type {string} */ name) => written(element, name) || window.getComputedStyle(element).getPropertyValue(name)
  const shows = (/** @type {string} */ paint) => drawn(paint) !== 'none' && !isTransparent(drawn(paint)) && !isZero(element, paint + '-opacity')
  return shows('fill') || (shows('stroke') && Number.parseFloat(drawn('stroke-width')) !== 0)
}

// The shapes inside `root`: not a container, not a tspan, and nothing in a definition, which is never drawn where it is. `hidden` lists what else a member may not be inside.
/**
 * @param {Element} root
 * @param {string} [hidden]
 */
function membersOf (root, hidden = '') {
  return /** @type {SVGGraphicsElement[]} */ ([...root.querySelectorAll('*')]).filter((member) => !['g', 'svg', 'a', 'switch'].includes(member.tagName) && !member.parentElement?.closest('text' + hidden) && typeof member.getBBox === 'function')
}

// What the puzzle draws in the board SVG, as boxes in board units: not the solver's marks, UI Tweaks' digit halo (its copies of the texts), the script's group or SudokuPad's own (hidden) row and column labels. A
// board with no screen matrix (not rendered) reads as nothing drawn, and a child with none is left out. A given's text box is its line height, not its ink, and in a
// tall font a given in the first or last row has a box past the grid's edge (#2078): a text in the givens layer counts only when its middle is past the grid, as an
// outside clue's is, and then by its whole box.
/**
 * @param {{ children: Iterable<Element>, getScreenCTM: () => { inverse: () => { multiply: (matrix: DOMMatrix) => DOMMatrix } } | null }} svg the board's SVG, or a stand-in that has these two members
 * @param {{ rows: number, cols: number }} grid
 * @param {number} cellSize
 */
export function drawnBoxes (svg, { rows, cols }, cellSize) {
  const toBoard = svg.getScreenCTM()?.inverse()
  if (!toBoard) return []
  const skipped = [GROUP_ID, FRAME_ID, SUDOKUPAD_LABELS_ID, HALO_LAYER_ID, ...SOLVER_LAYER_IDS]
  /** @param {SVGGraphicsElement} element */
  const boxOf = (element) => {
    const { x, y, width, height } = element.getBBox()
    const own = element.getScreenCTM()
    if (!own) return []
    const matrix = toBoard.multiply(own)
    const corners = [[x, y], [x + width, y], [x, y + height], [x + width, y + height]].map(([cx, cy]) => new window.DOMPoint(cx, cy).matrixTransform(matrix))
    const xs = corners.map((c) => c.x)
    const ys = corners.map((c) => c.y)
    return [{ x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) }]
  }
  const inGrid = (/** @type {{ x: number, y: number, width: number, height: number }} */ box) => box.x + box.width / 2 >= 0 && box.x + box.width / 2 <= cols * cellSize && box.y + box.height / 2 >= 0 && box.y + box.height / 2 <= rows * cellSize
  const pastGrid = (/** @type {{ x: number, y: number, width: number, height: number }} */ box) => box.x < 0 || box.y < 0 || box.x + box.width > cols * cellSize || box.y + box.height > rows * cellSize
  // A layer inside the grid moves nothing, so it is taken whole; one that reaches past it is judged shape by shape (#2170), which keeps the cost off a puzzle whose art stays in the grid.
  /** @param {SVGGraphicsElement} layer */
  const shapesOf = (layer) => {
    const whole = boxOf(layer)
    if (!whole.some(pastGrid)) return whole
    const members = membersOf(layer, ', defs, clipPath, mask, pattern, symbol, marker')
    return (members.length === 0 ? [layer] : members).filter((member) => drawnToBeSeen(member, layer)).flatMap(boxOf)
  }
  // Not every child is graphics: the filter below drops one with no `getBBox`.
  return /** @type {SVGGraphicsElement[]} */ ([...svg.children]).filter((child) => !skipped.includes(child.id) && typeof child.getBBox === 'function').flatMap((child) => {
    if (child.id !== GIVENS_LAYER_ID) return shapesOf(child)
    return membersOf(child).flatMap((member) => boxOf(member).filter((box) => member.tagName !== 'text' || !inGrid(box)))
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
