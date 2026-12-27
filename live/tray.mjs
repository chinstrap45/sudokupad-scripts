/* global Framework */
// The tray of Pen Tool Extras' and Text Anywhere's panels: the points to press on it, and a board zoomed in until it lies under it. Not a check itself, so `live/**/*.live.mjs` skips it.
import assert from 'node:assert/strict'
import { TRAY_COLOR } from '../lib/panel.js'
import { openPuzzleStarted } from './large-puzzle-tools/large-puzzle-tools-fixtures.mjs'
import { turnOnLargePuzzle, wheel } from './large-puzzle.mjs'
import { decode } from './pixels.mjs'
import { puzzleData } from './puzzles.mjs'

/** @typedef {import('playwright').Page} Page */
/** @typedef {[number, number]} Point */

const [RED, GREEN, BLUE] = [1, 3, 5].map((i) => parseInt(TRAY_COLOR.slice(i, i + 2), 16))
const CORNER_PX = 16
// Along the straight edges and over the inside, one pixel in this many is pressed; in the top left corner, every one of the outline.
const EVERY = 23
export const ZOOMED_VIEWPORT = { width: 1200, height: 900 }
// SudokuPad zooms only a board it has drawn smaller than its full size, which this one is.
const BIG = { rows: 24, cols: 24, boxRows: 4, boxCols: 6 }

// The boards each script's tray is pressed on, by name. `zoomed`: the big puzzle, zoomed in under the panel.
/** @param {string} script the file of the script whose tray it is */
export const traySetups = (script) => ({
  'not zoomed': { viewport: { width: 1280, height: 720 }, scripts: [script], zoomed: false },
  'zoomed in': { viewport: ZOOMED_VIEWPORT, scripts: [script], zoomed: true },
  'zoomed in, with Large Puzzle Tools and UI Tweaks': { viewport: ZOOMED_VIEWPORT, scripts: [script, 'large-puzzle-tools.user.js', 'ui-tweaks.user.js'], zoomed: true }
})

/** @param {Page} p @param {string} tray */
const boxOf = async (p, tray) => {
  const box = await p.locator(tray).boundingBox()
  return { left: Math.floor(box.x), top: Math.floor(box.y), right: Math.ceil(box.x + box.width), bottom: Math.ceil(box.y + box.height) }
}

// Points on the tray as it is drawn, off its buttons and sliders. They are read off a picture, not off the page's hit test: Firefox's hit test misses pixels the tray is drawn on.
/** @type {(p: Page, tray: string) => Promise<{ corner: Point[], rest: Point[] }>} */
export async function trayPoints (p, tray) {
  const { left, top, right, bottom } = await boxOf(p, tray)
  // The device scale is 1, so a picture's pixel is a page pixel.
  const { width, data } = decode(await p.screenshot({ animations: 'disabled' }))
  const drawn = (/** @type {number} */ x, /** @type {number} */ y) => {
    const at = (y * width + x) * 4
    return data[at] === RED && data[at + 1] === GREEN && data[at + 2] === BLUE
  }
  /** @type {Point[]} */
  const corner = []
  /** @type {Point[]} */
  const edges = []
  /** @type {Point[]} */
  const inside = []
  for (let y = top; y < bottom; y++) {
    for (let x = left; x < right; x++) {
      if (!drawn(x, y)) continue
      const outline = !drawn(x - 1, y) || !drawn(x, y - 1)
      if (!outline) inside.push([x, y])
      else if (x < left + CORNER_PX && y < top + CORNER_PX) corner.push([x, y])
      else edges.push([x, y])
    }
  }
  const offControls = (/** @type {Point[]} */ points) => p.evaluate((all) => all.filter(([x, y]) => !document.elementFromPoint(x, y).closest('button, input')), points)
  const thinned = (/** @type {Point[]} */ points, /** @type {number} */ every) => points.filter((_, i) => i % every === 0)
  const found = { corner: await offControls(corner), rest: await offControls([...thinned(edges, EVERY), ...thinned(inside, EVERY * EVERY)]) }
  assert.equal(found.corner.length >= CORNER_PX && found.rest.length >= CORNER_PX, true, `the tray is drawn: ${found.corner.length} points in its corner, ${found.rest.length} on the rest`)
  return found
}

// Whether a cell of the board lies under the point.
/** @type {(p: Page, point: Point) => Promise<boolean>} */
const overCell = (p, point) => p.evaluate(([x, y]) => Framework.app.puzzle.cells.some((c) => {
  const box = c.elem.getBoundingClientRect()
  return x > box.left && x < box.right && y > box.top && y < box.bottom
}), point)

// Loads a made-up puzzle large enough to zoom. The scripts must be in at `document-idle`, or the load drops them.
/** @param {Page} p */
export const openBigPuzzle = (p) => openPuzzleStarted(p, puzzleData({ id: 'live-tray', ...BIG }))

// Zooms a big puzzle in with SudokuPad's Test Large Puzzle UI until it lies under the whole tray.
/** @param {Page} p @param {string} tray */
export async function zoomUnderTray (p, tray) {
  await turnOnLargePuzzle(p)
  await wheel(p, -100)
  const { left, top, right, bottom } = await boxOf(p, tray)
  assert.deepEqual([await overCell(p, [left, top]), await overCell(p, [right, bottom])], [true, true], 'the board lies under the tray')
}

// Presses each point and asserts, after each, that `read` gives what it gave before the first.
/** @template T @param {Page} p @param {Point[]} points @param {() => Promise<T>} read */
export async function assertPressesDoNothing (p, points, read) {
  const before = await read()
  /** @type {Point[]} */
  const leaked = []
  for (const point of points) {
    await p.mouse.click(...point)
    // Read after each press, since a second one can take the first one's mark away.
    if (JSON.stringify(await read()) !== JSON.stringify(before)) leaked.push(point)
  }
  assert.deepEqual({ leaked, now: await read() }, { leaked: [], now: before }, `${points.length} presses on the tray`)
}
