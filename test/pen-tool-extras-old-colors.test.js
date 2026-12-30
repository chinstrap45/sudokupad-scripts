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
const strokes = (rc, color) => acts(`gs${color ? ` pc:${color}` : ''} sl:${rc} pe:1 ds ge`)
// A line in 5 drawn and undone: SudokuPad stores the color of a solve's first stroke, so every stroke with none comes after one like it.
const UNDONE_IN_5 = [...strokes('r9c9', '5'), 'ud']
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

// Drawn in 3, undone and drawn again, so the stroke that stays has no color action.
const DRAWN_IN_3 = [...strokes('r1c1', '3'), 'ud', ...strokes('r1c1')]
const digits = (count) => Array(count).fill('vl:5')
const after = (puzzle, stateColor) => {
  recordOldColor(puzzle, stateColor)
  return { undo: puzzle.undoStack, redo: puzzle.redoStack.slice().reverse(), replay: puzzle.replayStack.map((entry) => entry.replace(/\/\d+$/, '')) }
}

for (const { what, replay, undo, redo = [], color } of [
  { what: 'changed once', replay: [...DRAWN_IN_3, ...strokes('r5c5', '9'), 'ud'], undo: strokes('r1c1'), color: '9' },
  { what: 'changed twice', replay: [...DRAWN_IN_3, ...strokes('r5c5', '9'), 'ud', ...strokes('r5c5', '6'), 'ud'], undo: strokes('r1c1'), color: '6' },
  { what: 'changed, with a second uncolored line drawn before', replay: [...DRAWN_IN_3, ...strokes('r2c2'), ...strokes('r5c5', '9'), 'ud'], undo: [...strokes('r1c1'), ...strokes('r2c2')], color: '9' },
  { what: 'changed, with a second uncolored line drawn after', replay: [...DRAWN_IN_3, ...strokes('r5c5', '9'), 'ud', ...strokes('r2c2')], undo: [...strokes('r1c1'), ...strokes('r2c2')], color: '9' },
  { what: 'changed, then undone into Redo', replay: [...DRAWN_IN_3, ...strokes('r5c5', '9'), 'ud', 'ud'], undo: [], redo: [...strokes('r1c1'), ...strokes('r5c5', '9')], color: '9' },
  { what: 'changed before SudokuPad\'s saved state', replay: [...DRAWN_IN_3, ...strokes('r5c5', '9'), 'ud', ...digits(100)], undo: [...strokes('r1c1'), ...digits(100)], color: '9' }
]) {
  test(`a stroke whose color an Undo had changed is left alone: ${what}`, () => {
    const cells = [cell('r1c1', ...(redo.length ? [] : [`1${color}`])), cell('r2c2', `1${color}`)]
    const puzzle = solve({ undo, redo: [...redo].reverse(), replay, cells, states: undo.length > 100 ? [100] : [] })
    assert.deepEqual(after(puzzle, color), { undo, redo, replay })
    assert.deepEqual(puzzle.stateStack, undo.length > 100 ? [{ actions: 100 }] : [])
  })
}

const COLORED_IN_3 = ['gs', 'sl:r1c1', 'pc:3', 'pe:1', 'ds', 'ge']

test('a stroke changed and then changed back to its first color gets that color', () => {
  const replay = [...DRAWN_IN_3, ...strokes('r5c5', '9'), 'ud', ...strokes('r5c5', '3'), 'ud']
  assert.deepEqual(after(solve({ undo: strokes('r1c1'), replay, cells: [cell('r1c1', '13')] }), '3').undo, COLORED_IN_3)
})

test('two uncolored strokes that never changed get one color action, before the first', () => {
  const undo = [...strokes('r1c1'), ...strokes('r2c2')]
  const puzzle = solve({ undo, replay: [...DRAWN_IN_3, ...strokes('r2c2')], cells: [cell('r1c1', '13'), cell('r2c2', '13')] })
  assert.deepEqual(after(puzzle, '3'), { undo: [...COLORED_IN_3, ...strokes('r2c2')], redo: [], replay: [...strokes('r1c1', '3'), 'ud', ...COLORED_IN_3, ...strokes('r2c2')] })
})

test('an Undo that left an earlier color action on the stack gave the next stroke that color, which is recorded', () => {
  const replay = [...strokes('r2c2', '3'), ...strokes('r5c5', '9'), 'ud', 'ud', ...strokes('r1c1')]
  assert.deepEqual(after(solve({ undo: strokes('r1c1'), replay, cells: [cell('r1c1', '13')] }), '3').undo, COLORED_IN_3)
})

// SudokuPad saves the tool's color with a state, and an Undo that starts from the state puts it back.
test('an Undo that went back to a saved state gave the next stroke the state\'s color, which is recorded', () => {
  const undo = [...digits(100), ...strokes('r1c1')]
  const replay = [...strokes('r1c1', '3'), 'ud', ...digits(100), ...strokes('r5c5', '9'), 'ud', ...strokes('r1c1')]
  const puzzle = solve({ undo, replay, cells: [cell('r1c1', '13')], states: [100] })
  assert.deepEqual(after(puzzle, '3').undo, [...digits(100), ...COLORED_IN_3])
})

