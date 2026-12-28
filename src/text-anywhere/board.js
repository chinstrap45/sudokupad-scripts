import { ACTIVE_CLASS, BOARD_NOTES_CLASS, ENTERING_CLASS, HANDLE_CLASS, HANDLE_PX, HIT_MARGIN_PX, HOVERED_CLASS, OPEN_OUTLINE_CLASS, SCREEN_NOTES_CLASS, SELECTED_CLASS, SELECTION_CLASS } from './constants.js'
import { CORNERS, PIXEL_SNAP_EPSILON_PX, SHOWN_AT, drawnPoint, inBox, noteAtPoint, noteMiddle, noteScreenBox, placedNote, reachablePoint, roundPoint, screenPoint, storedPoint } from './geometry.js'
import { DRAWN_SIZE, LINE_HEIGHT, PIXEL_VAR, SCROLLS_CLASS, TEXT_BACKGROUND_CLASS, TEXT_CLASS, applyNoteStyle, noteFontFamily, noteStyle, roundToTenth } from '../../lib/note-render.js'
import { gestureOf, pressOf } from './state.js'
import { ABOVE_NOTES, NOTE_ELEMENT, SCROLL, boardMap, boardSvg, contentBox, cornerCursor, cornerPoint, eventPoint, noteOf, notesLayer, overControl, placeOver, scrollRoom } from './page.js'

/** @import { TextNote, BoardMap, Rect } from './types.js' */

