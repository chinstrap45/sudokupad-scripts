'use strict'
require('./fake-page-storage.js')
const test = require('node:test')
const assert = require('node:assert/strict')
const { uncoloredStroke, recordOldColor } = require('../src/pen-tool-extras/pen-tool-extras.js')

const acts = (text) => text.split(' ')
const OLD_LINE = acts('gs sl:r1c1 pe:1 ds ge')
const COLORED_LINE = acts('gs pc:3 sl:r5c5 pe:1 ds ge')
const cell = (rc, ...pen) => ({ toRC: () => rc, pen })
const timed = (entries) => entries.map((entry) => `${entry}/2`)
const solve = ({ undo, redo = [], replay = undo, states = [], cells = [cell('r1c1', '15')], ...rest }) => ({
  cells, undoStack: [...undo], redoStack: [...redo], replayStack: timed(replay), stateStack: states.map((actions) => ({ actions })), ...rest
})

for (const [what, stack, at] of [
  ['an empty stack', [], -1],
  ['digits only', acts('sl:r1c1 vl:5 ds'), -1],
  ['a stroke with no color', acts('sl:r1c1 vl:5 ds gs sl:r1c1 pe:1 ds ge'), 5],
  ['a stroke with a time', acts('gs/1 sl:r1c1/0 pe:h/0 ge/0'), 2],
  ['a stroke after a color', acts('gs pc:5 sl:r1c1 pe:1 ge gs sl:r1c2 pe:1 ge'), -1],
  ['a color only after the stroke', acts('gs sl:r1c1 pe:1 ge gs pc:5 pe:1 ge'), 2],
  ['strokes that hold their own color', acts('gs sl:r1c1 pe:1j ge gs sl:r1c1 pe:ß1 ge'), -1],
  ['a stroke with none after one with its own', acts('gs sl:r1c1 pe:ß1 ge gs pe:2 ge'), 5],
  ['a clear of the pen strokes', acts('sl:r1c1 pe:0'), -1]
]) test(`uncoloredStroke: ${what}`, () => assert.equal(uncoloredStroke(stack), at))

test('the first stroke gets the color it has on the board, on the undo stack and in the replay, where the stroke was drawn twice', () => {
  const first = acts('gs pc:5 sl:r1c1 pe:1 ds ge ud')
  const puzzle = solve({ undo: OLD_LINE, replay: [...first, ...OLD_LINE] })
  recordOldColor(puzzle, '3')
  assert.deepEqual(puzzle.undoStack, acts('gs sl:r1c1 pc:5 pe:1 ds ge'))
  assert.deepEqual(puzzle.replayStack, [...timed([...first, ...acts('gs sl:r1c1')]), 'pc:5/0', ...timed(acts('pe:1 ds ge'))])
})

test('a saved state that counts the stroke counts the color action too, and one before the stroke does not', () => {
  const puzzle = solve({ undo: [...acts('sl:r2c2 vl:5'), ...OLD_LINE], states: [2, 7] })
  recordOldColor(puzzle, '5')
  assert.deepEqual(puzzle.stateStack.map(({ actions }) => actions), [2, 8])
})

test('a stroke drawn over since does not lend its color', () => {
  const undo = [...acts('gs sl:r1c1 pe:1 ds sl:r2c2 pe:1 ds ge'), ...acts('gs pc:3 sl:r1c1 pe:1 ds ge gs pc:3 sl:r1c1 pe:1 ds ge')]
  const puzzle = solve({ undo, cells: [cell('r1c1', '13'), cell('r2c2', '15')] })
  recordOldColor(puzzle, '3')
  assert.equal(puzzle.undoStack[2], 'pc:5')
})

test('with the strokes erased, the color is the tool\'s while no other was used, and is not guessed after that', () => {
  const erased = solve({ undo: [...OLD_LINE, ...OLD_LINE], cells: [cell('r1c1')] })
  recordOldColor(erased, 5)
  assert.equal(erased.undoStack[2], 'pc:5')
  const undo = [...OLD_LINE, ...acts('gs pc:3 sl:r1c1 pe:1 ds ge')]
  const unknown = solve({ undo, cells: [cell('r1c1')] })
  recordOldColor(unknown, '3')
  assert.deepEqual(unknown.undoStack, undo)
})

test('a stroke that waits in Redo gets the tool\'s color there, a selection made since left alone', () => {
  const puzzle = solve({ undo: ['sl:r9c9'], undoSelection: 1, redo: [...OLD_LINE].reverse(), replay: [...OLD_LINE, 'ud', 'sl:r9c9'], cells: [cell('r1c1')] })
  recordOldColor(puzzle, '5')
  assert.deepEqual(puzzle.undoStack, ['sl:r9c9'])
  assert.deepEqual(puzzle.redoStack.slice().reverse(), acts('gs sl:r1c1 pc:5 pe:1 ds ge'))
  assert.equal(puzzle.replayStack[2], 'pc:5/0')
})

test('a solve whose strokes record their color, or whose replay does not come to its stacks, is left alone', () => {
  for (const puzzle of [solve({ undo: COLORED_LINE, states: [6] }), solve({ undo: OLD_LINE, replay: COLORED_LINE })]) {
    const was = structuredClone({ ...puzzle, cells: null })
    recordOldColor(puzzle, '3')
    assert.deepEqual({ ...puzzle, cells: null }, was)
  }
})

test('with the pen tool off SudokuPad draws every stroke in color 1, which is not recorded', () => {
  const puzzle = solve({ undo: OLD_LINE, cells: [cell('r1c1', '11')] })
  recordOldColor(puzzle, undefined)
  assert.deepEqual(puzzle.undoStack, OLD_LINE)
  assert.deepEqual(puzzle.replayStack, timed(OLD_LINE))
})
