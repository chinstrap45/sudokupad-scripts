/** @typedef {import('./pen-lines.js').Rc} Rc */
/** @typedef {import('./runtime.js').Runtime} Runtime */
/** @typedef {import('./pen-tool.js').PenTool} PenTool */
import { isFirefox } from '../../lib/browser.js'
import { PEN_HINT_LAYER_ID } from '../../lib/pen-marks.js'
import { PRESS_END_EVENTS } from '../../lib/press-end.js'
import { HINT_ARROWS_CLASS, HINT_WIDTH, OUTLINE_FILTER_ID, OUTLINE_HOLDER_ID, OUTLINE_REGION, renderOutlineFilter } from './line-css.js'
import { CELL_UNITS, arrowLineWayOf, arrowRun } from './pen-lines.js'
import { selectedPen } from './pen-pages.js'
import { layerIn } from './pen-tool.js'
import { PEN_LAYER, SVG_NAMESPACE } from './runtime.js'

/** @param {Runtime} runtime */
export function adoptOutline (runtime) {
  const { inForce } = runtime
  const holder = document.getElementById(OUTLINE_HOLDER_ID)
  holder?.remove()
  if (inForce.outline) document.body.insertAdjacentHTML('beforeend', renderOutlineFilter(inForce.outlineWidth))
}

// Firefox leaves a stroke taken off the filtered pen layer on the screen, often until the next stroke (#2347), and a change to the filter makes it paint the layer again. The width changes by one unit, far past
// any grid, so nothing looks different; the layer itself is not touched, so nothing that watches the board sees a change. The observer reports a whole Undo at once, however many strokes it takes off.
export function repaintRemovedStrokes () {
  const layer = document.querySelector(PEN_LAYER)
  // With no pen layer nothing is outlined, so there is nothing to repaint.
  if (!layer || !isFirefox()) return
  new window.MutationObserver((records) => {
    const filter = document.getElementById(OUTLINE_FILTER_ID)
    // The line preview is moved from the pen layer to its own, still in the page: no stroke went.
    if (!filter || !records.some(({ removedNodes }) => [...removedNodes].some((node) => !node.isConnected))) return
    const { size } = OUTLINE_REGION
    filter.setAttribute('width', String(filter.getAttribute('width') === String(size) ? size + 1 : size))
  }).observe(layer, { childList: true, subtree: true })
}

function hintLayer () {
  return layerIn(PEN_HINT_LAYER_ID, true)
}

// SudokuPad draws the drag highlight (`.penhint`, also the erase highlight) inside the pen layer; it moves to the layer beside it, so the pen layer's opacity and outline do not touch it.
/**
 * @param {Runtime} runtime
 * @param {PenTool} tool
 */
export function installHintLayer (runtime, tool) {
  const { steps } = runtime
  steps.dragHint.wrap(tool, 'drawLineHint', function (stock, ...args) {
    stock(...args)
    const layer = hintLayer()
    if (layer && this.linePart && this.linePart.parentNode !== layer) layer.appendChild(this.linePart)
    drawHintArrows(runtime, this, layer, args[0])
  })
  // SudokuPad removes the hint itself on the release's `mouseup`, and the arrowheads go with the press.
  PRESS_END_EVENTS.forEach((type) => window.addEventListener(type, () => steps.dragHint.run(removeHintArrows), true))
}

// The hint is one fat stroke whatever the pen, so an arrow pen's drag shows its arrowheads beside it, sized for the hint's width.
/** @type {SVGPathElement | null} */
let hintArrows = null

function removeHintArrows () {
  hintArrows?.remove()
  hintArrows = null
}

/**
 * @param {Rc[]} path
 * @param {number} spacing
 */
function hintArrowsPath (path, spacing) {
  return path.slice(1).map((to, i) => arrowRun([path[i].c * CELL_UNITS, path[i].r * CELL_UNITS], [to.c * CELL_UNITS, to.r * CELL_UNITS], HINT_WIDTH, spacing)).join('')
}

/**
 * @param {Runtime} runtime
 * @param {PenTool} tool
 * @param {Element | null} layer
 * @param {unknown} path A drag's path when it is one.
 */
function drawHintArrows (runtime, tool, layer, path) {
  const pen = selectedPen()
  if (!layer || !tool.linePart || tool.eraseMode || arrowLineWayOf(pen) === null || !Array.isArray(path) || path.length < 2) return removeHintArrows()
  if (hintArrows === null) {
    hintArrows = document.createElementNS(SVG_NAMESPACE, 'path')
    hintArrows.setAttribute('class', `${HINT_ARROWS_CLASS} pencolor-${pen}`)
    layer.appendChild(hintArrows)
  }
  hintArrows.setAttribute('d', hintArrowsPath(path, runtime.inForce.arrowSpacing))
}
