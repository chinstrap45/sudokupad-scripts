import { PRIMARY_HELD } from './basics.js'
import { PRESS_END_EVENTS } from './press-end.js'
// Capture phase, so a page handler that stops a release cannot leave the session listening.
// The object form: Node's EventTarget, which the tests use, keeps a listener removed with a bare `true`.
export const CAPTURE = { capture: true }

/**
 * @param {EventTarget} target
 * @param {{ move: (event: PointerEvent) => void, end?: (event: PointerEvent) => void }} handlers
 */
export function trackPointer (target, { move, end = () => {} }) {
  /** @param {PointerEvent} event */
  const finish = (event) => {
    stop()
    end(event)
  }
  const stop = () => {
    target.removeEventListener('pointermove', move, CAPTURE)
    PRESS_END_EVENTS.forEach((type) => target.removeEventListener(type, finish, CAPTURE))
  }
  target.addEventListener('pointermove', move, CAPTURE)
  PRESS_END_EVENTS.forEach((type) => target.addEventListener(type, finish, CAPTURE))
  return stop
}

// A drag of the primary button, from its press. `end` runs once: `released` is true for the button's release, with its event, and false for a drag that was cancelled, by the browser, by Escape
// (which the page then does not hear), by the window losing focus, or by a move with no button held, which means it was let go outside the window.
/**
 * @param {PageWindow} win
 * @param {{ move: (event: PointerEvent) => void, end: (released: boolean, event?: PointerEvent) => void }} handlers
 */
export function trackDrag (win, { move, end }) {
  /** @param {boolean} released @param {PointerEvent} [event] */
  const finish = (released, event) => {
    stop()
    win.removeEventListener('keydown', escape, CAPTURE)
    win.removeEventListener('blur', lost)
    end(released, event)
  }
  /** @param {KeyboardEvent} event */
  const escape = (event) => {
    if (event.key !== 'Escape') return
    event.preventDefault()
    event.stopPropagation()
    finish(false)
  }
  const lost = () => finish(false)
  const stop = trackPointer(win, {
    move: (event) => event.buttons & PRIMARY_HELD ? move(event) : finish(false),
    end: (event) => finish(event.type === 'pointerup', event)
  })
  win.addEventListener('keydown', escape, CAPTURE)
  win.addEventListener('blur', lost)
}
