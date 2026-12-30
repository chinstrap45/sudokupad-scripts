import test from 'node:test'
import assert from 'node:assert/strict'
import { BOTTOM_ROW_CSS, rowIsCapped, installBottomRowButton, removeBottomRowButton } from './bottom-row.js'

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

test('installBottomRowButton hands SudokuPad the onClick it is given', () => {
  const added = []
  const onClick = () => {}
  installBottomRowButton({ addControlButton: (options) => added.push(options) }, { refreshControls () {} }, { name: 'x', title: 'X', content: '', onClick })
  assert.equal(added[0].onClick, onClick)
})

test('removeBottomRowButton takes the button off, then refreshes the controls, so SudokuPad lays the row out without it', () => {
  const calls = []
  removeBottomRowButton({ removeControlButton: (name) => calls.push(['remove', name]) }, { refreshControls: () => calls.push(['refresh']) }, 'x')
  assert.deepEqual(calls, [['remove', 'x'], ['refresh']])
})

test('rowIsCapped: another style that caps the row, at any width and among other rules, never the caller\'s own', () => {
  const doc = (...styles) => ({ querySelectorAll: () => styles.map(([id, textContent]) => ({ id, textContent })) })
  assert.equal(rowIsCapped(doc(['a', BOTTOM_ROW_CSS]), 'mine'), true)
  assert.equal(rowIsCapped(doc(['a', 'b { color: red; }\n.controls-aux { max-width: 22rem !important; }']), 'mine'), true)
  assert.equal(rowIsCapped(doc(['mine', BOTTOM_ROW_CSS]), 'mine'), false)
  assert.equal(rowIsCapped(doc(['a', '.controls-aux button { max-width: 2rem; }']), 'mine'), false)
  assert.equal(rowIsCapped(doc(), 'mine'), false)
})
