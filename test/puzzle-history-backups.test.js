'use strict'
// src/puzzle-history/backups.js: the copy pass (`copier`), the writes a file load chooses (`writesFor`, through `loadPuzzles`), full storage and a
// dismissed restore (#1963). The removal and refusal cases of #1944 and #1949 are in puzzle-history-removal.test.js. One module instance, so each
// test leaves the stores empty.
require('./fake-page-storage.js')
const test = require('node:test')
const assert = require('node:assert/strict')

const page = /** @type {any} */ (globalThis)
const gm = new Map()
const site = new Map()
let gmWrites = []
page.GM_getValue = (key, fallback) => (gm.has(key) ? gm.get(key) : fallback)
page.GM_setValue = (key, value) => { gmWrites.push(key); gm.set(key, value) }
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

const NOTES = 'svencodes_TextAnywhere_notes_abc'
const INDEX = 'svencodes_TextAnywhere_index'
const progress = (time, replay = 'r', extra = {}) => JSON.stringify({ puzzleId: 'abc', time, replay, ...extra })
const env = (data) => ({ v: 0, data })
const entry = (time, extra = {}) => ({ id: 'abc', progress: { text: progress(time), time }, record: {}, ...extra })
const load = () => import('../src/puzzle-history/backups.js')
const reset = (backups) => { gm.clear(); site.clear(); gmWrites = []; backups.budget.forget() }
// Fills the store so that `left` bytes remain under the 50 MB limit.
const fill = (backups, left) => {
  gm.delete('filler')
  backups.budget.forget()
  gm.set('filler', 'x'.repeat(50e6 - backups.budget.total() - left))
  backups.budget.forget()
  gm.set('filler', 'x'.repeat(50e6 - backups.budget.total() - left + gm.get('filler').length))
  backups.budget.forget()
}

test('the copier copies a saved value once, and a key it already copied is not read into a write again', async (t) => {
  const backups = await load()
  t.after(() => reset(backups))
  const run = backups.copier(new Set())
  site.set('progress_abc', progress(10))
  site.set(NOTES, '[1]')
  site.set('unrelated', 'x')
  run()
  assert.deepEqual([backups.backupOf('progress_abc')?.time, backups.backupOf(NOTES)?.text, gm.has('unrelated')], [10, '[1]', false])
  gmWrites = []
  run()
  assert.deepEqual(gmWrites, [])
  site.set('progress_abc', progress(20))
  run()
  assert.equal(backups.backupOf('progress_abc')?.time, 20)
})

test('the copier leaves the keys it is told to hold, and an older save never replaces a newer copy', async (t) => {
  const backups = await load()
  t.after(() => reset(backups))
  site.set('progress_abc', progress(10))
  backups.copier(new Set(['progress_abc']))()
  assert.equal(gm.has('progress_abc'), false)
  gm.set('progress_abc', env({ text: progress(50), time: 50 }))
  backups.copier(new Set())()
  assert.equal(backups.backupOf('progress_abc')?.time, 50)
})

test('the copier copies the notes index merged with the puzzles it already held', async (t) => {
  const backups = await load()
  t.after(() => reset(backups))
  gm.set(INDEX, env({ text: '["abc"]', time: 1 }))
  site.set(INDEX, '["def"]')
  backups.copier(new Set())()
  assert.equal(backups.backupOf(INDEX)?.text, '["abc","def"]')
})

test('a copy loaded from a file waits for the restore bar: the copier leaves it and its notes be, and copies again once the bar is answered', async (t) => {
  const backups = await load()
  t.after(() => reset(backups))
  backups.loadPuzzles([entry(200, { notes: { text: '[9]', time: 200 } })])
  assert.equal(backups.pendingTime('abc'), 200)
  site.set('progress_abc', progress(300))
  site.set(NOTES, '[1]')
  const run = backups.copier(new Set())
  run()
  assert.deepEqual([backups.backupOf('progress_abc')?.time, backups.backupOf(NOTES)?.text], [200, '[9]'])
  backups.answerPending('abc')
  assert.equal(backups.pendingTime('abc'), undefined)
  run()
  assert.deepEqual([backups.backupOf('progress_abc')?.time, backups.backupOf(NOTES)?.text], [300, '[1]'])
})

