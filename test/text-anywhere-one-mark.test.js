'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { fakeStore } = require('./fake-store.js')
const { createSaving } = require('../src/text-anywhere/saving.js')
const { createNoteList } = require('../src/text-anywhere/note-list.js')
const { isUndoMark, UNDO_MARK } = require('../src/text-anywhere/undo-marks.js')

const note = (text, x = 0) => ({ kind: 'text', color: 1, size: 20, opacity: 100, text, at: [x, 0] })

// Text Anywhere's saving and note list over a page with an undo stack: every `pen` act of the undo mark's value is one mark sent.
function page (notes) {
  const stack = []
  const cell = { id: 'cell' }
  Object.assign(globalThis, {
    Framework: {
      app: {
        grid: { getCell: () => cell },
        puzzle: { selectedCells: [], inGroup: false, undoStack: stack },
        act: (entry) => { if (entry.type === 'pen') stack.push(`pe:${entry.arg}`) }
      }
    }
  })
  Object.assign(globalThis, { document: { querySelector: () => null, getElementById: () => null } })
  const state = { puzzleNotes: notes, selected: [], markShow: null, loadedMarks: null, textBox: null, drag: null, resizing: null }
  const parts = {}
  const deps = /** @type {any} */ ({ textTool: { run: (fn) => fn() }, undoMarks: { off: false, run: (fn) => fn() }, savedData: fakeStore(), state, parts })
  parts.saving = createSaving(deps)
  parts.noteList = createNoteList(deps)
  parts.board = { inFrame: () => {}, renderNotes: () => {}, indexOfNote: () => 0 }
  parts.gestures = { endGesture: () => {} }
  parts.gestures.cancelDrag = () => {}
  parts.resize = { cancelResize: () => {} }
  // The arrows' hold as `createKeyHolds` ends it: the release sends the hold's one mark.
  const calls = []
  parts.keyHolds = { endNudge: () => { calls.push('endNudge'); parts.saving.releaseHeld() }, endHolds: () => { calls.push('endHolds'); parts.keyHolds.endNudge() } }
  parts.panel = { showPanelValues: () => {}, showHideAllLook: () => {} }
  return { state, parts, calls, marks: () => stack.filter((entry) => isUndoMark(entry, UNDO_MARK.pen)).length }
}

test('one edit sends one undo mark, and a hold sends one for all of its saves', () => {
  const { state, parts, marks } = page([note('a')])
  const before = state.puzzleNotes.slice()
  state.puzzleNotes = [note('a'), note('b')]
  parts.saving.saveNotes(before)
  assert.equal(marks(), 1)
  // A held key or nudge saves the notes as it goes and sends nothing until its release.
  parts.saving.startHold()
  state.puzzleNotes = [note('a', 1), note('b')]
  parts.saving.writeNotes()
  parts.saving.startHold()
  state.puzzleNotes = [note('a', 2), note('b')]
  parts.saving.writeNotes()
  assert.equal(marks(), 1, 'a held save sends nothing before its release')
  parts.saving.releaseHeld()
  assert.equal(marks(), 2)
  parts.saving.releaseHeld()
  assert.equal(marks(), 2, 'a release with no hold sends no mark')
})

test('deleting a selected note while an arrow is held ends the nudge first, so the arrow\'s release sends no second mark (#1956)', () => {
  const { state, parts, calls, marks } = page([note('a'), note('b', 5)])
  state.selected = [0]
  // The nudge: its first step opens the hold and moves the note.
  parts.saving.startHold()
  state.puzzleNotes = [note('a', 1), note('b', 5)]
  parts.noteList.deleteSelected()
  assert.equal(calls[0], 'endHolds', 'the hold ends before the notes go')
  assert.equal(marks(), 2, 'the nudge and the delete each have a mark')
  // The arrow's release.
  parts.keyHolds.endNudge()
  assert.equal(marks(), 2, 'the release finds no hold')
  assert.deepEqual(state.puzzleNotes.map((n) => n.text), ['b'])
})

test('ticking a check box while an arrow is held ends the nudge first, so the release sends no second mark (#1956)', () => {
  const { state, parts, marks } = page([note('- [ ] a'), note('b', 5)])
  state.selected = [1]
  parts.saving.startHold()
  state.puzzleNotes = [note('- [ ] a'), note('b', 6)]
  parts.noteList.tickCheck(/** @type {HTMLElement} */ (/** @type {unknown} */ ({})), /** @type {HTMLElement} */ (/** @type {unknown} */ ({ dataset: { line: '0' } })))
  assert.equal(state.puzzleNotes[0].text, '- [x] a')
  assert.equal(marks(), 2, 'the nudge and the tick each have a mark')
  parts.keyHolds.endNudge()
  assert.equal(marks(), 2, 'the release finds no hold')
})
