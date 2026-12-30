// What the Large Puzzle Tools live files share (#2063): the minimap's selectors, the saved settings planted before the page loads and the seeded numbers a page script plays with.
// Not a check itself, so `live/**/*.live.mjs` skips it.

import assert from 'node:assert/strict'
import { settle } from '../settle.mjs'

export const MAP = '#large-puzzle-tools-minimap'
export const MINIMAP = `${MAP} canvas`
export const BOX = `${MAP} .large-puzzle-tools-minimap-box`
export const TILES = '#large-puzzle-tools-tiles'
export const TILE_MARK = `${TILES} .large-puzzle-tools-mark`
export const TOLERANCE_PX = 2
const PICK = 5

/**
 * Plants saved settings in the page's local storage before it loads, for `openWith`'s `seed`.
 * @param {Record<string, string>} saved
 */
export const plant = (saved) => (p) => p.addInitScript((entries) => {
  if (window.location.hostname !== 'sudokupad.app') return
  for (const [key, value] of Object.entries(entries)) window.localStorage.setItem('svencodes_' + key, value)
}, saved)

/**
 * The raw numbers of a seeded generator (a linear congruential one), enough for `steps` steps of a page script that draws at most `PICK` a step. The page script cannot import this, so it
 * takes the numbers as an argument and reads them in order: `random(n)` is `numbers[at++] % n`.
 * @param {number} seed
 * @param {number} steps
 */
export const seededNumbers = (seed, steps) => {
  let state = seed
  return Array.from({ length: steps * PICK }, () => { state = (state * 1103515245 + 12345) % 2147483648; return Math.floor(state / 65536) })
}

/** The cells a map shows: the first row and column, and the ones past the last. @typedef {{ top: number, left: number, bottom: number, right: number }} Shown */

// Where the cells `shown` lie on the screen: the whole grid unless given.
/** @param {import('playwright').Page} p @param {Shown} [shown] */
export const gridRect = (p, shown) => p.evaluate((cells) => {
  const { puzzle, grid } = Framework.app
  const { top, left, bottom, right } = cells ?? { top: 0, left: 0, bottom: puzzle.rows, right: puzzle.cols }
  const first = grid.getCell(top, left).elem.getBoundingClientRect()
  const last = grid.getCell(bottom - 1, right - 1).elem.getBoundingClientRect()
  return { left: first.left, top: first.top, right: last.right, bottom: last.bottom }
}, shown)
/** @param {import('playwright').Page} p */
export const windowArea = (p) => p.evaluate(() => ({ left: 0, top: Math.max(0, document.querySelector('.topbar').getBoundingClientRect().bottom), right: window.innerWidth, bottom: window.innerHeight }))
/** Where the controls column stands: beside the board, below it or at its left. @typedef {'right' | 'bottom' | 'left'} Side */
// What the board has to show in: the window below the top bar, to the controls column's near edge, where the column is drawn over the board.
/** @param {import('playwright').Page} p @param {Side} [side] */
export const roomArea = async (p, side = 'right') => {
  const [area, controls] = [await windowArea(p), await rectOf(p, '#controls')]
  if (side === 'left') return { ...area, left: Math.max(area.left, controls.right) }
  return side === 'bottom' ? { ...area, bottom: Math.min(area.bottom, controls.top) } : { ...area, right: Math.min(area.right, controls.left) }
}
/** @param {import('playwright').Page} p @param {string} selector */
export const rectOf = (p, selector) => p.locator(selector).evaluate((element) => {
  const { left, top, right, bottom, width, height } = element.getBoundingClientRect()
  return { left, top, right, bottom, width, height }
})

/** @param {import('playwright').Page} p @param {Shown} [shown] @param {Side} [side] */
async function expectedBox (p, shown, side) {
  const [grid, area, map] = [await gridRect(p, shown), await roomArea(p, side), await rectOf(p, MAP)]
  const inner = { width: map.width - 2, height: map.height - 2 }
  const share = (/** @type {number} */ value, /** @type {number} */ low, /** @type {number} */ high) => Math.min(1, Math.max(0, (value - low) / (high - low)))
  const left = share(area.left, grid.left, grid.right) * inner.width
  const right = share(area.right, grid.left, grid.right) * inner.width
  const top = share(area.top, grid.top, grid.bottom) * inner.height
  const bottom = share(area.bottom, grid.top, grid.bottom) * inner.height
  // A box with nothing to show is hidden, which reads as zeros.
  if (right <= left || bottom <= top) return { left: 0, top: 0, width: 0, height: 0 }
  return { left, top, width: right - left, height: bottom - top }
}
/** @param {import('playwright').Page} p */
export const boxOnMap = (p) => p.locator(BOX).evaluate((/** @type {HTMLElement} */ element) => ({ left: element.offsetLeft, top: element.offsetTop, width: element.offsetWidth, height: element.offsetHeight }))
/** @param {import('playwright').Page} p @param {string} why @param {Shown} [shown] the cells the map shows, the whole grid unless given @param {Side} [side] where the controls column stands */
export async function assertBoxMatches (p, why, shown, side) {
  const matches = await settle(async () => {
    const [want, got] = [await expectedBox(p, shown, side), await boxOnMap(p)]
    return /** @type {(keyof typeof want)[]} */ (Object.keys(want)).every((key) => Math.abs(want[key] - got[key]) <= TOLERANCE_PX)
  }, true)
  assert.ok(matches, `${why}: want ${JSON.stringify(await expectedBox(p, shown, side))}, got ${JSON.stringify(await boxOnMap(p))}`)
}
