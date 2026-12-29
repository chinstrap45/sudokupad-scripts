'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { applyChange } = require('../lib/note-record.js')
const { diffItems, unapplyChange, markEntries, sendUndoMark, createMarkTimeline } = require('../src/text-anywhere/undo-marks.js')

const PEN = 'ß'
const MARK = `pe:${PEN}1`
const note = (text, x = 0) => ({ text, at: [x, 0] })
const texts = (items) => items.map((item) => item.text + item.at[0]).join(',')
// The entries the pen tool sends for one stroke, as SudokuPad stores them.
const MARK_GROUP = ['gs', 'ds', 'sl:r1c1', MARK, 'ds', 'ge']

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

test('markEntries is the group the pen tool sends, with the selection put back inside it', () => {
  assert.deepEqual(markEntries({ pen: PEN, cell: 'cell', selected: [] }).map((a) => a.type), ['groupstart', 'deselect', 'select', 'pen', 'deselect', 'groupend'])
  const withSelection = markEntries({ pen: PEN, cell: 'cell', selected: ['x', 'y'] })
  assert.deepEqual(withSelection.map((a) => a.type), ['groupstart', 'deselect', 'select', 'pen', 'deselect', 'select', 'groupend'])
  assert.deepEqual(withSelection[5].arg, ['x', 'y'])
  assert.equal(withSelection[3].arg, `${PEN}1`)
})

test('sendUndoMark acts through app.act only, and closes the group when an act throws', () => {
  const acts = []
  /** @type {any} */
  const app = { grid: { getCell: (r, c) => `r${r}c${c}` }, puzzle: { inGroup: false, selectedCells: ['s'] }, act: (a) => acts.push(a.type) }
  sendUndoMark(app, { pen: PEN, row: 0, col: 0 })
  assert.deepEqual(acts, ['groupstart', 'deselect', 'select', 'pen', 'deselect', 'select', 'groupend'])
  const failing = { ...app, act (a) { acts.push(a.type); if (a.type === 'pen') throw new Error('x') } }
  acts.length = 0
  assert.throws(() => sendUndoMark(failing, { pen: PEN, row: 0, col: 0 }))
  assert.equal(acts.at(-1), 'groupend')
})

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
  stack.length = 6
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
  timeline.expectMark([a, b, d], sent)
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
  live.length = live.length - 1 - 6
  reads.count = 0
  assert.equal(timeline.step(counted).changed, true)
  assert.ok(reads.count <= 2, `read ${reads.count} entries`)
})

test('a stack that no longer holds the top mark where it was waits for one rebuild', () => {
  const [a, b] = [note('a'), note('b', 1)]
  const changes = [changeTo([a], [a, b])]
  const stack = [...MARK_GROUP]
  const timeline = timelineOf(stack, { start: [a], changes })
  // The stack is replaced by one with no mark, at the same length, as a load does.
  const other = Array(6).fill('co:1')
  assert.equal(timeline.step(other).rebuild, true)
  timeline.rebuild(other)
  assert.equal(texts(timeline.shown()), 'a0')
})

test('a loaded stack is read by one rebuild: the acts before it read no entry, however many loads came', () => {
  const [a, b] = [note('a'), note('b', 1)]
  const { stack: live, counted, reads } = page([...MARK_GROUP, ...MARK_GROUP])
  const timeline = createMarkTimeline({ pen: PEN, start: [a], changes: [changeTo([a], [a, b]), changeTo([a, b], [b])] })
  timeline.rebuild(live)
  assert.equal(texts(timeline.shown()), 'b1')
  reads.count = 0
  for (let i = 0; i < 3; i++) {
    live.length = 6
    timeline.stackLoaded()
    assert.deepEqual(timeline.step(counted), { changed: false, save: false, rebuild: true })
  }
  assert.equal(reads.count, 0, 'no act read the stack while a rebuild was due')
  assert.equal(timeline.rebuildDue(), true)
  timeline.rebuild(counted)
  assert.equal(reads.count, live.length, 'one scan')
  assert.equal(timeline.rebuildDue(), false)
  assert.equal(texts(timeline.shown()), 'a0,b1')
})

