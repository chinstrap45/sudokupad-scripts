import { heldRamp } from '../../lib/slider-keys.js'
import { REACH_MARGIN_PX, reachablePoint } from './geometry.js'
/** @import { Rect } from './types.js' */

export const NUDGE_PX = 1
export const NUDGE_SHIFT_PX = 10
export const NUDGE_MAX_PX = 8
export const NUDGE_SHIFT_MAX_PX = 40
// Dragging a note pulls it onto the grid and the other notes. On one axis the dragged note's box spans `lo`..`hi` in screen pixels and its selection outline's line
// lies `reach` past it. The nearest target within SNAP_PX gives the `shift` and the `guide`, where the outline then lies: the grid's `lines` for the outline's line
// (or a cell's middle for the box's middle), or one of `others`' `{ lo, hi }` boxes for the same edge or middle. A tie goes to the first target found, a cell's.
export const SNAP_PX = 4
export const CELL_UNITS = 64
// The grid's lines on one axis, from one cell before the first to one cell after the last: the implied ring of cells round the board, drawn nowhere, that notes snap to too.
/**
 * @param {number} cells
 * @param {(index: number) => number} lineAt
 */
export function gridLines (cells, lineAt) {
  return Array.from({ length: cells + 3 }, (_, i) => lineAt(i - 1))
}
/**
 * @param {number} lo
 * @param {number} hi
 * @param {{ lines: number[], others?: { lo: number, hi: number }[], reach?: number }} targets
 */
export function snapAxis (lo, hi, { lines, others = [], reach = 0 }) {
  const middle = (lo + hi) / 2
  let best = null
  const consider = (from, to, guide) => {
    const shift = to - from
    if (Math.abs(shift) <= SNAP_PX && (!best || Math.abs(shift) < Math.abs(best.shift))) best = { shift, guide }
  }
  if (hi + reach >= lines[0] && lo - reach <= lines[lines.length - 1]) {
    lines.forEach((line, i) => {
      consider(lo - reach, line, line)
      consider(hi + reach, line, line)
      if (i < lines.length - 1) consider(middle, (line + lines[i + 1]) / 2, (line + lines[i + 1]) / 2)
    })
  }
  for (const other of others) {
    consider(lo, other.lo, other.lo - reach)
    consider(hi, other.hi, other.hi + reach)
    consider(middle, (other.lo + other.hi) / 2, (other.lo + other.hi) / 2)
  }
  return best
}
// A drag only snaps while the solver is placing the note: the pointer slower than SNAP_MAX_SPEED px/ms over the last SPEED_WINDOW_MS, as tldraw does.
// `samples` are `[x, y, time]` in ms in order; a pointer that has stood still the whole window has no sample in it, or one.
export const SNAP_MAX_SPEED = 0.5
export const SPEED_WINDOW_MS = 100
// The wait past SPEED_WINDOW_MS before a still pointer's move is drawn again, so the window has surely emptied.
export const SETTLE_SLACK_MS = 20
/**
 * @param {number[][]} samples
 * @param {number} now
 */
export function pointerSpeed (samples, now) {
  const recent = samples.filter(([, , sampled]) => sampled >= now - SPEED_WINDOW_MS)
  if (recent.length < 2) return 0
  const [x, y, sampledAt] = recent[0]
  const [lastX, lastY] = recent[recent.length - 1]
  return Math.hypot(lastX - x, lastY - y) / Math.max(now - sampledAt, 1)
}
/**
 * @param {number[][]} samples
 * @param {number} now
 */
export const isPlacing = (samples, now) => pointerSpeed(samples, now) < SNAP_MAX_SPEED

// The axis, 0 for x and 1 for y, a move `[dx, dy]` is locked off: the one of lesser movement; a tie keeps x.
/** @param {number[]} delta */
export const lockedAxis = ([dx, dy]) => Math.abs(dx) >= Math.abs(dy) ? 1 : 0
/**
 * @param {number[]} delta
 * @param {boolean} locked
 */
export const axisLocked = (delta, locked) => locked ? delta.map((v, axis) => axis === lockedAxis(delta) ? 0 : v) : delta

export const WINDOW_PAD_PX = 20
/**
 * @param {Rect} box
 * @param {Rect} win
 */
export function viewShift (box, win) {
  const room = { left: win.left + WINDOW_PAD_PX - REACH_MARGIN_PX, top: win.top + WINDOW_PAD_PX - REACH_MARGIN_PX, right: win.right - WINDOW_PAD_PX + REACH_MARGIN_PX, bottom: win.bottom - WINDOW_PAD_PX + REACH_MARGIN_PX }
  const middle = [(box.left + box.right) / 2, (box.top + box.bottom) / 2]
  const [x, y] = reachablePoint(middle, [box.right - box.left, box.bottom - box.top], room)
  return [x - middle[0], y - middle[1]]
}
/**
 * @param {number} heldMs
 * @param {boolean} shift
 */
export const nudgeStep = (heldMs, shift) => shift ? heldRamp(heldMs, NUDGE_SHIFT_PX, NUDGE_SHIFT_MAX_PX) : heldRamp(heldMs, NUDGE_PX, NUDGE_MAX_PX)
// Until Text Anywhere is first made current its colors are not copied yet, so a note drawn by an older version shows in the pen color.
