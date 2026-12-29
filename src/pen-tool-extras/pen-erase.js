/** @typedef {import('./runtime.js').Runtime} Runtime */
/** @typedef {import('./pen-tool.js').PenTool} PenTool */
/** @typedef {import('./pen-lines.js').Act} Act */
/** @typedef {import('./pen-lines.js').Rc} Rc */
/** @typedef {import('./pen-lines.js').Erase} Erase */
import { PRIMARY_BUTTON, SECONDARY_HELD } from '../../lib/basics.js'
import { trackPointer } from '../../lib/pointer-session.js'
import { pressIsClaimed } from '../../lib/press-claim.js'
import { holdsMark, penValuesOf } from './mark-rules.js'
import { crossPoint, crossTo, eraseActs, lineAtPoint, lineIdentityOf, lineSegmentsOf } from './pen-lines.js'
import { cellPixels, isEraseButton, lendPen, marksAtPointNow, overGridInPenTool, pointerRc, sendActs, stockClickActsAt, withOwnProperty } from './pen-tool.js'

// A corner is taken only when it holds a mark, ticked or not, so a mark drawn before its box was
// unticked still erases, and an empty corner leaves the edge or cell middle there to be found.
/**
 * @param {PenTool} tool
 * @param {(...args: any[]) => any} stockClick SudokuPad's own `clickCell`.
 * @param {Rc} point
 */
function heldMarksAt (tool, stockClick, point) {
  const { marks } = marksAtPointNow(point, holdsMark, () => stockClickActsAt(tool, stockClick, point))
  if (marks === null) return null
  const present = penValuesOf(marks.cell)
  const values = marks.values.filter((value) => present.includes(value))
  return values.length ? { cell: marks.cell, values } : null
}

/** @param {Rc} firstPoint */
function startErase (firstPoint) {
  return { segments: lineSegmentsOf(Framework.app.puzzle.cells), lines: new Set(), marks: new Map(), at: firstPoint }
}

/**
 * @param {PenTool} tool
 * @param {Erase} erase
 */
function finishErase (tool, erase) {
  const marks = [...erase.marks].map(([cell, values]) => ({ cell, values: [...values] }))
  const acts = eraseActs([...erase.lines], marks, (row, col) => Framework.app.grid.getCell(row, col))
  tool.actStart()
  // The tool's `currentPath` may be a drag cut short by a key, not this erase, when the step that drops one (`installLineDrop`) is off, so the arrow lines' send must not split these acts along it.
  withOwnProperty(tool, 'currentPath', null, () => sendActs(tool, acts))
}

// A right press over the grid in the pen tool starts an erase and has its default prevented, which stops SudokuPad's own draw; a prevented `pointerdown` also stops the browser sending `mousedown` and `mouseup`, and so SudokuPad's `clickCell` (checked live).
// The press's own coordinates are hit-tested, not SudokuPad's cached pointer position, which a dialog stops updating.
// The browser's menu stays shut: Linux raises it on the press and Windows on the release, wherever the drag ended, so a right press owes it one refusal.
/**
 * @param {Runtime} runtime
 * @param {SudokuPadApp} app
 * @param {PenTool} tool
 * @param {(...args: any[]) => any} sudokupadClick SudokuPad's own `clickCell`.
 */
