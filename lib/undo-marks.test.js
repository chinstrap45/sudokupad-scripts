'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { loadLib } = require('../test/load-lib.js')

const { diffItems, applyChange, unapplyChange, isUndoMark, markEntries, sendUndoMark, createMarkTimeline, watchUndoMarks, readChanges } = loadLib(
  ['undo-marks'], ['diffItems', 'applyChange', 'unapplyChange', 'isUndoMark', 'markEntries', 'sendUndoMark', 'createMarkTimeline', 'watchUndoMarks', 'readChanges'])

const PEN = 'ß'
const MARK = `pe:${PEN}1`
const note = (text, x = 0) => ({ text, at: [x, 0] })
const texts = (items) => items.map((item) => item.text + item.at[0]).join(',')
// The entries the pen tool sends for one stroke, as SudokuPad stores them.
const MARK_GROUP = ['gs', 'ds', 'sl:r1c1', MARK, 'ds', 'ge']

// A stack and the page's `act` listener: `push` is an action that adds entries, `undoTo` an Undo that leaves `length` entries, as SudokuPad does.
function page (initial = []) {
  const stack = [...initial]
  const reads = { count: 0 }
  const counted = new Proxy(stack, { get (target, key, receiver) { if (typeof key === 'string' && /^\d+$/.test(key)) reads.count++; return Reflect.get(target, key, receiver) } })
  return { stack, counted, reads }
}

test('diffItems: a move is one splice, an unchanged list none, a delete and an insert one each', () => {
  const [a, b, c] = [note('a'), note('b', 1), note('c', 2)]
  assert.deepEqual(diffItems([a, b, c], [a, b, c]), [])
  assert.deepEqual(diffItems([a, b, c], [a, { ...b, at: [9, 0] }, c]), [{ at: 1, removed: [b], added: [{ ...b, at: [9, 0] }] }])
  assert.deepEqual(diffItems([a, b, c], [a, c]), [{ at: 1, removed: [b], added: [] }])
  assert.deepEqual(diffItems([a, c], [a, b, c]), [{ at: 1, removed: [], added: [b] }])
})

test('applyChange and unapplyChange are inverses, and leave the other items as they were', () => {
  const [a, b, c] = [note('a'), note('b', 1), note('c', 2)]
  const moved = { ...b, at: [9, 0] }
  const change = diffItems([a, b, c], [a, moved, c])
  const after = applyChange([a, b, c], change)
  assert.equal(texts(after), 'a0,b9,c2')
  assert.equal(after[0], a, 'an untouched item is the same object, so its drawn element survives')
  assert.equal(texts(unapplyChange(after, change)), 'a0,b1,c2')
})

test('applyChange finds the item where an unmarked edit moved its place', () => {
  const [a, b, c] = [note('a'), note('b', 1), note('c', 2)]
  const change = diffItems([a, b, c], [a, c])
  // A note put in front of everything, with no mark, shifts b to index 2.
  assert.equal(texts(applyChange([note('z'), a, b, c], change)), 'z0,a0,c2')
})

test('applyChange skips an entry whose item is gone, never throws', () => {
  const [a, b] = [note('a'), note('b', 1)]
  const change = diffItems([a, b], [a, { ...b, at: [5, 0] }])
  assert.equal(texts(applyChange([a], change)), 'a0')
})

test('isUndoMark reads the entry by its prefix, so a reload that rewrites ds changes nothing', () => {
  assert.equal(isUndoMark(MARK, PEN), true)
  assert.equal(isUndoMark('pe:ß1', PEN), true)
  assert.equal(isUndoMark('pe:a1', PEN), false)
  assert.equal(isUndoMark('ds:r1c1', PEN), false)
  assert.equal(isUndoMark(undefined, PEN), false)
})

test('markEntries is the group the pen tool sends, with the selection put back inside it', () => {
  assert.deepEqual(markEntries({ pen: PEN, cell: 'cell', selected: [] }).map((a) => a.type), ['groupstart', 'deselect', 'select', 'pen', 'deselect', 'groupend'])
  const withSelection = markEntries({ pen: PEN, cell: 'cell', selected: ['x', 'y'] })
  assert.deepEqual(withSelection.map((a) => a.type), ['groupstart', 'deselect', 'select', 'pen', 'deselect', 'select', 'groupend'])
  assert.deepEqual(withSelection[5].arg, ['x', 'y'])
  assert.equal(withSelection[3].arg, `${PEN}1`)
})

