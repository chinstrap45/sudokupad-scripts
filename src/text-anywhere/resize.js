import { PRIMARY_BUTTON, PRIMARY_HELD } from '../../lib/basics.js'
import { autoSized, resizedNote } from './geometry.js'
import { dropGesture, gestureOf, pressOf } from './state.js'
import { NOTE_ELEMENT, boardMap, contentBox, cornerCursor, cornerPoint, eventPoint, holdCursor } from './page.js'

/** @param {import('./types.js').Deps} deps */
export function createResize ({ state, parts }) {
  const resizedIndex = () => state.textBox ? state.textBox.index : state.selected.length === 1 ? state.selected[0] : null
  // Any button's press on a handle keeps the note's focus and never reaches SudokuPad; only the left resizes, and not while another press (an erase, say) is in progress.
  /**
   * @param {MouseEvent} event
   * @param {number[]} corner
   */
  function startResize (event, corner) {
    event.preventDefault()
    event.stopPropagation()
    const index = resizedIndex()
    if (event.button !== PRIMARY_BUTTON || index === null || pressOf(state)) return
    const map = boardMap()
    if (!map) return
    const note = parts.noteList.readNote(index)
    const element = state.textBox ? state.textBox.element : note[NOTE_ELEMENT]
    const unit = state.textBox || note.fixed ? 1 : map.scale
    const box = contentBox(element, unit)
    const [x, y] = eventPoint(event)
    const shift = state.textBox?.shift ?? [0, 0]
    const grabbed = cornerPoint(box, corner)
    const anchor = cornerPoint(box, corner, true).map((v, i) => v - shift[i])
    const autoSize = unresizedSize(element, unit, map.scale)
    parts.gestures.begin({ kind: 'resize', index, note, corner, anchor, offset: [grabbed[0] - x, grabbed[1] - y], autoSize, to: null })
    holdCursor(cornerCursor(corner))
  }
  // Measured live: a typed or resized note's stored size is stale. Clearing the box styles for one synchronous read paints nothing but resets the scroll, so it is put back.
  /**
   * @param {HTMLElement} element
   * @param {number} unit
   * @param {number} scale
   */
  function unresizedSize (element, unit, scale) {
    const { style } = element
    /** @type {('width' | 'height' | 'maxWidth' | 'maxHeight')[]} */
    const names = ['width', 'height', 'maxWidth', 'maxHeight']
    const kept = names.map((name) => /** @type {const} */ ([name, style[name]]))
    const { scrollTop } = element
    kept.forEach(([name]) => { style[name] = '' })
    const box = contentBox(element, unit)
    kept.forEach(([name, value]) => { style[name] = value })
    element.scrollTop = scrollTop
    return [box.right - box.left, box.bottom - box.top].map((side) => side / scale)
  }
  // A release the page never saw leaves the button up on the next move, which ends the resize.
  /** @param {MouseEvent} event */
  function resizeMove (event) {
    const resize = gestureOf(state, 'resize')
    if (!resize) return
    event.stopImmediatePropagation()
    const released = !(event.buttons & PRIMARY_HELD)
    if (released || resizedIndex() === null) {
      // A release the page saw ends the press; a resize Ctrl's tool switch ended (endGesture) is gone by now, and its press stays held until its release.
      if (released) state.pressHeld = false
      loseResize(event)
      return
    }
    if (resize.cancelled) return
    resize.to = eventPoint(event)
    parts.board.inFrame('resize', showResize)
  }
  function showResize () {
    const resize = gestureOf(state, 'resize')
    if (!resize?.to || resize.cancelled) return
    const { index, note, corner, anchor, offset, autoSize, to } = resize
    const map = boardMap()
    if (!map) return
    // The anchor is where the note's box lies without the view shift of an open note, so the pointer is taken out of that shift too.
    const shift = state.textBox?.shift ?? [0, 0]
    const resized = resizedNote(note, anchor, [to[0] + offset[0] - shift[0], to[1] + offset[1] - shift[1]], map, corner, autoSize)
    parts.noteList.writeNote(index, resized)
  }
  // A pointer lost mid-resize cancels it as Escape does, so nothing the release never confirmed is saved.
  /** @param {MouseEvent} [event] */
  function loseResize (event) {
    if (!gestureOf(state, 'resize').cancelled && resizedIndex() !== null) cancelResize()
    endResize(event)
  }
  /** @param {MouseEvent} [event] */
  function endResize (event) {
    const resize = gestureOf(state, 'resize')
    if (!resize) return
    event?.stopImmediatePropagation()
    parts.board.flushFrame()
    const { index, note, cancelled } = resize
    dropGesture(state, resize)
    holdCursor(null)
    if (cancelled || state.textBox || String(state.puzzleNotes[index]?.box) === String(note.box)) return
    // The note as it was at the press is the notes before the resize; the drag's moves changed only it.
    const map = boardMap()
    // No screen matrix: the resize cannot be placed or saved, so the note goes back as it was at the press.
    if (!map) return parts.noteList.writeNote(index, note)
    const before = state.puzzleNotes.slice()
    before[index] = note
    parts.board.keepDrawnPoints([index], map)
    parts.board.renderNotes()
    parts.board.snapToPixels([index])
    parts.saving.saveNotes(before)
  }
  function resetSize () {
    const index = resizedIndex()
    if (index === null) return
    const note = parts.noteList.readNote(index)
    if (!state.textBox && !note.box) return
    const before = state.puzzleNotes.slice()
    parts.noteList.writeNote(index, autoSized(note))
    if (!state.textBox) {
      parts.board.snapToPixels([index])
      parts.saving.saveNotes(before)
    }
  }
  function cancelResize () {
    const resize = gestureOf(state, 'resize')
    const { index, note } = resize
    resize.cancelled = true
    parts.noteList.writeNote(index, note)
  }

  return { resetSize, startResize, cancelResize, loseResize, endResize, resizeMove }
}
