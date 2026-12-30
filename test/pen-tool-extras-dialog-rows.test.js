'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const extras = require('../src/pen-tool-extras/pen-tool-extras.js')
const { SUDOKUPAD_PEN_COLORS } = require('../lib/pen-presets.js')

// Blind to real SudokuPad (`npm run test:live` covers the planted throws and the dialog there).
// The requirement of each step, the slider labels as drawn and the saved keys as shipped are asserted in pen-tool-extras.test.js.
test('the dialog draws each slider row\'s label from the settings table', () => {
  const { SETTINGS, renderEditor } = extras
  const state = /** @type {Parameters<typeof renderEditor>[0]} */ (/** @type {unknown} */ ({ colors: SUDOKUPAD_PEN_COLORS, preset: 'sudokupad', presets: ['sudokupad'], missing: [], ...extras.settingDefaults(), off: [] }))
  const label = SETTINGS.dash.dialog.label
  SETTINGS.dash.dialog.label = 'Renamed in the table'
  try {
    assert.match(renderEditor(state), />Renamed in the table</)
  } finally {
    SETTINGS.dash.dialog.label = label
  }
})
