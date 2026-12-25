'use strict'
// Blind to real SudokuPad: the Framework calls (localStorage behind getData and setData), the guard's bar on the page, rendering, and
// SudokuPad's own Restart and Undo. `npm run test:live` covers them on sudokupad.app: attack 73 in live/attacks-storage.live.mjs (a full
// store told in the bar), attack 49 in live/attacks-sudokupad.live.mjs and live/text-anywhere/text-anywhere-note-undo.live.mjs (Restart
// then Undo with both scripts installed).
require('./fake-page-storage.js')
const test = require('node:test')
const assert = require('node:assert/strict')
const { quietly, quotaError } = require('./fake-store.js')
const { sessionOn } = require('./note-session.js')

const { entryOf } = require('../script-registry.js')
const textAnywhere = require(entryOf('text-anywhere.user.js'))
const { textNote, readNotes, notesTouched, noteBox, noteScreenBox, noteStyle, flagStyle, pieceKinds, parseMarkdown, RESTARTED_PREFIX } = textAnywhere
const { INDEX_KEY, NOTES_PREFIX } = require('../lib/note-keys.js')

const note = textNote([100, 50], '15', 3, 20)
const oldStroke = { kind: 'stroke', color: 1, width: 6, opacity: 100, points: [[0, 50], [200, 50]] }
const puzzles = (n) => Array.from({ length: n }, (_, i) => `p${i + 1}`)

test('notes saved through the guarded store load back for their puzzle, and an old stroke rides aside, never drawn, and is saved back as it was', () => {
  /** @type {Record<string, any>} */
  const saved = { [INDEX_KEY]: ['p1'], [NOTES_PREFIX + 'p1']: [note, oldStroke] }
  const { session, reports } = sessionOn(saved)
  assert.deepEqual(session.load('p1'), [note])
  session.save([note, { ...note, text: '16' }])
  assert.deepEqual(readNotes(saved[NOTES_PREFIX + 'p1'].data), { notes: [note, { ...note, text: '16' }], kept: [oldStroke] })
  assert.deepEqual(sessionOn(saved).session.load('p1'), [note, { ...note, text: '16' }])
  assert.deepEqual(reports, [], 'an old entry is not reported as unreadable')
})

test('a save the browser refuses (a full store) is told by the guard, loses no other puzzle\'s notes, and leaves saving on', () => {
  const saved = { [INDEX_KEY]: puzzles(50) }
  for (const key of puzzles(50)) saved[NOTES_PREFIX + key] = [note]
  const before = structuredClone(saved)
  const { session, guard } = sessionOn(saved, (call, key) => (call === 'setData' && key === NOTES_PREFIX + 'p51' ? quotaError() : null))
  const { warnings } = quietly(() => {
    session.load('p51')
    session.save([note])
  })
  assert.deepEqual(saved, before)
  assert.deepEqual(guard.off, [])
  assert.equal(warnings.some((warning) => /browser refused the write/.test(warning)), true, JSON.stringify(warnings))
})

test('a remove that fails turns saving off by the guard\'s one policy, and nothing throws to the session\'s caller', () => {
  const saved = { [INDEX_KEY]: ['p1'], [RESTARTED_PREFIX + 'p1']: [note] }
  const { session, guard } = sessionOn(saved, (call) => (call === 'removeData' ? new Error('remove failed') : null))
  quietly(() => {
    assert.deepEqual(session.load('p1'), [])
    session.save([note])
  })
  assert.deepEqual(guard.off, ['saved notes and settings'])
})

test('a note is found by one padded box, on the board and on the screen, and its style and pieces are pure functions', () => {
  const same = { toBoard: (point) => point, toScreen: (point) => point }
  for (const boxed of [note, { ...note, bg: true }]) {
    assert.deepEqual(noteScreenBox(boxed, same, 'medium'), noteBox(boxed, 'medium'))
    const { right } = noteBox(boxed, 'medium')
    assert.deepEqual(notesTouched([boxed], [right, 60], [right + 5, 60], 'medium'), [0])
    assert.deepEqual(notesTouched([boxed], [right + 0.1, 60], [right + 5, 60], 'medium'), [])
  }
  assert.equal(noteStyle(note, [0, 0], 1, '#fff', { outline: 'none', boxColor: 'page', frame: false }).textShadow, 'none')
  assert.deepEqual(flagStyle({ bold: true, underline: true }), { fontWeight: 'bold', textDecoration: 'underline' })
  assert.deepEqual(pieceKinds(parseMarkdown('- a\n```\nx\n```\nb')).map((piece) => piece.kind), ['bullet', 'code', 'plain'])
})

test('holds says whether the store has these notes and this record, each only when given (#2024)', () => {
  const other = { ...note, text: '16' }
  const record = { start: [], changes: [[{ at: 0, removed: [], added: [note] }]] }
  const { session } = sessionOn({})
  session.load('p1')
  assert.equal(session.holds({ notes: [] }), true, 'an empty store holds no notes')
  session.save([note])
  session.saveChanges(record)
  assert.equal(session.holds({ notes: [note], record }), true)
  assert.equal(session.holds({ notes: [other], record }), false, 'other notes')
  assert.equal(session.holds({ notes: [note], record: { ...record, changes: [] } }), false, 'a record the store does not have')
  assert.equal(session.holds({ notes: [note] }), true, 'with no record given, only the notes count')
  assert.equal(session.holds({ record: { ...record, changes: [[{ at: 0, removed: [], added: [other] }]] } }), false, 'with no notes given, only the record counts')
  session.saveChanges({ start: [], changes: [] })
  assert.equal(session.holds({ notes: [note], record: { start: [], changes: [] } }), true, 'no changes is no record')
})

test('holds leaves saved values that cannot be read as they are, and says they are held', () => {
  const { session } = sessionOn({ [NOTES_PREFIX + 'p1']: 'not a list' })
  session.load('p1')
  assert.equal(session.holds({ notes: [note] }), true)
})