test('a removal marker is dropped by the first newer save, and the notes SudokuPad saved meanwhile are copied in the same run', async (t) => {
  const backups = await load()
  t.after(() => reset(backups))
  gm.set('progress_abc', env({ text: progress(100, 'one'), time: 100 }))
  backups.removePuzzles([{ id: 'abc', href: '', time: 100 }])
  assert.ok(gm.has('removed_abc'))
  const run = backups.copier(new Set())
  site.set(NOTES, '[1]')
  site.set('progress_abc', progress(100, 'one'))
  run()
  assert.deepEqual([gm.has('progress_abc'), gm.has(NOTES), gm.has('removed_abc')], [false, false, true])
  site.set('progress_abc', progress(200, 'one,two'))
  run()
  assert.deepEqual([backups.backupOf('progress_abc')?.time, backups.backupOf(NOTES)?.text, gm.has('removed_abc')], [200, '[1]', false])
})

test('loading a file writes only the values that change, and a second load of the same file writes nothing', async (t) => {
  const backups = await load()
  t.after(() => reset(backups))
  const file = entry(200, { notes: { text: '[9]', time: 200 }, record: { title: 'T', setter: 'S' }, difficulty: { level: 3, estimated: false } })
  assert.deepEqual(backups.loadPuzzles([file]), { loaded: 1, total: 1 })
  assert.deepEqual([backups.backupOf('progress_abc')?.time, backups.backupOf(NOTES)?.text, backups.recordOf('abc')?.title, backups.difficultyOf('abc')], [200, '[9]', 'T', { level: 3, estimated: false }])
  backups.answerPending('abc')
  gmWrites = []
  backups.loadPuzzles([file])
  assert.deepEqual(gmWrites, [])
})

test('loading a file over a newer copy keeps the newer progress, adds what it lacks and does not offer a restore', async (t) => {
  const backups = await load()
  t.after(() => reset(backups))
  gm.set('progress_abc', env({ text: progress(500, 'mine'), time: 500 }))
  backups.loadPuzzles([entry(200, { record: { title: 'T' } })])
  assert.deepEqual([backups.backupOf('progress_abc')?.time, backups.recordOf('abc')?.title, backups.pendingTime('abc')], [500, 'T', undefined])
})

test('a difficulty is kept under the short id of the progress, and the record merges with the one held', async (t) => {
  const backups = await load()
  t.after(() => reset(backups))
  backups.saveRecord('abc', { solved: true })
  backups.loadPuzzles([{ id: 'abc', progress: { text: progress(200, 'r', { shortid: 'short1' }), time: 200 }, record: { title: 'T' }, difficulty: { level: 2, estimated: true } }])
  assert.deepEqual(gm.get('difficulty_short1'), env({ level: 2, estimated: true }))
  assert.equal(gm.has('difficulty_abc'), false)
  assert.deepEqual([backups.recordOf('abc')?.solved, backups.recordOf('abc')?.title], [true, 'T'])
})

test('a loaded file stops before the puzzle that would take the storage past the warning, the newest first, each puzzle whole', async (t) => {
  const backups = await load()
  t.after(() => reset(backups))
  const { WARN_BYTES } = await import('../src/puzzle-history/budget.js')
  const big = (id, time) => ({ id, progress: { text: JSON.stringify({ puzzleId: id, time, replay: 'y'.repeat(5000) }), time }, record: {}, notes: { text: 'n'.repeat(5000), time } })
  gm.set('filler', 'x')
  backups.budget.forget()
  gm.set('filler', 'x'.repeat(WARN_BYTES - backups.budget.total() - 12000))
  backups.budget.forget()
  const result = backups.loadPuzzles([big('old', 100), big('new', 300), big('mid', 200)])
  assert.deepEqual(result, { loaded: 1, total: 3 })
  assert.deepEqual([backups.backupOf('progress_new')?.time, gm.has('progress_old'), gm.has('progress_mid'), gm.has('svencodes_TextAnywhere_notes_old')], [300, false, false, false])
})

