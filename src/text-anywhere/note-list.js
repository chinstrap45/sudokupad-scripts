import { CANCEL_LABEL } from '../../lib/settings-dialog.js'
import { currentPuzzleKey } from '../../lib/store.js'
import { HIDDEN_CLASS } from './constants.js'
import { toggledCheck } from './markdown.js'
import { clearAsk, followKept, pressCancelledByDelete } from './note-changes.js'
import { boardMap, holdCursor, notesLayer } from './page.js'

// The notes held and selected, and what an edit of the whole list does.
/** @param {import('./types.js').Deps} deps */
export function createNoteList ({ textTool, state, parts }) {
  const selectedNotes = () => state.selected.map((i) => state.puzzleNotes[i])
  const readNote = (index) => state.textBox ? state.textBox.note : state.puzzleNotes[index]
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
  function select (indices) {
    state.selected = [...new Set(indices)].sort((a, b) => a - b)
    if (state.selected.length === 0) parts.keyHolds.stopHold()
    redraw()
  }
  // A change that goes on (a slider's input events, a held size key) is saved as it goes and sends its one mark at its release; any other is one mark now.
  function changeSelected (change, continuing) {
    parts.saving.startHold()
    for (const i of state.selected) state.puzzleNotes[i] = change(state.puzzleNotes[i])
    // A change still going on is saved as it goes, with no mark.
    if (continuing) parts.saving.writeNotes()
    else parts.saving.releaseHeld()
    redraw()
  }
  function keepNotes (keep) {
    const kept = []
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
  function keepMarked (flags) {
    const next = followKept({ textBoxIndex: state.textBox ? state.textBox.index : null, resizing: state.resizing }, flags)
    if (state.textBox) state.textBox.index = next.textBoxIndex
    state.resizing = next.resizing
  }
  // An edit with a mark of its own ends the arrow or size hold still running first, so the hold's release sends no second mark from the notes as they were before it.
  function endHolds () {
    parts.keyHolds.endNudge()
    parts.keyHolds.stopSizeHold()
  }
  function deleteSelected () {
    endHolds()
    // Cancelled before the notes go, while its indexes still hold, so its release does nothing.
    if (pressCancelledByDelete(state.drag)) parts.gestures.cancelDrag()
    // A resize in progress is put back first, so Undo returns the note as it was at the press.
    if (state.resizing && !state.resizing.cancelled) parts.resize.cancelResize()
    const gone = state.selected
    const before = state.puzzleNotes.slice()
    keepNotes((_, i) => !gone.includes(i))
    parts.saving.saveNotes(before)
    redraw()
  }
  function tickCheck (element, box) {
    endHolds()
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
    if (state.drag?.move) parts.gestures.clearMove(state.drag)
    if (state.drag) parts.gestures.clearDrag(state.drag)
    state.drag = null
    parts.keyHolds.showChrome()
    state.erasing = null
    state.resizing = null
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
