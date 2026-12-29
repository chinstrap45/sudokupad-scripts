/** @typedef {import('./runtime.js').Runtime} Runtime */
/** @typedef {import('./pen-tool.js').PenTool} PenTool */
/** @typedef {import('./pen-lines.js').Act} Act */
/** @typedef {import('./pen-lines.js').Rc} Rc */
import { trackPointer } from '../../lib/pointer-session.js'
import { pressIsClaimed } from '../../lib/press-claim.js'
import { MARKS_LAYER_ID, MARK_VALUES, addedMark, penValuesOf, planActs, shapePath } from './mark-rules.js'
import { cornerTicked, isEraseButton, layerIn, marksAtPointNow, overGridInPenTool, pointerRc, queuedActs, redrawCells, sendActs, stockClickActsAt, withOwnProperty } from './pen-tool.js'

// A stroke SudokuPad has just added displaces the marks layer, so it goes back as the last child. The cell still holds the same element, so erasing, undo and a redraw remove it from wherever it is.
/**
 * @param {Element | null} part
 * @param {boolean} isMark
 */
function keepMarksAbove (part, isMark) {
  const layer = marksLayer()
  if (!layer) return
  if (isMark && part && part.parentNode !== layer) layer.appendChild(part)
  if (layer.parentNode.lastChild !== layer) layer.parentNode.appendChild(layer)
}

// SudokuPad's own `renderPen` has no case for the values and gives the path no `d`; it copies every option onto the path, so passing `d` is enough.
/**
 * @param {Runtime} runtime
 * @param {any} renderer SudokuPad's SVG renderer.
 */
function wrapRenderPenMarks (runtime, renderer) {
  const { steps } = runtime
  const proto = Object.getPrototypeOf(renderer)
  const size = renderer.constructor.CellSize
  steps.marks.wrap(proto, 'renderPen', function (stock, opts = {}) {
    const mark = addedMark(opts.value, opts.row, opts.col, Framework.app.grid.cols)
    const part = stock(mark === null ? opts : { ...opts, d: this.constructor.rcToPathData([mark.point]) + shapePath(mark.shape, size * 0.125) })
    keepMarksAbove(part, MARK_VALUES.includes(opts.value))
    return part
  })
}

// A click within the corner radius (CORNER_RADIUS, floored for small cells) of a grid corner is a corner click, checked first. Otherwise the original `clickCell` runs unchanged, so its edge-versus-cell hit test decides, with its `actSend` held back to see the actions it queued; they still go out through `actSend`, one group per click, so one undo reverses one click.
// A right click with the erase on is left to the erase; with it off it steps the mark, as SudokuPad's own right click (which acts as a left click) does.
/**
 * @param {Runtime} runtime
 * @param {PenTool} tool
 * @param {() => void} original SudokuPad's own `clickCell`.
 */
function wrapClickCell (runtime, tool, original) {
  const { steps } = runtime
  steps.marks.wrap(tool, 'clickCell', function (stock, ...args) {
    if (isEraseButton(runtime, runtime.lastButton)) return stock(...args)
    // SudokuPad's own `clickCell` hit-tests `getInputRc()`, the pointer in cell units, and so does this.
    // Only SudokuPad's own call is inside `stock.sudokupad`, so the unsent-acts throw of `queuedActs` is the script's and switches marks off.
    const { marks, corner, queued } = marksAtPointNow(this.getInputRc(), () => cornerTicked(runtime), () => queuedActs(this, () => stock.sudokupad(() => original.apply(this, args), false)))
    if (marks === null) {
      if (queued !== null) stock.sudokupad(() => sendActs(this, queued))
      return
    }
    const plan = marks.plan(penValuesOf(marks.cell), runtime.inForce.marks)
    if (plan === null) return
    // A corner's acts start their own group: SudokuPad's click, which starts one, did not run.
    stock.sudokupad(() => {
      if (corner) this.actStart()
      sendActs(this, planActs(marks.cell, plan))
    })
  })
}

// SudokuPad calls `clickCell` only for a press that moved under `App.DoubleInputDistance` (6 px), and a pen line needs about 0.7 of a cell: a press between the two did nothing.
// It counts as a click when no line was sent and every point of it hits the same target; that is tested after the release, since SudokuPad's own click would disturb a drag in progress.
/**
 * @param {Runtime} runtime
 * @param {SudokuPadApp} app
 * @param {PenTool} tool
 * @param {() => void} sudokupadClick
 */
function installSlidClick (runtime, app, tool, sudokupadClick) {
  const { steps } = runtime
  /** @param {Rc} point */
  const targetAt = (point) => {
    const { marks, corner } = marksAtPointNow(point, () => cornerTicked(runtime), () => stockClickActsAt(tool, sudokupadClick, point))
    return marks === null ? null : `${corner}:${marks.cell.row},${marks.cell.col}:${marks.values.join()}`
  }
  /** @type {{ at: PointerEvent, point: Rc, path: Rc[], sent: boolean } | null} */
  let press = null
  // A line along one edge stays on one target, so a line sent is what ends the press as a click.
  steps.marks.wrap(tool, 'actSend', (stock, ...args) => {
    if (press) press.sent = true
    return stock(...args)
  })
  window.addEventListener('pointerdown', steps.marks.bind((event) => {
    press = null
    if (event.button !== 0 || pressIsClaimed() || !overGridInPenTool(app, event)) return
    const point = pointerRc(event)
    const mine = { at: event, point, path: [point], sent: false }
    press = mine
    trackPointer(window, {
      move: steps.marks.bind((moveEvent) => {
        if (press === mine) mine.path.push(pointerRc(moveEvent))
      }, () => { press = null }),
      end: steps.marks.bind((endEvent) => {
        // The tool is read at the release: Shift's keyup can come before the timer below, and the pen is the tool again by then (#2114).
        const toolAtRelease = app.tool
        // SudokuPad takes its click from the release's `mouseup`, which follows this `pointerup` in the same task.
        setTimeout(steps.marks.bind(() => {
          if (press !== mine) return
          press = null
          const moved = Math.hypot(endEvent.clientX - mine.at.clientX, endEvent.clientY - mine.at.clientY)
          if (endEvent.type !== 'pointerup' || mine.sent || runtime.lineCancelled || toolAtRelease !== 'pen' || moved < app.constructor.DoubleInputDistance) return
          const targets = new Set([...mine.path, pointerRc(endEvent)].map(targetAt))
          if (targets.size !== 1) return
          withOwnProperty(tool, 'getInputRc', () => mine.point, () => tool.clickCell())
        }, () => { press = null }), 0)
      }, () => { press = null })
    })
  }, () => { press = null }), true)
}

// Wrapped after the pen erase and the arrow lines, so a mark's click and its rendering come first and the marks layer stays on top of an arrow line.
/**
 * @param {Runtime} runtime
 * @param {SudokuPadApp} app
 * @param {PenTool} tool
 * @param {() => void} sudokupadClick
 */
export function installMarks (runtime, app, tool, sudokupadClick) {
  wrapRenderPenMarks(runtime, app.svgRenderer)
  wrapClickCell(runtime, tool, sudokupadClick)
  installSlidClick(runtime, app, tool, sudokupadClick)
  // Cells drawn before the wrap hold values the old `renderPen` drew as nothing (this script's marks) or in the pen layer (every mark).
  redrawCells((valueColor) => MARK_VALUES.includes(valueColor[0]))
}

function marksLayer () {
  return layerIn(MARKS_LAYER_ID, false)
}