test('sendUndoMark acts through app.act only, and closes the group when an act throws', () => {
  const acts = []
  const app = { grid: { getCell: (r, c) => `r${r}c${c}` }, puzzle: { inGroup: false, selectedCells: ['s'] }, act: (a) => acts.push(a.type) }
  sendUndoMark(app, { pen: PEN, row: 0, col: 0 })
  assert.deepEqual(acts, ['groupstart', 'deselect', 'select', 'pen', 'deselect', 'select', 'groupend'])
  const failing = { ...app, act (a) { acts.push(a.type); if (a.type === 'pen') throw new Error('x') } }
  acts.length = 0
  assert.throws(() => sendUndoMark(failing, { pen: PEN, row: 0, col: 0 }))
  assert.equal(acts.at(-1), 'groupend')
})

// A timeline over a starting set A and three marks' changes; `stack` is SudokuPad's undo stack.
function timelineOf (stack, { start = [note('a')], changes = [] } = {}) {
  const timeline = createMarkTimeline({ pen: PEN, start, changes })
  timeline.rebuild(stack)
  return timeline
}
const changeTo = (before, after) => diffItems(before, after)

test('a full rebuild shows the starting set with the marks on the stack applied in order', () => {
  const [a, b, c] = [note('a'), note('b', 1), note('c', 2)]
  const changes = [changeTo([a], [a, b]), changeTo([a, b], [a, b, c]), changeTo([a, b, c], [a])]
  const stack = ['sl:r2c2', ...MARK_GROUP, '5', ...MARK_GROUP]
  assert.equal(texts(timelineOf(stack, { changes }).shown()), 'a0,b1,c2')
  assert.equal(texts(timelineOf([], { changes }).shown()), 'a0')
})

test('Undo of a mark applies its one change back, Redo applies it again', () => {
  const [a, b, c] = [note('a'), note('b', 1), note('c', 2)]
  const changes = [changeTo([a], [a, b]), changeTo([a, b], [a, b, c])]
  const stack = [...MARK_GROUP, ...MARK_GROUP]
  const timeline = timelineOf(stack, { start: [a], changes })
  assert.equal(texts(timeline.shown()), 'a0,b1,c2')
  stack.length = 6 // Undo takes the second group
  assert.equal(timeline.step(stack).changed, true)
  assert.equal(texts(timeline.shown()), 'a0,b1')
  stack.length = 0
  assert.equal(timeline.step(stack).changed, true)
  assert.equal(texts(timeline.shown()), 'a0')
  stack.push(...MARK_GROUP)
  assert.equal(timeline.step(stack).changed, true)
  assert.equal(texts(timeline.shown()), 'a0,b1')
})

test('an Undo of something that is not a mark changes nothing', () => {
  const stack = [...MARK_GROUP, 'co:3', 'sl:r2c2']
  const timeline = timelineOf(stack, { changes: [changeTo([note('a')], [note('a', 5)])] })
  const before = timeline.shown()
  stack.length = 7
  assert.equal(timeline.step(stack).changed, false)
  assert.equal(timeline.shown(), before)
})

test('a mark we sent keeps the notes, records its change, and drops the changes Redo held', () => {
  const [a, b, c] = [note('a'), note('b', 1), note('c', 2)]
  const changes = [changeTo([a], [a, b]), changeTo([a, b], [a, b, c])]
  const stack = [...MARK_GROUP, ...MARK_GROUP]
  const timeline = timelineOf(stack, { start: [a], changes })
  stack.length = 6
  timeline.step(stack)
  const d = note('d', 3)
  const sent = changeTo([a, b], [a, b, d])
  timeline.record([a, b, d], sent)
  stack.push(...MARK_GROUP)
  const result = timeline.step(stack)
  assert.equal(result.changed, false, 'the notes in memory already hold the change')
  assert.equal(result.save, true, 'the change is saved')
  assert.equal(texts(timeline.shown()), 'a0,b1,d3')
  assert.equal(timeline.snapshot().changes.length, 2, 'the change Redo held is gone')
  assert.deepEqual(timeline.snapshot().changes[1], sent)
})

