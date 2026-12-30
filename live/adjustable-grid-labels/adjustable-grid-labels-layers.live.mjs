// How many drawing layers Chromium makes of a nearly finished board under Dark Page with the grid labels on, on a screen that smooths text: a board that falls apart into layers makes
// every click on a huge one slow (#2362, docs/research/large-puzzle-speed.md § Dark Page with the grid labels). A count, never a time, and only a drawn page has layers.
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { LAYER_ROOM, layersOf, nearlyFinish } from '../layers.mjs'
import { readyForPicture } from '../page.mjs'
import { loadInPlace, puzzleData, puzzleIdFor } from '../puzzles.mjs'
import { GRID_LABELS, seedAutoColorCellsOn } from '../scripts.mjs'
import { chromiumOnly, openWith, SCRIPT_FILES, useBrowser } from '../session.mjs'
import { FILE, FRAME_ID } from './adjustable-grid-labels-fixtures.mjs'

// What an ordinary-resolution screen that smooths text makes Chromium prefer. Headless Chromium may do so by itself; the option makes it sure where text smoothing is off, where the fault never shows.
const browser = useBrowser({ args: ['--disable-prefer-compositing-to-lcd-text'] })
const DARK_PAGE = 'dark-page.user.js'
const SIDE = 18
// The puzzle's own texts in the board (here cage totals) are what the fault needs.
const PUZZLE = puzzleData({
  id: 'grid-labels-layers',
  rows: SIDE,
  cols: SIDE,
  cages: Array.from({ length: 12 }, (_, i) => ({ cells: [[i, i * 7 % 17], [i, i * 7 % 17 + 1]], value: String(3 + i) }))
})

/** @param {string[]} scripts */
async function countWith (scripts) {
  const { context, p, errors } = await openWith(browser(), scripts, {
    seed: seedAutoColorCellsOn,
    afterStart: async (page) => {
      await loadInPlace(page, undefined, { source: await puzzleIdFor(page, PUZZLE) })
      await nearlyFinish(page)
    }
  })
  try {
    await readyForPicture(p)
    await p.locator(GRID_LABELS).first().waitFor({ state: 'attached' })
    assert.equal(await p.locator(`#${FRAME_ID}`).count(), scripts.includes(DARK_PAGE) ? 1 : 0, 'the labels draw their Dark Page frame')
    const layers = await layersOf(context, p)
    assert.deepEqual(errors, [])
    return layers
  } finally {
    await context.close()
  }
}

// Without Large Puzzle Tools, whose tiles take the marks out of the board: with it the fault is one layer, inside the room.
const CASES = [
  { name: 'with only the two scripts', scripts: [DARK_PAGE, FILE] },
  { name: 'with every script but Large Puzzle Tools', scripts: SCRIPT_FILES.filter((file) => file !== 'large-puzzle-tools.user.js') }
]

describe('a nearly finished board under Dark Page with the grid labels on', { concurrency: false }, () => {
  for (const { name, scripts } of CASES) {
    it(`has about as many drawing layers as without Dark Page, ${name} (#2362)`, chromiumOnly('the layers are Chromium\'s'), async (t) => {
      const light = await countWith(scripts.filter((file) => file !== DARK_PAGE))
      const dark = await countWith(scripts)
      t.diagnostic(`${dark} layers with Dark Page, ${light} without`)
      // The fault adds 18 on this board.
      assert.ok(dark <= light + LAYER_ROOM, `${dark} layers with Dark Page, ${light} without`)
    })
  }
})
