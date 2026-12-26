import assert from 'node:assert/strict'
import { settle, stable } from './settle.mjs'

// How many drawing layers Chromium makes of the page: one count of the see-through halo's guard (live/see-through-halo.live.mjs, #2110) and of the large board's (live/large-board-work.live.mjs, #2118).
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
