'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { loadLib } = require('../test/load-lib.js')

const { PEN_EDGE_MARKS, PEN_CORNER_VALUES, penCornerPoint, penMarkPoint } = loadLib(['pen-claims', 'pen-marks'], ['PEN_EDGE_MARKS', 'PEN_CORNER_VALUES', 'penCornerPoint', 'penMarkPoint'])

test('the edge X values are SudokuPad\'s own, right, bottom, left and top, each with the three values Pen Tool Extras adds on that edge', () => {
  assert.deepEqual(Object.keys(PEN_EDGE_MARKS), ['3', '4', 'b', 'c'])
  assert.deepEqual(Object.values(PEN_EDGE_MARKS).map(({ midpoint }) => midpoint), [[0.5, 1], [1, 0.5], [0.5, 0], [0, 0.5]])
  assert.deepEqual(Object.values(PEN_EDGE_MARKS).flatMap(({ added }) => added).join(''), 'hijklmnopqrs')
  assert.deepEqual(PEN_CORNER_VALUES, { tl: ['t', 'w'], br: ['u', 'x'], far: ['v', 'y'] })
})

test('penCornerPoint: a bottom right, a top left, and the far kind\'s top right on the top row\'s last cell or bottom left on the bottom row\'s first', () => {
  assert.deepEqual(penCornerPoint('br', 3, 4, 9), [4, 5])
  assert.deepEqual(penCornerPoint('tl', 0, 4, 9), [0, 4])
  assert.deepEqual(penCornerPoint('far', 0, 8, 9), [0, 9])
  assert.deepEqual(penCornerPoint('far', 8, 0, 9), [9, 0])
})

test('penMarkPoint: an edge mark, SudokuPad\'s or an added one, is its edge\'s middle; a corner mark its corner; any other value none', () => {
  assert.deepEqual(penMarkPoint('3', 3, 4, 9), [3.5, 5])
  assert.deepEqual(penMarkPoint('j', 3, 4, 9), [3.5, 5])
  assert.deepEqual(penMarkPoint('4', 3, 4, 9), [4, 4.5])
  assert.deepEqual(penMarkPoint('n', 3, 0, 9), [3.5, 0])
  assert.deepEqual(penMarkPoint('s', 0, 4, 9), [0, 4.5])
  assert.deepEqual(penMarkPoint('x', 3, 4, 9), [4, 5])
  assert.deepEqual(penMarkPoint('t', 0, 4, 9), [0, 4])
  assert.deepEqual(penMarkPoint('v', 0, 8, 9), [0, 9])
  for (const value of ['5', '6', 'z', '1', '7']) assert.equal(penMarkPoint(value, 3, 4, 9), null, value)
})
