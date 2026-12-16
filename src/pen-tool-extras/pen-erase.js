import { PRIMARY_BUTTON, SECONDARY_HELD } from '../../lib/basics.js'
import { trackPointer } from '../../lib/pointer-session.js'
import { pressIsClaimed } from '../../lib/press-claim.js'
import { holdsMark, penValuesOf } from './mark-rules.js'
import { crossPoint, crossTo, eraseActs, lineAtPoint, lineIdentityOf, lineSegmentsOf } from './pen-lines.js'
import { cellPixels, isEraseButton, lastButton, lendPen, lentPen, marksAtPointNow, overGridInPenTool, pointerRc, sendActs, stockClickActsAt, withOwnProperty } from './pen-tool.js'
import { inForce } from './settings.js'

// A corner is taken only when it holds a mark, ticked or not, so a mark drawn before its box was
// unticked still erases, and an empty corner leaves the edge or cell middle there to be found.
function heldMarksAt (tool, stockClick, point) {
  const { marks } = marksAtPointNow(point, holdsMark, () => stockClickActsAt(tool, stockClick, point))
  if (marks === null) return null
  const present = penValuesOf(marks.cell)
  const values = marks.values.filter((value) => present.includes(value))
  return values.length ? { cell: marks.cell, values } : null
}

function startErase (firstPoint) {
  return { segments: lineSegmentsOf(Framework.app.puzzle.cells), lines: new Set(), marks: new Map(), at: firstPoint }
}

function finishErase (tool, erase) {
  const marks = [...erase.marks].map(([cell, values]) => ({ cell, values: [...values] }))
  const acts = eraseActs([...erase.lines], marks, (row, col) => Framework.app.grid.getCell(row, col))
  tool.actStart()
  // The tool's `currentPath` may be a drag cut short by a key, not this erase, so the arrow lines' send must not split these acts along it.
  withOwnProperty(tool, 'currentPath', null, () => sendActs(tool, acts))
}

// A right press over the grid in the pen tool starts an erase and has its default prevented, which stops SudokuPad's own draw. A prevented `pointerdown` also stops the browser sending `mousedown`, `mouseup` and so SudokuPad's `clickCell` (checked live), so no pen mark or drag
// follows.
// The press's own coordinates are hit-tested, not SudokuPad's cached pointer position, which a dialog stops updating.
// The browser's menu stays shut: Linux raises it on the press, over the grid, and Windows on the release, wherever the drag ended, so a right press owes it one refusal.
export function installPenErase (runtime, app, tool, sudokupadClick) {
  const { steps } = runtime
  const marksAt = (point) => heldMarksAt(tool, sudokupadClick, point)
  let erase = null
  let menuOwed = false
  // A press that was not over the grid (just off its edge) still reaches `clickCell` on the release: it makes no mark.
  steps.penErase.wrap(tool, 'clickCell', (stock, ...args) => isEraseButton(lastButton) ? undefined : stock(...args))
  // A press an open menu or edit mode takes off the grid (lib/press-claim.js) erases nothing.
  const erasePress = (event) => isEraseButton(event.button) && !pressIsClaimed() && overGridInPenTool(app, event)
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
    const overGrid = inForce.eraseClicks && overGridInPenTool(app, event)
    if (overGrid || menuOwed) event.preventDefault()
    menuOwed = false
  }, resetErase), true)
}

// The pen of the line or mark at `point`, a line first as the right click erase takes it, or null.
function penAtPoint (tool, stockClick, point) {
  const line = lineAtPoint(lineSegmentsOf(Framework.app.puzzle.cells), point, cellPixels())
  if (line !== null) return lineIdentityOf(line.color) || null
  const mark = heldMarksAt(tool, stockClick, point)
  if (mark === null) return null
  const held = mark.cell.pen.find((valueColor) => valueColor[0] === mark.values[0])
  return lineIdentityOf(held.slice(1)) || null
}

// SudokuPad reads `selectedColor` when it draws a drag's preview and when it sends the drag, so the pressed line's pen is lent to
// the tool for those two calls alone: the selected pen never changes, and a press that draws nothing clicks with it. Installed
// after the other wraps, so the arrow lines read the lent pen too.
export function installDragColor (runtime, app, tool, sudokupadClick) {
  const { steps } = runtime
  const borrow = (stock, ...args) => lentPen === null ? stock(...args) : withOwnProperty(tool, 'selectedColor', lentPen, () => stock(...args))
  steps.dragColor.wrap(tool, 'drawLineHint', borrow)
  steps.dragColor.wrap(tool, 'actSend', borrow)
  // A press that ends in a click drew nothing, so the click is the selected pen's.
  steps.dragColor.wrap(tool, 'clickCell', (stock, ...args) => {
    lendPen(null)
    return stock(...args)
  })
  window.addEventListener('pointerdown', steps.dragColor.bind((event) => {
    lendPen(null)
    if (!inForce.dragColor || event.button !== PRIMARY_BUTTON || pressIsClaimed() || !overGridInPenTool(app, event)) return
    lendPen(penAtPoint(tool, sudokupadClick, pointerRc(event)))
  }, () => { lendPen(null) }), true)
}
