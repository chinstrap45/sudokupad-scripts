/** @typedef {import('./runtime.js').Runtime} Runtime */
/** @typedef {import('./pen-tool.js').PenTool} PenTool */
/** @typedef {import('./pen-lines.js').Act} Act */
import { LINE_VALUES, arrowLine, arrowLineOf, arrowLineWayOf, holdsLineOfType, lineReplaceActs, splitLineActs } from './pen-lines.js'
import { selectedPen } from './pen-pages.js'
import { redrawCells, withOwnProperty } from './pen-tool.js'
import { SVG_NAMESPACE } from './runtime.js'

// The group carries the classes the line would have had, so the color, the opacity and the eraser's lookups act on it as on any stroke; the arrows' fill is set in CSS, with the group's color.
/**
 * @param {Runtime} runtime
 * @param {any} renderer SudokuPad's SVG renderer.
 * @param {{ value: string, row: number, col: number, className: string }} opts
 * @param {boolean | null} forward
 */
function renderArrowLine (runtime, renderer, opts, forward) {
  const shape = arrowLine(opts.value, forward, opts.row, opts.col, runtime.inForce.thickness, runtime.inForce.arrowSpacing)
  const group = renderer.renderPart({ target: 'cell-pen', type: 'g', attr: { class: opts.className } })
  ;[['line', shape.line], ['arrows', shape.arrows]].forEach(([name, d]) => {
    const path = document.createElementNS(SVG_NAMESPACE, 'path')
    path.setAttribute('d', d)
    if (name === 'line') path.setAttribute('stroke-width', String(shape.lineWidth))
    path.setAttribute('data-arrow-line-part', name)
    group.appendChild(path)
  })
  return group
}

// An arrow's size and spacing are fixed when it is drawn, so a change of thickness, and a wrap that came after the cell was drawn, need a redraw.
/** @param {Runtime} runtime */
export function redrawArrowLines (runtime) {
  const { steps } = runtime
  steps.arrowLines.run(() => redrawCells((valueColor) => LINE_VALUES.includes(valueColor[0]) && arrowLineWayOf(valueColor[1]) !== null))
}

// Only a drag leaves a path; a click's and the right click erase's sends have none.
/** @param {PenTool} tool */
const isDrawingDrag = (tool) => !tool.eraseMode && Array.isArray(tool.currentPath)

// SudokuPad decides erase or draw, and which segments a drag touches, by `cellHasPen`: for the length of those two calls it asks for the drag's line type too.
/**
 * @param {Runtime} runtime
 * @param {PenTool} tool
 */
export function installLineReplace (runtime, tool) {
  const { steps } = runtime
  /**
   * @param {import('./pen-tool.js').Stock} stock
   * @param {any[]} args The arguments of SudokuPad's own method.
   */
  const byType = function (stock, ...args) {
    const stockHasPen = this.cellHasPen
    /**
     * @param {SudokuCell} cell SudokuPad's cell.
     * @param {string} value
     */
    const asStock = (cell, value) => stock.sudokupad(() => stockHasPen.call(this, cell, value), false)
    // `run`, so a throw of the script's own check inside SudokuPad's call turns the step off rather than passing as SudokuPad's.
    /**
     * @param {SudokuCell} cell SudokuPad's cell.
     * @param {string} value
     */
    const typed = (cell, value) => LINE_VALUES.includes(value)
      ? steps.lineReplace.run(() => holdsLineOfType(cell, value, runtime.lentPen ?? selectedPen()), () => asStock(cell, value))
      : asStock(cell, value)
    return withOwnProperty(this, 'cellHasPen', typed, () => stock(...args))
  }
  steps.lineReplace.wrap(tool, 'getEraseMode', byType)
  steps.lineReplace.wrap(tool, 'handleDragEnd', byType)
  // A drag that draws holds a segment only where its type differs.
  steps.lineReplace.wrap(tool, 'actSend', function (stock, ...args) {
    if (isDrawingDrag(this)) this._actList.splice(0, this._actList.length, ...lineReplaceActs(this._actList))
    return stock(...args)
  })
}

// A line dragged with a page 3 pen is stored with the character of the way each segment was dragged: the tool queues its actions (and its path) before `actSend` sends them, so
// they are rewritten there. A drag that erases queues the value alone, which removes the line whichever way it was stored, and is left as it is.
/**
 * @param {Runtime} runtime
 * @param {SudokuPadApp} app
 * @param {PenTool} tool
 */
export function installArrowLines (runtime, app, tool) {
  const { steps } = runtime
  steps.arrowLines.wrap(Object.getPrototypeOf(app.svgRenderer), 'renderPen', function (stock, opts = {}) {
    const forward = arrowLineOf(opts)
    return forward === null ? stock(opts) : renderArrowLine(runtime, this, opts, forward)
  })
  steps.arrowLines.wrap(tool, 'actSend', function (stock, ...args) {
    if (isDrawingDrag(this) && arrowLineWayOf(selectedPen()) !== null) {
      this._actList.splice(0, this._actList.length, ...splitLineActs(this._actList, this.currentPath, selectedPen()))
    }
    return stock(...args)
  })
  redrawArrowLines(runtime)
}