test('a selection act costs no scan of the stack, however long it is', () => {
  const stack = []
  const changes = []
  for (let i = 0; i < 200; i++) {
    stack.push(...Array(8).fill('co:1'), ...MARK_GROUP)
    changes.push(changeTo([note('a', i)], [note('a', i + 1)]))
  }
  const { stack: live, counted, reads } = page(stack)
  const timeline = createMarkTimeline({ pen: PEN, start: [note('a', 0)], changes })
  timeline.rebuild(live)
  assert.equal(live.length > 2000, true)
  assert.equal(texts(timeline.shown()), 'a200')
  live.push('sl:r3c3')
  reads.count = 0
  assert.equal(timeline.step(counted).changed, false)
  assert.ok(reads.count <= 2, `read ${reads.count} entries`)
  // One Undo of the top mark reads no entry at all.
  live.length = live.length - 1 - 6
  reads.count = 0
  assert.equal(timeline.step(counted).changed, true)
  assert.ok(reads.count <= 2, `read ${reads.count} entries`)
})

test('a stack that no longer holds the top mark where it was is rebuilt', () => {
  const [a, b] = [note('a'), note('b', 1)]
  const changes = [changeTo([a], [a, b])]
  const stack = [...MARK_GROUP]
  const timeline = timelineOf(stack, { start: [a], changes })
  // The stack is replaced by one with no mark, at the same length, as a load does.
  const other = Array(6).fill('co:1')
  assert.equal(timeline.step(other).changed, true)
  assert.equal(texts(timeline.shown()), 'a0')
})

test('a mark with no saved change leaves the notes as they are', () => {
  const stack = [...MARK_GROUP, ...MARK_GROUP]
  const timeline = timelineOf(stack, { changes: [changeTo([note('a')], [note('a', 5)])] })
  assert.equal(texts(timeline.shown()), 'a5')
})

test('retarget makes the notes shown the new current ones and moves the starting set to match', () => {
  const [a, b] = [note('a'), note('b', 1)]
  const stack = [...MARK_GROUP]
  const timeline = timelineOf(stack, { start: [a], changes: [changeTo([a], [{ ...a, at: [7, 0] }])] })
  assert.equal(texts(timeline.shown()), 'a7')
  // An edit with no mark: a note added.
  timeline.retarget([note('a', 7), b])
  assert.equal(texts(timeline.snapshot().start), 'a0,b1')
  stack.length = 0
  timeline.step(stack)
  assert.equal(texts(timeline.shown()), 'a0,b1')
})

test('watchUndoMarks steps on each act, and rebuilds on a load', () => {
  const handlers = {}
  const stack = []
  const app = { puzzle: { undoStack: stack, on: (event, fn) => { (handlers[event] ??= []).push(fn) } } }
  const [a, b] = [note('a'), note('b', 1)]
  const timeline = createMarkTimeline({ pen: PEN, start: [a], changes: [changeTo([a], [a, b])] })
  const seen = []
  watchUndoMarks(app, (fn) => fn, timeline, (result) => seen.push([texts(timeline.shown()), result.rebuilt === true]))
  stack.push(...MARK_GROUP)
  handlers.act.forEach((fn) => fn('act', { type: 'pen' }))
  assert.deepEqual(seen.at(-1), ['a0,b1', false])
  stack.length = 0
  handlers.progressloaded.forEach((fn) => fn())
  assert.deepEqual(seen.at(-1), ['a0', true])
})

test('readChanges accepts a saved record, and throws on one that is not', () => {
  assert.deepEqual(readChanges(null), null)
  const record = { start: [note('a')], changes: [[{ at: 0, removed: [], added: [note('a')] }]] }
  assert.deepEqual(readChanges(record), record)
  assert.throws(() => readChanges({ start: 'x', changes: [] }))
  assert.throws(() => readChanges({ start: [], changes: [[{ at: 'x' }]] }))
})

test('load replaces the starting set and the changes, and with none empties the timeline, as Restart does', () => {
  const [a, b] = [note('a'), note('b', 1)]
  const stack = [...MARK_GROUP]
  const timeline = timelineOf(stack, { start: [a], changes: [changeTo([a], [a, b])] })
  assert.equal(texts(timeline.shown()), 'a0,b1')
  timeline.load()
  stack.length = 0
  timeline.rebuild(stack)
  assert.deepEqual(timeline.shown(), [])
  assert.deepEqual(timeline.snapshot(), { start: [], changes: [] })
  timeline.load({ start: [b], changes: [] })
  assert.equal(texts(timeline.shown()), 'b1')
})

