'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { fakeStore } = require('./fake-store.js')
const textAnywhere = require('../src/text-anywhere/text-anywhere.js')
const { readNotes } = require('../lib/note-render.js')
const { INDEX_KEY, NOTES_PREFIX } = require('../lib/note-keys.js')
const { readIndex } = require('../lib/puzzle-index.js')
const { puzzleKey } = require('../lib/store.js')

// Blind to real SudokuPad: the Text button, the mouse and keys, a later click finding its note (the browser's own hit test), the notes on the board,
// the text box, the dialogs, Restart and the reload are `npm run test:live`'s.
test('Text Anywhere keeps its notes per puzzle, drops the oldest past 50 puzzles, keeps a stored stroke, and reads bad saved choices as defaults', () => {
  const { TOOL_NAME, textNote, isClick } = textAnywhere

  const names = ['normal', 'corner', 'centre', 'colour', TOOL_NAME]
  assert.deepEqual(textAnywhere.toolNamesFor(names, { type: 'keydown', eventPhase: 1 }), names.slice(0, 4))

  assert.equal(isClick([[300, 300], [301, 300]]), true)
  assert.equal(isClick([[300, 300], [340, 300]]), false, 'a drag is no click')
  const sum = textNote([300, 300], '15', 1, textAnywhere.textSizeFor(textAnywhere.DEFAULT_WIDTH))
  // A stroke saved by an earlier version.
  const oldStroke = { kind: 'stroke', color: 1, width: 6, points: [[0, 0], [64, 64]] }

  const key = puzzleKey(undefined, 'https://sudokupad.app/scl123')
  const store = fakeStore()
  const saved = store.data
  textAnywhere.saveNotesTo(store, 'other', [sum])
  textAnywhere.saveNotesTo(store, key, [sum], [oldStroke])
  assert.deepEqual(readNotes(JSON.parse(JSON.stringify(saved[NOTES_PREFIX + key].data))), { notes: [sum], kept: [oldStroke] })
  assert.deepEqual(saved[NOTES_PREFIX + 'other'], { v: 0, data: [sum] })
  assert.deepEqual(readIndex(saved[INDEX_KEY]), ['other', key])

  for (let i = 1; i <= 49; i++) textAnywhere.saveNotesTo(store, `p${i}`, [sum])
  assert.equal(saved[NOTES_PREFIX + 'other'], undefined)
  assert.deepEqual(saved[NOTES_PREFIX + key], { v: 0, data: [sum, oldStroke] })
  assert.equal(saved[INDEX_KEY].length, 50)
  assert.deepEqual(saved[INDEX_KEY].slice(0, 2), [key, 'p1'])

  assert.throws(() => readNotes('not a list {'), /saved notes/)

  assert.deepEqual([textAnywhere.readColor(4), textAnywhere.readWidth(3)], [4, 3])
  assert.deepEqual([textAnywhere.readColor('purple'), textAnywhere.readWidth(17), textAnywhere.readBackground('yes')], [textAnywhere.DEFAULT_COLOR, textAnywhere.DEFAULT_WIDTH, false])
})

test('a save counts the puzzles another tab has saved since this one\'s last save, so none drops off the kept list', () => {
  const note = textAnywhere.textNote([300, 300], '15', 1, 20)
  const saved = {}
  const [tab, other] = [fakeStore(saved), fakeStore(saved)]
  textAnywhere.saveNotesTo(tab, 'mine', [note])
  textAnywhere.saveNotesTo(other, 'theirs', [note])
  textAnywhere.saveNotesTo(tab, 'mine', [note, note])
  assert.deepEqual(readIndex(saved[INDEX_KEY]), ['theirs', 'mine'])
})
