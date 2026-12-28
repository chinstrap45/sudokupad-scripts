'use strict'
// Blind to real SudokuPad: the Framework calls, rendering and undo. The live suites cover them on sudokupad.app: text-anywhere-nudge (Restart while an arrow key
// is held, then Undo brings the notes back) and text-anywhere-settings (Paste and Restore defaults in the dialog).
const test = require('node:test')
const assert = require('node:assert/strict')

const { entryOf } = require('../script-registry.js')
const textAnywhere = require(entryOf('text-anywhere.user.js'))
const { storedColorSet, editedColorSet } = require('../lib/color-set.js')

test('a delete cancels any live press: one that moves notes, a Shift press and one on empty space; not one already cancelled', () => {
  const { pressCancelledByDelete } = textAnywhere
  assert.equal(pressCancelledByDelete({ start: 0, move: [{ index: 0 }] }), true, 'a press that moves the selection')
  assert.equal(pressCancelledByDelete({ start: 0, move: null, shift: true }), true, 'a Shift press, which has no move')
  assert.equal(pressCancelledByDelete({ start: -1, move: null }), true, 'a press on empty space, whose rectangle covers notes')
  assert.equal(pressCancelledByDelete({ start: 0, move: null, cancelled: true }), false, 'a press already cancelled')
  assert.equal(pressCancelledByDelete(null), false, 'no press')
})

// Custom is 'custom' in memory in both scripts (lib/color-set.js).
test('Text Anywhere\'s note colors are one record, so a pasted set replaces every part of it and an edit makes the set Custom', () => {
  const { readNoteColorSet, READERS } = textAnywhere
  const { COLORS_KEY } = require('../lib/note-keys.js')
  const hexes = (hex) => Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => [n, hex]))
  const pasted = readNoteColorSet(READERS[COLORS_KEY]({ ...hexes('#112233'), preset: 'page-2' }))
  assert.deepEqual(pasted, { colors: hexes('#112233'), preset: 'page-2', missing: [], fromPreset: null })
  assert.deepEqual(storedColorSet(pasted), { ...hexes('#112233'), preset: 'page-2' })
  const edited = editedColorSet({ ...pasted, missing: [3, 4], fromPreset: 'page-2' }, 3, '#445566')
  assert.equal(edited.preset, 'custom')
  assert.deepEqual(edited.missing, [4])
  assert.equal(edited.colors[3], '#445566')
})
