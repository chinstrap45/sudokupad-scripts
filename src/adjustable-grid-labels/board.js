import { LIGHT_TEXT, isTransparent, parseColor, textColorFor } from '../../lib/color-math.js'
import { darkPageColor } from '../../lib/page-style-watch.js'
import { BOARD_SELECTOR, FRAME_ID } from './labels.js'
import { SOLVER_LAYER_IDS } from '../../lib/sudokupad.js'
import { HALO_LAYER_ID } from '../../lib/ui-tweaks-halo.js'
import { GIVENS_LAYER_ID, GRID_LAYER_ID, GROUP_ID, NUMBERS_ID, PEN_LAYER_ID, SUDOKUPAD_LABELS_ID, SVG_NS } from './names.js'

// A page color that takes light text, by Dark Page's own test, is a dark page. No variable, or one that is not a color, is no Dark Page.
export function darkPage () {
  const color = darkPageColor()
  return color !== '' && parseColor(color) !== null && textColorFor(color) === LIGHT_TEXT
}

// SudokuPad's `clearAllLayers` on a puzzle load empties a group but leaves it in place; it is made again if anything removed it.
/**
 * @param {SVGSVGElement} svg
 * @param {string} id
 * @param {Element | null} before what a group made now goes under; null for the top
 * @returns {SVGGraphicsElement}
 */
function ownGroup (svg, id, before) {
  /** @type {Element | null} */
  let group = document.getElementById(id)
  if (!group || group.parentNode !== svg) {
    group?.remove()
    group = document.createElementNS(SVG_NS, 'g')
    group.id = id
    svg.insertBefore(group, before)
  }
  return /** @type {SVGGraphicsElement} */ (group)
}
// The bands go under the solver's marks, so they never hide half of a pen mark on the grid's border (#2230). The numbers stay last on the board: SudokuPad's emoji replacement puts the board's texts back by position at
// a Restart (`start` in page.js), and a change in how many numbers there are would put them, or a mark, in the place of a mark that comes after them.
/** @param {SVGSVGElement} svg */
export const labelGroup = (svg) => ownGroup(svg, GROUP_ID, svg.querySelector(`#${PEN_LAYER_ID}`))
/** @param {SVGSVGElement} svg */
export const numberGroup = (svg) => ownGroup(svg, NUMBERS_ID, null)

// Whether the puzzle drew a shape to be seen. A color or a stroke's width is the one written on the shape, else its computed one, which also carries a group's. Opacity, `display` and `visibility` count only as
// written on the shape or the groups around it, up to `topmost`: SudokuPad's Hide Colours makes colored cells transparent through the page's style sheet, and they come back with no redraw of the labels (#2170).
const STROKED_TAGS = ['rect', 'circle', 'ellipse', 'path', 'polygon', 'polyline', 'line']
const PAINTED_TAGS = [...STROKED_TAGS, 'text']
const written = (/** @type {Element} */ at, /** @type {string} */ name) => /** @type {SVGElement} */ (at).style.getPropertyValue(name) || at.getAttribute(name)
const isZero = (/** @type {Element} */ at, /** @type {string} */ name) => Number.parseFloat(written(at, name) ?? '') === 0
const paintOf = (/** @type {Element} */ at, /** @type {string} */ name) => written(at, name) || window.getComputedStyle(at).getPropertyValue(name)
const shows = (/** @type {Element} */ at, /** @type {'fill' | 'stroke'} */ paint) => paintOf(at, paint) !== 'none' && !isTransparent(paintOf(at, paint)) && !isZero(at, paint + '-opacity')
const shownStroke = (/** @type {Element} */ at) => (shows(at, 'stroke') ? Number.parseFloat(paintOf(at, 'stroke-width')) || 0 : 0)
/**
 * @param {Element} element
 * @param {Element} topmost
 */
function drawnToBeSeen (element, topmost) {
  for (let at = /** @type {Element | null} */ (element); at; at = at === topmost ? null : at.parentElement) {
    if (written(at, 'display') === 'none' || written(at, 'visibility') === 'hidden' || isZero(at, 'opacity')) return false
  }
  if (!PAINTED_TAGS.includes(element.tagName)) return true
  return shows(element, 'fill') || shownStroke(element) !== 0
}

// The shapes among `elements`: not a container, not a tspan, and nothing in a definition, which is never drawn where it is. `hidden` lists what else a member may not be inside.
/**
 * @param {Element[]} elements
 * @param {string} [hidden]
 */
