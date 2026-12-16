// The two pointer helpers of the pane's corners: a trailing call, and a corner drag that ends on release, Escape or a lost pointer.
import { CAPTURE, trackPointer } from '../../lib/pointer-session.js'

/**
 * @param {() => unknown} fn
 * @param {number} ms
 * @param {(fn: () => void, ms: number) => unknown} [schedule]
 * @param {(timer: any) => void} [cancel]
 */
function makeTrailing (fn, ms, schedule = setTimeout, cancel = clearTimeout) {
  let timer = null
  return () => {
    cancel(timer)
    timer = schedule(() => {
      timer = null
      fn()
    }, ms)
  }
}

// A hand dragging sideways drifts a few px up or down.
const VERTICAL_DEAD_PX = 4

// Move and release are heard on the window, so a fast drag that outruns the corner holds. `onEnd(committed)` runs once when the drag ends:
// true for a release after a move, false for a release with no move, Escape or a lost pointer (#1229).
/**
 * @param {HTMLElement} corner
 * @param {PageWindow} win
 * @param {(dx: number, dy: number) => void} onMove
 * @param {(on: boolean) => void} onActive
 * @param {(committed: boolean) => unknown} [onEnd]
 */
function watchCornerDrag (corner, win, onMove, onActive, onEnd = () => {}) {
  corner.addEventListener('pointerdown', (e) => {
    e.preventDefault()
    let x = e.clientX
    let y = e.clientY
    let inDeadZone = true
    let moved = false
    const finish = (committed) => {
      stop()
      win.removeEventListener('keydown', escape, CAPTURE)
      onActive(false)
      onEnd(committed)
    }
    const escape = (k) => {
      if (k.key !== 'Escape') return
      k.preventDefault()
      k.stopPropagation()
      finish(false)
    }
    const stop = trackPointer(win, {
      move: (m) => {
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
    onActive(true)
  })
}

export { makeTrailing, watchCornerDrag }
