import { PRIMARY_BUTTON } from '../../lib/basics.js'
import { pressIsClaimed } from '../../lib/press-claim.js'
import { isFirefox } from '../../lib/browser.js'
import { BACKGROUND_CLASS, EMPTY_CLASS, HIT_MARGIN_PX, SLIDERS_CLASS, TOOL_NAME } from './constants.js'
import { viewShift } from './drag.js'
import { grownBox, inBox, placedNote, roundPoint } from './geometry.js'
import { closedSymbols, closedText, rawOffset, symbolJustTyped } from '../../lib/note-markdown.js'
import { noteChanged, notesAfterClose } from './note-changes.js'
import { newNoteWidth, textSizeFor } from './note-look.js'
import { textNote } from './notes-store.js'
import { ABOVE_NOTES, NOTE_ELEMENT, boardMap, boardSize, eventPoint, holdCursor, markScrolling, notesLayer, overControl } from './page.js'
import { dropGesture, gestureOf, pressOf } from './state.js'
import { PANEL } from './styles.js'
import { LINE_HEIGHT } from '../../lib/note-render.js'
/** @import { BoardMap, OpenText, ElementEvent } from './types.js' */

/** @param {import('./types.js').Deps} deps */
export function createTextBox ({ textTool, state, parts }) {
  let endedByEnter = false
  // The open note is shown moved in from the window's edge when its box would cross it: `textBox.shift` translates its element, and its note's point is never changed.
  /** @param {BoardMap | null} map */
  function showTextBox (map) {
    if (!map) return
    const { element, note } = state.textBox
    element.style.translate = ''
    parts.noteView.styleNote(element, note, map)
    element.classList.toggle(EMPTY_CLASS, typedText(element) === '')
    markScrolling(element)
    const { left, top, right, bottom } = element.getBoundingClientRect()
    const shift = viewShift({ left, top, right, bottom }, { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight })
    element.style.translate = `${shift[0]}px ${shift[1]}px`
    state.textBox.shift = shift
    state.textBox.box = { left: left + shift[0], top: top + shift[1], right: right + shift[0], bottom: bottom + shift[1] }
    parts.board.showHandles(state.textBox.box)
    parts.board.showSelection(map)
    showEdgeCursor(state.lastMove)
  }
  // A new note's first line has its middle on screen point `point`, so its stored point is a half line up.
  /**
   * @param {number[]} point
   * @param {BoardMap} map
   */
  function newNote (point, map) {
    const size = textSizeFor(newNoteWidth(state.look.width, boardSize()))
    const placed = placedNote(textNote(map.toBoard(point), '', state.color, size, state.background, state.look.opacity), point, map)
    const halfLine = LINE_HEIGHT * size / 2
    return { ...placed, at: roundPoint([placed.at[0], placed.at[1] - halfLine]) }
  }
  // The text node and offset under screen point `[x, y]`: Chromium names the first call, older browsers only the second.
  /** @param {number[]} point */
  function caretAt ([x, y]) {
    const position = document.caretPositionFromPoint?.(x, y)
    if (position) return { node: position.offsetNode, offset: position.offset }
    const range = document.caretRangeFromPoint?.(x, y)
    return range ? { node: range.startContainer, offset: range.startOffset } : null
  }
  /**
   * @param {HTMLElement} element
   * @param {number[]} point
   */
  function shownCaretIndex (element, point) {
    const caret = caretAt(point)
    if (!caret || !(element === caret.node || element.contains(caret.node))) return null
    const range = document.createRange()
    range.setStart(element, 0)
    range.setEnd(caret.node, caret.offset)
    return range.toString().length
  }
  // `index` names the text to reopen, with the caret at screen point `point` (the end of its text with none), or -1 for a new note starting at `point`. Opening a note ends the selection.
  /**
   * @param {number} index
   * @param {number[]} [point]
   */
  function openText (index, point) {
    parts.keyHolds.endHolds()
    const map = boardMap()
    if (!map) return
    parts.noteList.setNotesHidden(false)
    state.selected = []
    /** @type {TextNote} */
    const note = index === -1 ? newNote(point, map) : { ...state.puzzleNotes[index] }
    // The closed note shows its text without markers and the open one with them, so the caret is worked out against the closed one before it goes.
    const closed = index === -1 ? null : note[NOTE_ELEMENT]
    const shownIndex = closed && point ? shownCaretIndex(closed, point) : null
    const shownText = closed?.textContent
    const element = parts.noteView.newTextBox(note, map)
    element.contentEditable = 'plaintext-only'
    element.spellcheck = false
    // As SudokuPad's own buttons do: a press in the note is the note's, and never reaches a tool.
    for (const type of ['mousedown', 'touchstart']) element.addEventListener(type, (event) => event.stopPropagation())
    element.addEventListener('blur', textTool.bind((event) => {
      // Firefox fires this while the page closes, after `pagehide` saved the note: an undo mark sent now is not in the stack SudokuPad saved (#2357).
      if (state.pageHidden || !state.textBox || state.textBox.element !== element) return
      if (isPanelControl(event.relatedTarget)) state.textBox.caret = window.getSelection().rangeCount ? window.getSelection().getRangeAt(0).cloneRange() : null
      else finishText()
    }))
    element.addEventListener('beforeinput', textTool.bind(typeByCommand))
    let lastEditType = ''
    let insertingByCommand = false
    // Typing grows the box, which carries the handles and may start the text scrolling.
    element.addEventListener('input', textTool.bind((event) => {
      if (!state.textBox || state.textBox.element !== element) return
      lastEditType = event.inputType
      // Only a typed character completes a symbol: deleting, pasting and Undo leave the text as it is.
      if (event.inputType === 'insertText' && !insertingByCommand) afterTypedCharacter()
      showTextBox(boardMap())
      clearTimeout(openNoteSaveTimer)
      openNoteSaveTimer = setTimeout(textTool.bind(saveOpenNote), OPEN_NOTE_SAVE_MS)
    }))
    // `before` is the notes the session's one undo mark changes.
    state.textBox = { index, note, element, before: state.puzzleNotes.slice() }
    notesLayer().append(element)
    parts.noteList.redraw()
    element.focus()
    window.getSelection().selectAllChildren(element)
    window.getSelection().collapseToEnd()
    if (shownIndex !== null && element.firstChild) window.getSelection().collapse(element.firstChild, rawOffset(note.text, shownText, shownIndex))

    // Firefox undoes a run of typed characters as one step wherever the caret is put, so `splitTypingUndo` cannot end it; a character an editing command
    // inserts is a step of its own. The one typed right after a line break is left to Firefox, so it and the break are one step, as in Chromium.
    /** @param {InputEvent} event */
    function typeByCommand (event) {
      if (!isFirefox() || event.inputType !== 'insertText' || event.isComposing || lastEditType === 'insertLineBreak' || lastEditType === 'insertParagraph') return
      event.preventDefault()
      insertingByCommand = true
      document.execCommand('insertText', false, event.data)
      insertingByCommand = false
      // Not in the command's `input` event: Firefox refuses a command run inside another, and a symbol swap is one.
      afterTypedCharacter()
    }
  }
  function afterTypedCharacter () {
    state.textBox.swapCaret = replaceTypedSymbol()
    splitTypingUndo()
  }
  // A completed symbol is typed over with its sign as an insertion, so the caret stays after it and the browser's Undo can give the typed characters back.
  function replaceTypedSymbol () {
    const selection = window.getSelection()
    const { anchorNode, anchorOffset } = selection
    if (!selection.isCollapsed || anchorNode?.nodeType !== window.Node.TEXT_NODE || !state.textBox.element.contains(anchorNode)) return null
    // A line break is a text node of its own, so the whole note is read, for whether the caret is in code, and the pair is then found in the caret's node.
    const toCaret = document.createRange()
    toCaret.setStart(state.textBox.element, 0)
    toCaret.setEnd(anchorNode, anchorOffset)
    const nodeStart = toCaret.toString().length - anchorOffset
    const found = symbolJustTyped(state.textBox.element.textContent, nodeStart + anchorOffset)
    if (!found || found.start < nodeStart) return null
    const range = document.createRange()
    range.setStart(anchorNode, found.start - nodeStart)
    range.setEnd(anchorNode, found.end - nodeStart)
    selection.removeAllRanges()
    selection.addRange(range)
    document.execCommand('insertText', false, found.symbol)
    // `sum` ends before the character typed after it, which the insertion carried the caret behind.
    if (found.end - nodeStart !== anchorOffset) selection.modify('move', 'forward', 'character')
    return { node: selection.anchorNode, offset: selection.anchorOffset }
  }
  /** @param {{ node: Node | null, offset: number } | null | undefined} spot */
  function caretIsAt (spot) {
    const { isCollapsed, anchorNode, anchorOffset } = window.getSelection()
    return Boolean(spot) && isCollapsed && anchorNode === spot.node && anchorOffset === spot.offset
  }
  // Chromium undoes a run of typed characters as one step; putting the caret back where it is ends the run, so Ctrl+Z takes one character at a time (Firefox: `typeByCommand`).
  function splitTypingUndo () {
    const selection = window.getSelection()
    if (!selection.rangeCount) return
    const range = selection.getRangeAt(0)
    selection.removeAllRanges()
    selection.addRange(range)
  }
  // The focus went to a panel button (`caret` was saved then, null with no caret); the note takes it back, once.
  function returnFocusToNote () {
    if (!state.textBox || !('caret' in state.textBox)) return
    const { element, caret } = state.textBox
    delete state.textBox.caret
    element.focus()
    if (!caret) return
    const selection = window.getSelection()
    selection.removeAllRanges()
    selection.addRange(caret)
  }
  /** @param {any} target an event's target or relatedTarget: an element, another node, or null */
  const isPanelControl = (target) => Boolean(target?.closest?.(`${PANEL} button.digit[data-key], ${PANEL} .${SLIDERS_CLASS}, ${PANEL} .${BACKGROUND_CLASS}`))
  /** @param {HTMLElement} element */
  const typedText = (element) => element.textContent.replace(/\r\n?/g, '\n').replace(/^\n+|\n+$/g, '')
  // The open note is saved with the rest of the notes, as typed so far, once typing pauses, when SudokuPad saves its progress and when the page is hidden or unloaded, so a reload or a crashed tab
  // keeps it. The notes in memory are not changed: finishing the note decides them.
  const OPEN_NOTE_SAVE_MS = 500
  /** @type {number | ReturnType<typeof setTimeout> | undefined} */
  let openNoteSaveTimer
  // A last word `sum` becomes a sigma before the trailing spaces go, so a sigma the typist undid stays the word.
  /** @param {OpenText} open */
  function closingText ({ index, element }) {
    const typed = typedText(element)
    return typed === (index === -1 ? '' : state.puzzleNotes[index].text) ? typed : closedText(closedSymbols(typed))
  }
  // An empty note is saved as no note, which is what closing it does; a new one never saved leaves the saved notes as they are.
  function saveOpenNote () {
    clearTimeout(openNoteSaveTimer)
    if (!state.textBox) return
    const { index, note, saved } = state.textBox
    const text = closingText(state.textBox)
    if (text === '' && index === -1 && !saved) return
    state.textBox.saved = true
    parts.saving.writeNotes(notesAfterClose(state.puzzleNotes, index, note, text).notes)
  }
  function closeTextBox () {
    clearTimeout(openNoteSaveTimer)
    const open = state.textBox
    state.textBox = null
    dropGesture(state, gestureOf(state, 'resize'))
    holdCursor(null)
    open.element.remove()
    parts.board.showHandles(null)
    return open
  }
  // The index of the note it leaves, or -1 when it was empty.
  function finishText () {
    const open = closeTextBox()
    const back = state.returnTool
    state.returnTool = null
    const { index, note, saved } = open
    const text = closingText(open)
    const resized = index !== -1 && String(note.box) !== String(state.puzzleNotes[index].box)
    let left = index
    const changed = noteChanged(note, text, index === -1 ? null : state.puzzleNotes[index])
    if (changed) ({ notes: state.puzzleNotes, index: left } = notesAfterClose(state.puzzleNotes, index, note, text))
    parts.board.renderNotes()
    if (changed && resized && text !== '') parts.board.snapToPixels([index])
    // A save made while typing is written over, even when the note ended as it began; that is no edit, so it sends no mark.
    if (changed) parts.saving.saveNotes(open.before)
    else if (saved) parts.saving.writeNotes()
    parts.panel.showPanelValues()
    if (back && Framework.app.tool === TOOL_NAME) Framework.app.changeTool(back)
    return left
  }
  // A double click on a note's drawn text opens the note from any other tool, in place of SudokuPad's own double click (which selects the cells like the one pressed). The first
  // press went to SudokuPad as a single click; the second is taken here, in the capture phase before SudokuPad's listeners.
  /** @param {MouseEvent} event */
  function openNoteOnDoubleClick (event) {
    if (event.button !== PRIMARY_BUTTON || event.detail < 2 || state.textBox || Framework.app.tool === TOOL_NAME || !notesLayer() || overControl(event)) return
    if (!(event.target instanceof window.Element) || event.target.closest(ABOVE_NOTES)) return
    const point = eventPoint(event)
    const index = parts.board.indexOfNote(parts.board.noteAt(point, 0))
    if (index === -1) return
    event.preventDefault()
    event.stopImmediatePropagation()
    // The tool the solver is in, not one a held Shift or Ctrl has switched to.
    const before = Framework.app.prevTool || Framework.app.tool
    Framework.app.changeTool(TOOL_NAME)
    openText(index, point)
    state.returnTool = before
  }
  // SudokuPad's key listeners are on the document and the window, its App's in the document's capture phase, so a key typed in the box is stopped in the window's capture
  // phase, before them all. Its default is left alone, so the note types, edits, pastes and composes as any editable text does, and F5 still reloads.
  /** @param {KeyboardEvent} event */
  function keepBoxKeys (event) {
    // The Enter that closed a note is released after the box is gone, and SudokuPad would end the selection on it. A key
    // pressed since means that release never came (a Mac sends no keyup for a key released under Cmd).
    if (event.type === 'keydown') endedByEnter = false
    if (event.type === 'keyup' && event.key === 'Enter' && endedByEnter) {
      endedByEnter = false
      event.stopImmediatePropagation()
      return
    }
    if (!state.textBox || event.target !== state.textBox.element) return
    event.stopImmediatePropagation()
    if (event.type !== 'keydown' || event.isComposing) return
    if (event.key === 'Tab') event.preventDefault()
    // The first plain Backspace right after a swap is the browser's Undo, as on other platforms' autocorrect; any other key clears the swap's caret.
    if (event.key === 'Backspace' && caretIsAt(state.textBox.swapCaret)) {
      event.preventDefault()
      document.execCommand('undo')
      // Undo leaves the text it gave back selected, and the next character typed would replace it.
      window.getSelection().collapseToEnd()
    }
    state.textBox.swapCaret = null
    if (event.key === 'Escape' || (event.key === 'Enter' && (event.ctrlKey || event.metaKey))) {
      event.preventDefault()
      const resize = gestureOf(state, 'resize')
      if (resize && !resize.cancelled) return parts.resize.cancelResize()
      endedByEnter = event.key === 'Enter'
      const left = finishText()
      // A box a double click opened in another mode closes back into that mode, where nothing is selected.
      if (left !== -1 && Framework.app.tool === TOOL_NAME) parts.noteList.select([left])
    }
  }
  // SudokuPad's buttons and dialogs stop their mousedown, so a press outside the box finishes it from the window's
  // capture phase, before any of them. A press on a control that works on the open note (isPanelControl) leaves it open.
  /** @param {ElementEvent} event */
  function finishTextOnPress (event) {
    // A press whose release never came leaves nothing for this one.
    forgetPress()
    // A press a layer has claimed (leaving color edit mode) is that layer's, and leaves the open note open.
    if (pressIsClaimed() || !state.textBox || state.textBox.element.contains(event.target) || parts.board.isHandle(event.target) || isPanelControl(event.target)) return
    // A left press on another note goes on to select and drag it. So does one on the open note's edge, on the note as it closes: its closed box is not the open one's
    // (trailing blank lines go, and the open one may be shifted clear of the window's edge), so it is not looked for again by position.
    const left = event.button === PRIMARY_BUTTON
    const onEdge = left && onOpenEdge(eventPoint(event))
    const onOther = left && !onEdge && parts.board.pressedNote(event)
    // A press that goes on to select or move a note is the tool's own work, so the box's closing no longer goes back to the tool before.
    if (onEdge || onOther) state.returnTool = null
    const closed = finishText()
    state.edgeNote = onEdge && closed !== -1 ? state.puzzleNotes[closed][NOTE_ELEMENT] : null
    state.pressFinishedText = !(onOther || state.edgeNote)
  }
  function forgetPress () {
    state.pressFinishedText = false
    state.edgeNote = null
  }
  /** @param {number[]} point */
  const onOpenEdge = (point) => Boolean(state.textBox) && inBox(point, grownBox(state.textBox.box, HIT_MARGIN_PX)) && !inBox(point, state.textBox.box)
  // The move cursor over the open note's edge, which lies outside its element and so cannot carry a cursor of its own.
  let edgeCursor = false
  /** @param {MouseEvent | null} move */
  function showEdgeCursor (move) {
    const over = Boolean(move) && !pressOf(state) && onOpenEdge(eventPoint(move)) && !overControl(move)
    if (over !== edgeCursor) holdCursor(over ? 'move' : null)
    edgeCursor = over
  }
  // A press on a panel button keeps the focus in the open note, so its caret stays. A slider takes the focus, and the note gets it back at the release, even when the slider did not move.
  /** @param {ElementEvent} event */
  function keepNoteFocus (event) {
    if (state.textBox && isPanelControl(event.target) && !event.target.closest(`.${SLIDERS_CLASS} input`)) event.preventDefault()
  }

  return { returnFocusToNote, showTextBox, finishText, openText, closeTextBox, saveOpenNote, keepBoxKeys, showEdgeCursor, forgetPress, keepNoteFocus, openNoteOnDoubleClick, finishTextOnPress }
}
