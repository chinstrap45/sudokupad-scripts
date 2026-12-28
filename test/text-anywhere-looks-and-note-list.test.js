'use strict'
// Blind to real SudokuPad: the Framework calls, rendering and undo. The live suites cover them on sudokupad.app: text-anywhere-settings (Copy and Paste of every look),
// settings-copy-paste (the failed-paste snapshot of the looks), text-anywhere-outline (Save), text-anywhere-background and text-anywhere-sliders (the look target, Background
// on an open note), text-anywhere-resize (Delete while a handle is held), text-anywhere-saved (Restart and its Undo), text-anywhere-move (the drag's ends) and text-anywhere-panel
// (a second start).
const test = require('node:test')
const assert = require('node:assert/strict')
const { fakeStore } = require('./fake-store.js')
const { LOOKS, READERS, readLooks, copiedSettings, WIDTH_KEY, OPACITY_KEY, SIZE_SHOWN_KEY, OPACITY_SHOWN_KEY, FEATURES } = require('../src/text-anywhere/text-anywhere.js')
const { COLORS_KEY } = require('../lib/note-keys.js')
const { OUTLINE_KEY, BOX_KEY, FRAME_KEY, FONT_KEY } = require('../lib/note-keys.js')
const { pastedSettings } = require('../lib/settings-dialog.js')
const { changedRows, pasteReaders, tableKeys } = require('../lib/settings-table.js')

test('the looks table holds every saved look once, and a look added to it reaches Copy, Paste, the start load and Save\'s changed rows', () => {
  assert.deepEqual(tableKeys(LOOKS), [WIDTH_KEY, OPACITY_KEY, SIZE_SHOWN_KEY, OPACITY_SHOWN_KEY, OUTLINE_KEY, BOX_KEY, FRAME_KEY, FONT_KEY])
  assert.deepEqual(Object.keys(READERS), [COLORS_KEY, ...tableKeys(LOOKS)], 'Paste reads the colors and every look')
  assert.deepEqual(Object.keys(JSON.parse(copiedSettings(fakeStore()))), tableKeys(LOOKS), 'Copy carries every look')

  const spin = { name: 'spin', key: 'TextAnywhere_spin', read: (saved) => (saved === 'left' ? 'left' : 'none'), redraws: true }
  const withSpin = [...LOOKS, spin]
  const store = fakeStore({ TextAnywhere_spin: 'left' })
  assert.equal(JSON.parse(copiedSettings(store, withSpin)).TextAnywhere_spin, 'left', 'Copy')
  assert.deepEqual(pastedSettings(JSON.stringify({ TextAnywhere_spin: 'left' }), pasteReaders(withSpin)).values, { TextAnywhere_spin: 'left' }, 'Paste')
  assert.equal(/** @type {Record<string, unknown>} */ (readLooks(store, withSpin)).spin, 'left', 'the start load')
  const now = readLooks(fakeStore(), withSpin)
  assert.deepEqual(changedRows(withSpin, { ...now, spin: 'left' }, now).map((row) => row.name), ['spin'], 'Save\'s changed rows')
})

test('a skipped notes feature does not throw on a page with no notes layer', () => {
  const saved = globalThis.document
  globalThis.document = /** @type {Document} */ (/** @type {unknown} */ ({ getElementById: () => null }))
  try {
    assert.doesNotThrow(() => FEATURES.notes.onSkip(), 'a skip with no layer on the page')
  } finally {
    globalThis.document = saved
  }
})