export function installPenErase (runtime, app, tool, sudokupadClick) {
  const { steps } = runtime
  /** @param {Rc} point */
  const marksAt = (point) => heldMarksAt(tool, sudokupadClick, point)
  /** @type {Erase | null} */
  let erase = null
  let menuOwed = false
  // A press that was not over the grid (just off its edge) still reaches `clickCell` on the release: it makes no mark.
  steps.penErase.wrap(tool, 'clickCell', (stock, ...args) => isEraseButton(runtime, runtime.lastButton) ? undefined : stock(...args))
  // A press an open menu or edit mode takes off the grid (lib/press-claim.js) erases nothing.
  /** @param {PointerEvent} event */
  const erasePress = (event) => isEraseButton(runtime, event.button) && !pressIsClaimed() && overGridInPenTool(app, event)
  const resetErase = () => { erase = null; menuOwed = false }
  window.addEventListener('pointerdown', steps.penErase.bind((event) => {
    resetErase()
    if (!erasePress(event)) return
    // The point is read before the default is prevented, so a failure leaves the press to SudokuPad.
    const point = pointerRc(event)
    event.preventDefault()
    const started = startErase(point)
    erase = started
    menuOwed = true
    crossPoint(marksAt, started, point, cellPixels())
    // A `pointerup` comes only once the last button is up, whichever it is, so a drag with a second button pressed ends at that release.
    trackPointer(window, {
      move: steps.penErase.bind((moveEvent) => {
        if (erase === started && (moveEvent.buttons & SECONDARY_HELD)) {
          crossTo(marksAt, started, pointerRc(moveEvent), cellPixels())
        }
      }, resetErase),
      end: steps.penErase.bind((endEvent) => {
        if (erase !== started) return
        erase = null
        if (endEvent.type === 'pointercancel') return
        crossTo(marksAt, started, pointerRc(endEvent), cellPixels())
        finishErase(tool, started)
      }, resetErase)
    })
  }, resetErase), true)
  // Escape, a lost window or the pen tool exiting (a tool key) each drop the erase: the release then finds none and sends nothing, and the menu is still owed its refusal.
  const dropErase = () => { erase = null }
  window.addEventListener('keydown', steps.penErase.bind((event) => {
    if (event.key === 'Escape') dropErase()
  }, resetErase), true)
  window.addEventListener('blur', steps.penErase.bind(dropErase, resetErase))
  // Not one of the step's needs: without `handleToolExit` only this cancel is missing, and the erase still works.
  if (typeof tool.handleToolExit === 'function') {
    steps.penErase.wrap(tool, 'handleToolExit', (stock, ...args) => {
      dropErase()
      return stock(...args)
    })
  }
  document.addEventListener('contextmenu', steps.penErase.bind((event) => {
    const overGrid = runtime.inForce.eraseClicks && overGridInPenTool(app, event)
    if (overGrid || menuOwed) event.preventDefault()
    menuOwed = false
  }, resetErase), true)
}

// The pen of the line at `point`, or null: only a pen line lends its color, never a mark (Chris, 2026-12-17).
/** @param {Rc} point */
function penAtPoint (point) {
  const line = lineAtPoint(lineSegmentsOf(Framework.app.puzzle.cells), point, cellPixels())
  return line === null ? null : lineIdentityOf(line.color) || null
}

// SudokuPad reads `selectedColor` when it draws a drag's preview and when it sends the drag, so the pressed line's pen is lent to
// the tool for those two calls alone: the selected pen never changes, and a press that draws nothing clicks with it. Installed
// after the other wraps, so the arrow lines read the lent pen too.
/**
 * @param {Runtime} runtime
 * @param {SudokuPadApp} app
 * @param {PenTool} tool
 */
export function installDragColor (runtime, app, tool) {
  const { steps } = runtime
  /**
   * @param {import('./pen-tool.js').Stock} stock
   * @param {any[]} args The arguments of SudokuPad's own method.
   */
  const borrow = (stock, ...args) => runtime.lentPen === null ? stock(...args) : withOwnProperty(tool, 'selectedColor', runtime.lentPen, () => stock(...args))
  steps.dragColor.wrap(tool, 'drawLineHint', borrow)
  steps.dragColor.wrap(tool, 'actSend', borrow)
  // A press that ends in a click drew nothing, so the click is the selected pen's.
  steps.dragColor.wrap(tool, 'clickCell', (stock, ...args) => {
    lendPen(runtime, null)
    return stock(...args)
  })
  window.addEventListener('pointerdown', steps.dragColor.bind((event) => {
    lendPen(runtime, null)
    if (!runtime.inForce.dragColor || event.button !== PRIMARY_BUTTON || pressIsClaimed() || !overGridInPenTool(app, event)) return
    lendPen(runtime, penAtPoint(pointerRc(event)))
  }, () => { lendPen(runtime, null) }), true)
}
