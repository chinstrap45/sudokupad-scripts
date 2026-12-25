import { HELD_CURSOR_CLASS, HELD_CURSOR_VAR, LAYER_ID, SCROLLS_CLASS, TEXT_CLASS } from './constants.js'
import { roundToTenth } from './geometry.js'
import { GRID_LABELS_FRAME_ID } from '../../lib/grid-labels-marks.js'
import { CONTROLS_SELECTOR, NOTICE_HOST_ID } from '../../lib/sudokupad.js'
/** @import { Rect, BoardMap } from './types.js' */

export const boardSvg = () => Framework.app.svgRenderer.getElem()
// Drawn above the notes' layer: an open dialog, the menu drawer, any script's popup menu (role="menu"), the bars at the page's foot
export const ABOVE_NOTES = `.dialog-overlay, #appmenu, [role="menu"], #${NOTICE_HOST_ID}`
const CONTROLS = `.topbar, ${ABOVE_NOTES}, button, a, input, select, textarea`
// The control panel's box is larger than what is drawn in it: a div with no text, fill or picture of its own is only layout.
/** @param {Element} element */
const isLayoutOnly = (element) => {
  if (element.tagName !== 'DIV') return false
  const style = window.getComputedStyle(element)
  const ownText = [...element.childNodes].some((node) => node.nodeType === window.Node.TEXT_NODE && node.textContent.trim() !== '')
  return !ownText && style.backgroundColor === 'rgba(0, 0, 0, 0)' && style.backgroundImage === 'none'
}
// Inside the controls box, a press is on a control when anything drawn under the pointer there is not layout only (a panel's fill sits under its empty divs).
/** @param {MouseEvent} event */
export const overControl = (event) => {
  if (!(event.target instanceof window.Element)) return false
  if (event.target.closest(CONTROLS) !== null) return true
  const box = event.target.closest(CONTROLS_SELECTOR)
  if (box === null) return false
  return document.elementsFromPoint(event.clientX, event.clientY).some((element) => box.contains(element) && !isLayoutOnly(element))
}
export function notesLayer () {
  let layer = document.getElementById(LAYER_ID)
  if (!layer) {
    layer = document.createElement('div')
    layer.id = LAYER_ID
    document.body.appendChild(layer)
  }
  return layer
}
/** @param {MouseEvent} event */
export const eventPoint = (event) => [event.clientX, event.clientY]
// SudokuPad fits the board to the screen by its longer side.
export const boardSize = () => Math.max(Framework.app.puzzle.rows, Framework.app.puzzle.cols)
/** @returns {BoardMap | null} */
export function boardMap () {
  const svg = boardSvg()
  const ctm = svg.getScreenCTM()
  // No screen matrix: the board is not laid out yet, or is display: none.
  if (!ctm) return null
  const through = (/** @type {DOMMatrix} */ matrix) => (/** @type {number[]} */ [x, y]) => {
    const p = new window.DOMPoint(x, y).matrixTransform(matrix)
    return [p.x, p.y]
  }
  const { left, top, right, bottom } = svg.getBoundingClientRect()
  return { box: { left, top, right, bottom }, lit: litBox() ?? { left, top, right, bottom }, toBoard: through(ctm.inverse()), toScreen: through(ctm), scale: ctm.a, matrix: [ctm.a, ctm.b, ctm.c, ctm.d, ctm.e, ctm.f] }
}
// Under Dark Page's dark frame Adjustable Grid Labels keeps a rect of the box's light color where the board stays light; the box round it is Dark Page's color.
// null when that rect is not drawn: the whole box is the board's.
/** @returns {Rect | null} */
export function litBox () {
  const frame = document.getElementById(GRID_LABELS_FRAME_ID)
  if (!frame) return null
  const { left, top, right, bottom } = frame.getBoundingClientRect()
  return { left, top, right, bottom }
}
// A custom property needs setProperty: assigning to the style's own fields does not set it.
/**
 * @param {HTMLElement} element
 * @param {Record<string, string>} style
 */
export function applyNoteStyle (element, style) {
  for (const [name, value] of Object.entries(style)) {
    if (name.startsWith('--')) element.style.setProperty(name, value)
    else Object.assign(element.style, { [name]: value })
  }
}
// Kept on the note under symbols, which a spread copies and JSON leaves out: its element, and its scroll position (an element put back in the page starts unscrolled).
export const NOTE_ELEMENT = Symbol('note element')
export const SCROLL = Symbol('scroll')
/**
 * @param {Rect} box
 * @param {number[]} corner
 * @param {boolean} [opposite]
 */
export const cornerPoint = (box, corner, opposite = false) => [0, 1].map((i) => (corner[i] < 0) !== opposite ? [box.left, box.top][i] : [box.right, box.bottom][i])
/**
 * @param {HTMLElement} element
 * @param {Rect} box
 * @param {number[]} [offset]
 */
export function placeOver (element, { left, top, right, bottom }, offset = [0, 0]) {
  Object.assign(element.style, { left: `${roundToTenth(left + offset[0])}px`, top: `${roundToTenth(top + offset[1])}px`, width: `${roundToTenth(right - left)}px`, height: `${roundToTenth(bottom - top)}px` })
}
/** @param {number[]} corner */
export const cornerCursor = (corner) => corner[0] * corner[1] > 0 ? 'nwse-resize' : 'nesw-resize'
// Every element shows `cursor` until this is called with null, so a drag keeps its cursor when the pointer runs ahead of what it drags.
/** @param {string | null} cursor */
export function holdCursor (cursor) {
  const root = document.documentElement
  root.classList.toggle(HELD_CURSOR_CLASS, cursor !== null)
  if (cursor === null) root.style.removeProperty(HELD_CURSOR_VAR)
  else root.style.setProperty(HELD_CURSOR_VAR, cursor)
}
// `unit` is screen pixels per pixel of the note's own box: the board's scale for a note on the board.
/**
 * @param {HTMLElement} element
 * @param {number} [unit]
 */
export function contentBox (element, unit = 1) {
  const { left, top, right, bottom } = element.getBoundingClientRect()
  const style = window.getComputedStyle(element)
  /** @param {'Left' | 'Top' | 'Right' | 'Bottom'} side */
  const pad = (side) => parseFloat(style[`padding${side}`]) * unit
  return { left: left + pad('Left'), top: top + pad('Top'), right: right - pad('Right'), bottom: bottom - pad('Bottom') }
}
/** @param {Element} element */
export const scrollRoom = (element) => element.scrollHeight - element.clientHeight
// A pixel of rounding is not text past the box.
/** @param {Element} element */
export function markScrolling (element) {
  element.classList.toggle(SCROLLS_CLASS, scrollRoom(element) > 1)
}
// Only while Text Anywhere is current is a note ever an event's target.
/** @param {Event} event */
export const noteOf = (event) => event.target instanceof window.Element ? event.target.closest(`#${LAYER_ID} .${TEXT_CLASS}`) : null
export const dialogIsOpen = () => document.querySelector('.dialog') !== null
