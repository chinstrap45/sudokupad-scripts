/** @typedef {import('./pen-lines.js').Rc} Rc */
/** @typedef {import('./runtime.js').Runtime} Runtime */
/** @typedef {import('./pen-tool.js').PenTool} PenTool */
import { PEN_HINT_LAYER_ID } from '../../lib/pen-marks.js'
import { PRESS_END_EVENTS } from '../../lib/press-end.js'
import { HINT_ARROWS_CLASS, HINT_WIDTH, OUTLINE_HOLDER_ID, renderOutlineFilter } from './line-css.js'
import { CELL_UNITS, arrowLineWayOf, arrowRun } from './pen-lines.js'
import { selectedPen } from './pen-pages.js'
import { layerIn } from './pen-tool.js'
import { SVG_NAMESPACE } from './runtime.js'

/** @param {Runtime} runtime */
export function adoptOutline (runtime) {
  const { inForce } = runtime
  const holder = document.getElementById(OUTLINE_HOLDER_ID)
  holder?.remove()
  if (inForce.outline) document.body.insertAdjacentHTML('beforeend', renderOutlineFilter(inForce.outlineWidth))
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

// SudokuPad gives a drag's release to the tool chosen by then, so after a tool key, or with Shift, Ctrl or Alt held, the pen tool's drag stays open: its preview stays on the board and the next
// press carries its line on. A bug in SudokuPad's own code, worked around here: a drag still open once SudokuPad has handled the release, or at the next press, is dropped (#2346).
/**
 * @param {Runtime} runtime
 * @param {PenTool} tool
 */
export function installLineDrop (runtime, tool) {
  const { steps } = runtime
  const dropLine = () => {
    // By class: a drag that drew nothing leaves its preview behind with `linePart` already empty.
    document.querySelectorAll('.penhint').forEach((hint) => hint.remove())
    removeHintArrows()
    tool.dragStartPos = undefined
    tool.linePart = undefined
    tool.inputIsDown = false
    tool.lineReset()
  }
  /** @type {number | undefined} */
  let afterRelease
  // The release's `mouseup`, which SudokuPad reads, follows its `pointerup` in the same task.
  PRESS_END_EVENTS.forEach((type) => window.addEventListener(type, () => { afterRelease = window.setTimeout(steps.lineDrop.bind(dropLine), 0) }, true))
  window.addEventListener('pointerdown', steps.lineDrop.bind(() => {
    clearTimeout(afterRelease)
    dropLine()
  }), true)
}
