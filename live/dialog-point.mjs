// Not a check itself, so `live/**/*.live.mjs` skips it.
import assert from 'node:assert/strict'
import { cellCentre } from './board.mjs'
import { penEntries } from './pen.mjs'
import { settle } from './settle.mjs'

// The viewport's top left, which no dialog reaches: a press there is on the dialog's overlay.
export const OFF_DIALOG = /** @type {[number, number]} */ ([2, 2])

// The page point of the first of `cells` (row, col) the open dialog does not cover: the dialog is centred over the board and can be tall enough to cover a corner.
/**
 * @param {import('playwright').Page} p
 * @param {number[][]} cells
 * @returns {Promise<[number, number]>}
 */
export async function cellOutsideDialog (p, cells) {
  const box = await p.locator('.dialog').boundingBox()
  for (const [row, col] of cells) {
    const [x, y] = await cellCentre(p, row, col)
    if (x < box.x || x > box.x + box.width || y < box.y || y > box.y + box.height) return [x, y]
  }
  throw new Error('the dialog covers every one of the cells')
}

// How long a release gets to leave a mark after the press: the mark is made by the release, which comes a moment after the dialog has closed.
const MARK_WAIT_MS = 400

// A press on the dim background of the open dialog, which SudokuPad closes at once, so the grid never sees the press and its release could mark the cell under the pointer.
// The pointer rests first on a cell the dialog does not cover, where a release with no press would mark. Checks the dialog closed and the pen layer stayed empty.
/** @param {import('playwright').Page} p @param {string} dialogSelector */
export async function pressOverlayLeavesNoMark (p, dialogSelector) {
  const rest = await cellOutsideDialog(p, [[8, 6], [0, 0], [0, 8], [8, 8], [8, 0]])
  await p.mouse.move(...rest)
  await p.mouse.click(...OFF_DIALOG)
  await p.locator(dialogSelector).waitFor({ state: 'detached' })
  assert.equal(await settle(async () => (await penEntries(p)).length > 0, true, MARK_WAIT_MS), false, 'the release left a pen mark')
  assert.deepEqual(await penEntries(p), [])
}
