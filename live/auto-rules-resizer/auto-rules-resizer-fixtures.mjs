// Not a check itself, so `live/**/*.live.mjs` skips it.
import assert from 'node:assert/strict'
import { AUTO_RULES_RESIZER_STYLE } from '../scripts.mjs'

export const STYLE = AUTO_RULES_RESIZER_STYLE
export const RULES_PANE = '.puzzle-rules'
// The font bar and the two drag corners show only while the pointer is over the pane.
export const FONT_BAR = '#auto-rules-resizer-font'
/** @type {(step: number) => string} The large A for a positive step, else the small one. */
export const FONT_BUTTON = (step) => `${FONT_BAR} button[aria-label="${step > 0 ? 'Larger' : 'Smaller'} rules font"]`
/** @type {(p: import('../session.mjs').Page, selector: string) => Promise<boolean>} Whether an A button is grayed, at its end. */
export const isGrayed = (p, selector) => p.evaluate((selector) => document.querySelector(selector)?.getAttribute('aria-disabled') === 'true', selector)
/** @type {(corner: 'ur' | 'dl' | (string & {})) => string} */
export const CORNER = (corner) => `#auto-rules-resizer-drag-${corner}`
export const MAX_WIDTH_INPUT = '#auto-rules-resizer-max-width'
export const MAX_HEIGHT_INPUT = '#auto-rules-resizer-max-height'
export const REFUSAL = '.dialog [data-role="refusal"]'
/** @type {(box: string) => string} */
export const refusalUnder = (box) => `${box}-refusal`

// The widest the automatic fit makes the pane, as a share of the window: typed out, so the script's own number is checked.
export const MAX_WIDTH_SHARE = 0.4
/** @param {{ width: number }} viewport @param {{ width: number }} pane @param {string} [why] */
export const assertWidest = (viewport, { width }, why = '') => assert.equal(Math.abs(width - viewport.width * MAX_WIDTH_SHARE) <= 2, true, `${why} ${width} px of a ${viewport.width} px window`)

/** @typedef {import('../session.mjs').Page} Page */
// Read in the page, since a pane SudokuPad hides, as in portrait, has no `boundingBox`.
/** @param {Page} p */
export async function hoverPane (p) {
  const { x, y, width, height } = await p.evaluate((selector) => document.querySelector(selector).getBoundingClientRect().toJSON(), RULES_PANE)
  await p.mouse.move(x + width / 2, y + height / 2)
}
/** @param {Page} p @param {number} step */
export async function clickFont (p, step) {
  await hoverPane(p)
  await p.locator(FONT_BAR).waitFor({ state: 'visible' })
  await p.locator(FONT_BUTTON(step)).click()
}
/** @param {Page} p @param {string} corner @param {number} dx @param {number} dy @param {() => unknown} [midDrag] */
export async function dragCorner (p, corner, dx, dy, midDrag) {
  await hoverPane(p)
  await p.locator(CORNER(corner)).waitFor({ state: 'visible' })
  const box = await p.locator(CORNER(corner)).boundingBox()
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  await p.mouse.move(x, y)
  await p.mouse.down()
  await p.mouse.move(x + dx, y + dy, { steps: 8 })
  await midDrag?.()
  await p.mouse.up()
}
