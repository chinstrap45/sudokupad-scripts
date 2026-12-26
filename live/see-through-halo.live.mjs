/* global Framework */
// How many drawing layers Chromium makes of a large, nearly finished board with UI Tweaks' halo see-through and with it off: a see-through group that falls apart into layers makes every
// action slow (#2110, docs/research/large-puzzle-speed.md § The see-through halo). A count, never a time.
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readyForPicture } from './page.mjs'
import { loadInPlace, puzzleData, puzzleIdFor } from './puzzles.mjs'
import { seedAutoColorCellsOn } from './scripts.mjs'
import { chromiumOnly, openWith, SCRIPT_FILES, useBrowser } from './session.mjs'
import { settle, stable } from './settle.mjs'

/** @typedef {import('playwright').Page} Page */

const browser = useBrowser()
const SIDE = 48
const TILES = 16
const HALO = '#ui-tweaks-halo-layer > .ui-tweaks-halo'
const TILE_HALOS = '#large-puzzle-tools-tiles [data-halo-layer]'
// Turned texts far apart, one of them outside the grid.
const TURNED = [[-0.5, 3.5], [4.5, 44.5], [24.5, 24.5], [44.5, 4.5]].map((center) => ({ center, width: 1, height: 1, angle: 45, text: 'ab', fontSize: 24, color: '#000000' }))

// Every other row holds digits, and the other cells three corner marks and a center one.
/** @param {string[]} scripts @param {{ halo: number, overlays?: object[] }} options */
async function openNearlyFinished (scripts, { halo, overlays = [] }) {
  const opened = await openWith(browser(), scripts, {
    seed: async (p) => {
      await seedAutoColorCellsOn(p)
      await p.addInitScript((size) => { if (window.location.hostname === 'sudokupad.app') window.localStorage.setItem('svencodes_UiTweaks_markHalo', size) }, String(halo))
    },
    afterStart: async (page) => {
      await loadInPlace(page, undefined, { source: await puzzleIdFor(page, puzzleData({ id: 'see-through-halo', rows: SIDE, cols: SIDE, boxRows: 6, boxCols: 8, overlays })) })
      await page.evaluate(() => {
        const { app } = Framework
        const act = (cells, type, arg) => { app.deselect(); app.select(cells); app.act({ type, arg }) }
        const isLeft = (c) => c.row % 2 === 1
        for (let d = 1; d <= 9; d++) act(app.puzzle.cells.filter((c) => !isLeft(c) && 1 + (c.row * 4 + c.col) % 9 === d), 'value', String(d))
        for (const mark of ['1', '2', '3']) act(app.puzzle.cells.filter(isLeft), 'pencilmarks', mark)
        act(app.puzzle.cells.filter(isLeft), 'candidates', '4')
        app.deselect()
      })
    }
  })
  await readyForPicture(opened.p)
  await stable(() => opened.p.evaluate(() => document.querySelectorAll('*').length))
  return opened
}

/** @param {import('playwright').BrowserContext} context @param {Page} p */
async function layersOf (context, p) {
  const cdp = await context.newCDPSession(p)
  let count = 0
  cdp.on('LayerTree.layerTreeDidChange', ({ layers }) => { if (layers) count = layers.length })
  await cdp.send('LayerTree.enable')
  // The browser names its layers at the next change of the page.
  await p.evaluate(() => { document.body.style.outline = '1px solid red' })
  assert.equal(await settle(() => count > 0, true), true, 'the browser names its layers')
  const layers = await stable(() => count)
  await cdp.detach()
  return layers
}

/** @param {string[]} scripts @param {{ halo: number, overlays?: object[] }} options @param {(p: Page) => Promise<void>} [check] */
async function countWith (scripts, options, check) {
  const { context, p, errors } = await openNearlyFinished(scripts, options)
  try {
    await check?.(p)
    const layers = await layersOf(context, p)
    assert.deepEqual(errors, [])
    return layers
  } finally {
    await context.close()
  }
}

/** @type {{ name: string, scripts: string[], tiles: number, overlays?: object[] }[]} */
const CASES = [
  { name: 'with every script on', scripts: SCRIPT_FILES, tiles: TILES },
  { name: 'with every script but Large Puzzle Tools, so that the board holds the marks\' halo', scripts: SCRIPT_FILES.filter((file) => file !== 'large-puzzle-tools.user.js'), tiles: 0 },
  { name: 'with every script on and turned texts far apart', scripts: SCRIPT_FILES, tiles: TILES, overlays: TURNED }
]
// The halo adds no layer on this board, and adds a hundred or more with the fault: room for a browser that splits the page a little differently.
const ROOM = 4

describe('a large, nearly finished board with a see-through halo', { concurrency: false }, () => {
  for (const { name, scripts, tiles, overlays } of CASES) {
    it(`has about as many drawing layers as with the halo off, ${name} (#2110)`, chromiumOnly('the layers are Chromium\'s'), async (t) => {
      const off = await countWith(scripts, { halo: 0, overlays })
      const on = await countWith(scripts, { halo: 8, overlays }, async (p) => {
        const halos = await p.evaluate((selector) => [...document.querySelectorAll(selector)].map((group) => window.getComputedStyle(group).opacity), `${HALO}, ${TILE_HALOS}`)
        assert.deepEqual(halos, Array(1 + tiles).fill('0.7'), 'the halo is see-through, in the board and in each tile')
      })
      t.diagnostic(`${on} layers with the halo, ${off} without`)
      assert.ok(on <= off + ROOM, `${on} layers with the halo, ${off} without`)
    })
  }

  // In Firefox too, whose `getBBox` counts a stroke.
  it('is fitted no wider by SudokuPad than without the halo (#2110)', async () => {
    const { context, p, errors } = await openNearlyFinished(SCRIPT_FILES, { halo: 8, overlays: TURNED })
    try {
      const [on, off] = await p.evaluate(() => {
        const bounds = () => { const { left, top, width, height } = Framework.app.svgRenderer.getContentBounds(); return { left, top, width, height } }
        const withHalo = bounds()
        document.querySelector('#ui-tweaks-halo-layer').remove()
        return [withHalo, bounds()]
      })
      assert.deepEqual(on, off)
      assert.deepEqual(errors, [])
    } finally {
      await context.close()
    }
  })
})
