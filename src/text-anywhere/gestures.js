import { darkPageColor } from '../../lib/page-style-watch.js'
import { GUIDE_CLASS, GUIDE_PX, HIT_MARGIN_PX, MOVING_OPACITY, RECTANGLE_CLASS, SELECTION_OFFSET_PX, SELECTION_OUTLINE_PX } from './constants.js'
import { CELL_UNITS, SETTLE_SLACK_MS, SPEED_WINDOW_MS, axisLocked, gridLines, isPlacing, lockedAxis, snapAxis } from './drag.js'
import { boardView, drawnPoint, grownBox, isClick, isSmallRectangle, noteScreenBox, notesTouched, screenPoint, touchesBox } from './geometry.js'
import { NOTE_ELEMENT, boardMap, eventPoint, holdCursor, notesLayer, placeOver } from './page.js'
import { dropGesture, gestureOf, startGesture } from './state.js'
import { noteOpacity, roundToTenth } from '../../lib/note-render.js'
/** @import { Drag, BoardMap, Rect } from './types.js' */

/** @param {import('./types.js').Deps} deps */
export function createGestures ({ state, parts }) {
  /** @param {BoardMap} map */
  const notesOnBoard = (map) => state.puzzleNotes.map((note) => boardView(note, map.toBoard))
  // Keeps the pointer's samples of the last SPEED_WINDOW_MS and draws a move again once the pointer has stood still that long, so a note held near a line then snaps.
  /**
   * @param {Drag} d
   * @param {number[]} point
   */
  function recordSample (d, point) {
    const now = window.performance.now()
    d.samples = [...d.samples.filter(([, , time]) => time >= now - SPEED_WINDOW_MS), [...point, now]]
    clearTimeout(d.settle)
    if (d.move) d.settle = setTimeout(() => { if (state.gesture === d) parts.board.inFrame('drag', dragMoves) }, SPEED_WINDOW_MS + SETTLE_SLACK_MS)
  }
  /**
   * @param {Drag} d
   * @param {() => void} [between]
   */
  function clearDrag (d, between = () => {}) {
    clearTimeout(d.settle)
    between()
    d.rectangle?.remove()
    if (state.previewed) {
      state.previewed = null
      parts.board.showSelection(boardMap())
    }
  }
  /** @param {(ended: Drag) => void} [click] */
  function endDrag (click = () => {}) {
    const ended = gestureOf(state, 'drag')
    dropGesture(state, ended)
    clearDrag(ended, () => holdCursor(null))
    if (ended.cancelled) return
    if (isClick(ended.points)) click(ended)
    else if (ended.move) endMove(ended)
    else if (ended.start === -1) selectInRectangle(ended, click)
  }
  // Cancelling a drag puts the notes back where they were at the press. The press stays the tool's until its release, which then does nothing.
  function cancelDrag () {
    const d = gestureOf(state, 'drag')
    if (d.move) clearMove(d)
    clearDrag(d)
    Object.assign(d, { move: null, rectangle: null, pending: [], cancelled: true })
    parts.noteList.redraw()
  }
  // A press that never moved opens no text box. A lost pointer (a blur, a tool switch, a move with the button up) cancels an erase, a move and a resize as Escape does, so nothing is saved that the release never confirmed.
  // A held Ctrl or Shift switches the tool for as long as it is held with the button still down, which loses nothing: `kept` lets the move end as the release would.
  function endGesture (kept = false) {
    parts.keyHolds.endHolds()
    parts.board.flushFrame()
    dropGesture(state, gestureOf(state, 'erase'))
    if (!kept) state.pressHeld = false
    const drag = gestureOf(state, 'drag')
    if (drag && !kept && !drag.cancelled) cancelDrag()
    if (drag) endDrag()
    // A resize a Ctrl or Shift tool switch ends keeps what it showed, as its release would; a lost pointer puts the note back.
    if (gestureOf(state, 'resize')) kept ? parts.resize.endResize() : parts.resize.loseResize()
  }
  // A press Text Anywhere takes starts its gesture here. It first ends the change of a held key with its own Undo step, which the press's gesture would otherwise run beside.
  // The caller has checked that no press is in progress.
  /** @param {import('./types.js').Drag | import('./types.js').Erase | import('./types.js').Resizing} record */
  function begin (record) {
    parts.keyHolds.endHolds()
    state.pressHeld = true
    return startGesture(state, record)
  }
  // The second press of a double-click has a click count (`detail`) of 2.
  /** @param {Drag} drag */
  function clickNote ({ start, points, shift, detail }) {
    if (start === -1) {
      if (state.selected.length) parts.noteList.select([])
      else parts.textBox.openText(-1, points[0])
    } else if (detail >= 2) parts.textBox.openText(start, points[0])
    else if (shift) parts.noteList.select(state.selected.includes(start) ? state.selected.filter((i) => i !== start) : [...state.selected, start])
    else parts.noteList.select([start])
  }
  /** @param {Drag} drag */
  function rectangleBox ({ points }) {
    const [[ax, ay], [bx, by]] = [points[0], points[points.length - 1]]
    return { left: Math.min(ax, bx), top: Math.min(ay, by), width: Math.abs(bx - ax), height: Math.abs(by - ay) }
  }
  /**
   * @param {Drag} d
   * @param {BoardMap} map
   */
  const notesInRectangle = (d, map) => state.notesHidden ? [] : notesTouched(notesOnBoard(map), map.toBoard(d.points[0]), map.toBoard(d.points[d.points.length - 1]), state.look.outline)
  /** @param {Drag} d */
  function showRectangle (d) {
    if (!d.rectangle) {
      d.rectangle = document.createElement('div')
      d.rectangle.className = RECTANGLE_CLASS
      notesLayer().appendChild(d.rectangle)
    }
    const box = rectangleBox(d)
    placeOver(d.rectangle, { left: box.left, top: box.top, right: box.left + box.width, bottom: box.top + box.height })
    const map = boardMap()
    if (!map) return
    state.previewed = rectangleSelection(d, notesInRectangle(d, map))
    parts.board.showSelection(map)
  }
  /**
   * @param {Drag} d
   * @param {number[]} touched
   */
  const rectangleSelection = (d, touched) => d.shift ? [...new Set([...state.selected, ...touched])] : touched
  /**
   * @param {Drag} d
   * @param {(ended: Drag) => void} click
   */
  function selectInRectangle (d, click) {
    const map = boardMap()
    if (!map) return
    const touched = notesInRectangle(d, map)
    if (touched.length === 0 && isSmallRectangle(d.points)) return click(d)
    parts.noteList.select(rectangleSelection(d, touched))
  }
  /**
   * @param {Drag} d
   * @param {number[]} [point]
   */
  const dragDelta = (d, [px, py] = d.points[d.points.length - 1]) => [px - d.points[0][0], py - d.points[0][1]]
  /**
   * @param {Drag} d
   * @param {number[]} [point]
   */
  const dragOffset = (d, point) => axisLocked(dragDelta(d, point), state.holdShift)
  // While a move is in progress each moving note's element follows the pointer by a translation, in the units of its own group, and nothing is drawn again.
  /**
   * @param {Drag} d
   * @param {BoardMap} map
   */
  function showMove (d, map) {
    const { offset: [dx, dy], guides } = snappedOffset(d, map)
    // The release drops the note where this showed it, so it never jumps.
    d.shown = [dx, dy]
    parts.board.showHandles(null)
    parts.board.showSelection(map, [dx, dy])
    showGuides(guides)
    const dark = darkPageColor() !== ''
    for (const { note } of d.move) {
      const element = note[NOTE_ELEMENT]
      if (!element) continue
      // On Dark Page the note takes the look of where it is over now: its shade, its halo and a Page box.
      if (dark) parts.board.showNote(element, note, map, parts.noteView.backdropOf(note, map, [dx, dy]))
      const [x, y] = screenPoint(note, map.toScreen)
      const [tx, ty] = note.fixed ? [dx, dy] : map.toBoard([x + dx, y + dy]).map((v, i) => v - drawnPoint(note)[i])
      element.style.translate = `${tx}px ${ty}px`
      element.style.opacity = String(noteOpacity(note) * MOVING_OPACITY)
    }
  }
  /**
   * @param {Drag} d
   * @param {BoardMap} map
   * @returns {{ offset: number[], guides: (number | null)[] }}
   */
  function snappedOffset (d, map) {
    const raw = dragOffset(d)
    const note = state.puzzleNotes[d.start]
    if (!note) return { offset: raw, guides: [] }
    const reach = SELECTION_OFFSET_PX + SELECTION_OUTLINE_PX / 2
    /** @param {number} axis */
    const lines = (axis) => gridLines(Framework.app.grid[axis === 0 ? 'cols' : 'rows'], (k) => map.toScreen(axis === 0 ? [k * CELL_UNITS, 0] : [0, k * CELL_UNITS])[axis])
    const box = noteScreenBox(note, map, state.look.outline)
    const others = state.puzzleNotes.filter((other, i) => !d.move.some(({ index }) => index === i)).map((other) => noteScreenBox(other, map, state.look.outline))
    /** @type {[keyof Rect, keyof Rect][]} */
    const sides = [['left', 'right'], ['top', 'bottom']]
    const snaps = sides.map(([near, far], axis) => snapAxis(box[near] + raw[axis], box[far] + raw[axis], {
      lines: lines(axis), reach, others: others.map((other) => ({ lo: other[near], hi: other[far] }))
    }))
    // A fast drag passes the lines freely: only a note being placed is pulled. With Shift held the locked axis stays as it is, and only the free one is pulled.
    if (!isPlacing(d.samples, window.performance.now())) return { offset: raw, guides: [] }
    const locked = state.holdShift ? lockedAxis(dragDelta(d)) : -1
    if (locked !== -1) snaps[locked] = null
    const offset = raw.map((v, axis) => v + (snaps[axis]?.shift ?? 0))
    // The pull may carry a note past what the pointer left reachable, so then the note stays where the pointer put it.
    if (!parts.board.movedBy(d.move, offset, map).every(({ middle }) => parts.board.reachable(middle))) return { offset: raw, guides: [] }
    // The pressed note then lands on whole device pixels, as it will once let go, and a guide moves with it so the outline lies on its guide.
    const ratio = window.devicePixelRatio
    // Read at the first move, before any translation moves the note, and not at the press, which a click never needs.
    d.origin ??= (({ left, top }) => [left, top])(note[NOTE_ELEMENT].getBoundingClientRect())
    const crisp = d.origin.map((side, axis) => Math.round((side + offset[axis]) * ratio) / ratio - side - offset[axis])
    return { offset: offset.map((v, axis) => v + crisp[axis]), guides: snaps.map((snap, axis) => snap ? snap.guide + crisp[axis] : null) }
  }
  /** @param {(number | null)[] | null} guides */
  function showGuides (guides) {
    const layer = notesLayer()
    ;['x', 'y'].forEach((axis, i) => {
      let line = /** @type {HTMLElement | null} */ (layer.querySelector(`.${GUIDE_CLASS}[data-axis="${axis}"]`))
      if (guides?.[i] == null) return line?.remove()
      line ??= layer.appendChild(Object.assign(document.createElement('div'), { className: GUIDE_CLASS }))
      line.dataset.axis = axis
      const at = `${roundToTenth(guides[i] - GUIDE_PX / 2)}px`
      const thick = `${GUIDE_PX}px`
      Object.assign(line.style, axis === 'x' ? { left: at, top: '0', width: thick, height: '100%' } : { top: at, left: '0', height: thick, width: '100%' })
    })
  }
  /** @param {Drag} d */
  function clearMove (d) {
    showGuides(null)
    for (const { note } of d.move) if (note[NOTE_ELEMENT]) Object.assign(note[NOTE_ELEMENT].style, { translate: '', opacity: String(noteOpacity(note)) })
  }
  function dragMoves () {
    const d = gestureOf(state, 'drag')
    if (!d || d.cancelled) return
    const map = boardMap()
    if (!map) return
    for (const point of d.pending.splice(0)) if (!d.move || moveKeepsReachable(d, point, map)) d.points.push(point)
    if (isClick(d.points)) return
    if (d.move) {
      holdCursor('move')
      showMove(d, map)
    } else if (d.start === -1) showRectangle(d)
  }
  /**
   * @param {Drag} d
   * @param {number[]} point
   * @param {BoardMap} map
   */
  const moveKeepsReachable = (d, point, map) => parts.board.movedBy(d.move, dragOffset(d, point), map).every(({ middle }) => parts.board.reachable(middle))
  /** @param {Drag} d */
  function endMove (d) {
    const before = state.puzzleNotes.slice()
    const map = boardMap()
    // No screen matrix: the move cannot be placed or saved, so the notes stay where the press found them.
    if (!map) return clearMove(d)
    parts.board.place(parts.board.movedBy(d.move, d.shown, map), map)
    clearMove(d)
    const indices = d.move.map(({ index }) => index)
    parts.board.keepDrawnPoints(indices, map)
    parts.board.renderNotes()
    parts.board.snapToPixels(indices)
    parts.saving.saveNotes(before)
  }
  function endErase () {
    const erase = gestureOf(state, 'erase')
    dropGesture(state, erase)
    const { touched } = erase
    const before = state.puzzleNotes.slice()
    if (!parts.noteList.keepNotes((note) => !touched.has(note))) return
    parts.saving.saveNotes(before)
    parts.noteList.redraw()
  }
  /**
   * @param {number[]} from
   * @param {number[]} to
   * @param {BoardMap} map
   */
  function touchAlong (from, to, map) {
    const [a, b] = [from, to].map(map.toScreen)
    for (const note of state.puzzleNotes) {
      if (touchesBox(grownBox(noteScreenBox(note, map, state.look.outline), HIT_MARGIN_PX), a, b)) gestureOf(state, 'erase').touched.add(note)
    }
  }
  function touchMoves () {
    const erase = gestureOf(state, 'erase')
    if (!erase) return
    const map = boardMap()
    if (!map) return
    for (const point of erase.pending.splice(0)) {
      const at = map.toBoard(point)
      touchAlong(erase.last, at, map)
      erase.last = at
    }
  }

  // The tool's press, move and release hand each gesture here, which makes it, feeds it and ends it.
  /**
   * @param {number[]} point
   * @param {BoardMap} map
   */
  function startErase (point, map) {
    // An erase works on the notes as they are, so `begin` first ends any arrow or size hold.
    const at = map.toBoard(point)
    begin({ kind: 'erase', last: at, pending: [], touched: new Set() })
    touchAlong(at, at, map)
  }
  /** @param {MouseEvent} event */
  function moveErase (event) {
    gestureOf(state, 'erase').pending.push(eventPoint(event))
    parts.board.inFrame('erase', touchMoves)
  }
  /** @param {MouseEvent} event */
  function finishErase (event) {
    gestureOf(state, 'erase').pending.push(eventPoint(event))
    touchMoves()
    endErase()
  }
  /**
   * @param {MouseEvent} event
   * @param {number} start the index of the note pressed, or -1
   */
  function startDrag (event, start) {
    const point = eventPoint(event)
    const shift = event.shiftKey
    if (start !== -1 && !shift && !state.selected.includes(start)) parts.noteList.select([start])
    const move = start === -1 || shift ? null : state.selected.map((index) => ({ index, note: state.puzzleNotes[index] }))
    begin({ kind: 'drag', start, move, points: [point], pending: [], samples: [[...point, window.performance.now()]], settle: null, shift, detail: event.detail, rectangle: null })
  }
  /** @param {MouseEvent} event */
  function moveDrag (event) {
    const drag = gestureOf(state, 'drag')
    if (event.type === 'mousemove') state.holdShift = event.shiftKey
    if (drag.cancelled) return
    // The browser goes on sending a held drag's moves past the window's edge, so the frame checks each one.
    drag.pending.push(eventPoint(event))
    recordSample(drag, eventPoint(event))
    parts.board.inFrame('drag', dragMoves)
  }
  // A click acts only on the release of Text Anywhere's own press, never on a release or click alone.
  const finishDrag = () => endDrag(clickNote)

  return { begin, showMove, endGesture, cancelDrag, clearDrag, clearMove, dragMoves, endDrag, startErase, moveErase, finishErase, startDrag, moveDrag, finishDrag }
}
