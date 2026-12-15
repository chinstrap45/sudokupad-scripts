import { wrapIndex } from '../../lib/wrap-index.js'

// One notch of Chrome's wheel in pixel mode, and what a line of Firefox's wheel (three to a notch) or a page counts as.
export const WHEEL_NOTCH = 100
const WHEEL_LINE = WHEEL_NOTCH / 3
// A trackpad stream is added up until a notch is full; a pause this long, or a turn the other way, drops what was left over.
const WHEEL_PAUSE_MS = 400

// Shift+wheel arrives as a sideways scroll (`deltaY` 0, `deltaX` set), so with Shift the delta is whichever one is set; a sideways swipe without Shift is no step.
/** @param {{ deltaX?: number, deltaY: number, deltaMode?: number, shiftKey?: boolean }} event */
export function wheelDelta (event) {
  const delta = event.deltaY || (event.shiftKey ? event.deltaX : 0)
  return event.deltaMode === 1 ? delta * WHEEL_LINE : event.deltaMode === 2 ? Math.sign(delta) * WHEEL_NOTCH : delta
}

/**
 * @param {{ rest: number, at: number }} state
 * @param {number} delta
 * @param {number} now
 */
export function accumulateWheel ({ rest, at }, delta, now) {
  const kept = now - at > WHEEL_PAUSE_MS || Math.sign(rest) === -Math.sign(delta) ? 0 : rest
  const total = kept + delta
  const steps = Math.trunc(total / WHEEL_NOTCH) || 0
  return { steps, state: { rest: total - steps * WHEEL_NOTCH, at: now } }
}

// `index` is -1 when the current tool is on no button: down then goes to the first, up to the last.
/**
 * @param {number} index
 * @param {number} count
 * @param {number} steps
 */
export const steppedIndex = (index, count, steps) => wrapIndex(index < 0 && steps < 0 ? 0 : index, steps, count)