test('with the storage full the copier keeps the refused copy and tries it again when room is made, and the list says it is full', async (t) => {
  const backups = await load()
  t.after(() => reset(backups))
  site.set('progress_abc', progress(10, 'a'.repeat(3000)))
  fill(backups, 200)
  const run = backups.copier(new Set())
  run()
  assert.deepEqual([gm.has('progress_abc'), backups.hasRefused(), backups.storageState().full], [false, true, true])
  gm.delete('filler')
  backups.budget.forget()
  run()
  assert.deepEqual([backups.backupOf('progress_abc')?.time, backups.hasRefused(), backups.storageState().full], [10, false, false])
})

test('an undo that the full storage will not take back leaves the puzzle removed, with nothing of it written', async (t) => {
  const backups = await load()
  t.after(() => reset(backups))
  gm.set('progress_abc', env({ text: progress(100, 'a'), time: 100 }))
  gm.set('record_abc', env({ title: 'T' }))
  const removed = backups.removePuzzles([{ id: 'abc', href: '', time: 100 }])
  assert.deepEqual([gm.has('progress_abc'), gm.has('record_abc'), gm.has('removed_abc')], [false, false, true])
  // Room for the progress and not for the record that is put back after it.
  fill(backups, 150)
  gmWrites = []
  assert.deepEqual(backups.undoRemoval(removed), ['abc'])
  // The progress was put back first and taken out again when the record would not fit.
  assert.deepEqual(gmWrites, ['progress_abc'])
  assert.deepEqual([gm.has('progress_abc'), gm.has('record_abc'), gm.has('removed_abc')], [false, false, true])
  gm.delete('filler')
  backups.budget.forget()
  assert.deepEqual(backups.undoRemoval(removed), [])
  assert.deepEqual([gm.has('progress_abc'), gm.has('record_abc'), gm.has('removed_abc')], [true, true, false])
})

test('an undo does not write over a value the puzzle was saved under again since', async (t) => {
  const backups = await load()
  t.after(() => reset(backups))
  gm.set('progress_abc', env({ text: progress(100, 'a'), time: 100 }))
  const removed = backups.removePuzzles([{ id: 'abc', href: '', time: 100 }])
  gm.set('progress_abc', env({ text: progress(300, 'newer'), time: 300 }))
  backups.undoRemoval(removed)
  assert.equal(backups.backupOf('progress_abc')?.time, 300)
})

test('a restore that was dismissed is offered again by a load, unless SudokuPad\'s own save is as new, and the same copy is not offered twice without one', async (t) => {
  const backups = await load()
  t.after(() => reset(backups))
  const file = entry(200)
  gm.set('progress_abc', env(file.progress))
  backups.rememberDismissed('progress_abc', 200)
  assert.equal(backups.dismissedTime('progress_abc'), 200)
  assert.equal(backups.pendingTime('abc'), undefined)
  backups.loadPuzzles([file])
  assert.equal(backups.pendingTime('abc'), 200)
  // A dismissed copy older than the file's is the file's to offer as new, with no dismissal in the way.
  backups.answerPending('abc')
  backups.rememberDismissed('progress_abc', 100)
  backups.loadPuzzles([file])
  assert.equal(backups.pendingTime('abc'), undefined)
  // SudokuPad's own save as new as the copy: not offered over it.
  backups.rememberDismissed('progress_abc', 200)
  site.set('progress_abc', progress(200))
  backups.loadPuzzles([file])
  assert.equal(backups.pendingTime('abc'), undefined)
  assert.equal(backups.dismissedTime('progress_other'), 0)
})