test('Restart empties the starting set and keeps the changes: the Undo after it, which brings the stack back, rebuilds the notes from them', () => {
  const [a, b] = [note('a'), note('b', 1)]
  const kept = [changeTo([], [a]), changeTo([a], [a, b])]
  const stack = [...MARK_GROUP, ...MARK_GROUP]
  const timeline = timelineOf(stack, { start: [], changes: kept })
  assert.equal(texts(timeline.shown()), 'a0,b1')
  // Restart: the stack empties, and the starting set with it.
  timeline.load({ start: [], changes: timeline.snapshot().changes })
  stack.length = 0
  timeline.rebuild(stack)
  assert.deepEqual(timeline.shown(), [])
  // The Undo after Restart loads the stack from before it, marks included.
  stack.push(...MARK_GROUP, ...MARK_GROUP)
  timeline.rebuild(stack)
  assert.equal(texts(timeline.shown()), 'a0,b1')
  // A Redo and Undo then step through the notes as before.
  stack.length = 6
  timeline.step(stack)
  assert.equal(texts(timeline.shown()), 'a0')
})

test('after Restart a new mark makes the old changes foreign: the Undo that loads the old stack back shows the starting set, and no Redo applies the new change to an old mark', () => {
  const [a, b] = [note('a'), note('b', 1)]
  const timeline = timelineOf([], { start: [], changes: [changeTo([], [a]), changeTo([a], [a, b])] })
  timeline.load({ start: [], changes: timeline.snapshot().changes, restarting: true })
  const stack = [...MARK_GROUP]
  timeline.rebuild([])
  timeline.record([b], changeTo([], [b]))
  timeline.step(stack)
  assert.equal(texts(timeline.shown()), 'b1')
  stack.length = 0
  timeline.step(stack)
  assert.deepEqual(timeline.shown(), [])
  // Undo with the stack empty loads the old stack, two marks.
  stack.push(...MARK_GROUP, ...MARK_GROUP)
  timeline.rebuild(stack)
  assert.deepEqual(timeline.shown(), [])
  stack.length = 6
  timeline.step(stack)
  stack.push(...MARK_GROUP)
  timeline.step(stack)
  assert.deepEqual(timeline.shown(), [], 'a Redo of an old mark shows no change of the new record')
})

test('after Restart an edit with no mark makes the old changes foreign too', () => {
  const [a, b] = [note('a'), note('b', 1)]
  const timeline = timelineOf([], { start: [], changes: [changeTo([], [a]), changeTo([a], [a, b])] })
  timeline.load({ start: [], changes: timeline.snapshot().changes, restarting: true })
  timeline.rebuild([])
  timeline.retarget([note('c', 2)])
  timeline.rebuild([...MARK_GROUP, ...MARK_GROUP])
  assert.equal(texts(timeline.shown()), 'c2')
})

test('marks on the stack with no saved change get an empty one, so a new mark keeps its place and Undo and retarget never throw', () => {
  const [a, b] = [note('a'), note('b', 1)]
  const stack = [...MARK_GROUP, ...MARK_GROUP]
  const timeline = timelineOf(stack, { start: [a], changes: [] })
  timeline.record([a, b], changeTo([a], [a, b]))
  stack.push(...MARK_GROUP)
  assert.equal(timeline.step(stack).save, true)
  assert.equal(timeline.snapshot().changes.length, 3)
  timeline.retarget([a, b])
  assert.equal(texts(timeline.snapshot().start), 'a0')
  stack.length = 12
  timeline.step(stack)
  assert.equal(texts(timeline.shown()), 'a0', 'the new mark\'s change is taken back')
  stack.length = 0
  timeline.step(stack)
  assert.equal(texts(timeline.shown()), 'a0', 'the empty changes leave the notes')
})

test('accounts says whether notes are the starting set with some of the changes applied', () => {
  const [a, b] = [note('a'), note('b', 1)]
  const timeline = timelineOf([...MARK_GROUP], { start: [a], changes: [changeTo([a], [a, b])] })
  assert.equal(timeline.accounts([a]), true)
  assert.equal(timeline.accounts([a, b]), true)
  assert.equal(timeline.accounts([b]), false)
  assert.equal(timeline.accounts([]), false)
})
