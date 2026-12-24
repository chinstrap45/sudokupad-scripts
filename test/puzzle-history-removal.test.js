'use strict'
// Removing puzzles when the storage is full, and loading a file over what was dismissed or refused (#1944, #1949). One module instance, so the
// tests run in order and each leaves the store as it found it.
require('./fake-page-storage.js')
const test = require('node:test')
const assert = require('node:assert/strict')

const page = /** @type {any} */ (globalThis)
const gm = new Map()
const site = new Map()
page.GM_getValue = (key, fallback) => (gm.has(key) ? gm.get(key) : fallback)
page.GM_setValue = (key, value) => gm.set(key, value)
page.GM_deleteValue = (key) => gm.delete(key)
page.GM_listValues = () => [...gm.keys()]
page.window = {
  localStorage: {
    get length () { return site.size },
    key: (i) => [...site.keys()][i] ?? null,
    getItem: (key) => (site.has(key) ? site.get(key) : null),
    setItem: (key, value) => { site.set(key, String(value)) },
    removeItem: (key) => { site.delete(key) }
  }
}

const progress = (time, replay = 'r') => JSON.stringify({ puzzleId: 'abc', time, replay })
const copyOf = (time, replay) => ({ v: 0, data: { text: progress(time, replay), time } })
const LIMIT = 50e6

// Fills the store so that `left` bytes remain under the limit.
const fill = (backups, left) => {
  // Two passes: the size of the filler's own key and JSON escaping are only known once it is set.
  gm.delete('filler')
  backups.budget.forget()
  const base = backups.budget.total()
  gm.set('filler', 'x'.repeat(LIMIT - base - left))
  backups.budget.forget()
  gm.set('filler', 'x'.repeat(LIMIT - backups.budget.total() - left + gm.get('filler').length))
  backups.budget.forget()
}
const row = (time) => ({ id: 'abc', href: '', time })
const reset = (backups) => { gm.clear(); site.clear(); backups.budget.forget() }

test('removing a puzzle frees most of what it held, and a marker already stored shrinks and still holds', async (t) => {
  const backups = await import('../src/puzzle-history/backups.js')
  t.after(() => reset(backups))
  const big = 'x'.repeat(5000)
  gm.set('progress_abc', copyOf(100, big))
  const before = backups.budget.total()
  backups.removePuzzles([row(100)])
  assert.ok(before - backups.budget.total() > 4900, `freed ${before - backups.budget.total()} of ${before}`)
  // The marker still tells a save of the same moves from a move.
  site.set('progress_abc', progress(500, big))
  backups.copier(new Set())()
  assert.equal(GM('progress_abc'), null)
  site.set('progress_abc', progress(600, big + 'more'))
  backups.copier(new Set())()
  assert.equal(GM('progress_abc').data.time, 600)
  // A marker saved before this change, holding the whole progress.
  reset(backups)
  gm.set('removed_abc', { v: 0, data: { time: 100, keys: ['progress_abc'], moves: JSON.stringify({ puzzleId: 'abc', replay: big }) } })
  site.set('progress_abc', progress(500, big))
  backups.copier(new Set())()
  assert.equal(GM('progress_abc'), null)
  assert.ok(JSON.stringify(gm.get('removed_abc')).length < 300, 'the marker shrank')
  site.set('progress_abc', progress(600, big + 'more'))
  backups.copier(new Set())()
  assert.equal(GM('progress_abc').data.time, 600)
  assert.equal(gm.has('removed_abc'), false)
})
const GM = (key) => gm.get(key) ?? null

test('a write the full storage refused is dropped with the puzzle, and the puzzle stays removed', async (t) => {
  const backups = await import('../src/puzzle-history/backups.js')
  t.after(() => reset(backups))
  gm.set('progress_abc', copyOf(100, 'a'))
  site.set('progress_abc', progress(200, 'a'.repeat(3000)))
  fill(backups, 200)
  backups.copier(new Set())()
  assert.equal(backups.hasRefused(), true)
  backups.removePuzzles([row(100)])
  backups.copier(new Set())()
  assert.equal(GM('progress_abc'), null)
  assert.equal(backups.hasRefused(), false)
})