test('a stack whose ds entries a reload rewrote to ds:r1c1 rebuilds and steps by its marks alone', () => {
  const [a, b, c] = [note('a'), note('b', 1), note('c', 2)]
  const RELOADED_GROUP = ['gs', 'ds:r1c1', 'sl:r1c1', MARK, 'ds:r1c1', 'ge']
  const stack = ['co:3', ...RELOADED_GROUP, 'ds:r1c1', ...RELOADED_GROUP]
  const timeline = timelineOf(stack, { start: [a], changes: [changeTo([a], [a, b]), changeTo([a, b], [a, b, c])] })
  assert.equal(texts(timeline.shown()), 'a0,b1,c2')
  stack.length = 8
  assert.equal(timeline.step(stack).changed, true)
  assert.equal(texts(timeline.shown()), 'a0,b1')
  stack.push(...MARK_GROUP)
  assert.equal(timeline.step(stack).changed, true)
  assert.equal(texts(timeline.shown()), 'a0,b1,c2')
})

test('a mark with no saved change leaves the notes as they are', () => {
  const stack = [...MARK_GROUP, ...MARK_GROUP]
  const timeline = timelineOf(stack, { changes: [changeTo([note('a')], [note('a', 5)])] })
  assert.equal(texts(timeline.shown()), 'a5')
})

test('unmarkedEdit of a note added makes the notes shown the new current ones and moves the starting set to match', () => {
  const [a, b] = [note('a'), note('b', 1)]
  const stack = [...MARK_GROUP]
  const timeline = timelineOf(stack, { start: [a], changes: [changeTo([a], [{ ...a, at: [7, 0] }])] })
  assert.equal(texts(timeline.shown()), 'a7')
  timeline.unmarkedEdit([note('a', 7), b])
  assert.equal(texts(timeline.snapshot().start), 'a0,b1')
  stack.length = 0
  timeline.step(stack)
  assert.equal(texts(timeline.shown()), 'a0,b1')
})

for (const [what, edited] of /** @type {[string, any[]][]} */ ([
  ['changed', [note('a or b'), note('z', 9)]],
  ['removed', [note('z', 9)]],
  ['changed, though the last mark wrote it', [note('a'), note('z or y', 9)]]
])) {
  test(`unmarkedEdit of one note ${what} goes with the last applied change: Undo takes back both, and Redo to the end shows the edit alone (#2311)`, () => {
    const [a, z] = [note('a'), note('z', 9)]
    const changes = [changeTo([], [a]), changeTo([a], [a, z])]
    const stack = [...MARK_GROUP, ...MARK_GROUP]
    const timeline = timelineOf(stack, { start: [], changes })
    timeline.unmarkedEdit(edited)
    assert.deepEqual(timeline.shown(), edited)
    assert.deepEqual(timeline.snapshot().start, [])
    assert.equal(timeline.describes(edited), true, 'the record saved now holds the edit')
    assert.deepEqual(changes, [changeTo([], [a]), changeTo([a], [a, z])], 'the record it was made from is as it was, to be read again when the stack loads late')
    stack.length = MARK_GROUP.length
    timeline.step(stack)
    assert.equal(texts(timeline.shown()), 'a0')
    stack.length = 0
    timeline.step(stack)
    assert.deepEqual(timeline.shown(), [])
    stack.push(...MARK_GROUP, ...MARK_GROUP)
    timeline.step(stack)
    assert.deepEqual(timeline.shown(), edited)
  })
}

test('unmarkedEdit with every mark undone changes the starting set, and Redo leaves the edit alone', () => {
  const [a, b] = [note('a'), note('b', 1)]
  const stack = []
  const timeline = timelineOf(stack, { start: [a], changes: [changeTo([a], [a, b])] })
  timeline.unmarkedEdit([note('a or c')])
  assert.equal(texts(timeline.snapshot().start), 'a or c0')
  stack.push(...MARK_GROUP)
  timeline.step(stack)
  assert.equal(texts(timeline.shown()), 'a or c0,b1')
})

