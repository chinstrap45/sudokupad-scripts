// "Two-finger scroll moves the board": while Test Large Puzzle UI is on and the board is zoomed in, a wheel event moves the board, and a pinch (a wheel event with Ctrl held) or
// Shift+wheel zooms it about the pointer. SudokuPad's own wheel zooms one step for each event whatever its size (docs/research/large-puzzle-ui-right-drag.md).
import { BOARD_WHEEL_ATTRIBUTE, wheelClaimed } from '../../lib/board-wheel.js'
import { LARGE_PUZZLE } from './first-run.js'
import { WHEEL_MOVES } from './options.js'

// What a line of Firefox's wheel counts as in px.
const LINE_PX = 16
// How much one px of a pinch or of a held wheel zooms by: a mouse notch (100 px) is a change of about a third, SudokuPad's own step, and a pinch's small events add up.
const ZOOM_PER_PX = 0.0035

/**
 * One wheel event's delta in px of the screen.
 * @param {number} delta
 * @param {number} mode the event's `deltaMode`: 0 px, 1 lines, 2 pages
 * @param {number} page a page's height in px
 */
export const wheelPixels = (delta, mode, page) => (mode === 1 ? delta * LINE_PX : mode === 2 ? delta * page : delta)

// The factor a delta zooms by: a turn the other way undoes it, so the many small events of a pinch add up to one zoom.
/** @param {number} deltaPx */
export const zoomFactor = (deltaPx) => Math.exp(-deltaPx * ZOOM_PER_PX)

// What SudokuPad's `handleZoomInOut` is given to zoom by `factor`: it zooms by 1 + inOut * zoomStep, and takes any number for `inOut`.
/**
 * @param {number} factor
 * @param {number} zoomStep
 */
export const zoomSteps = (factor, zoomStep) => (factor - 1) / zoomStep

// `options` reads the options at each call; `panBy(dx, dy)` moves the view by px of the screen, stopping at the board's edge (the minimap's rule).
// Returns `start`, to add the listener, and `optionsChanged`, `remove`.
/**
 * @param {Guard} guard
 * @param {{ options: () => Record<string, any>, panBy: (dx: number, dy: number) => void }} setup
 */
export function createBoardWheel (guard, { options, panBy }) {
  const { boardWheel: feature } = guard.features
  const largePuzzle = () => Framework.features[LARGE_PUZZLE]

  // The sign UI Tweaks reads (lib/board-wheel.js), on while the switch is.
  const sign = () => {
    if (options()[WHEEL_MOVES]) document.documentElement.setAttribute(BOARD_WHEEL_ATTRIBUTE, '')
    else document.documentElement.removeAttribute(BOARD_WHEEL_ATTRIBUTE)
  }

  /** @param {WheelEvent} event */
  const onWheel = (event) => {
    if (!options()[WHEEL_MOVES] || !event.isTrusted || !wheelClaimed(event, largePuzzle())) return
    event.preventDefault()
    // SudokuPad's own wheel on the board never sees it; UI Tweaks' listener on the window leaves it alone through `wheelClaimed`, whichever of the two loaded first.
    event.stopPropagation()
    const page = window.innerHeight
    if (event.shiftKey || event.ctrlKey) {
      // A held Shift turns a wheel sideways in Chrome on Windows, so the delta is whichever one is set.
      const delta = wheelPixels(event.deltaY || event.deltaX, event.deltaMode, page)
      const lp = largePuzzle()
      // A SudokuPad without a zoom step would zoom by NaN and break the board's place: the guard turns the feature off instead.
      if (!Number.isFinite(lp.zoomStep)) throw new Error('SudokuPad\'s Large Puzzle feature has no zoom step')
      lp.handleZoomInOut(zoomSteps(zoomFactor(delta), lp.zoomStep), [event.clientX, event.clientY])
    } else {
      panBy(wheelPixels(event.deltaX, event.deltaMode, page), wheelPixels(event.deltaY, event.deltaMode, page))
    }
  }

  let started = false
  function start () {
    sign()
    if (started) return
    started = true
    window.addEventListener('wheel', feature.bind(onWheel), { capture: true, passive: false })
  }

  // For a feature that has turned off: the listener stays, idle, since `onWheel` reads the switch.
  const remove = () => document.documentElement.removeAttribute(BOARD_WHEEL_ATTRIBUTE)

  return { start, optionsChanged: sign, remove }
}
