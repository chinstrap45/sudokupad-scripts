import { restoreAnswered } from '../../lib/restore-offer.js'
import { UNDO_MARK, applyChange, createMarkTimeline, diffItems, sameItems, sendUndoMark } from './undo-marks.js'
import { OK_LABEL } from './constants.js'
import { parsedTexts } from './markdown.js'
import { noteHold } from './note-changes.js'
import { noteSession, readNotes } from './notes-store.js'
import { pressOf } from './state.js'
/** @import { TextNote, MarkRecord } from './types.js' */

/** @param {import('./types.js').Deps} deps */
export function createSaving ({ textTool, undoMarks, savedData, state, parts }) {
  const reported = new Set()
  // Lost work the solver thinks is kept, so each failure shows once a page in SudokuPad's own dialog. showDialog does nothing while another dialog is open, so it waits for the next save.
  /**
   * @param {string} message
   * @param {string} [id]
   */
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
  const session = noteSession({ store: savedData, report })
  // Once Puzzle History's restore dialog is answered in another window, which may have played on since, this page saves nothing: a tab opened behind gets its first frame,
  // which shows and saves the notes it loaded, only when the player comes to it. Before that it saves as ever, or a record half corrected at the load would stay.
  /** @type {typeof session} */
  const savedNotes = {
    ...session,
    save (notes) { if (!restoreAnswered()) session.save(notes) },
    saveChanges (record) { if (!restoreAnswered()) session.saveChanges(record) }
  }
  function writeNotes (notes = state.puzzleNotes) {
    forgetParsedTexts()
    savedNotes.save(notes)
  }
  // The notes as the undo marks on SudokuPad's undo stack describe them; used only while the undo marks feature is on.
  const marks = createMarkTimeline({ pen: UNDO_MARK.pen })
  const marking = () => !undoMarks.off
  // `before` is the notes before the gesture that sends the undo mark.
  /** @param {TextNote[]} before */
  function saveNotes (before) {
    if (!marking()) {
      writeNotes()
      return
    }
    sendMark(before)
  }
  // One undo mark per finished gesture that changed the notes. An Undo or Redo in this frame has already moved the notes the marks describe, which `puzzleNotes` show only
  // from the next frame, so the change goes on top of those.
  /** @param {TextNote[]} before */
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
  // SudokuPad's saved progress can arrive after the puzzle loaded, so the stack read at the load was not final: the rebuild it asked for runs now.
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
    // The Undo after Restart loads the stack back (a rebuild) and with it the notes, so they show though they were hidden.
    if (rebuilt) parts.noteList.setNotesHidden(false)
    state.puzzleNotes = marks.shown().slice()
    state.selected = chosen.map((note) => state.puzzleNotes.indexOf(note)).filter((i) => i !== -1)
    writeNotes()
    saveWithProgress()
    // Only a note that changed is a new object, and only a new object is drawn again (`showNote`); the others keep their elements.
    parts.noteList.redraw()
  }
  // A reload soon after a gesture can come before SudokuPad has saved the gesture's mark, while the saved notes already hold it. They are then shown as an edit with no mark,
  // and the starting set becomes what they were before the marks still on the stack, so no mark's change is applied twice.
  /** @param {{ saved: TextNote[], record: MarkRecord }} loaded */
  function reconcileMarks ({ saved, record }) {
    marks.load(record)
    marks.rebuild(Framework.app.puzzle.undoStack)
    if (!sameItems(marks.shown(), saved)) {
      marks.unmarkedEdit(saved)
      savedNotes.saveChanges(marks.snapshot())
    }
  }
  /** @param {TextNote[]} saved */
  function oneNoteEdit (saved) {
    const stack = Framework.app.puzzle.undoStack
    if (stack.length === 0) return marks.describesWithOneNoteEdit(saved)
    marks.rebuild(stack)
    return marks.shownWithOneNoteEdit(saved)
  }
  // The puzzle's saved notes are the starting set unless it has a saved record of its own: notes saved before undo marks existed show with no mark on the stack.
  function loadMarks () {
    if (!marking()) return
    undoMarks.run(() => {
      const saved = state.puzzleNotes
      const record = savedNotes.loadChanges()
      marks.load(record ? { start: readNotes(record.start).notes, changes: record.changes } : { start: saved })
      // Saved notes the record does not describe (planted, or saved by an older Text Anywhere) are a starting set of their own, and the record goes. The open note, saved while
      // it was typed in, is one note off the state the stack is at: `reconcileMarks` shows it as an edit with no mark and the record stays. With no stack loaded yet, any state will do.
      if (record && !marks.describes(saved) && !oneNoteEdit(saved)) {
        marks.load({ start: saved })
        savedNotes.saveChanges(marks.snapshot())
      }
      state.loadedMarks = { saved, record: marks.snapshot() }
      reconcileMarks(state.loadedMarks)
      state.puzzleNotes = marks.shown().slice()
    })
  }

  // SudokuPad writes its progress, digits and undo stack, whole on every move and at unload, and the last tab to write wins. The notes and their record go with it, so a reload
  // shows the notes that belong to the stack it shows; a value the store already holds is not written again (`saveEnveloped`). An open note is saved with the notes as it is typed,
  // so only the record is written then; nothing is written while a gesture still changes the notes,
  // or for a save that comes while the Undo or Redo is being shown, which saves at its own end.
  function saveWithProgress () {
    // The page may be closing right after an Undo or Redo, whose notes wait for a frame that will not come.
    if (state.markShow) parts.board.flushFrame()
    if (state.markShow || gestureHold.active() || pressOf(state)) return
    if (!state.textBox) writeNotes()
    undoMarks.run(() => {
      if (!marks.rebuildDue()) savedNotes.saveChanges(marks.snapshot())
    })
  }

  const startHold = () => gestureHold.start(state.puzzleNotes)
  const dropHold = () => gestureHold.drop()
  /** @param {string} key */
  const loadSaved = (key) => savedNotes.load(key)
  const replaceUnreadable = () => savedNotes.replaceUnreadable()
  function restartMarks () {
    if (!marking()) return
    marks.restart()
    savedNotes.saveChanges(marks.snapshot())
  }

  return { releaseHeld, saveNotes, writeNotes, startHold, dropHold, forgetParsedTexts, loadMarks, loadSaved, replaceUnreadable, restartMarks, marking, marksLoaded, stepMarks, saveWithProgress }
}
