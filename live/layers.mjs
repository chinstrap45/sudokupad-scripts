/* global Framework */
import { readUntil, stable } from './settle.mjs'

// Room for a browser that splits the page a little differently, in a comparison of two counts: well under what a board that falls apart adds.
export const LAYER_ROOM = 4

// How many drawing layers Chromium makes of the page.
/** @param {import('playwright').BrowserContext} context @param {import('playwright').Page} p */
export async function layersOf (context, p) {
  const cdp = await context.newCDPSession(p)
  let count = 0
  cdp.on('LayerTree.layerTreeDidChange', ({ layers }) => { if (layers) count = layers.length })
  await cdp.send('LayerTree.enable')
  // The browser names its layers at the next change of the page.
  await p.evaluate(() => { document.body.style.outline = '1px solid red' })
  // Not `settle`, which gives up on a value that stays the same for a second: a busy runner takes longer to draw the next frame.
  await readUntil(() => count, (layers) => layers > 0)
  const layers = await stable(() => count)
  await cdp.detach()
  return layers
}

// Digits and marks in every cell, whatever the board's size: the corner marks have a transform each, which is what gives Chromium many pieces to join.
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
