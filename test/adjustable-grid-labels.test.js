'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { labelOf, r1c1OfRange, sideLabels, labelPlacements, GROUP_ID, R1C1_ROW_ATTR, R1C1_COL_ATTR, lackingInternals, FEATURES } = require('../adjustable-grid-labels.user.js')

test('labelOf: the r1c1 row or column is 1 and the one after it 2', () => {
  assert.equal(labelOf(3, 3), 1)
  assert.equal(labelOf(4, 3), 2)
  assert.equal(labelOf(11, 3), 9)
})

test('labelOf: the rows or columns before label 1 read 0, -1 and so on', () => {
  assert.equal(labelOf(2, 3), 0)
  assert.equal(labelOf(1, 3), -1)
  assert.equal(labelOf(0, 3), -2)
})

test('r1c1OfRange: r1c1 is the first row and column of SudokuPad\'s range', () => {
  assert.deepEqual(r1c1OfRange([[0, 0], [8, 8]]), { row: 0, col: 0 })
  assert.deepEqual(r1c1OfRange([[1, 1], [9, 9]]), { row: 1, col: 1 })
  assert.deepEqual(r1c1OfRange([[0, 1], [9, 9]]), { row: 0, col: 1 })
})

test('r1c1OfRange: a range that is not two pairs of whole numbers throws, so the drawing turns off rather than guessing', () => {
  for (const bad of [undefined, null, [], [[0]], [[0, 'a'], [8, 8]], [[0.5, 0], [8, 8]], 'range']) {
    assert.throws(() => r1c1OfRange(bad), /range/, JSON.stringify(bad))
  }
})

test('sideLabels: a plain 9x9 is numbered 1 to 9 on both axes', () => {
  const nine = ['1', '2', '3', '4', '5', '6', '7', '8', '9']
  assert.deepEqual(sideLabels({ rows: 9, cols: 9 }, { row: 0, col: 0 }), { rows: nine, cols: nine })
})

test('sideLabels: every row and column of an outer ring is labelled, 0 before label 1 and on past the sudoku', () => {
  const ring = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10']
  assert.deepEqual(sideLabels({ rows: 11, cols: 11 }, { row: 1, col: 1 }), { rows: ring, cols: ring })
  assert.deepEqual(sideLabels({ rows: 11, cols: 11 }, { row: 0, col: 1 }).rows, ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11'])
  assert.deepEqual(sideLabels({ rows: 2, cols: 3 }, { row: 1, col: 2 }), { rows: ['0', '1'], cols: ['-1', '0', '1'] })
})

test('labelPlacements: four sides, the bottom matching the top and the right matching the left', () => {
  const placed = labelPlacements({ rows: 3, cols: 2 }, { row: 1, col: 0 }, 64)
  const side = (name) => placed.filter((p) => p.side === name)
  assert.deepEqual(side('left').map((p) => p.text), ['0', '1', '2'])
  assert.deepEqual(side('right').map((p) => p.text), ['0', '1', '2'])
  assert.deepEqual(side('top').map((p) => p.text), ['1', '2'])
  assert.deepEqual(side('bottom').map((p) => p.text), ['1', '2'])
  assert.equal(placed.length, 10)
})

test('labelPlacements: each label sits beside its row or column, outside the grid on its own side', () => {
  const size = 64
  const placed = labelPlacements({ rows: 3, cols: 2 }, { row: 0, col: 0 }, size)
  const at = (side, text) => placed.find((p) => p.side === side && p.text === text)
  // A row label is centred on its row; a column label on its column.
  assert.equal(at('left', '2').y, 1.5 * size)
  assert.equal(at('right', '3').y, 2.5 * size)
  assert.equal(at('top', '1').x, 0.5 * size)
  assert.equal(at('bottom', '2').x, 1.5 * size)
  // Outside the grid, which runs from 0 to cols * size across and 0 to rows * size down, and inside SudokuPad's 16-unit margin.
  assert.ok(at('left', '1').x < 0 && at('left', '1').x > -16, `left x ${at('left', '1').x}`)
  assert.ok(at('right', '1').x > 2 * size && at('right', '1').x < 2 * size + 16, `right x ${at('right', '1').x}`)
  assert.ok(at('top', '1').y < 0 && at('top', '1').y > -16, `top y ${at('top', '1').y}`)
  assert.ok(at('bottom', '1').y > 3 * size && at('bottom', '1').y < 3 * size + 16, `bottom y ${at('bottom', '1').y}`)
  // The left labels end at their x and the right ones start there, so each reads away from the grid.
  assert.equal(at('left', '1').anchor, 'end')
  assert.equal(at('right', '1').anchor, 'start')
  assert.equal(at('top', '1').anchor, 'middle')
  assert.equal(at('bottom', '1').anchor, 'middle')
  // The bottom mirrors the top and the right the left, about the grid.
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`)
  near(at('bottom', '1').y - 3 * size, -at('top', '1').y)
  near(at('right', '1').x - 2 * size, -at('left', '1').x)
})

test('the label group\'s id and its r1c1 attributes, which the stream rig reads, are fixed', () => {
  assert.equal(GROUP_ID, 'adjustable-grid-labels')
  assert.equal(R1C1_ROW_ATTR, 'data-r1c1-row')
  assert.equal(R1C1_COL_ATTR, 'data-r1c1-col')
})

test('a SudokuPad with no getMinMaxRC turns the labels off', () => {
  const roots = { Framework: { app: { svgRenderer: { getElem () {}, constructor: { CellSize: 64 } } } }, app: { puzzle: { on () {} } } }
  assert.deepEqual([...lackingInternals(FEATURES, roots)], [['app.puzzle.getMinMaxRC', ['labels']]])
})