/** @param {import('./types.js').Deps} deps */
export function createBoard ({ boardNotes, textTool, state, parts }) {
  /** @type {{ element: HTMLElement, corner: number[] }[]} */
  let handles = []
  /** @type {WeakMap<Element, { note?: TextNote, text?: string, drawn?: string, measured?: string }>} */
  const shownNotes = new WeakMap()
  /** @type {{ board: HTMLElement, screen: HTMLElement, css: string } | null} */
  let groups = null
  let layerFont = ''
  let lastLayout = ''
  // Pointer work waits for the next frame, so a mouse that sends several moves a frame costs one update. Each kind of work keeps only its latest call.
  // Each kind of work belongs to a feature: a note placed again is the notes', and a gesture's work is the tool's.
  /** @type {Map<string, () => void>} */
  const frameWork = new Map()
  let frameRequest = 0
  function runFrame () {
    window.cancelAnimationFrame(frameRequest)
    frameRequest = 0
    const work = [...frameWork.values()]
    frameWork.clear()
    for (const run of work) run()
  }
  /**
   * @param {string} kind
   * @param {() => void} run
   * @param {Feature} [feature]
   */
  function inFrame (kind, run, feature = textTool) {
    frameWork.set(kind, () => feature.run(run))
    if (!frameRequest) frameRequest = window.requestAnimationFrame(runFrame)
  }
  // A release, or anything else that ends a gesture, first does the work its last moves are waiting on.
  function flushFrame () {
    if (frameRequest) runFrame()
  }
  /** @param {BoardMap} map */
  const layoutKey = (map) => JSON.stringify([map.matrix, map.box, window.innerWidth, window.innerHeight])
  // SudokuPad's layout sets the styles of the board and the boxes round it, so the notes are placed again whenever those change and the board or the window has moved.
  // A page scroll moves the board under the notes' layer, which stays on the window, and writes no attribute, so it is heard on its own.
  const watchedBoards = new WeakSet()
  const placeIfMoved = () => { const map = boardMap(); if (map && layoutKey(map) !== lastLayout) renderNotes() }
  const placeSoon = () => inFrame('place', placeIfMoved, boardNotes)
  /** @param {Element} svg */
  function watchBoard (svg) {
    if (watchedBoards.has(svg)) return
    watchedBoards.add(svg)
    const mutations = new window.MutationObserver(placeSoon)
    for (let box = svg; box && box !== document.body; box = box.parentElement) mutations.observe(box, { attributes: true, attributeFilter: ['style', 'class', 'viewBox', 'width', 'height', 'transform'] })
    window.addEventListener('scroll', placeSoon, { passive: true })
  }
  /** @param {HTMLElement} layer */
  function noteGroups (layer) {
    if (groups?.board.parentNode !== layer) {
      const [board, screen] = [BOARD_NOTES_CLASS, SCREEN_NOTES_CLASS].map((name) => Object.assign(document.createElement('div'), { className: name }))
      layer.prepend(board, screen)
      groups = { board, screen, css: '' }
    }
    return groups
  }
  // A board change is this one style write: the notes on the board keep their own styles in board units.
  /** @param {BoardMap} map */
  function placeBoardGroup (map) {
    const css = `transform: matrix(${map.matrix.join(', ')}); ${PIXEL_VAR}: ${1 / map.scale}px;`
    if (css === groups.css) return
    groups.board.style.cssText = css
    groups.css = css
  }
  // A note on the board is placed in board units, in the group that carries the board's transform; a fixed one in screen pixels at the board's scale.
  /**
   * @param {HTMLElement} element
   * @param {TextNote} note
   * @param {BoardMap} map
   * @param {string} [backdrop]
   */
  function showNote (element, note, map, backdrop = parts.noteView.backdropOf(note, map)) {
    const shown = shownNotes.get(element) ?? {}
    if (shown.text !== note.text) element.replaceChildren(...parts.noteView.noteContent(note.text))
    const ink = parts.noteView.noteInk(note, backdrop)
    const style = note.fixed ? noteStyle(note, drawnPoint(note), map.scale, backdrop, state.look, ink) : noteStyle(note, drawnPoint(note), 1, backdrop, state.look, ink)
    const drawn = JSON.stringify(style)
    if (drawn !== shown.drawn) {
      applyNoteStyle(element, style)
      element.classList.toggle(TEXT_BACKGROUND_CLASS, Boolean(note.bg))
    }
    shownNotes.set(element, { ...shown, note, text: note.text, drawn })
  }
  // Moves only the elements out of place; returns those it put in the page.
  /** @param {{ element: HTMLElement, note: TextNote }[]} notes */
  function orderNotes (notes) {
    /** @type {Set<Element>} */
    const kept = new Set(notes.map(({ element }) => element))
    for (const group of [groups.board, groups.screen]) for (const child of [...group.children]) if (!kept.has(child)) child.remove()
    /** @type {HTMLElement[]} */
    const inserted = []
    for (const group of [groups.board, groups.screen]) {
      let next = group.firstChild
      for (const { element, note } of notes) {
        if ((note.fixed ? groups.screen : groups.board) !== group) continue
        if (element === next) {
          next = next.nextSibling
          continue
        }
        group.insertBefore(element, next)
        inserted.push(element)
      }
    }
    return inserted
  }
  // A note's size depends on these, on the layer's font, and on the board's scale for a fixed note, which is drawn in screen pixels.
  /**
   * @param {TextNote} note
   * @param {BoardMap} map
   */
  const measuredFor = (note, map) => JSON.stringify([note.text, note.size, note.box, Boolean(note.bg), state.look.outline, layerFont, note.fixed ? map.scale : null])
  // Measures the notes whose size may have changed, every read before every write: whether its text runs past its box, then, with its scroll bar's
  // room settled, its text's size in board units.
  /**
   * @param {{ element: HTMLElement, note: TextNote }[]} notes
   * @param {BoardMap} map
   */
  function measureNotes (notes, map) {
    const stale = notes.filter(({ element, note }) => shownNotes.get(element).measured !== measuredFor(note, map))
    const rooms = stale.map(({ element }) => scrollRoom(element))
    stale.forEach(({ element }, i) => element.classList.toggle(SCROLLS_CLASS, rooms[i] > 1))
    const boxes = stale.map(({ element, note }) => contentBox(element, note.fixed ? 1 : map.scale))
    stale.forEach(({ element, note }, i) => {
      note[DRAWN_SIZE] = [boxes[i].right - boxes[i].left, boxes[i].bottom - boxes[i].top].map((side) => side / map.scale)
      shownNotes.get(element).measured = measuredFor(note, map)
    })
    return stale
  }
  // The open note's element, its outline, the selection outlines, the handles and the selection rectangle sit in the layer beside the two groups, where a redraw leaves them, so the note
  // keeps the focus. Each note keeps its element, and only what changed is written.
  function renderNotes () {
    const layer = notesLayer()
    const svg = boardSvg()
    watchBoard(svg)
    const map = boardMap()
    if (!map) return
    lastLayout = layoutKey(map)
    state.shadedFor = parts.noteView.shadeKey()
    const font = noteFontFamily(state.look.noteFont, window.getComputedStyle(svg).fontFamily)
    if (font !== layerFont) layer.style.fontFamily = layerFont = font
    noteGroups(layer)
    placeBoardGroup(map)
    /** @type {Set<HTMLElement>} */
    const claimed = new Set()
    const notes = state.puzzleNotes.flatMap((note, index) => {
      if (state.textBox && state.textBox.index === index) return []
      if (!note[NOTE_ELEMENT] || claimed.has(note[NOTE_ELEMENT])) note[NOTE_ELEMENT] = Object.assign(document.createElement('div'), { className: TEXT_CLASS })
      const element = note[NOTE_ELEMENT]
      claimed.add(element)
      showNote(element, note, map)
      element.classList.toggle(SELECTED_CLASS, state.selected.includes(index))
      return [{ element, note, index }]
    })
    const inserted = orderNotes(notes)
    // The color behind a note comes from where its middle is, which its drawn size sets, so a note is styled again once measured.
    for (const { element, note } of measureNotes(notes, map)) showNote(element, note, map)
    for (const element of inserted) element.scrollTop = shownNotes.get(element).note[SCROLL] ?? 0
    const drag = gestureOf(state, 'drag')
    const moving = drag?.move ? drag : null
    if (!moving && !gestureOf(state, 'resize')) showReachable(notes, map)
    if (moving) parts.gestures.showMove(moving, map)
    if (state.textBox) parts.textBox.showTextBox(map)
    else showHandles(moving ? null : selectedBox(map))
    if (!moving) showSelection(map)
    if (state.lastMove) showHover()
  }
  // A note the window or the layout has put out of reach is drawn at the nearest point inside the window, its stored point untouched: a short-lived small window (devtools, a window snap) never moves a note for good; only the solver's own move or resize saves a new point.
  // A note being dragged or resized follows the pointer, and is drawn in reach once let go.
  /**
   * @param {{ element: HTMLElement, note: TextNote }[]} notes
   * @param {BoardMap} map
   */
  function showReachable (notes, map) {
    for (const { element, note } of notes) {
      const stored = storedPoint(note)
      const point = reachOf(note, map)
      // Within float noise of the stored point: the epsilon is half the hundredth a stored point is rounded to.
      if (point.every((v, i) => Math.abs(v - stored[i]) <= PIXEL_SNAP_EPSILON_PX)) delete note[SHOWN_AT]
      else note[SHOWN_AT] = { from: stored, point }
      showNote(element, note, map)
    }
  }
  // The point, in the units the note's own point is stored in, where the note is wholly inside the window and nearest where it is stored.
  /**
   * @param {TextNote} note
   * @param {BoardMap} map
   * @returns {number[]}
   */
  function reachOf (note, map) {
    const { left, right, top, bottom } = noteScreenBox(note, map, state.look.outline)
    const win = { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight }
    // The box is where the note is drawn now, which may not be its stored point, so the middle is taken from the stored point by the box's own offset from the drawn one.
    const drawn = screenPoint(note, map.toScreen)
    const toMiddle = noteMiddle(note, map, state.look.outline).map((v, i) => v - drawn[i])
    const storedAt = note.fixed ?? map.toScreen(note.at)
    const reached = reachablePoint(storedAt.map((v, i) => v + toMiddle[i]), [right - left, bottom - top], win).map((v, i) => v - toMiddle[i])
    if (note.fixed) return roundPoint(reached)
    return reached.every((v, i) => Math.abs(v - storedAt[i]) <= PIXEL_SNAP_EPSILON_PX) ? note.at : roundPoint(map.toBoard(reached))
  }
  /** @param {BoardMap} map */
  const selectedBox = (map) => state.selected.length === 1 ? noteScreenBox(state.puzzleNotes[state.selected[0]], map, state.look.outline) : null
  /**
   * @param {BoardMap | null} map
   * @param {number[]} [offset]
   */
  function showSelection (map, offset = [0, 0]) {
    if (!map) return
    /** @type {{ box: Rect, color?: string }[]} */
    const outlines = state.textBox ? [{ box: state.textBox.box, color: parts.noteView.noteInk(state.textBox.note, parts.noteView.backdropOf(state.textBox.note, map)) }] : (state.previewed ?? state.selected).map((index) => ({ box: noteScreenBox(state.puzzleNotes[index], map, state.look.outline) }))
    const layer = notesLayer()
    const shown = [...layer.querySelectorAll(`.${SELECTION_CLASS}`)]
    for (const element of shown.slice(outlines.length)) element.remove()
    outlines.forEach(({ box, color: outline }, i) => {
      const element = /** @type {HTMLElement} */ (shown[i] ?? layer.appendChild(Object.assign(document.createElement('div'), { className: SELECTION_CLASS })))
      element.classList.toggle(OPEN_OUTLINE_CLASS, Boolean(outline))
      element.style.outlineColor = outline ?? ''
      placeOver(element, box, offset)
    })
  }
  /** @param {Rect | null} box */
  function showHandles (box) {
    if (!box) {
      for (const { element } of handles) element.remove()
      handles = []
      return
    }
    if (handles.length === 0) {
      handles = Object.values(CORNERS).map((corner) => {
        const element = document.createElement('div')
        element.className = `${HANDLE_CLASS} ${ENTERING_CLASS}`
        element.style.cursor = cornerCursor(corner)
        element.addEventListener('mousedown', textTool.bind((event) => parts.resize.startResize(event, corner)))
        element.addEventListener('dblclick', textTool.bind(parts.resize.resetSize))
        element.addEventListener('touchstart', (event) => event.stopPropagation())
        notesLayer().append(element)
        return { element, corner }
      })
      // A layout read settles the handles at opacity 0, and dropping the class then is what fades them in.
      window.getComputedStyle(handles[0].element).getPropertyValue('opacity')
      for (const { element } of handles) element.classList.remove(ENTERING_CLASS)
    }
    for (const { element, corner } of handles) {
      const [x, y] = cornerPoint(box, corner)
      element.style.left = `${roundToTenth(x - HANDLE_PX / 2)}px`
      element.style.top = `${roundToTenth(y - HANDLE_PX / 2)}px`
    }
  }
  // The note the wheel is over. Under another tool the notes take no pointer, so the topmost drawn note whose box holds the point answers, unless a
  // dialog, the menu drawer, a script's popup menu, which sit above the notes, is the wheel's target.
  /** @param {WheelEvent} event */
  function wheelNote (event) {
    if (notesLayer().classList.contains(ACTIVE_CLASS)) return noteOf(event)
    if (!(event.target instanceof window.Element) || event.target.closest(ABOVE_NOTES)) return null
    return noteAt(eventPoint(event), 0)
  }
  // The topmost drawn note whose screen box, grown by `margin` px, holds `point`, as its element, or null. The notes on the board are under the fixed ones.
  /**
   * @param {number[]} point
   * @param {number} margin
   * @returns {Element | null}
   */
  function noteAt (point, margin) {
    if (state.notesHidden) return null
    const map = boardMap()
    if (!map) return null
    const drawn = state.puzzleNotes.filter((note) => note[NOTE_ELEMENT]?.isConnected)
    const onTop = [...drawn.filter((note) => !note.fixed), ...drawn.filter((note) => note.fixed)]
    return onTop[noteAtPoint(onTop.map((note) => noteScreenBox(note, map, state.look.outline)), point, margin)]?.[NOTE_ELEMENT] ?? null
  }
  /** @param {Element | null} element */
  const indexOfNote = (element) => element ? state.puzzleNotes.findIndex((note) => note[NOTE_ELEMENT] === element) : -1
  /** @param {MouseEvent} event */
  const pressedNote = (event) => noteOf(event) ?? noteAt(eventPoint(event), HIT_MARGIN_PX)
  function showHover () {
    const layer = notesLayer()
    const { lastMove } = state
    const beside = lastMove && layer.classList.contains(ACTIVE_CLASS) && !pressOf(state) ? noteAt(eventPoint(lastMove), HIT_MARGIN_PX) : null
    const near = beside && !overControl(lastMove) ? beside : null
    for (const element of layer.querySelectorAll(`.${HOVERED_CLASS}`)) if (element !== near) element.classList.remove(HOVERED_CLASS)
    near?.classList.add(HOVERED_CLASS)
  }
  /** @type {Record<number, (element: Element) => number>} */
  const WHEEL_UNITS = { [window.WheelEvent.DOM_DELTA_LINE]: (element) => parseFloat(window.getComputedStyle(element).fontSize) * LINE_HEIGHT, [window.WheelEvent.DOM_DELTA_PAGE]: (element) => element.clientHeight }
  // The wheel over a note with text past its box scrolls it, under any tool, and never reaches SudokuPad, until the note can scroll no further that
  // way; Ctrl+wheel stays the browser's zoom.
  /** @param {WheelEvent} event */
  function scrollNote (event) {
    if (event.ctrlKey || event.deltaY === 0) return
    const element = wheelNote(event)
    if (!element || !element.classList.contains(SCROLLS_CLASS)) return
    const room = event.deltaY < 0 ? element.scrollTop : scrollRoom(element) - element.scrollTop
    if (room < 1) return
    event.preventDefault()
    event.stopImmediatePropagation()
    element.scrollTop += event.deltaY * (WHEEL_UNITS[event.deltaMode]?.(element) ?? 1)
    const note = shownNotes.get(element)?.note
    if (note) note[SCROLL] = element.scrollTop
  }
  /** @param {EventTarget | null} target */
  const isHandle = (target) => handles.some(({ element }) => element === target)
  /**
   * @param {{ index: number, note: TextNote }[]} moves
   * @param {number[]} offset
   * @param {BoardMap} map
   */
  const movedBy = (moves, [dx, dy], map) => moves.map(({ index, note }) => {
    const [x, y] = screenPoint(note, map.toScreen)
    const [middleX, middleY] = noteMiddle(note, map, state.look.outline)
    return { index, note, point: [x + dx, y + dy], middle: [middleX + dx, middleY + dy] }
  })
  /**
   * @param {{ index: number, note: TextNote, point: number[] }[]} moved
   * @param {BoardMap} map
   */
  function place (moved, map) {
    for (const { index, note, point } of moved) state.puzzleNotes[index] = placedNote(note, point, map)
  }
  // Moves each note of `indices` by the part of a device pixel that puts its drawn left and top on whole device pixels, so its text is never rendered soft between pixels,
  // and draws them again when any moved. Run after the notes are drawn where they were put, since it reads their elements.
  /** @param {number[]} indices */
  function snapToPixels (indices) {
    const ratio = window.devicePixelRatio
    const map = boardMap()
    if (!map) return
    const shifts = indices.flatMap((index) => {
      const element = state.puzzleNotes[index][NOTE_ELEMENT]
      if (!element?.isConnected) return []
      const { left, top } = element.getBoundingClientRect()
      return [{ index, shift: [left, top].map((side) => Math.round(side * ratio) / ratio - side) }]
    })
    const moving = shifts.filter(({ shift }) => shift.some((side) => Math.abs(side) > PIXEL_SNAP_EPSILON_PX))
    if (moving.length === 0) return
    for (const { index, shift } of moving) {
      const [x, y] = screenPoint(state.puzzleNotes[index], map.toScreen)
      state.puzzleNotes[index] = placedNote(state.puzzleNotes[index], [x + shift[0], y + shift[1]], map)
    }
    renderNotes()
  }
  // A note stays where a press can still reach it: its middle inside the window.
  /** @param {number[]} point */
  const reachable = (point) => inBox(point, { left: 0, top: 0, right: window.innerWidth - 1, bottom: window.innerHeight - 1 })
  // The solver's own move or resize keeps the point a note will be drawn at, so a note dropped partly past the window's edge stays where it is seen.
  /**
   * @param {number[]} indices
   * @param {BoardMap} map
   */
  function keepDrawnPoints (indices, map) {
    // Every caller has just placed or resized the note, which stores it in board units, so no `fixed` note reaches here.
    for (const i of indices) state.puzzleNotes[i] = { ...state.puzzleNotes[i], at: reachOf(state.puzzleNotes[i], map) }
  }

  return { showSelection, showHandles, renderNotes, inFrame, snapToPixels, keepDrawnPoints, flushFrame, noteAt, indexOfNote, pressedNote, isHandle, showNote, reachable, movedBy, place, showHover, scrollNote }
}
