import { CANCEL_LABEL } from '../../lib/settings-dialog.js'
import { currentPuzzleKey } from '../../lib/store.js'
import { HIDDEN_CLASS } from './constants.js'
import { toggledCheck } from '../../lib/note-markdown.js'
import { clearAsk, followKept, pressCancelledByDelete } from './note-changes.js'
import { boardMap, holdCursor, notesLayer } from './page.js'
import { dropGesture, gestureOf } from './state.js'
/** @import { TextNote, NoteChange } from './types.js' */

/** @param {import('./types.js').Deps} deps */
export function createNoteList ({ textTool, state, parts }) {
  const selectedNotes = () => state.selected.map((i) => state.puzzleNotes[i])
  /** @param {number} index */
  const readNote = (index) => state.textBox ? state.textBox.note : state.puzzleNotes[index]
  /**
   * @param {number} index
   * @param {TextNote} note
   */
  function writeNote (index, note) {
    if (state.textBox) {
      state.textBox.note = note
      parts.textBox.showTextBox(boardMap())
    } else {
      state.puzzleNotes[index] = note
      parts.board.renderNotes()
    }
  }
  // Hiding closes the open note and ends the selection, so nothing is left to act on unseen. A hidden note can be neither hit nor snapped to: no gesture can reach one.
  /** @param {boolean} hide */
  function setNotesHidden (hide) {
    if (hide === state.notesHidden) return
    if (hide && state.textBox) parts.textBox.finishText()
    state.notesHidden = hide
    notesLayer().classList.toggle(HIDDEN_CLASS, hide)
    if (hide) select([])
    else redraw()
    parts.panel.showHideAllLook()
  }
  function redraw () {
    parts.board.renderNotes()
    parts.panel.showPanelValues()
  }
  /** @param {number[]} indices */
  function select (indices) {
    state.selected = [...new Set(indices)].sort((a, b) => a - b)
    if (state.selected.length === 0) parts.keyHolds.stopHold()
    redraw()
  }
  // A change that goes on (a slider's input events, a held size key) is saved as it goes and sends its one mark at its release; any other is one mark now.
  /**
   * @param {NoteChange} change
   * @param {boolean} [continuing]
   */
  function changeSelected (change, continuing) {
    parts.saving.startHold()
    for (const i of state.selected) state.puzzleNotes[i] = change(state.puzzleNotes[i])
    if (continuing) parts.saving.writeNotes()
    else parts.saving.releaseHeld()
    redraw()
  }
  /** @param {(note: TextNote, index: number) => boolean} keep */
  function keepNotes (keep) {
    /** @type {TextNote[]} */
    const kept = []
    /** @type {number[]} */
    const stillSelected = []
    const keptFlags = state.puzzleNotes.map((note, i) => keep(note, i))
    state.puzzleNotes.forEach((note, i) => {
      if (!keptFlags[i]) return
      if (state.selected.includes(i)) stillSelected.push(kept.length)
      kept.push(note)
    })
    const removed = kept.length !== state.puzzleNotes.length
    state.puzzleNotes = kept
    state.selected = stillSelected
    if (removed) keepMarked(keptFlags)
    return removed
  }
  /** @param {boolean[]} flags */
  function keepMarked (flags) {
    const resizing = gestureOf(state, 'resize')
    const next = followKept({ textBoxIndex: state.textBox ? state.textBox.index : null, resizing }, flags)
    if (state.textBox) state.textBox.index = next.textBoxIndex
    if (resizing) Object.assign(resizing, next.resizing)
  }
  function deleteSelected () {
    parts.keyHolds.endHolds()
    // Cancelled before the notes go, while its indexes still hold, so its release does nothing.
    if (pressCancelledByDelete(gestureOf(state, 'drag'))) parts.gestures.cancelDrag()
    // A resize in progress is put back first, so Undo returns the note as it was at the press.
    const resize = gestureOf(state, 'resize')
    if (resize && !resize.cancelled) parts.resize.cancelResize()
    const gone = state.selected
    const before = state.puzzleNotes.slice()
    keepNotes((_, i) => !gone.includes(i))
    parts.saving.saveNotes(before)
    redraw()
  }
  /**
   * @param {Element} element
   * @param {HTMLElement} box
   */
  function tickCheck (element, box) {
    parts.keyHolds.endHolds()
    const index = parts.board.indexOfNote(element)
    if (index === -1) return
    const before = state.puzzleNotes.slice()
    state.puzzleNotes[index] = { ...state.puzzleNotes[index], text: toggledCheck(state.puzzleNotes[index].text, Number(box.dataset.line)) }
    parts.saving.saveNotes(before)
    redraw()
  }
  // An unsaved nudge is dropped too: saving it later would overwrite the notes Undo keeps after a Restart.
  function cancelInput () {
    parts.keyHolds.stopHold()
    parts.keyHolds.stopSizeHold()
    parts.saving.dropHold()
    const drag = gestureOf(state, 'drag')
    if (drag?.move) parts.gestures.clearMove(drag)
    if (drag) parts.gestures.clearDrag(drag)
    // A press's gesture ends; the hold's was stopped above.
    dropGesture(state, state.gesture)
    parts.keyHolds.showChrome()
    state.returnTool = null
    holdCursor(null)
    state.selected = []
    if (state.textBox) parts.textBox.closeTextBox()
  }
  function showSavedNotes () {
    state.markShow = null
    cancelInput()
    state.puzzleNotes = []
    setNotesHidden(false)
    state.puzzleNotes = parts.saving.loadSaved(currentPuzzleKey())
    parts.saving.loadMarks()
    parts.saving.forgetParsedTexts()
    redraw()
  }
  // The saved strokes and shapes of an earlier version, and the entries that failed their check, are the session's kept entries and are left as they are.
  function clearNotes () {
    state.puzzleNotes = []
    cancelInput()
    parts.saving.replaceUnreadable()
  }
  function clearAll () {
    const before = state.puzzleNotes.slice()
    clearNotes()
    parts.saving.saveNotes(before)
    redraw()
  }
  // Restart empties SudokuPad's stack, so no mark is left and the starting set is empty too: no notes show. The changes stay in the record, and the Undo after Restart, which
  // brings back the stack from before it, brings back the starting set and every note shown before it (`createMarkTimeline`'s `restart`).
  function restartNotes () {
    state.markShow = null
    clearNotes()
    parts.saving.writeNotes()
    state.loadedMarks = null
    parts.saving.restartMarks()
    redraw()
  }
  function confirmClear () {
    const ask = clearAsk(state.puzzleNotes.length, parts.saving.marking())
    if (!ask) return
    textTool.run(() => Framework.showDialog({
      parts: [
        { tag: 'text', content: ask.question },
        { tag: 'options', options: [{ tag: 'button', content: ask.button }, { tag: 'button', content: CANCEL_LABEL }] }
      ],
      onButton: textTool.bind((label) => { if (label === ask.button) clearAll() }),
      centerOverBoard: true
    }))
  }

  return { writeNote, changeSelected, selectedNotes, redraw, setNotesHidden, confirmClear, deleteSelected, readNote, select, keepNotes, tickCheck, showSavedNotes, restartNotes }
}
