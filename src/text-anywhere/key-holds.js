import { HELD_TICK_MS, heldSliderSteps, sliderKeyHold } from '../../lib/panel.js'
import { NUDGING_CLASS } from './constants.js'
import { NUDGE_PX, NUDGE_SHIFT_PX, nudgeStep } from './drag.js'
import { boardMap, dialogIsOpen, notesLayer } from './page.js'

/** @type {Record<string, number[]>} */
export const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
/** @type {Record<string, boolean>} */
export const DELETE_KEYS = { Delete: true, Backspace: true }

/** @param {import('./types.js').Deps} deps */
export function createKeyHolds ({ state, parts }) {
  /**
   * @param {number[]} direction
   * @param {number} step
   */
  function nudgeSelected (direction, step) {
    const map = boardMap()
    if (!map) return
    const moved = parts.board.movedBy(state.selected.map((index) => ({ index, note: state.puzzleNotes[index] })), direction.map((v) => v * step), map)
    if (!moved.every(({ middle }) => parts.board.reachable(middle))) return
    parts.saving.startHold()
    parts.board.place(moved, map)
    parts.board.keepDrawnPoints(state.selected, map)
    hideChrome()
    parts.noteList.redraw()
    // Below one device pixel a nudge is finer than the grid, and rounding to it would take a tap back to where it began.
    if (NUDGE_PX * window.devicePixelRatio >= 1) parts.board.snapToPixels(state.selected)
  }
  // The outline and the handles are hidden while arrow keys nudge, so the notes are easier to line up by eye, and come back CHROME_BACK_MS after the last nudge or on a pointer move.
  const CHROME_BACK_MS = 300
  /** @type {ReturnType<typeof setTimeout> | null} */
  let chromeTimer = null
  function hideChrome () {
    notesLayer().classList.add(NUDGING_CLASS)
    clearTimeout(chromeTimer)
    chromeTimer = setTimeout(showChrome, CHROME_BACK_MS)
  }
  function showChrome () {
    if (chromeTimer === null) return
    clearTimeout(chromeTimer)
    chromeTimer = null
    notesLayer().classList.remove(NUDGING_CLASS)
  }
  // A move or a resize holds its notes as they were at the press, so a nudge, or a size key's hold, still running ends there with its one mark.
  function endNudge () {
    stopHold()
    parts.saving.releaseHeld()
  }
  /** @type {Set<string>} */
  const heldArrows = new Set()
  let holdStart = 0
  /** @type {ReturnType<typeof setInterval> | null} */
  let holdTimer = null
  function stopHold () {
    clearInterval(holdTimer)
    holdTimer = null
    heldArrows.clear()
  }
  function repeatNudge () {
    if (state.selected.length === 0) return stopHold()
    const step = nudgeStep(Date.now() - holdStart, state.holdShift)
    if (step === 0) return
    const direction = [...heldArrows].reduce(([x, y], key) => [x + ARROWS[key][0], y + ARROWS[key][1]], [0, 0])
    nudgeSelected(direction, step)
  }
  /**
   * @param {string} key
   * @param {boolean} shift
   */
  function pressArrow (key, shift) {
    nudgeSelected(ARROWS[key], shift ? NUDGE_SHIFT_PX : NUDGE_PX)
    if (heldArrows.size === 0) {
      holdStart = Date.now()
      holdTimer = setInterval(repeatNudge, HELD_TICK_MS)
    }
    heldArrows.add(key)
  }
  // With nothing selected a hold steps the next note's size. A dialog stops it, as Pen Tool Extras' thickness hold: a step behind this script's own dialog would be undone by its Save.
  // The code of the size key whose hold is running: only its release ends the hold's one undo mark, so any other key coming up (a diagonal nudge's, a Shift's, one pressed in a slider drag) leaves it open.
  /** @type {string | null} */
  let sizeKey = null
  const sizeHold = sliderKeyHold((hold) => {
    if (state.textBox || state.drag || state.resizing || dialogIsOpen()) {
      endSizeHold()
      return sizeHold.stop()
    }
    const steps = heldSliderSteps(Date.now() - hold.start)
    if (steps > 0) parts.looks.stepSize(hold.direction, steps)
  })
  /**
   * @param {string} code
   * @param {number} direction
   */
  function pressSizeKey (code, direction) {
    parts.looks.stepSize(direction)
    sizeKey = code
    sizeHold.press(code, direction)
  }
  function endSizeHold () {
    sizeKey = null
    parts.saving.releaseHeld()
  }
  // An arrow's release ends the nudge even when a stopHold (Escape, a click off the notes) already emptied heldArrows, which leaves the hold open.
  /** @param {KeyboardEvent} event */
  function releaseKey (event) {
    sizeHold.release(event.code)
    if (event.code === sizeKey) endSizeHold()
    heldArrows.delete(event.key)
    if (heldArrows.size > 0 || !ARROWS[event.key]) return
    endNudge()
  }

  function stopSizeHold () {
    sizeKey = null
    sizeHold.stop()
  }
  // An edit with a mark of its own (an erase, a delete, a tick, an opened note) works on the notes as they are: no arrow or size hold goes on under it, and the hold's
  // release sends no second mark from the notes as they were before it.
  function endHolds () {
    endNudge()
    stopSizeHold()
  }

  return { endNudge, endHolds, stopHold, stopSizeHold, showChrome, pressArrow, pressSizeKey, releaseKey }
}
