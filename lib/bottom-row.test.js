'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { loadLib } = require('../test/load-lib.js')

const { BOTTOM_ROW, BOTTOM_ROW_CSS, installBottomRowButton } = loadLib(['bottom-row'], ['BOTTOM_ROW', 'BOTTOM_ROW_CSS', 'installBottomRowButton'])

test('the bottom row is SudokuPad\'s .controls-aux', () => {
  assert.equal(BOTTOM_ROW, '.controls-aux')
})

test('the cap is 21.6rem on that row, five buttons wide, and marked !important', () => {
  assert.equal(BOTTOM_ROW_CSS, '.controls-aux { max-width: 21.6rem !important; }')
})

test('installBottomRowButton adds the button to the bottom row with an empty onClick, then refreshes the controls', () => {
  const calls = []
  const framework = { addControlButton: (options) => calls.push(['add', options]) }
  const app = { refreshControls: () => calls.push(['refresh']) }
  installBottomRowButton(framework, app, { name: 'x', title: 'X', content: '<i></i>' })
  assert.deepEqual(calls.map((call) => call[0]), ['add', 'refresh'], 'SudokuPad binds handlers at refresh, so the button is added first')
  const { parent, name, title, content, onClick } = calls[0][1]
  assert.deepEqual({ parent, name, title, content }, { parent: '.controls-aux', name: 'x', title: 'X', content: '<i></i>' })
  assert.equal(onClick(), undefined)
})
