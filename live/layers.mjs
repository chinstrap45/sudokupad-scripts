/* global Framework */
import assert from 'node:assert/strict'
import { settle, stable } from './settle.mjs'

// How many drawing layers Chromium makes of the page: one count of the see-through halo's guard (live/see-through-halo.live.mjs, #2110), of the large board's (live/large-board-work.live.mjs, #2118) and of Dark Page's with the grid labels
// (live/adjustable-grid-labels/adjustable-grid-labels-layers.live.mjs, #2362).
/** @param {import('playwright').BrowserContext} context @param {import('playwright').Page} p */
export async function layersOf (context, p) {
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

// Every other row of a 9-digit board gets digits, and the other cells three corner marks and a center one.
/** @param {import('playwright').Page} p */
export const nearlyFinish = (p) => p.evaluate(() => {
  const { app } = Framework
  const act = (cells, type, arg) => { app.deselect(); app.select(cells); app.act({ type, arg }) }
  const isLeft = (c) => c.row % 2 === 1
  for (let d = 1; d <= 9; d++) act(app.puzzle.cells.filter((c) => !isLeft(c) && 1 + (c.row * 4 + c.col) % 9 === d), 'value', String(d))
  for (const mark of ['1', '2', '3']) act(app.puzzle.cells.filter(isLeft), 'pencilmarks', mark)
  act(app.puzzle.cells.filter(isLeft), 'candidates', '4')
  app.deselect()
})