// The deletion of the old note, undone before it was opened, waits in Redo. `carried`: a mark wrote the note, else it is in the starting set.
for (const carried of [true, false]) {
  for (const [what, edited] of /** @type {[string, any[]][]} */ ([['changed', [note('a or b')]], ['removed', []]])) {
    test(`unmarkedEdit of ${carried ? 'a marked' : 'an unmarked'} note ${what} while its deletion waits in Redo: Redo then Undo bring no old wording back (#2311)`, () => {
      const [a] = [note('a')]
      const added = carried ? [changeTo([], [a])] : []
      const undone = added.flatMap(() => MARK_GROUP)
      const stack = [...undone]
      const timeline = timelineOf(stack, { start: carried ? [] : [a], changes: [...added, changeTo([a], [])] })
      timeline.unmarkedEdit(edited)
      stack.push(...MARK_GROUP)
      timeline.step(stack)
      assert.deepEqual(timeline.shown(), edited)
      stack.length = undone.length
      timeline.step(stack)
      assert.deepEqual(timeline.shown(), edited)
      stack.length = 0
      timeline.step(stack)
      assert.deepEqual(timeline.shown(), carried ? [] : edited)
    })
  }
}

test('load replaces the starting set and the changes, and with none empties the timeline', () => {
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

test('Restart empties the starting set and keeps the changes: the Undo after it, which brings the stack back, brings back the starting set and every note with it', () => {
  const [a, b, old] = [note('a'), note('b', 1), note('old', 3)]
  // `old` was saved before undo marks.
  const kept = [changeTo([old], [{ ...old, at: [5, 0] }]), changeTo([{ ...old, at: [5, 0] }], [{ ...old, at: [5, 0] }, a]), changeTo([{ ...old, at: [5, 0] }, a], [{ ...old, at: [5, 0] }, a, b])]
  const stack = [...MARK_GROUP, ...MARK_GROUP, ...MARK_GROUP]
  const timeline = timelineOf(stack, { start: [old], changes: kept })
  assert.equal(texts(timeline.shown()), 'old5,a0,b1')
  timeline.restart()
  stack.length = 0
  assert.deepEqual(timeline.shown(), [])
  assert.deepEqual(timeline.snapshot().start, [], 'the starting set saved for what follows is empty')
  assert.deepEqual(timeline.rebuild(stack), { save: false })
  assert.deepEqual(timeline.shown(), [])
  // The Undo after Restart loads the stack from before it, marks included, ending in the Restart's clears.
  stack.push(...MARK_GROUP, ...MARK_GROUP, ...MARK_GROUP, 'cl')
  assert.deepEqual(timeline.rebuild(stack), { save: true }, 'the starting set brought back is saved')
  assert.equal(texts(timeline.shown()), 'old5,a0,b1')
  assert.equal(texts(timeline.snapshot().start), 'old3')
  stack.length = 12
  timeline.step(stack)
  assert.equal(texts(timeline.shown()), 'old5,a0')
  stack.length = 0
  timeline.step(stack)
  assert.equal(texts(timeline.shown()), 'old3')
})

test('the Undo after Restart brings back notes no mark carries, on a stack with no mark', () => {
  const old = note('old', 3)
  const stack = ['sl:r2c2', 'pm:5']
  const timeline = timelineOf(stack, { start: [old] })
  timeline.restart()
  stack.length = 0
  assert.deepEqual(timeline.shown(), [])
  stack.push('sl:r2c2', 'pm:5', 'cl')
  timeline.rebuild(stack)
  assert.equal(texts(timeline.shown()), 'old3')
})

test('a second Restart with nothing marked or edited since the first keeps the notes the first set aside: the Undo after it brings them back (#1946)', () => {
  const old = note('old', 3)
  const stack = ['sl:r2c2', 'pm:5']
  const timeline = timelineOf(stack, { start: [old] })
  timeline.restart()
  stack.length = 0
  // A digit entered after the first Restart carries no mark, so the second Restart finds the notes empty and the changes untouched.
  timeline.restart()
  assert.deepEqual(timeline.shown(), [])
  stack.push('sl:r2c2', 'pm:5', 'cl')
  assert.deepEqual(timeline.rebuild(stack), { save: true })
  assert.equal(texts(timeline.shown()), 'old3')
  assert.equal(texts(timeline.snapshot().start), 'old3')
})

test('a marked note after two Restarts and the Undo after them still returns (#1946)', () => {
  const [a] = [note('a')]
  const stack = [...MARK_GROUP]
  const timeline = timelineOf(stack, { start: [], changes: [changeTo([], [a])] })
  assert.equal(texts(timeline.shown()), 'a0')
  timeline.restart()
  stack.length = 0
  timeline.restart()
  stack.push(...MARK_GROUP, 'cl')
  timeline.rebuild(stack)
  assert.equal(texts(timeline.shown()), 'a0')
})

test('the Undo after Restart shows the notes as they were, even where an edit with no mark left changes that no longer apply cleanly', () => {
  const [a, b, c] = [note('a'), note('b', 1), note('c', 2)]
  const stack = [...MARK_GROUP]
  const timeline = timelineOf(stack, { start: [a], changes: [changeTo([a], [a, b])] })
  timeline.unmarkedEdit([c])
  assert.equal(texts(timeline.shown()), 'c2')
  timeline.restart()
  stack.length = 0
  stack.push(...MARK_GROUP, 'cl')
  timeline.rebuild(stack)
  assert.equal(texts(timeline.shown()), 'c2')
})

test('after Restart and the Undo after it, a new mark keeps every change: a later rebuild (a reload) applies them all', () => {
  const [a, b, c] = [note('a'), note('b', 1), note('c', 2)]
  const stack = [...MARK_GROUP, ...MARK_GROUP]
  const timeline = timelineOf(stack, { start: [], changes: [changeTo([], [a]), changeTo([a], [a, b])] })
  timeline.restart()
  stack.length = 0
  stack.push(...MARK_GROUP, ...MARK_GROUP, 'cl')
  timeline.rebuild(stack)
  assert.equal(texts(timeline.shown()), 'a0,b1')
  timeline.expectMark([a, b, c], changeTo([a, b], [a, b, c]))
  stack.push(...MARK_GROUP)
  assert.equal(timeline.step(stack).save, true)
  timeline.rebuild(stack)
  assert.equal(texts(timeline.shown()), 'a0,b1,c2', 'the reload keeps the changes from before Restart and the new one')
  assert.equal(timeline.snapshot().changes.length, 3)
})

test('after Restart a new mark makes the old changes stale: the Undo that loads the old stack back shows the starting set, and no Redo applies the new change to an old mark', () => {
  const [a, b] = [note('a'), note('b', 1)]
  const timeline = timelineOf([], { start: [], changes: [changeTo([], [a]), changeTo([a], [a, b])] })
  timeline.restart()
  const stack = [...MARK_GROUP]
  timeline.expectMark([b], changeTo([], [b]))
  timeline.step(stack)
  assert.equal(texts(timeline.shown()), 'b1')
  stack.length = 0
  timeline.step(stack)
  assert.deepEqual(timeline.shown(), [])
  stack.push(...MARK_GROUP, ...MARK_GROUP)
  timeline.rebuild(stack)
  assert.deepEqual(timeline.shown(), [])
  stack.length = 6
  timeline.step(stack)
  stack.push(...MARK_GROUP)
  timeline.step(stack)
  assert.deepEqual(timeline.shown(), [], 'a Redo of an old mark shows no change of the new record')
})

test('after Restart an edit with no mark makes the old changes stale too', () => {
  const [a, b] = [note('a'), note('b', 1)]
  const timeline = timelineOf([], { start: [a], changes: [changeTo([a], [a, b])] })
  timeline.restart()
  timeline.unmarkedEdit([note('c', 2)])
  timeline.rebuild([...MARK_GROUP, 'cl'])
  assert.equal(texts(timeline.shown()), 'c2')
})

test('marks on the stack with no saved change get an empty one, so a new mark keeps its place and Undo and unmarkedEdit never throw', () => {
  const [a, b] = [note('a'), note('b', 1)]
  const stack = [...MARK_GROUP, ...MARK_GROUP]
  const timeline = timelineOf(stack, { start: [a], changes: [] })
  timeline.expectMark([a, b], changeTo([a], [a, b]))
  stack.push(...MARK_GROUP)
  assert.equal(timeline.step(stack).save, true)
  assert.equal(timeline.snapshot().changes.length, 3)
  timeline.unmarkedEdit([a, b])
  assert.equal(texts(timeline.snapshot().start), 'a0')
  stack.length = 12
  timeline.step(stack)
  assert.equal(texts(timeline.shown()), 'a0', 'the new mark\'s change is taken back')
  stack.length = 0
  timeline.step(stack)
  assert.equal(texts(timeline.shown()), 'a0', 'the empty changes leave the notes')
})

test('describes says whether notes are the starting set with some of the changes applied', () => {
  const [a, b] = [note('a'), note('b', 1)]
  const timeline = timelineOf([...MARK_GROUP], { start: [a], changes: [changeTo([a], [a, b])] })
  assert.equal(timeline.describes([a]), true)
  assert.equal(timeline.describes([a, b]), true)
  assert.equal(timeline.describes([b]), false)
  assert.equal(timeline.describes([]), false)
})

test('describesWithOneNoteEdit says whether notes are a described state with one note added, removed or changed (#1980)', () => {
  const [a, b, c] = [note('a'), note('b', 1), note('c', 2)]
  const timeline = timelineOf([...MARK_GROUP], { start: [a], changes: [changeTo([a], [a, b])] })
  assert.equal(timeline.describesWithOneNoteEdit([a, c]), true, 'a note added to the start')
  assert.equal(timeline.describesWithOneNoteEdit([a, b, c]), true, 'a note added to the last state')
  assert.equal(timeline.describesWithOneNoteEdit([]), true, 'the only note gone from the start')
  assert.equal(timeline.describesWithOneNoteEdit([{ ...a, text: 'x' }, b]), true, 'a note changed')
  assert.equal(timeline.describesWithOneNoteEdit([c, c, c]), false, 'two notes off every state')
  assert.equal(timeline.describesWithOneNoteEdit([c, b, c]), false, 'two notes off the last state')
  const shown = timelineOf([...MARK_GROUP], { start: [a], changes: [changeTo([a], [a, b])] })
  shown.rebuild([...MARK_GROUP])
  assert.equal(shown.shownWithOneNoteEdit([a, b, c]), true, 'one note off the state the stack is at')
  assert.equal(shown.shownWithOneNoteEdit([c]), false, 'two notes off it, though one off the starting set')
  assert.equal(timelineOf([...MARK_GROUP], { start: [a, b] }).describesWithOneNoteEdit([]), false, 'two notes removed at once')
  assert.equal(timelineOf([...MARK_GROUP], { start: [a] }).describesWithOneNoteEdit([c, c]), false, 'two notes added at once')
  assert.equal(timelineOf([...MARK_GROUP], { start: [a, b] }).describesWithOneNoteEdit([c, c]), false, 'two notes changed at once')
})

test('unapplyChange takes a change\'s splices back to front, so two removals at one place come back in their order', () => {
  const [a, b] = [note('a'), note('b', 1)]
  const change = [{ at: 0, removed: [a], added: [] }, { at: 0, removed: [b], added: [] }]
  assert.deepEqual(applyChange([a, b], change), [])
  assert.deepEqual(unapplyChange([], change), [a, b])
})