function membersOf (elements, hidden = '') {
  return /** @type {SVGGraphicsElement[]} */ (elements).filter((member) => !['g', 'svg', 'a', 'switch'].includes(member.tagName) && !member.parentElement?.closest('text' + hidden) && typeof member.getBBox === 'function')
}

// What the puzzle draws in the board SVG, as boxes in board units: not the solver's marks, UI Tweaks' digit halo (its copies of the texts), the script's groups or SudokuPad's own (hidden) row and column labels. A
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
  // A pen stroke or a digit never moves the labels.
  const skipped = [GROUP_ID, NUMBERS_ID, FRAME_ID, SUDOKUPAD_LABELS_ID, HALO_LAYER_ID, ...SOLVER_LAYER_IDS]
  // A `getBBox` leaves the stroke out, so `half` its width is added on every side.
  /**
   * @param {SVGGraphicsElement} element
   * @param {number} [half]
   */
  const boxOf = (element, half = 0) => {
    const bare = element.getBBox()
    const [x, y, width, height] = [bare.x - half, bare.y - half, bare.width + 2 * half, bare.height + 2 * half]
    const own = element.getScreenCTM()
    if (!own) return []
    const matrix = toBoard.multiply(own)
    const corners = [[x, y], [x + width, y], [x, y + height], [x + width, y + height]].map(([cx, cy]) => new window.DOMPoint(cx, cy).matrixTransform(matrix))
    const xs = corners.map((c) => c.x)
    const ys = corners.map((c) => c.y)
    return [{ x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) }]
  }
  const inGrid = (/** @type {{ x: number, y: number, width: number, height: number }} */ box) => box.x + box.width / 2 >= 0 && box.x + box.width / 2 <= cols * cellSize && box.y + box.height / 2 >= 0 && box.y + box.height / 2 <= rows * cellSize
  // How far a box inside the grid stands from the grid's nearest edge; under 0 for one that reaches past it.
  const gapOf = (/** @type {{ x: number, y: number, width: number, height: number }} */ box) => Math.min(box.x, box.y, cols * cellSize - box.x - box.width, rows * cellSize - box.y - box.height)
  const strokedBox = (/** @type {SVGGraphicsElement} */ shape) => boxOf(shape, STROKED_TAGS.includes(shape.tagName) ? shownStroke(shape) / 2 : 0)
  // A layer inside the grid moves nothing, so it is taken whole, beside the few shapes in it whose stroke may pass the edge; one that reaches past the grid is judged shape by shape (#2170). That keeps the cost off a
  // puzzle whose art stays in the grid. The stroke of the grid's own lines is left to `halfOuterBorder`.
  /** @param {SVGGraphicsElement} layer */
  const shapesOf = (layer) => {
    const [whole] = boxOf(layer)
    if (!whole) return []
    const gap = gapOf(whole)
    const isGrid = layer.id === GRID_LAYER_ID
    if (gap >= 0 && isGrid) return [whole]
    const stroked = strokedIn(layer)
    const elements = gap < 0 ? allIn(layer) : stroked.filter((element) => writtenHalf(element) > gap).flatMap((element) => [element, ...allIn(element)])
    const members = membersOf(elements, ', defs, clipPath, mask, pattern, symbol, marker')
    // A shape further inside than the widest stroke written in the layer moves nothing, seen or not, and its style, which is slow to read, is left alone. Only the `stroke-width` attribute is looked for: SudokuPad
    // writes a shape's width as one, and puts it in a style on a text alone, whose stroke does not count.
    const widest = widestHalf(stroked)
    const boxes = (gap < 0 && members.length === 0 ? [layer] : members).flatMap((member) => {
      const bare = boxOf(member)
      if (bare.every((box) => gapOf(box) >= widest)) return bare
      if (!drawnToBeSeen(member, layer)) return []
      return isGrid ? bare : strokedBox(member)
    })
    return gap < 0 ? boxes : [whole, ...boxes]
  }
  // Not every child is graphics: the filter below drops one with no `getBBox`.
  return /** @type {SVGGraphicsElement[]} */ ([...svg.children]).filter((child) => !skipped.includes(child.id) && typeof child.getBBox === 'function').flatMap((child) => {
    if (child.id !== GIVENS_LAYER_ID) return shapesOf(child)
    return membersOf(allIn(child)).flatMap((member) => strokedBox(member).filter((box) => member.tagName !== 'text' || !inGrid(box)))
  })
}

