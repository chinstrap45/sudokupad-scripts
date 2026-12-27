'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { dialogDefaults } = require('../src/text-anywhere/saved-looks.js')
const { createState, dropGesture, gestureOf, pressOf, startGesture } = require('../src/text-anywhere/state.js')

const erase = () => /** @type {import('../src/text-anywhere/types.js').Erase} */ ({ kind: 'erase', last: [0, 0], pending: [], touched: new Set() })
const hold = () => /** @type {import('../src/text-anywhere/types.js').Hold} */ ({ kind: 'hold', arrows: new Set(['ArrowLeft']), start: 0, timer: null, sizeKey: null })

test('a new state starts its looks at the dialog defaults', () => {
  assert.deepEqual(createState().look, dialogDefaults())
})

test('the gesture record names the one gesture in progress, and a held key is not a press', () => {
  const state = createState()
  assert.equal(state.gesture, null)
  assert.equal(pressOf(state), null)
  const held = startGesture(state, hold())
  assert.equal(gestureOf(state, 'hold'), held)
  assert.equal(gestureOf(state, 'erase'), null)
  assert.equal(pressOf(state), null, 'a held key is no press')
  const erasing = startGesture(state, erase())
  assert.equal(pressOf(state), erasing)
  assert.equal(gestureOf(state, 'hold'), null)
})

test('dropGesture ends only the record it is given', () => {
  const state = createState()
  const first = startGesture(state, erase())
  const second = startGesture(state, erase())
  dropGesture(state, first)
  assert.equal(state.gesture, second, 'a record already replaced is left alone')
  dropGesture(state, second)
  assert.equal(state.gesture, null)
  dropGesture(state, null)
})
