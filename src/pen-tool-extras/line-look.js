import { PRESS_END_EVENTS } from '../../lib/press-end.js'
import { HINT_ARROWS_CLASS, HINT_LAYER_ID, HINT_WIDTH, OUTLINE_HOLDER_ID, renderOutlineFilter } from './line-css.js'
import { CELL_UNITS, arrowLineWayOf, arrowRun } from './pen-lines.js'
import { selectedPen } from './pen-pages.js'
import { layerIn } from './pen-tool.js'
import { SVG_NAMESPACE } from './runtime.js'

export function adoptOutline (runtime) {
  const { inForce } = runtime
  const holder = document.getElementById(OUTLINE_HOLDER_ID)
  holder?.remove()
  if (inForce.outline) document.body.insertAdjacentHTML('beforeend', renderOutlineFilter(inForce.outlineWidth))
}

function hintLayer () {
  return layerIn(HINT_LAYER_ID, true)
}

// SudokuPad draws the drag highlight (`.penhint`, also the erase highlight) inside the pen layer; it moves to the layer beside it, so the pen layer's opacity and outline do not touch it.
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
let hintArrows = null

function removeHintArrows () {
  hintArrows?.remove()
  hintArrows = null
}

function hintArrowsPath (path, spacing) {
  return path.slice(1).map((to, i) => arrowRun([path[i].c * CELL_UNITS, path[i].r * CELL_UNITS], [to.c * CELL_UNITS, to.r * CELL_UNITS], HINT_WIDTH, spacing)).join('')
}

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
