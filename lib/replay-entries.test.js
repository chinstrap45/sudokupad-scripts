import test from 'node:test'
import assert from 'node:assert/strict'
import { isNoMove, isSelectionEntry } from './replay-entries.js'

test('isSelectionEntry: SudokuPad\'s select, deselect, highlight and unpause entries, a bare ds among them, and no other', () => {
  for (const entry of ['sl:r1c1/3', 'ds/1', 'ds', 'ds:r1c1/1', 'hl:r2c2', 'up:5/0']) assert.equal(isSelectionEntry(entry), true, entry)
  for (const entry of ['vl:4/2', 'co:a/0', 'gs/0', 'ge/0', 'cl:3/1', 'ud/1', 'wt/9', 'dsx:1']) assert.equal(isSelectionEntry(entry), false, entry)
})

test('isNoMove: the selection entries, Undo, Redo and the wait of a Restart, and no other', () => {
  for (const entry of ['sl:r1c1/3', 'ds', 'up:5/0', 'ud/1', 'rd/2', 'wt/9', 'wt:3/3']) assert.equal(isNoMove(entry), true, entry)
  for (const entry of ['vl:4/2', 'co:a/0', 'cl:3/1']) assert.equal(isNoMove(entry), false, entry)
})