test('an Undo back past a saved state drops it, so a later Undo leaves the color as it was', () => {
  const replay = [...strokes('r1c1', '3'), 'ud', ...digits(100), 'ud', ...strokes('r5c5', '9'), 'ud', ...strokes('r1c1')]
  const puzzle = solve({ undo: [...digits(99), ...strokes('r1c1')], replay, cells: [cell('r1c1', '19')] })
  assert.equal(after(puzzle, '9').undo[101], 'pc:9')
})

test('the first stroke gets the color it has on the board, on the undo stack and in the replay, where the stroke was drawn twice', () => {
  const first = acts('gs pc:5 sl:r1c1 pe:1 ds ge ud')
  const puzzle = solve({ undo: OLD_LINE, replay: [...first, ...OLD_LINE] })
  recordOldColor(puzzle, '3')
  assert.deepEqual(puzzle.undoStack, acts('gs sl:r1c1 pc:5 pe:1 ds ge'))
  assert.deepEqual(puzzle.replayStack, [...timed([...first, ...acts('gs sl:r1c1')]), 'pc:5/0', ...timed(acts('pe:1 ds ge'))])
})

test('a saved state that counts the stroke counts the color action too, and one before the stroke does not', () => {
  const undo = [...acts('sl:r2c2 vl:5'), ...OLD_LINE]
  const puzzle = solve({ undo, replay: [...UNDONE_IN_5, ...undo], states: [2, 7] })
  recordOldColor(puzzle, '5')
  assert.deepEqual(puzzle.stateStack.map(({ actions }) => actions), [2, 8])
})

test('a stroke drawn over since does not lend its color', () => {
  const undo = [...acts('gs sl:r1c1 pe:1 ds sl:r2c2 pe:1 ds ge'), ...acts('gs pc:3 sl:r1c1 pe:1 ds ge gs pc:3 sl:r1c1 pe:1 ds ge')]
  const puzzle = solve({ undo, replay: [...UNDONE_IN_5, ...undo], cells: [cell('r1c1', '13'), cell('r2c2', '15')] })
  recordOldColor(puzzle, '3')
  assert.equal(puzzle.undoStack[2], 'pc:5')
})

test('with the strokes erased, the color is the tool\'s while no other was used, and is not guessed after that', () => {
  const erased = solve({ undo: [...OLD_LINE, ...OLD_LINE], replay: [...UNDONE_IN_5, ...OLD_LINE, ...OLD_LINE], cells: [cell('r1c1')] })
  recordOldColor(erased, 5)
  assert.equal(erased.undoStack[2], 'pc:5')
  const undo = [...OLD_LINE, ...acts('gs pc:3 sl:r1c1 pe:1 ds ge')]
  const unknown = solve({ undo, replay: [...UNDONE_IN_5, ...undo], cells: [cell('r1c1')] })
  recordOldColor(unknown, '3')
  assert.deepEqual(unknown.undoStack, undo)
})

test('a stroke that waits in Redo gets the tool\'s color there, a selection made since left alone', () => {
  const puzzle = solve({ undo: ['sl:r9c9'], undoSelection: 1, redo: [...OLD_LINE].reverse(), replay: [...UNDONE_IN_5, ...OLD_LINE, 'ud', 'sl:r9c9'], cells: [cell('r1c1')] })
  recordOldColor(puzzle, '5')
  assert.deepEqual(puzzle.undoStack, ['sl:r9c9'])
  assert.deepEqual(puzzle.redoStack.slice().reverse(), acts('gs sl:r1c1 pc:5 pe:1 ds ge'))
  assert.equal(puzzle.replayStack[UNDONE_IN_5.length + 2], 'pc:5/0')
})

test('a solve whose strokes record their color, or whose replay does not come to its stacks, is left alone', () => {
  for (const puzzle of [solve({ undo: COLORED_LINE, states: [6] }), solve({ undo: OLD_LINE, replay: COLORED_LINE, cells: [cell('r1c1', '13')] })]) {
    const was = structuredClone({ ...puzzle, cells: null })
    recordOldColor(puzzle, '3')
    assert.deepEqual({ ...puzzle, cells: null }, was)
  }
})

test('with the pen tool off SudokuPad draws every stroke in color 1, which is not recorded', () => {
  const replay = [...strokes('r9c9', '1'), 'ud', ...OLD_LINE]
  const puzzle = solve({ undo: OLD_LINE, replay, cells: [cell('r1c1', '11')] })
  recordOldColor(puzzle, undefined)
  assert.deepEqual(puzzle.undoStack, OLD_LINE)
  assert.deepEqual(puzzle.replayStack, timed(replay))
})