const allIn = (/** @type {Element} */ root) => [...root.querySelectorAll('*')]
const strokedIn = (/** @type {Element} */ root) => [...root.querySelectorAll('[stroke-width]')]
const writtenHalf = (/** @type {Element} */ element) => (Number.parseFloat(element.getAttribute('stroke-width') ?? '') || 0) / 2
const widestHalf = (/** @type {Element[]} */ elements) => elements.reduce((widest, element) => Math.max(widest, writtenHalf(element)), 0)

// Half the width of the puzzle's outer border, in board units: the widest stroke SudokuPad draws in its grid layer, which is the box's border, centred on the grid's
// edge.
/** @param {SVGSVGElement} svg */
export function halfOuterBorder (svg) {
  const layer = svg.querySelector(`#${GRID_LAYER_ID}`)
  return layer ? widestHalf(strokedIn(layer)) : 0
}

// What the script draws in the board SVG.
const OWN_IDS = [GROUP_ID, NUMBERS_ID, FRAME_ID]

// SudokuPad's Screenshot copies the whole board SVG (docs/research/sudokupad-screenshot-tool.md), so what the script draws there would be in every screenshot.
// The copy's root has no id, so a rule scoped to `svg:not(#svgrenderer)` hides the labels and the Dark Page frame there only; the style travels inside the
// group, which the copy keeps whole.
const SCREENSHOT_CSS = `${OWN_IDS.map((id) => `svg:not(${BOARD_SELECTOR}) #${id}`).join(', ')} { display: none; }`
export function screenshotRule () {
  const style = document.createElementNS(SVG_NS, 'style')
  style.textContent = SCREENSHOT_CSS
  return style
}

const isHidden = (/** @type {Element} */ element) => window.getComputedStyle(element).display === 'none'

// The Screenshot's Trim Whitespace measures the box of every element of the copy, and Chromium gives what is inside a hidden group its size (#2314). An element with no `getBBox` is passed over. They are not taken out of
// the board for it, since that would wake what watches the board for changes. While the labels show, on the page, they count: the board is fitted around them.
/**
 * @template T
 * @param {SVGSVGElement} svg
 * @param {() => T} measure
 * @returns {T}
 */
export function measuredWithoutHiddenLabels (svg, measure) {
  const hidden = (/** @type {string[]} */ ids) => ids.flatMap((id) => [...svg.querySelectorAll(`#${id}`)]).filter(isHidden)
  const own = hidden(OWN_IDS)
  if (own.length === 0) return measure()
  // The script hides SudokuPad's own labels while its own are on.
  const unmeasured = [...own, ...hidden([SUDOKUPAD_LABELS_ID])].flatMap((element) => [element, ...allIn(element)])
  unmeasured.forEach((element) => Object.assign(element, { getBBox: undefined }))
  try {
    return measure()
  } finally {
    unmeasured.forEach((element) => Reflect.deleteProperty(element, 'getBBox'))
  }
}

// Through an adopted style sheet, which changes no element, so nothing that watches the page or the board wakes; nothing is painted before it is taken off again.
/**
 * @template T
 * @param {() => T} measure
 * @returns {T}
 */
function withLabelsHidden (measure) {
  const sheet = new window.CSSStyleSheet()
  sheet.replaceSync(`${OWN_IDS.map((id) => `#${id}`).join(', ')} { display: none !important; }`)
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
  try {
    return measure()
  } finally {
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter((adopted) => adopted !== sheet)
  }
}

// SudokuPad's Trim Whitespace, with no room for the labels: neither in the copy's bounds, nor in the picture's shape, which the dialog takes from the board on the page and which would center the drawing between two strips on
// a grid that is not square.
/**
 * @param {Feature} feature
 * @param {any} renderer
 * @param {any} screenshot SudokuPad's screenshot feature
 */
export function trimWithoutLabels (feature, renderer, screenshot) {
  feature.wrap(renderer, 'getContentBounds', (stock, ...args) => measuredWithoutHiddenLabels(renderer.getElem(), () => stock(...args)))
  feature.wrap(screenshot, 'setOption', (stock, ...args) => {
    const [key, value] = args
    const setAll = () => {
      stock(...args)
      // SudokuPad sets the shape only with a width or a height.
      if (key === 'trim') stock('width', screenshot.options.width)
    }
    return (key === 'trim' ? value : screenshot.options.trim) ? withLabelsHidden(setAll) : setAll()
  })
}
