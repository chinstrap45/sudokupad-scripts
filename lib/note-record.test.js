import test from 'node:test'
import assert from 'node:assert/strict'
import { applyChange, isUndoMark, readChanges, recordStates, UNDO_MARK } from './note-record.js'

const PEN = 'ß'
const MARK = `pe:${PEN}1`
const note = (text, x = 0) => ({ text, at: [x, 0] })
const texts = (items) => items.map((item) => item.text + item.at[0]).join(',')

test('the undo mark is pen value ß on r1c1', () => {
  assert.deepEqual(UNDO_MARK, { pen: 'ß', row: 0, col: 0 })
})

test('applyChange finds the item where an unmarked edit moved its place', () => {
  const [a, b, c] = [note('a'), note('b', 1), note('c', 2)]
  const change = [{ at: 1, removed: [b], added: [] }]
  assert.equal(texts(applyChange([note('z'), a, b, c], change)), 'z0,a0,c2')
})

test('applyChange skips an entry whose item is gone, never throws', () => {
  const [a, b] = [note('a'), note('b', 1)]
  const change = [{ at: 1, removed: [b], added: [{ ...b, at: [5, 0] }] }]
  assert.equal(texts(applyChange([a], change)), 'a0')
})

test('isUndoMark reads the entry by its prefix, so a reload that rewrites ds changes nothing', () => {
  assert.equal(isUndoMark(MARK, PEN), true)
  assert.equal(isUndoMark('pe:ß1', PEN), true)
  assert.equal(isUndoMark('pe:a1', PEN), false)
  assert.equal(isUndoMark('ds:r1c1', PEN), false)
  assert.equal(isUndoMark(undefined, PEN), false)
})

test('readChanges accepts a saved record, and throws on one that is not', () => {
  assert.deepEqual(readChanges(null), null)
  const record = { start: [note('a')], changes: [[{ at: 0, removed: [], added: [note('a')] }]] }
  assert.deepEqual(readChanges(record), record)
  assert.throws(() => readChanges({ start: 'x', changes: [] }))
  assert.throws(() => readChanges({ start: [], changes: [[{ at: 'x' }]] }))
})

test('recordStates: the starting set, then the notes after each change, the last one included', () => {
  const [a, b] = [note('a'), note('b', 1)]
  const states = recordStates({ start: [a], changes: [[{ at: 1, removed: [], added: [b] }], [], [{ at: 0, removed: [a, b], added: [] }]] })
  assert.deepEqual(states.map(texts), ['a0', 'a0,b1', 'a0,b1', ''])
})
