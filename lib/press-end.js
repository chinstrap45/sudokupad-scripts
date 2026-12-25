// The events that end a press. SudokuPad's pen tool takes its click from `mouseup` (seen live), and
// a touch ends with `pointerup`, `touchend` and a compatibility `mouseup`, so a layer that drops them drops all four.
export const RELEASE_EVENTS = ['pointerup', 'pointercancel', 'mouseup', 'touchend']
export const PRESS_END_EVENTS = ['pointerup', 'pointercancel']

// Drops the `types` events on `target` for the press that is on now, so a layer that took the press leaves its release and click to nobody.
// It ends once that press's `pointerup` or `pointercancel` has been handled (a later click, one a key makes included, is left alone), or at the next press, for a layer closed by the keyboard.
/**
 * @param {readonly string[]} types
 * @param {EventTarget} [target]
 */
export function dropUntilPressEnds (types, target = window) {
  /** @param {Event} event */
  const drop = (event) => {
    event.preventDefault()
    event.stopImmediatePropagation()
  }
  const stop = () => {
    types.forEach((type) => target.removeEventListener(type, drop, true))
    PRESS_END_EVENTS.forEach((type) => target.removeEventListener(type, end, true))
    target.removeEventListener('pointerdown', stop, true)
  }
  // The click follows its release's `pointerup` in the same task.
  const end = () => setTimeout(stop, 0)
  // `end` goes first: a dropped `pointerup` stops the listeners after it.
  PRESS_END_EVENTS.forEach((type) => target.addEventListener(type, end, true))
  target.addEventListener('pointerdown', stop, true)
  types.forEach((type) => target.addEventListener(type, drop, true))
}
