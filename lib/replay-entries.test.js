import test from 'node:test'
import assert from 'node:assert/strict'
import { isNoMove, isSelectionEntry, undoStackOf } from './replay-entries.js'

test('isSelectionEntry: SudokuPad\'s select, deselect, highlight and unpause entries, a bare ds among them, and no other', () => {
  for (const entry of ['sl:r1c1/3', 'ds/1', 'ds', 'ds:r1c1/1', 'hl:r2c2', 'up:5/0']) assert.equal(isSelectionEntry(entry), true, entry)
  for (const entry of ['vl:4/2', 'co:a/0', 'gs/0', 'ge/0', 'cl:3/1', 'ud/1', 'wt/9', 'dsx:1']) assert.equal(isSelectionEntry(entry), false, entry)
})

test('isNoMove: the selection entries, Undo, Redo and the wait of a Restart, and no other', () => {
  for (const entry of ['sl:r1c1/3', 'ds', 'up:5/0', 'ud/1', 'rd/2', 'wt/9', 'wt:3/3']) assert.equal(isNoMove(entry), true, entry)
  for (const entry of ['vl:4/2', 'co:a/0', 'cl:3/1']) assert.equal(isNoMove(entry), false, entry)
})

// Each expected stack was read off SudokuPad's own `Puzzle.undoStack` after the same actions.
test('undoStackOf: an Undo takes a whole group and the selections under it, a Redo brings them back, and a move ends the Redo', () => {
  const group = ['gs/0', 'sl:r1c1/0', 'pe:ß1/0', 'ge/0']
  const digit = ['sl:r2c2/0', 'vl:5/0']
  assert.deepEqual(undoStackOf([...digit, ...group, 'ud/1']), digit)
  assert.deepEqual(undoStackOf([...digit, ...group, 'ud/1', 'rd/1']), [...digit, ...group])
  assert.deepEqual(undoStackOf([...digit, ...group, 'ud/1', 'vl:6/0', 'rd/1']), [...digit, 'vl:6/0'])
  assert.deepEqual(undoStackOf([...digit, ...group, 'ud/1', 'sl:r3c3/0', 'rd/1']), [...digit, ...group], 'a selection made after an Undo goes before the Redo')
  assert.deepEqual(undoStackOf([...digit, 'ds/0', 'ud/1']), digit, 'a deselect is undone alone')
  assert.deepEqual(undoStackOf(['ud/0', 'rd/0']), [])
  assert.deepEqual(undoStackOf('cd:3 ud gs sl:r1c1 pe:ß1 ds ge ud sl:r9c7 ds rd ud cd:3 ud ud'.split(' ')), [], 'an Undo that ended inside a group leaves the next one in it')
})

test('undoStackOf tells the stack as each action leaves it', () => {
  /** @type {string[]} */
  const told = []
  undoStackOf(['vl:1', 'vl:2', 'ud', 'rd'], (stack, action) => told.push(`${action} ${stack.join()}`))
  assert.deepEqual(told, ['vl:1 vl:1', 'vl:2 vl:1,vl:2', 'ud vl:1', 'rd vl:1,vl:2'])
})
