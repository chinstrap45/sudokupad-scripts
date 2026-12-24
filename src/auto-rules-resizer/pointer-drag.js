// The pane's corner drag.
import { CAPTURE, trackPointer } from '../../lib/pointer-session.js'
import { PRIMARY_BUTTON, PRIMARY_HELD } from '../../lib/basics.js'
import { HELD_REPEAT_MS } from '../../lib/panel.js'

// A hand dragging sideways drifts a few px up or down.
const VERTICAL_DEAD_PX = 4

// Move and release are heard on the window, so a fast drag that outruns the corner holds. `onEnd(committed)` runs once when the drag ends:
// true for a release after a move, false for any other end: a release with no move, Escape, a lost pointer, a move with no button held, a blur (#1229).
/**
 * @param {HTMLElement} corner
 * @param {PageWindow} win
 * @param {(dx: number, dy: number) => void} onMove
 * @param {(on: boolean) => void} onActive
 * @param {(committed: boolean) => unknown} [onEnd]
 */
function watchCornerDrag (corner, win, onMove, onActive, onEnd = () => {}) {
  let dragging = false
  corner.addEventListener('pointerdown', (e) => {
    if (e.button !== PRIMARY_BUTTON || dragging) return
    dragging = true
    e.preventDefault()
    let x = e.clientX
    let y = e.clientY
    let inDeadZone = true
    let moved = false
    const finish = (committed) => {
      dragging = false
      stop()
      win.removeEventListener('keydown', escape, CAPTURE)
      win.removeEventListener('blur', lost)
      onActive(false)
      onEnd(committed)
    }
    const escape = (k) => {
      if (k.key !== 'Escape') return
      k.preventDefault()
      k.stopPropagation()
      finish(false)
    }
    const lost = () => finish(false)
    const stop = trackPointer(win, {
      move: (m) => {
        if (!(m.buttons & PRIMARY_HELD)) return finish(false)
        const dx = m.clientX - x
        x = m.clientX
        if (Math.abs(m.clientY - e.clientY) >= VERTICAL_DEAD_PX) inDeadZone = false
        const dy = inDeadZone ? 0 : m.clientY - y
        if (!inDeadZone) y = m.clientY
        if (dx || dy) {
          moved = true
          onMove(dx, dy)
        }
      },
      end: (up) => finish(moved && up.type === 'pointerup')
    })
    win.addEventListener('keydown', escape, CAPTURE)
    win.addEventListener('blur', lost)
    onActive(true)
  })
}

// The A buttons' hold (#1235): a press steps at once, `HELD_REPEAT_MS` later it steps every `REPEAT_EVERY_MS` at a steady rate (not the shared ramp, which
// would cross the font's range of about 14 px in under a second). A step can move the bar from under a still pointer (a pane that grows upward carries it up),
// so `pointerleave` is not the end: a move to another place that is off the button's box now is. `onEnd` runs once when the hold ends, if it stepped: on release, a cancelled pointer,
// a blur, the pointer moving off the button, or the button graying (`isGrayed`) at the end of the range. A press on a grayed button does nothing.
const REPEAT_EVERY_MS = 100
/**
 * @param {HTMLElement} button
 * @param {PageWindow} win
 * @param {() => void} onStep
 * @param {() => void} onEnd
 * @param {() => boolean} isGrayed
 */
function watchFontHold (button, win, onStep, onEnd, isGrayed) {
  let holding = false
  let wait = null
  let every = null
  button.addEventListener('pointerdown', (e) => {
    if (e.button !== PRIMARY_BUTTON || holding || isGrayed()) return
    holding = true
    const finish = () => {
      holding = false
      clearTimeout(wait)
      clearInterval(every)
      stop()
      win.removeEventListener('blur', finish)
      onEnd()
    }
    const step = () => {
      if (isGrayed()) return finish()
      onStep()
      if (isGrayed()) finish()
    }
    let { clientX: x, clientY: y } = e
    const stop = trackPointer(win, {
      move: (m) => {
        if (m.clientX === x && m.clientY === y) return // the browser's own move after a layout change
        x = m.clientX
        y = m.clientY
        const box = button.getBoundingClientRect()
        if (x < box.left || x > box.right || y < box.top || y > box.bottom) finish()
      },
      end: finish
    })
    win.addEventListener('blur', finish)
    step()
    if (holding) wait = setTimeout(() => { step(); if (holding) every = setInterval(step, REPEAT_EVERY_MS) }, HELD_REPEAT_MS)
  })
}

export { watchCornerDrag, watchFontHold }
