import { HELD_TICK_MS, heldSliderSteps, sliderKeyHold } from '../../lib/slider-keys.js'
import { NUDGING_CLASS } from './constants.js'
import { NUDGE_PX, NUDGE_SHIFT_PX, nudgeStep } from './drag.js'
import { boardMap, dialogIsOpen, notesLayer } from './page.js'

export const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
export const DELETE_KEYS = { Delete: true, Backspace: true }

// What a key press or a held key does to the selected notes or the next size.
/** @param {import('./types.js').Deps} deps */
export function createKeyHolds ({ state, parts }) {
  function nudgeSelected (direction, step) {
    const map = boardMap()
    const moved = parts.board.movedBy(state.selected.map((index) => ({ index, note: state.puzzleNotes[index] })), direction.map((v) => v * step), map)
    if (!moved.every(({ middle }) => parts.board.reachable(middle))) return
    parts.saving.startHold()
    parts.board.place(moved, map)
    parts.board.keepDrawnPoints(state.selected, map)
    state.nudged = true
    hideChrome()
    parts.noteList.redraw()
    // Below one device pixel a nudge is finer than the grid, and rounding to it would take a tap back to where it began.
    if (NUDGE_PX * window.devicePixelRatio >= 1) parts.board.snapToPixels(state.selected)
  }
  // The outline and the handles are hidden while arrow keys nudge, so the notes are easier to line up by eye, and come back CHROME_BACK_MS after the last nudge or on a pointer move.
  const CHROME_BACK_MS = 300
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
  function saveNudge () {
    if (!state.nudged) return
    state.nudged = false
    parts.saving.releaseHeld()
  }
  // A move or a resize holds its notes as they were at the press, so a nudge still running ends there.
  function endNudge () {
    stopHold()
    saveNudge()
  }
  const heldArrows = new Set()
  let holdStart = 0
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
  function pressArrow (key, shift) {
    nudgeSelected(ARROWS[key], shift ? NUDGE_SHIFT_PX : NUDGE_PX)
    if (heldArrows.size === 0) {
      holdStart = Date.now()
      holdTimer = setInterval(repeatNudge, HELD_TICK_MS)
    }
    heldArrows.add(key)
  }
  // With nothing selected a hold steps the next note's size. A dialog stops it, as Pen Tool Extras' thickness hold: a step behind this script's own dialog would be undone by its Save.
  const sizeHold = sliderKeyHold((hold) => {
    if (state.textBox || state.drag || state.resizing || dialogIsOpen()) return sizeHold.stop()
    const steps = heldSliderSteps(Date.now() - hold.start)
    if (steps > 0) parts.looks.stepSize(hold.direction, steps)
  })
  function pressSizeKey (code, direction) {
    parts.looks.stepSize(direction)
    sizeHold.press(code, direction)
  }
  function releaseKey (event) {
    sizeHold.release(event.code)
    parts.saving.releaseHeld()
    heldArrows.delete(event.key)
    if (heldArrows.size > 0) return
    endNudge()
  }

  const stopSizeHold = () => sizeHold.stop()

  return { endNudge, stopHold, saveNudge, stopSizeHold, showChrome, pressArrow, pressSizeKey, releaseKey }
}
