import { UNDO_MARK, applyChange, createMarkTimeline, diffItems, sameItems, sendUndoMark } from './undo-marks.js'
import { OK_LABEL } from './constants.js'
import { parsedTexts } from './markdown.js'
import { noteHold } from './note-changes.js'
import { noteSession, readNotes } from './notes-store.js'

// How a change to the notes is kept: the saved notes and the undo marks.
/** @param {import('./types.js').Deps} deps */
export function createSaving ({ textTool, undoMarks, savedData, state, parts }) {
  const reported = new Set()
  // The solver loses work they think is kept, so each failure is shown once a page in SudokuPad's own dialog. Its
  // showDialog does nothing while another dialog is open, so the failure is shown at the next save instead.
  function report (message, id = message) {
    console.warn(`text-anywhere: ${message}`)
    if (reported.has(id) || document.querySelector('.dialog-overlay')) return
    reported.add(id)
    textTool.run(() => Framework.showDialog({
      parts: [{ tag: 'text', content: message }, { tag: 'options', options: [{ tag: 'button', content: OK_LABEL }] }],
      centerOverBoard: true
    }))
  }
  function forgetParsedTexts () {
    const texts = new Set(state.puzzleNotes.map((note) => note.text))
    for (const text of parsedTexts.keys()) if (!texts.has(text)) parsedTexts.delete(text)
  }
  const savedNotes = noteSession({ store: savedData, report })
  function writeNotes (notes = state.puzzleNotes) {
    forgetParsedTexts()
    savedNotes.save(notes)
  }
  // The notes as the undo marks on SudokuPad's undo stack describe them (src/text-anywhere/undo-marks.js). Used only while the undo marks feature is on.
  const marks = createMarkTimeline({ pen: UNDO_MARK.pen })
  const marking = () => !undoMarks.off
  // `before`, the notes before a gesture that sends an undo mark, is given by that gesture only; any other
  // edit has no mark, so it becomes part of the starting set the marks apply to.
  function saveNotes (before) {
    if (!marking()) {
      writeNotes()
      return
    }
    if (before) {
      sendMark(before)
      return
    }
    writeNotes()
    // An edit with no mark of its own is part of the starting set, so what a gesture in progress held is no longer what its mark would change.
    gestureHold.drop()
    state.loadedMarks = null
    if (state.textBox) state.textBox.before = state.puzzleNotes.slice()
    marks.unmarkedEdit(state.puzzleNotes)
    savedNotes.saveChanges(marks.snapshot())
  }
  // A gesture that finished with notes unlike `before` sends one undo mark carrying the change; the notes in memory already hold it. An Undo or Redo in this frame has
  // already moved the notes the marks describe, which `puzzleNotes` show only from the next frame, so the change goes on top of those.
  function sendMark (before) {
    const change = diffItems(before, state.puzzleNotes)
    if (state.markShow && change.length > 0) {
      catchUpMarks()
      state.puzzleNotes = applyChange(marks.shown(), change)
    }
    writeNotes()
    if (change.length === 0) return
    state.loadedMarks = null
    marks.expectMark(state.puzzleNotes, change)
    undoMarks.run(() => sendUndoMark(Framework.app, UNDO_MARK))
  }
  // The notes before the slider drag, held key or nudge in progress; its release sends one mark for all of its saves.
  const gestureHold = noteHold()
  // The gesture ended: one undo mark for everything it changed since `gestureHold.start`.
  function releaseHeld () {
    const before = gestureHold.end()
    if (before) saveNotes(before)
  }
  function showMarkedNotes () {
    state.markShow ??= { rebuilt: false }
    parts.board.inFrame('undoMarks', applyMarkedNotes, undoMarks)
  }
  function stepMarks () {
    const { changed, save, rebuild } = marks.step(Framework.app.puzzle.undoStack)
    if (save) savedNotes.saveChanges(marks.snapshot())
    if (changed || rebuild) showMarkedNotes()
  }
  function marksLoaded () {
    marks.stackLoaded()
    showMarkedNotes()
  }
  // The rebuild a load asked for, run now. SudokuPad's saved progress can arrive after the puzzle loaded, so the stack read at the load was not final.
  function catchUpMarks () {
    if (!marks.rebuildDue()) return
    if (state.markShow) state.markShow.rebuilt = true
    if (state.loadedMarks) {
      reconcileMarks(state.loadedMarks)
      return
    }
    if (marks.rebuild(Framework.app.puzzle.undoStack).save) savedNotes.saveChanges(marks.snapshot())
  }
  function applyMarkedNotes () {
    if (!state.markShow) return
    // An open note is finished, not dropped: its typing goes on top of the notes the marks now describe, with a mark of its own.
    if (state.textBox) parts.textBox.finishText()
    catchUpMarks()
    const { rebuilt } = state.markShow
    state.markShow = null
    gestureHold.drop()
    parts.gestures.endGesture()
    const chosen = parts.noteList.selectedNotes()
    // The Undo after Restart loads the stack back (a rebuild) and brings the notes back, so the solver sees them though they were hidden.
    if (rebuilt) parts.noteList.setNotesHidden(false)
    state.puzzleNotes = marks.shown().slice()
    state.selected = chosen.map((note) => state.puzzleNotes.indexOf(note)).filter((i) => i !== -1)
    writeNotes()
    // Only a note that changed is a new object, and only a new object is drawn again (`showNote`); the others keep their elements.
    parts.noteList.redraw()
  }
  // Shows the record's notes for the stack as it is now. A reload soon after a gesture can come before SudokuPad has saved the gesture's mark, while the saved notes already
  // hold it: they are then an edit with no mark, what is shown, and the starting set is what they were before the marks still on the stack, so no mark's change is applied twice.
  function reconcileMarks ({ saved, record }) {
    marks.load(record)
    marks.rebuild(Framework.app.puzzle.undoStack)
    if (!sameItems(marks.shown(), saved)) {
      marks.unmarkedEdit(saved)
      savedNotes.saveChanges(marks.snapshot())
    }
  }
  // The puzzle's saved notes are the starting set unless it has a saved record of its own: notes saved before undo marks existed show with no mark on the stack.
  function loadMarks () {
    if (!marking()) return
    undoMarks.run(() => {
      const saved = state.puzzleNotes
      const record = savedNotes.loadChanges()
      marks.load(record ? { start: readNotes(record.start).notes, changes: record.changes } : { start: saved })
      // Saved notes the record does not describe (planted, or saved by an older Text Anywhere) are a starting set of their own, and the record goes.
      if (record && !marks.describes(saved)) {
        marks.load({ start: saved })
        savedNotes.saveChanges(marks.snapshot())
      }
      state.loadedMarks = { saved, record: marks.snapshot() }
      reconcileMarks(state.loadedMarks)
      state.puzzleNotes = marks.shown().slice()
    })
  }

  const startHold = () => gestureHold.start(state.puzzleNotes)
  const dropHold = () => gestureHold.drop()
  const loadSaved = (key) => savedNotes.load(key)
  const replaceUnreadable = () => savedNotes.replaceUnreadable()
  // Restart leaves the starting set of the undo marks empty.
  function restartMarks () {
    if (!marking()) return
    marks.restart()
    savedNotes.saveChanges(marks.snapshot())
  }

  return { releaseHeld, saveNotes, writeNotes, startHold, dropHold, forgetParsedTexts, loadMarks, loadSaved, replaceUnreadable, restartMarks, marking, marksLoaded, stepMarks }
}
