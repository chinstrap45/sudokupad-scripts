'use strict'
// src/puzzle-history/backups.js: the copy pass (`copier`), the writes a file load chooses (`writesFor`, through `loadPuzzles`) and full
// storage (#1963). The removal and refusal cases of #1944 and #1949 are in puzzle-history-removal.test.js. One module instance, so each
// test leaves the stores empty.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { gm, site, writes, fill: fillTo, makeRoom, reset } = require('./fake-gm-store.js')
const { LIMIT_BYTES, WARN_BYTES } = require('../src/puzzle-history/budget.js')

const NOTES = 'svencodes_TextAnywhere_notes_abc'
const INDEX = 'svencodes_TextAnywhere_index'
const COLORS = 'svencodes_TextAnywhere_colors'
const progress = (time, replay = 'r', extra = {}) => JSON.stringify({ puzzleId: 'abc', time, replay, ...extra })
const env = (data) => ({ v: 0, data })
const CHANGES = 'svencodes_TextAnywhere_changes_abc'
const MARK = 'gs/0,ds/0,sl:r1c1/0,pe:ß1/0,ds/0,ge/0'
const saved = (/** @type {unknown} */ data) => JSON.stringify(env(data))
const added = (/** @type {string} */ note, at = 0) => [{ at, removed: [], added: [note] }]
/** @param {import('node:test').TestContext} t */
function readableReplays (t) {
  const page = /** @type {any} */ (globalThis)
  page.Replay = { decode: (/** @type {string} */ text) => { if (text === 'bad') throw new Error('no'); return { actions: text.split(',') } } }
  t.after(() => { delete page.Replay })
}
const entry = (time, extra = {}) => ({ id: 'abc', progress: { text: progress(time), time }, record: {}, ...extra })
const load = () => import('../src/puzzle-history/backups.js')
const fill = (backups, left, limit = LIMIT_BYTES) => fillTo(backups, left, limit)

test('the copier copies a saved value once, and a key whose copy is current writes nothing again', async (t) => {
  const backups = await load()
  t.after(() => reset(backups))
  const run = backups.copier()
  site.set('progress_abc', progress(10))
  site.set(NOTES, '[1]')
  site.set('unrelated', 'x')
  run()
  assert.deepEqual([backups.backupOf('progress_abc')?.time, backups.backupOf(NOTES)?.text, gm.has('unrelated')], [10, '[1]', false])
  writes.length = 0
  run()
  assert.deepEqual(writes, [])
  site.set('progress_abc', progress(20))
  run()
  assert.equal(backups.backupOf('progress_abc')?.time, 20)
})

test('an older save never replaces a newer copy', async (t) => {
  const backups = await load()
  t.after(() => reset(backups))
  site.set('progress_abc', progress(10))
  gm.set('progress_abc', env({ text: progress(50), time: 50 }))
  backups.copier()()
  assert.equal(backups.backupOf('progress_abc')?.time, 50)
})

test('a copy loaded from a file waits for the restore dialog: the copier leaves it and its notes be, and copies again once it is answered', async (t) => {
  const backups = await load()
  t.after(() => reset(backups))
  backups.loadPuzzles([entry(200, { notes: { text: '[9]', time: 200 } })])
  assert.equal(backups.awaitsAnswer('abc'), true)
  // Play saved over it, as a copy loaded from a file is no blank board's offer (#2266).
  site.set('progress_abc', progress(300))
  site.set(NOTES, '[1]')
  const run = backups.copier()
  run()
  assert.deepEqual([backups.backupOf('progress_abc')?.time, backups.backupOf(NOTES)?.text], [200, '[9]'])
  backups.answerPending('abc')
  assert.equal(backups.awaitsAnswer('abc'), false)
  run()
  assert.deepEqual([backups.backupOf('progress_abc')?.time, backups.backupOf(NOTES)?.text], [300, '[1]'])
})

