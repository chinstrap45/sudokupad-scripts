'use strict'
// Find missing titles against a list the player changes while it runs (#1979).
const test = require('node:test')
const assert = require('node:assert/strict')
const { gm, reset } = require('./fake-gm-store.js')

/** @type {any} */
const page = globalThis
/** @returns {any} */
const rowOf = (id) => ({ id, shortid: `s-${id}`, title: '', setter: '' })
const loaderFor = (during) => ({
  fetchPuzzle: async (shortid) => { during(shortid); return 'text' },
  parsePuzzleData: async () => ({ meta: true })
})
const setGlobals = (loader) => {
  page.PuzzleLoader = loader
  page.Framework = { app: { extractPuzzleMeta: () => ({ title: 'Found', author: 'Setter' }) } }
}

test('an answer for a puzzle removed during the lookup saves nothing, so Undo brings the record back', async (t) => {
  const backups = await import('../src/puzzle-history/backups.js')
  const { lookUpTitles } = await import('../src/puzzle-history/titles.js')
  t.after(() => { reset(backups); delete page.PuzzleLoader; delete page.Framework })
  const record = { v: 0, data: { seen: 'before', solved: 3 } }
  gm.set('record_abc', record)
  let listed = true
  let removed
  setGlobals(loaderFor(() => { removed = backups.removePuzzles([{ id: 'abc', href: '', time: 1 }]); listed = false }))
  const row = rowOf('abc')
  await lookUpTitles([row], { stopped: () => false, listed: () => listed, answered: () => {} })
  assert.equal(gm.has('record_abc'), false, 'the removed puzzle gained a record')
  assert.deepEqual(backups.undoRemoval(removed), [])
  assert.deepEqual(gm.get('record_abc'), record)
})

test('a lookup nobody interrupts saves every answer', async (t) => {
  const backups = await import('../src/puzzle-history/backups.js')
  const { lookUpTitles } = await import('../src/puzzle-history/titles.js')
  t.after(() => { reset(backups); delete page.PuzzleLoader; delete page.Framework })
  setGlobals(loaderFor(() => {}))
  const rows = [rowOf('a'), rowOf('b')]
  await lookUpTitles(rows, { stopped: () => false, listed: () => true, answered: () => {} })
  for (const id of ['a', 'b']) assert.equal(backups.recordOf(id).lookup.title, 'Found')
})
