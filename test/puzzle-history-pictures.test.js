'use strict'
// src/puzzle-history/pictures.js: the minute timer draws no picture after a slow drawing (#2116); that the script passes the flag only from its timer is not tested here. The clock and the raster are the test's, so no
// test compares real milliseconds.
const test = require('node:test')
const assert = require('node:assert/strict')
const { site, reset } = require('./fake-gm-store.js')

const page = /** @type {any} */ (globalThis)
const progress = (n) => JSON.stringify({ puzzleId: 'abc', time: n, replay: `r${n}` })

async function setup (t, drawMs /* { current }: the milliseconds the next raster takes */) {
  const backups = await import('../src/puzzle-history/backups.js')
  const { createPictures, SLOW_DRAW_MS } = await import('../src/puzzle-history/pictures.js')
  t.after(() => { reset(backups); delete page.Framework; delete page.PuzzleTools; delete page.document })
  const colors = { innerHTML: '' }
  page.document = { getElementById: () => colors }
  page.Framework = { app: { puzzle: { puzzleId: 'abc', replayPlaying: false, replayStack: [1, 2], rows: 9, cols: 9 } } }
  page.PuzzleTools = { puzzleToSvg: async () => '<svg/>' }
  let time = 0
  let drawn = 0
  const pictures = createPictures({
    feature: /** @type {any} */ ({ off: false, skip: (error) => { throw error } }),
    clock: () => time,
    raster: async () => { drawn++; time += drawMs.current; return 'data:x' }
  })
  // A save of the progress, copied the way the timer copies it.
  let n = 0
  const save = () => { site.set('progress_abc', progress(++n)); backups.copier()() }
  return { pictures, save, colors, drawn: () => drawn, SLOW_DRAW_MS }
}

test('after a slow drawing the timer draws no picture, and after a quick one it draws', async (t) => {
  const ms = { current: 0 }
  const { pictures, save, drawn, SLOW_DRAW_MS } = await setup(t, ms)
  ms.current = 5
  save()
  await pictures.draw({ timer: true })
  assert.equal(drawn(), 1, 'the first timer draw runs')
  save()
  await pictures.draw({ timer: true })
  assert.equal(drawn(), 2, 'after a quick drawing the timer draws')
  ms.current = SLOW_DRAW_MS + 1
  save()
  await pictures.draw({ timer: true })
  assert.equal(drawn(), 3, 'a slow one is made')
  save()
  await pictures.draw({ timer: true })
  assert.equal(drawn(), 3, 'after a slow drawing the timer draws none')
})

test('a change of the colors shown draws again with no move made, and the same colors do not', async (t) => {
  const { pictures, save, colors, drawn } = await setup(t, { current: 0 })
  save()
  await pictures.draw()
  await pictures.draw()
  assert.equal(drawn(), 1)
  colors.innerHTML = '<g id="auto-color-cells-layer"><path/></g>'
  await pictures.draw()
  assert.equal(drawn(), 2)
})

test('a puzzle whose copy waits for an answer gets no picture of the board that is there', async (t) => {
  const { pictures, save, drawn } = await setup(t, { current: 0 })
  save()
  const backups = await import('../src/puzzle-history/backups.js')
  backups.markPending('abc', 1)
  await pictures.draw()
  assert.equal(drawn(), 0)
  backups.answerPending('abc')
  await pictures.draw()
  assert.equal(drawn(), 1)
})

test('after a slow drawing, a draw that is not the timer’s still runs', async (t) => {
  const ms = { current: 0 }
  const { pictures, save, drawn, SLOW_DRAW_MS } = await setup(t, ms)
  ms.current = SLOW_DRAW_MS + 1
  save()
  await pictures.draw({ timer: true })
  save()
  await pictures.draw({ timer: true })
  assert.equal(drawn(), 1)
  await pictures.draw()
  assert.equal(drawn(), 2, 'a draw that is not the timer’s still runs')
})