test('a removal marker is dropped by the first newer save, and the notes SudokuPad saved meanwhile are copied in the same run', async (t) => {
  const backups = await load()
  t.after(() => reset(backups))
  gm.set('progress_abc', env({ text: progress(100, 'one'), time: 100 }))
  backups.removePuzzles([{ id: 'abc', href: '', time: 100 }])
  assert.ok(gm.has('removed_abc'))
  const run = backups.copier()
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
  const file = entry(200, { notes: { text: '[9]', time: 200 }, changes: { text: '[8]', time: 200 }, record: { title: 'T', setter: 'S' }, difficulty: { level: 3, estimated: false } })
  assert.deepEqual(backups.loadPuzzles([file]), { loaded: 1, total: 1 })
  assert.deepEqual([backups.backupOf('progress_abc')?.time, backups.backupOf(NOTES)?.text, backups.recordOf('abc')?.title, backups.difficultyOf('abc')], [200, '[9]', 'T', { level: 3, estimated: false }])
  assert.deepEqual(backups.entryOf('abc'), file, 'and Save all writes them all again')
  backups.answerPending('abc')
  writes.length = 0
  backups.loadPuzzles([file])
  assert.deepEqual(writes, [])
  gm.set('progress_abc', env({ text: progress(500), time: 500 }))
  backups.loadPuzzles([file])
  assert.equal(backups.awaitsAnswer('abc'), false, 'an older file is not offered')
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

test('the copy of the note colors outlasts the browser\'s loss of them and the puzzle\'s removal, and a file\'s are taken only where there is none', async (t) => {
  const backups = await load()
  t.after(() => reset(backups))
  const mine = '{"2":"#525252"}'
  const run = backups.copier()
  site.set('progress_abc', progress(100))
  site.set(COLORS, mine)
  run()
  site.clear()
  run()
  backups.removePuzzles([{ id: 'abc', href: '', time: 100 }])
  const file = { text: '{"2":"#aa22cc"}', time: 9e15 }
  backups.loadPuzzles([entry(200)], file)
  assert.equal(backups.backupOf(COLORS)?.text, mine)
  gm.delete(COLORS)
  backups.loadPuzzles([entry(200)], file)
  assert.deepEqual(backups.backupOf(COLORS), file)
})

test('a loaded file stops before the puzzle that would take the storage past the warning, the newest first, each puzzle whole', async (t) => {
  const backups = await load()
  t.after(() => reset(backups))
  const big = (id, time, size) => ({ id, progress: { text: JSON.stringify({ puzzleId: id, time, replay: 'y'.repeat(size) }), time }, record: {} })
  fill(backups, 12000, WARN_BYTES)
  // The newest does not fit, a smaller older one would: the load stops there, it does not skip.
  const result = backups.loadPuzzles([big('old', 100, 500), big('new', 300, 20000), big('mid', 200, 500)])
  assert.deepEqual(result, { loaded: 0, total: 3 })
  assert.deepEqual([gm.has('progress_new'), gm.has('progress_old'), gm.has('progress_mid')], [false, false, false])
  const fits = backups.loadPuzzles([big('old', 100, 8000), big('new', 300, 8000), big('mid', 200, 8000)])
  assert.deepEqual([fits.loaded, gm.has('progress_new'), gm.has('progress_mid'), gm.has('progress_old')], [1, true, false, false])
})

test('with the storage full the copier keeps the refused copy and tries it again when room is made, and the list says it is full', async (t) => {
  const backups = await load()
  t.after(() => reset(backups))
  site.set('progress_abc', progress(10, 'a'.repeat(3000)))
  fill(backups, 200)
  const run = backups.copier()
  run()
  assert.deepEqual([gm.has('progress_abc'), backups.hasRefused(), backups.storageState().full], [false, true, true])
  makeRoom(backups)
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
  writes.length = 0
  assert.deepEqual(backups.undoRemoval(removed), ['abc'])
  // The progress was put back first and taken out again when the record would not fit.
  assert.deepEqual([...writes], ['progress_abc'])
  assert.deepEqual([gm.has('progress_abc'), gm.has('record_abc'), gm.has('removed_abc')], [false, false, true])
  makeRoom(backups)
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

test('loading a file brings back a removed puzzle: its marker goes and its copy is held', async (t) => {
  const backups = await load()
  t.after(() => reset(backups))
  gm.set('progress_abc', env({ text: progress(100, 'one'), time: 100 }))
  backups.removePuzzles([{ id: 'abc', href: '', time: 100 }])
  assert.ok(gm.has('removed_abc'))
  site.set('progress_abc', progress(200, 'one'))
  backups.loadPuzzles([entry(200)])
  assert.equal(gm.has('removed_abc'), false)
  assert.equal(backups.backupOf('progress_abc')?.time, 200)
  assert.equal(backups.awaitsAnswer('abc'), false, 'not offered over a save as new')
})

test('a file loaded after a removal is offered only when its copy is newer than SudokuPad\'s own save, which is copied again otherwise (#2155)', async (t) => {
  const backups = await load()
  t.after(() => reset(backups))
  site.set('progress_abc', progress(300, 'one,two'))
  for (const [time, offered, copied] of [[200, undefined, 300], [300, undefined, 300], [400, 400, 400]]) {
    gm.set('progress_abc', env({ text: progress(300, 'one,two'), time: 300 }))
    backups.removePuzzles([{ id: 'abc', href: '', time: 300 }])
    backups.loadPuzzles([entry(time)])
    assert.equal(backups.awaitsAnswer('abc'), offered !== undefined, `the file's copy at ${time}`)
    backups.copier()()
    assert.equal(backups.backupOf('progress_abc')?.time, copied, `the copy after a file at ${time}`)
  }
})

test('a load over newer progress keeps that progress as the copy, with a copier running all along that has seen it before the removal (#2155)', async (t) => {
  const backups = await load()
  t.after(() => reset(backups))
  site.set('progress_abc', progress(300, 'one,two'))
  site.set(NOTES, '[3]')
  const run = backups.copier()
  run()
  backups.removePuzzles([{ id: 'abc', href: '', time: 300 }])
  run()
  backups.loadPuzzles([entry(200, { notes: { text: '[2]', time: 200 } })])
  run()
  assert.deepEqual([backups.awaitsAnswer('abc'), backups.backupOf('progress_abc')?.time, backups.backupOf(NOTES)?.text], [false, 300, '[3]'])
})

test('an offer another window left unanswered stops guarding once play is saved there: the play is copied (#2266)', async (t) => {
  const backups = await load()
  t.after(() => reset(backups))
  readableReplays(t)
  gm.set('progress_abc', env({ text: progress(100), time: 100 }))
  backups.markPending('abc', 100, true)
  const run = backups.copier()
  site.set('progress_abc', progress(150, 'sl:r1c1/0'))
  run()
  assert.deepEqual([backups.awaitsAnswer('abc'), backups.backupOf('progress_abc')?.time], [true, 100], 'a save with no move is not play')
  site.set('progress_abc', progress(200, 'sl:r1c1/0,vl:5/1'))
  assert.equal(backups.awaitsAnswer('abc'), false)
  run()
  assert.equal(backups.backupOf('progress_abc')?.time, 200)
})

test('after Keep, play saved with a time before the dated-ahead copy replaces it (#2266)', async (t) => {
  const backups = await load()
  t.after(() => reset(backups))
  gm.set('progress_abc', env({ text: progress(900), time: 900 }))
  const run = backups.copier()
  site.set('progress_abc', progress(300, 'six'))
  run()
  assert.equal(backups.backupOf('progress_abc')?.time, 900, 'unanswered, the dated-ahead copy stands')
  backups.rememberDismissed('progress_abc', 900)
  site.set('progress_abc', progress(310, 'seven'))
  run()
  assert.deepEqual([backups.backupOf('progress_abc')?.time, backups.dismissedTime('progress_abc')], [310, 0], 'it is offered when lost: the answer was to the copy before it')
})

test('a file is offered over a newer save of SudokuPad\'s that holds only a clicked cell (#2155)', async (t) => {
  const backups = await load()
  t.after(() => reset(backups))
  readableReplays(t)
  site.set('progress_abc', progress(300, 'sl:r1c1/0'))
  backups.loadPuzzles([entry(200)])
  assert.deepEqual([backups.awaitsAnswer('abc'), backups.backupOf('progress_abc')?.time], [true, 200])
})

test('a copy that cannot be read is set aside and left out of the list, and the others stay in it', async (t) => {
  t.mock.method(console, 'warn', () => {})
  const backups = await load()
  t.after(() => reset(backups))
  gm.set('progress_abc', env({ text: progress(100), time: 100 }))
  gm.set('progress_bad', env({ text: 7, time: 100 }))
  assert.deepEqual(backups.allCopies(), [['progress_abc', { text: progress(100), time: 100 }]])
  assert.deepEqual(gm.get('progress_bad_unreadable'), env({ text: 7, time: 100 }))
})

test('with the storage full, a dismissed restore dialog does not come back once there is room, and newer progress is copied', async (t) => {
  const backups = await load()
  t.after(() => reset(backups))
  gm.set('progress_abc', env({ text: progress(100), time: 100 }))
  fill(backups, 20)
  backups.markPending('abc', 100)
  assert.equal(backups.hasRefused(), true)
  backups.rememberDismissed('progress_abc', 100)
  backups.answerPending('abc')
  makeRoom(backups)
  site.set('progress_abc', progress(200))
  backups.copier()()
  assert.deepEqual([backups.awaitsAnswer('abc'), backups.dismissedTime('progress_abc'), backups.backupOf('progress_abc')?.time], [false, 100, 200])
})

test('with the storage full, a refused title and a later solved mark are both kept', async (t) => {
  const backups = await load()
  t.after(() => reset(backups))
  fill(backups, 20)
  backups.saveRecord('abc', { title: 'T' })
  backups.saveRecord('abc', { solved: true })
  makeRoom(backups)
  backups.copier()()
  assert.deepEqual(gm.get('record_abc'), env({ title: 'T', solved: true }))
})

test('a file loaded over a refused record keeps what that record held', async (t) => {
  const backups = await load()
  t.after(() => reset(backups))
  fill(backups, 20)
  backups.saveRecord('abc', { solved: true })
  makeRoom(backups)
  backups.loadPuzzles([entry(200, { record: { title: 'T' } })])
  assert.deepEqual(gm.get('record_abc'), env({ solved: true, title: 'T' }))
})

test('a notes index merged while its last copy is refused keeps the puzzles of that copy', async (t) => {
  const backups = await load()
  t.after(() => reset(backups))
  const run = backups.copier()
  fill(backups, 20)
  site.set(INDEX, '["one"]')
  run()
  // SudokuPad's storage was cleared, and its index starts over.
  site.set(INDEX, '["two"]')
  run()
  makeRoom(backups)
  run()
  assert.equal(backups.backupOf(INDEX)?.text, '["one","two"]')
})

test('notes put back as they were last copied are not written over by the refused copy between', async (t) => {
  const backups = await load()
  t.after(() => reset(backups))
  const run = backups.copier()
  site.set(NOTES, '[1]')
  run()
  fill(backups, 0)
  site.set(NOTES, '[1,2]')
  run()
  assert.equal(backups.hasRefused(), true)
  site.set(NOTES, '[1]')
  run()
  makeRoom(backups)
  run()
  assert.equal(backups.backupOf(NOTES)?.text, '[1]')
})

test('an undo puts the removed copy back and still tries a newer copy refused since', async (t) => {
  const backups = await load()
  t.after(() => reset(backups))
  gm.set('progress_abc', env({ text: progress(100, 'a'), time: 100 }))
  const removed = backups.removePuzzles([{ id: 'abc', href: '', time: 100 }])
  const run = backups.copier()
  fill(backups, 300)
  site.set('progress_abc', progress(200, 'b'.repeat(3000)))
  run()
  assert.equal(backups.hasRefused(), true)
  assert.deepEqual(backups.undoRemoval(removed), [])
  assert.equal(backups.backupOf('progress_abc')?.time, 100)
  makeRoom(backups)
  run()
  assert.equal(backups.backupOf('progress_abc')?.time, 200)
})

test('only gm-store.js names Tampermonkey\'s writes and removals', () => {
  const folder = path.join(__dirname, '../src/puzzle-history')
  const naming = fs.readdirSync(folder).filter((file) => /GM_(setValue|deleteValue)/.test(fs.readFileSync(path.join(folder, file), 'utf8').replace(/^\/\/.*$/gm, '')))
  assert.deepEqual(naming, ['gm-store.js'])
})

test('a record saved back as it is stored drops the refused one between', async (t) => {
  const backups = await load()
  t.after(() => reset(backups))
  backups.saveRecord('abc', { title: 'T' })
  fill(backups, 0)
  backups.saveRecord('abc', { title: 'A longer title' })
  assert.equal(backups.hasRefused(), true)
  backups.saveRecord('abc', { title: 'T' })
  makeRoom(backups)
  backups.copier()()
  assert.deepEqual(gm.get('record_abc'), env({ title: 'T' }))
})

test('a refused progress newer than the file\'s is kept through a load when SudokuPad no longer holds it', async (t) => {
  const backups = await load()
  t.after(() => reset(backups))
  fill(backups, 20)
  site.set('progress_abc', progress(300))
  backups.copier()()
  assert.equal(backups.hasRefused(), true)
  makeRoom(backups)
  site.delete('progress_abc')
  backups.loadPuzzles([entry(200)])
  assert.equal(backups.backupOf('progress_abc')?.time, 300)
})

test('a removal takes every value of the puzzle, and leaves its marker alone', async (t) => {
  const backups = await load()
  t.after(() => reset(backups))
  gm.set('progress_abc', env({ text: progress(100), time: 100 }))
  gm.set(NOTES, env({ text: '[1]', time: 100 }))
  backups.saveRecord('abc', { title: 'T' })
  backups.savePicture('abc', { url: 'data:x', of: '1' })
  backups.markPending('abc', 100)
  assert.equal(gm.size, 5)
  backups.removePuzzles([{ id: 'abc', href: '', time: 100 }])
  assert.deepEqual([...gm.keys()], ['removed_abc'])
})

test('what a file load decides for a key also settles its refused write, when the file holds what is stored', async (t) => {
  const backups = await load()
  t.after(() => reset(backups))
  gm.set('progress_abc', env({ text: progress(100), time: 100 }))
  gm.set(NOTES, env({ text: '[1]', time: 100 }))
  backups.saveRecord('abc', { title: 'T' })
  fill(backups, 0)
  site.set(NOTES, '[1,2]')
  backups.copier()()
  backups.saveRecord('abc', { title: 'Another title' })
  assert.equal(backups.hasRefused(), true)
  makeRoom(backups)
  site.delete(NOTES)
  backups.loadPuzzles([entry(200, { notes: { text: '[1]', time: 100 }, record: { title: 'T' } })])
  assert.deepEqual([backups.backupOf(NOTES)?.text, backups.recordOf('abc')?.title, backups.hasRefused()], ['[1]', 'T', false])
})

test('a file load that keeps a refused newer progress keeps the refused notes with it', async (t) => {
  const backups = await load()
  t.after(() => reset(backups))
  gm.set('progress_abc', env({ text: progress(100), time: 100 }))
  fill(backups, 0)
  site.set('progress_abc', progress(300, 'longer'))
  site.set(NOTES, '[1,2,3]')
  backups.copier()()
  assert.equal(backups.entryOf('abc')?.notes?.text, '[1,2,3]', 'and Save all has them')
  makeRoom(backups)
  site.clear()
  backups.loadPuzzles([entry(200, { notes: { text: '[9]', time: 200 } })])
  assert.deepEqual([backups.backupOf('progress_abc')?.time, backups.backupOf(NOTES)?.text], [300, '[1,2,3]'])
})

test('an undo also brings back what the full storage had refused before the removal, and puts back what was stored when there is no room for it', async (t) => {
  const backups = await load()
  t.after(() => reset(backups))
  gm.set('progress_abc', env({ text: progress(100), time: 100 }))
  backups.saveRecord('abc', { title: 'T' })
  // Room for the removal's marker beside the values put back, and not for the refused ones.
  fill(backups, 300)
  const run = backups.copier()
  site.set('progress_abc', progress(200, 'b'.repeat(3000)))
  run()
  backups.saveRecord('abc', { setter: 'S'.repeat(400) })
  const removed = backups.removePuzzles([{ id: 'abc', href: '', time: 100 }])
  assert.equal(backups.hasRefused(), false)
  assert.deepEqual(backups.undoRemoval(removed), [])
  assert.equal(backups.backupOf('progress_abc')?.time, 100)
  makeRoom(backups)
  run()
  assert.deepEqual([backups.backupOf('progress_abc')?.time, gm.get('record_abc')], [200, env({ title: 'T', setter: 'S'.repeat(400) })])
})

// A note is a word here: the copier only compares notes. Two notes, their two undo marks on the stack, all copied.
const TWO_NOTES = { start: [], changes: [added('a'), added('b', 1)] }
async function copiedNotes (/** @type {import('node:test').TestContext} */ t) {
  const backups = await load()
  t.after(() => reset(backups))
  readableReplays(t)
  const run = backups.copier()
  site.set('progress_abc', progress(10, `vl:5/0,${MARK},${MARK}`))
  site.set(NOTES, saved(['a', 'b']))
  site.set(CHANGES, saved(TWO_NOTES))
  run()
  assert.equal(backups.backupOf(NOTES)?.text, saved(['a', 'b']))
  site.delete(NOTES)
  return { backups, run }
}

test('notes undone or restarted away go from the backup, and are copied again when they come back (#2261)', async (t) => {
  const { backups, run } = await copiedNotes(t)
  site.set('progress_abc', progress(20, `vl:5/0,${MARK},${MARK},ud/0,ud/0`))
  run()
  assert.equal(backups.backupOf(NOTES), undefined, 'undone')
  site.set('progress_abc', progress(25, `vl:5/0,${MARK},${MARK},ud/0,ud/0,rd/0,rd/0`))
  site.set(NOTES, saved(['a', 'b']))
  run()
  assert.equal(backups.backupOf(NOTES)?.text, saved(['a', 'b']), 'the same notes after Redo')
  // Another window's copier drops the copy.
  site.delete(NOTES)
  site.set('progress_abc', progress(27, `vl:5/0,${MARK},${MARK},ud/0,ud/0`))
  backups.copier()()
  assert.equal(backups.backupOf(NOTES), undefined, 'undone, and seen by another window alone')
  site.set('progress_abc', progress(30, `vl:5/0,${MARK},${MARK},ud/0,ud/0,rd/0,rd/0`))
  site.set(NOTES, saved(['a', 'b']))
  run()
  assert.equal(backups.backupOf(NOTES)?.text, saved(['a', 'b']), 'the same notes after Redo')
  site.delete(NOTES)
  site.set('progress_abc', progress(40, 'vl:6/0'))
  run()
  assert.equal(backups.backupOf(NOTES), undefined, 'restarted')
})

// Each says less than "the notes were deleted".
for (const [what, replay, changes] of /** @type {[string, string | null, string | null][]} */ ([
  ['the record still has them, as when a save came between two writes', `${MARK},${MARK}`, saved(TWO_NOTES)],
  ['the stack has more marks than the record has changes', `${MARK},${MARK},${MARK}`, saved({ start: [], changes: [added('a'), [{ at: 0, removed: ['a'], added: [] }]] })],
  ['the replay cannot be read', 'bad', saved(TWO_NOTES)],
  ['the record cannot be read', 'vl:6/0', saved({ start: 7 })],
  ['the record is gone', 'vl:6/0', null],
  ['the progress is gone', null, saved(TWO_NOTES)]
])) {
  test(`notes gone from the browser stay in the backup when ${what} (#2261)`, async (t) => {
    const { backups, run } = await copiedNotes(t)
    if (replay === null) site.delete('progress_abc')
    else site.set('progress_abc', progress(20, replay))
    if (changes === null) site.delete(CHANGES)
    else site.set(CHANGES, changes)
    run()
    assert.equal(backups.backupOf(NOTES)?.text, saved(['a', 'b']))
  })
}

test('notes kept because the copier looked before the record was written go at its next run (#2261)', async (t) => {
  const { backups, run } = await copiedNotes(t)
  site.set('progress_abc', progress(20, `vl:5/0,${MARK},${MARK},${MARK}`))
  run()
  assert.equal(backups.backupOf(NOTES)?.text, saved(['a', 'b']))
  site.set(CHANGES, saved({ start: [], changes: [...TWO_NOTES.changes, [{ at: 0, removed: ['a', 'b'], added: [] }]] }))
  run()
  assert.equal(backups.backupOf(NOTES), undefined)
})

test('a file with newer progress whose record comes to no notes takes the notes of the older copy away, whether or not it knew them (#2261)', async (t) => {
  const { backups } = await copiedNotes(t)
  backups.loadPuzzles([entry(20, { progress: { text: progress(20, `${MARK},${MARK}`), time: 20 }, changes: { text: saved({ start: [], changes: [added('c'), [{ at: 0, removed: ['c'], added: [] }]] }), time: 20 } })])
  assert.deepEqual([backups.backupOf('progress_abc')?.time, backups.backupOf(NOTES)], [20, undefined])
})

test('the notes of a backup newer than what is saved, or offered and not answered, stay in it whatever the browser has (#2261)', async (t) => {
  const { backups, run } = await copiedNotes(t)
  site.set('progress_abc', progress(5, 'vl:6/0'))
  run()
  assert.equal(backups.backupOf(NOTES)?.text, saved(['a', 'b']), 'an older save')
  site.set('progress_abc', progress(20, 'vl:6/0'))
  run()
  assert.equal(backups.backupOf(NOTES), undefined)
  gm.set(NOTES, env({ text: saved(['typed']), time: 20 }))
  backups.markPending('abc', 20)
  run()
  assert.equal(backups.backupOf(NOTES)?.text, saved(['typed']), 'an unanswered offer')
})

test('a file whose notes its own record says were deleted loads without them, and one with any other notes keeps them (#2261)', async (t) => {
  const backups = await load()
  t.after(() => reset(backups))
  readableReplays(t)
  const text = progress(200, `vl:5/0,${MARK},${MARK},ud/0,ud/0`)
  const file = (/** @type {string[]} */ notes) => entry(200, { progress: { text, time: 200 }, notes: { text: saved(notes), time: 100 }, changes: { text: saved(TWO_NOTES), time: 100 } })
  backups.loadPuzzles([file(['a', 'b'])])
  assert.deepEqual([backups.backupOf('progress_abc')?.time, backups.backupOf(NOTES)], [200, undefined])
  backups.loadPuzzles([file(['typed'])])
  assert.equal(backups.backupOf(NOTES)?.text, saved(['typed']))
  // An earlier version's copy with deleted notes, and a file with newer progress whose record does not know them.
  gm.set(NOTES, env({ text: saved(['a', 'b']), time: 100 }))
  backups.loadPuzzles([entry(300, { progress: { text: progress(300, 'vl:6/0'), time: 300 }, changes: { text: saved({ start: [], changes: [added('c')] }), time: 300 } })])
  assert.deepEqual([backups.backupOf('progress_abc')?.time, backups.backupOf(NOTES)], [300, undefined])
})
