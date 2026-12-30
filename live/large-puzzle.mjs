/* global Framework */
// SudokuPad's Test Large Puzzle UI: turning it on and zooming its board with the wheel. Not a check itself, so `live/**/*.live.mjs` skips it.

/** @typedef {import('playwright').Page} Page */

/** @param {Page} p */
export async function turnOnLargePuzzle (p) {
  await p.evaluate(() => Framework.setSetting('largepuzzle', true))
  await p.waitForFunction(() => Framework.features.largepuzzle.featureEnabled)
}
/** @param {Page} p */
export const boardMiddle = async (p) => {
  const box = await p.locator('#board').boundingBox()
  return /** @type {[number, number]} */ ([box.x + box.width / 2, box.y + box.height / 2])
}
/** @param {Page} p @param {number} deltaY @param {number} [notches] @param {number} [heldMs] */
export const NOTCHES = 8
export const wheel = async (p, deltaY, notches = NOTCHES, heldMs = 1000) => {
  await p.mouse.move(...await boardMiddle(p))
  for (let i = 0; i < notches; i++) await p.mouse.wheel(0, deltaY)
  await zoomHeld(p, heldMs)
}
// SudokuPad throttles the wheel, and Firefox takes the notches in batches: the zoom is read until it has held for `heldMs`.
/** @param {Page} p @param {number} heldMs */
const zoomHeld = async (p, heldMs) => {
  let last = null
  let since = Date.now()
  while (Date.now() - since < heldMs) {
    await p.waitForTimeout(100)
    const now = await p.evaluate(() => JSON.stringify([Framework.features.largepuzzle.zoomLevel, Framework.features.largepuzzle.panPos]))
    if (now !== last) { last = now; since = Date.now() }
  }
}