test('a removal covers SudokuPad\'s newer save, not the older copy it removes', async (t) => {
  const backups = await import('../src/puzzle-history/backups.js')
  t.after(() => reset(backups))
  gm.set('progress_abc', copyOf(100, 'one'))
  site.set('progress_abc', progress(200, 'one,two'))
  backups.removePuzzles([row(100)])
  backups.copier(new Set())()
  assert.equal(GM('progress_abc'), null)
  assert.ok(gm.has('removed_abc'))
  // The same moves saved again later are no move; a new one is.
  site.set('progress_abc', progress(300, 'one,two'))
  backups.copier(new Set())()
  assert.equal(GM('progress_abc'), null)
  site.set('progress_abc', progress(400, 'one,two,three'))
  backups.copier(new Set())()
  assert.equal(GM('progress_abc').data.time, 400)
})

test('a file loaded over a copy the full storage refused is held through the next copy run', async (t) => {
  const backups = await import('../src/puzzle-history/backups.js')
  t.after(() => reset(backups))
  site.set('progress_abc', progress(150, 'a'.repeat(3000)))
  fill(backups, 200)
  backups.copier(new Set())()
  assert.equal(backups.hasRefused(), true)
  gm.delete('filler')
  backups.budget.forget()
  const { loaded } = backups.loadPuzzles([{ id: 'abc', progress: { text: progress(200, 'b'), time: 200 }, record: {} }])
  assert.equal(loaded, 1)
  backups.copier(new Set())()
  assert.equal(backups.backupOf('progress_abc')?.time, 200)
  assert.equal(backups.hasRefused(), false)
})

test('loading a file offers a copy again whether or not it was dismissed, and with no load a dismissed copy stays dismissed', async (t) => {
  const backups = await import('../src/puzzle-history/backups.js')
  t.after(() => reset(backups))
  const entry = { id: 'abc', progress: { text: progress(200, 'b'), time: 200 }, record: {} }
  gm.set('progress_abc', { v: 0, data: entry.progress })
  backups.rememberDismissed('progress_abc', 200)
  assert.equal(backups.pendingTime('abc'), undefined)
  backups.loadPuzzles([entry])
  assert.equal(backups.pendingTime('abc'), 200)
  // Dismissed again, then removed and loaded: offered again.
  backups.answerPending('abc')
  backups.removePuzzles([row(200)])
  backups.loadPuzzles([entry])
  assert.equal(backups.pendingTime('abc'), 200)
  // A copy no newer than SudokuPad's own save is not offered over it.
  backups.answerPending('abc')
  site.set('progress_abc', progress(900, 'c'))
  backups.loadPuzzles([entry])
  assert.equal(backups.pendingTime('abc'), undefined)
})

test('with the storage full, removing one puzzle makes room for another puzzle\'s refused progress', async (t) => {
  const backups = await import('../src/puzzle-history/backups.js')
  t.after(() => reset(backups))
  const big = 'x'.repeat(5000)
  gm.set('progress_abc', copyOf(100, big))
  site.set('progress_def', JSON.stringify({ puzzleId: 'def', time: 200, replay: 'y'.repeat(3000) }))
  fill(backups, 100)
  backups.copier(new Set())()
  assert.equal(backups.hasRefused(), true)
  backups.removePuzzles([row(100)])
  backups.copier(new Set())()
  assert.equal(backups.backupOf('progress_def')?.time, 200)
  assert.equal(backups.hasRefused(), false)
})

test('a refused save newer than the file\'s copy is still copied after the file loads', async (t) => {
  const backups = await import('../src/puzzle-history/backups.js')
  t.after(() => reset(backups))
  gm.set('progress_abc', copyOf(100, 'a'))
  site.set('progress_abc', progress(300, 'a'.repeat(3000)))
  fill(backups, 200)
  backups.copier(new Set())()
  assert.equal(backups.hasRefused(), true)
  gm.delete('filler')
  backups.budget.forget()
  backups.loadPuzzles([{ id: 'abc', progress: { text: progress(200, 'b'), time: 200 }, record: {} }])
  backups.copier(new Set())()
  assert.equal(backups.backupOf('progress_abc')?.time, 300)
})
