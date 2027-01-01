/* eslint-env browser */
import { groupToPick } from './lines.js'
import { groupsOf } from './link.js'
import { LIST_SELECTOR, ON_CLASS, pickedGroup, pickGroup } from './list.js'

const BOARD = 'svg.SudokuSvg'
// The puzzle's cells are in the units of the first scaled group of the board's drawing; the pan and zoom are on the groups above it.
const GRID = `${BOARD} > g > g[transform^="scale("]`
const STARTS = ['pointerdown', 'mousedown', 'touchstart']
const MOVES = ['pointermove', 'mousemove', 'touchmove']
const ENDS = ['pointerup', 'pointercancel', 'mouseup', 'click', 'dblclick', 'touchend', 'touchcancel', 'contextmenu']

/** The cell at a press, read through the board's own transform, so it holds with the board zoomed or moved. @param {{ clientX: number, clientY: number }} press @returns {{ x: number, y: number } | undefined} */
export function cellAtPress (press) {
  const matrix = /** @type {SVGGraphicsElement | null} */ (document.querySelector(GRID))?.getScreenCTM()
  if (!matrix) return undefined
  const point = new DOMPoint(press.clientX, press.clientY).matrixTransform(matrix.inverse())
  return { x: Math.floor(point.x), y: Math.floor(point.y) }
}

/**
 * While a linked card is open, a press on the board only picks a line: the press never reaches the app, so no cell changes, and the group
 * holding the pressed cell is the one picked (the next one, on a press where lines cross). With no linked card open, the board is the app's own.
 * @param {import('./link.js').SudokuMakerApi} api
 */
export function guardBoard (api) {
  let holding = false
  /** @type {{ form: Element, index: number } | undefined} the group the press in hand picks, once its button is up */
  let pending
  /** @param {Event} event */
  const stop = (event) => {
    event.stopImmediatePropagation()
    event.preventDefault()
  }
  /** @param {Event} event */
  const onEvent = (event) => {
    const onBoard = event.target instanceof Element && event.target.closest(BOARD) !== null
    // The selected card only: the app keeps the card a setter has just left in the page for a while, and a line is drawn on the board while the lines element's card is the open one.
    const form = document.querySelector(`.ConstraintEditorUI.selected .${ON_CLASS}`)
    const list = form?.querySelector(LIST_SELECTOR)
    if (STARTS.includes(event.type)) {
      if (!onBoard || !form || !(list instanceof HTMLElement)) return
      holding = true
      stop(event)
      if (event.type === 'pointerdown' && /** @type {PointerEvent} */ (event).button === 0) {
        const index = groupAt(api, form, list, /** @type {PointerEvent} */ (event))
        pending = index >= 0 ? { form, index } : undefined
      }
    } else if (MOVES.includes(event.type)) {
      if (holding) stop(event)
    } else if (ENDS.includes(event.type) && (holding || (onBoard && form))) {
      if (event.type === 'pointerup' || event.type === 'pointercancel') {
        holding = false
        // The app's tab takes a click only once the press is over, in Chromium and in Firefox: not inside the press, and not while its button is down.
        const pick = event.type === 'pointerup' ? pending : undefined
        pending = undefined
        if (pick) setTimeout(() => pickGroup(pick.form, pick.index), 0)
      }
      stop(event)
    }
  }
  for (const type of [...STARTS, ...MOVES, ...ENDS]) addEventListener(type, onEvent, { capture: true, passive: false })
}

/** The group a press picks: -1 for none. @param {import('./link.js').SudokuMakerApi} api @param {Element} form @param {HTMLElement} list @param {PointerEvent} press */
function groupAt (api, form, list, press) {
  const puzzle = api.getPuzzle()
  const custom = puzzle?.allConstraints.find((element) => element.id === Number(list.dataset.custom))
  const at = cellAtPress(press)
  const cell = puzzle && at ? puzzle.helpers.cellIds.getIdFromCoordsSafe(at) : undefined
  return custom && cell !== undefined ? groupToPick(groupsOf(custom), cell, pickedGroup(form)) : -1
}
