/* global Framework */
// Pen Tool Extras' live fixtures: the script, its stylesheet's selector, and the helpers that open SudokuPad with it, reload it and
// turn on and open the pen tool, and the readers every suite shares: `tools` (a page evaluate and the settings dialog's locator), `effectiveOpacities` (what shows
// of a mark's opacity) and `drawnWidth` (a stroke's width as drawn, scale included), with the cycle suites' press points and reads and the backing
// rectangle for screenshots. Not a check itself, so `live/**/*.live.mjs` skips it.

import { createRequire } from 'node:module'
import { HOLD_TO_EDIT_MS } from '../../lib/hold-to-edit.js'
import { scaleOf } from '../page.mjs'
import { openWith, reloadWith, scriptSource } from '../session.mjs'
import { openPenTool, PAGE_BUTTON, penDrawnCount, penValuesAt } from '../pen.mjs'
import { EXTRAS_EDITOR, PEN_TOOL_EXTRAS_STYLE } from '../scripts.mjs'

/** @typedef {import('playwright').Page} Page */
/** @typedef {import('../session.mjs').Script} Script */
/** @typedef {{ penTool?: boolean, settings?: Record<string, unknown> }} ReadyOptions */

export const SCRIPT_FILE = 'pen-tool-extras.user.js'
export const script = scriptSource(SCRIPT_FILE)
export const STYLE = PEN_TOOL_EXTRAS_STYLE
export const MARKS_DATA_KEY = 'EdgeMarks_marks'

export const scriptExports = createRequire(import.meta.url)('../../src/pen-tool-extras/pen-tool-extras.js')
export { HOLD_TO_EDIT_MS }
// The pickers appear only when the hold timer fires.
export const HOLD_WAIT_MS = HOLD_TO_EDIT_MS + 5000

// What every suite waits for once the script is in: its stylesheet, the settings that show the tool (the pen tool is off until its
// own setting turns it on), its button and, unless `penTool` is false, the tool opened with Pen Tool Extras' page button in it.
/** @param {Page} p @param {ReadyOptions} [options] */
async function ready (p, { penTool = true, settings = { toolpen: true } } = {}) {
  await p.locator(STYLE).waitFor({ state: 'attached' })
  await p.evaluate((values) => { for (const [name, value] of Object.entries(values)) Framework.setSetting(name, value) }, settings)
  await p.locator('#control-pen').waitFor({ state: 'visible' })
  if (penTool) {
    await openPenTool(p)
    await p.locator(PAGE_BUTTON).waitFor({ state: 'visible' })
  }
}

// Opens SudokuPad with Pen Tool Extras injected after Start Puzzle (`scripts` names others, or `{ code }` text of the test's own),
// the pen tool on and open (`penTool: false` leaves it closed) and `settings` set (the pen tool's own by default), and returns
// `{ context, p, errors }`. The other options are `openWith`'s (live/session.mjs).
/**
 * @param {import('playwright').Browser} browser
 * @param {import('../session.mjs').OpenOptions & ReadyOptions & { scripts?: Script[] }} [options]
 */
export async function open (browser, { scripts = [SCRIPT_FILE], penTool, settings, ...options } = {}) {
  const opened = await openWith(browser, scripts, options)
  await ready(opened.p, { penTool, settings })
  return opened
}

/** @param {Page} p @param {ReadyOptions & { scripts?: Script[] }} [options] */
export async function reload (p, { scripts = [SCRIPT_FILE], penTool, settings } = {}) {
  await reloadWith(p, scripts)
  await ready(p, { penTool, settings })
}

// Helpers bound to page `p`: `read` runs a function in the page, `editor` is the settings dialog's locator.
/** @param {Page} p */
export const tools = (p) => ({
  read: (fn, arg) => p.evaluate(fn, arg),
  editor: () => p.locator(EXTRAS_EDITOR)
})

// The opacity each element matching `selector` shows at, in document order: its own times every ancestor's, since
// pen-tool-extras puts the slider's value on the pen layer and leaves each stroke solid. Rounded to 3 places.
/** @type {(page: Page, selector: string) => Promise<number[]>} */
export const effectiveOpacities = (page, selector) => page.evaluate((sel) => [...document.querySelectorAll(sel)].map((e) => {
  let product = 1
  for (let el = e; el && el.nodeType === 1; el = el.parentElement) product *= parseFloat(window.getComputedStyle(el).opacity)
  return Math.round(product * 1000) / 1000
}), selector)

// The width a stroke shows on screen: its stroke width times its computed `transform`'s scale.
/** @type {(stroke: { strokeWidth: string, transform: string }) => number} */
export const drawnWidth = ({ strokeWidth, transform }) => Math.round(parseFloat(strokeWidth) * scaleOf(transform) * 1e4) / 1e4

// The page points of the edge right of cell (4, 4) and of the grid corner at its top left, both read off cell (3, 3) counted from 0; the corner is stored on cell (2, 2).
/** @type {(page: Page) => Promise<[number, number]>} */
export const edgeRight = (page) => page.evaluate(() => {
  const e = Framework.app.puzzle.cells.find((x) => x.row === 3 && x.col === 3).elem.getBoundingClientRect()
  return /** @type {[number, number]} */ ([e.x + e.width - 2, e.y + e.height / 2])
})
/** @type {(page: Page) => Promise<[number, number]>} */
export const innerCorner = (page) => page.evaluate(() => {
  const e = Framework.app.puzzle.cells.find((x) => x.row === 3 && x.col === 3).elem.getBoundingClientRect()
  return /** @type {[number, number]} */ ([e.x, e.y])
})

// The pen values cell `[row, col]` holds, with the number of pen marks drawn on the board.
/** @type {(page: Page, cell: number[]) => Promise<{ held: string[], drawn: number }>} */
export const shown = async (page, cell) => ({ held: await penValuesAt(page, ...cell), drawn: await penDrawnCount(page) })

// Puts a rectangle filled `fill` under the pen layer, until `unback`: the page behind the board is transparent in a screenshot, so a stroke drawn
// under 1 opacity would read black over it.
/** @type {(page: Page, fill: string) => Promise<void>} */
export const back = (page, fill) => page.evaluate((color) => {
  const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect')
  rect.id = 'live-backing'
  for (const [name, value] of [['x', -100], ['y', -100], ['width', 1000], ['height', 1000], ['fill', color]]) rect.setAttribute(/** @type {string} */ (name), /** @type {string} */ (value))
  document.querySelector('#cell-pen').before(rect)
}, fill)
/** @type {(page: Page) => Promise<void>} */
export const unback = (page) => page.evaluate(() => document.getElementById('live-backing')?.remove())
