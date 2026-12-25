import { PRESS_END_EVENTS } from './press-end.js'
// Capture phase, so a page handler that stops a release cannot leave the session listening.
// The object form: Node's EventTarget, which the tests use, keeps a listener removed with a bare `true`.
export const CAPTURE = { capture: true }

/**
 * @param {EventTarget} target
 * @param {{ move: (event: any) => void, end?: (event: any) => void }} handlers
 */
export function trackPointer (target, { move, end = () => {} }) {
  /** @param {any} event the press-end event, whatever its type: only handed on */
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
