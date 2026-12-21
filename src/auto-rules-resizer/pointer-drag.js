// The pane's corner drag: it starts on the primary button and ends on release, Escape, a lost pointer, a move with no button held, or the window losing focus.
import { CAPTURE, trackPointer } from '../../lib/pointer-session.js'
import { PRIMARY_BUTTON, PRIMARY_HELD } from '../../lib/basics.js'

// A hand dragging sideways drifts a few px up or down.
const VERTICAL_DEAD_PX = 4

// Move and release are heard on the window, so a fast drag that outruns the corner holds. `onEnd(committed)` runs once when the drag ends:
// true for a release after a move, false for a release with no move, Escape, a lost pointer, a move with no button held or a blur (#1229). A press that is not the primary button, or comes while a drag is under way, starts nothing.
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
      if (!dragging) return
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

export { watchCornerDrag }
