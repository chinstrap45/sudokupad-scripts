import { DARK_PAGE_COLOR_VAR, HELD_CURSOR_CLASS, HELD_CURSOR_VAR, LAYER_ID, SCROLLS_CLASS, TEXT_CLASS } from './constants.js'
import { roundToTenth } from './geometry.js'
import { CONTROLS_SELECTOR } from '../../lib/sudokupad.js'

// What is read off SudokuPad's page and the drawn elements: the board's place on screen, the notes' layer, what a press is over.

export const boardSvg = () => Framework.app.svgRenderer.getElem()
// What is drawn above the notes' layer: an open dialog, the menu drawer, any script's popup menu (a role="menu" element on the page)
export const ABOVE_NOTES = '.dialog-overlay, #appmenu, [role="menu"]'
const CONTROLS = `.topbar, ${ABOVE_NOTES}, button, a, input, select, textarea`
// The control panel's box is larger than what is drawn in it: a div with no text, fill or picture of its own is only layout.
const isLayoutOnly = (element) => {
  if (element.tagName !== 'DIV') return false
  const style = window.getComputedStyle(element)
  const ownText = [...element.childNodes].some((node) => node.nodeType === window.Node.TEXT_NODE && node.textContent.trim() !== '')
  return !ownText && style.backgroundColor === 'rgba(0, 0, 0, 0)' && style.backgroundImage === 'none'
}
// Inside the controls box, a press is on a control when anything drawn under the pointer there is not layout only (a panel's fill sits under its empty divs).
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
export const eventPoint = (event) => [event.clientX, event.clientY]
// The board is fitted to the screen by its longer side; newNoteWidth reads a missing size as the 9x9's.
export const boardSize = () => Math.max(Framework.app.puzzle.rows, Framework.app.puzzle.cols)
export function boardMap () {
  const svg = boardSvg()
  const ctm = svg.getScreenCTM()
  // No screen matrix (the board not laid out yet, or display: none): no map, and a caller has nothing to place.
  if (!ctm) return null
  const through = (matrix) => (/** @type {number[]} */ [x, y]) => {
    const p = new window.DOMPoint(x, y).matrixTransform(matrix)
    return [p.x, p.y]
  }
  const { left, top, right, bottom } = svg.getBoundingClientRect()
  return { box: { left, top, right, bottom }, toBoard: through(ctm.inverse()), toScreen: through(ctm), scale: ctm.a, matrix: [ctm.a, ctm.b, ctm.c, ctm.d, ctm.e, ctm.f] }
}
// A custom property needs setProperty: assigning to the style's own fields does not set it.
export function applyNoteStyle (element, style) {
  for (const [name, value] of Object.entries(style)) {
    if (name.startsWith('--')) element.style.setProperty(name, value)
    else element.style[name] = value
  }
}
// Dark Page's page color, '' without Dark Page.
export const darkPageColor = () => window.getComputedStyle(document.body).getPropertyValue(DARK_PAGE_COLOR_VAR).trim()
// Each drawn note's element is kept on the note under a symbol, which a spread copies and JSON leaves out, so a moved, recolored or retyped note keeps
// its element and no save stores it. Its scroll position is kept the same way, for an element put back in the page, which starts unscrolled.
export const NOTE_ELEMENT = Symbol('note element')
export const SCROLL = Symbol('scroll')
export const cornerPoint = (box, corner, opposite = false) => [0, 1].map((i) => (corner[i] < 0) !== opposite ? [box.left, box.top][i] : [box.right, box.bottom][i])
export function placeOver (element, { left, top, right, bottom }, offset = [0, 0]) {
  Object.assign(element.style, { left: `${roundToTenth(left + offset[0])}px`, top: `${roundToTenth(top + offset[1])}px`, width: `${roundToTenth(right - left)}px`, height: `${roundToTenth(bottom - top)}px` })
}
export const cornerCursor = (corner) => corner[0] * corner[1] > 0 ? 'nwse-resize' : 'nesw-resize'
// Every element on the page shows `cursor` until this is called with null, so a drag keeps its cursor when the pointer runs ahead of what it drags.
export function holdCursor (cursor) {
  const root = document.documentElement
  root.classList.toggle(HELD_CURSOR_CLASS, cursor !== null)
  if (cursor === null) root.style.removeProperty(HELD_CURSOR_VAR)
  else root.style.setProperty(HELD_CURSOR_VAR, cursor)
}
// A note's text box, inside its padding, on the screen. `unit` is screen pixels per pixel of the note's own box: the board's scale for a note on the board.
export function contentBox (element, unit = 1) {
  const { left, top, right, bottom } = element.getBoundingClientRect()
  const style = window.getComputedStyle(element)
  const pad = (side) => parseFloat(style[`padding${side}`]) * unit
  return { left: left + pad('Left'), top: top + pad('Top'), right: right - pad('Right'), bottom: bottom - pad('Bottom') }
}
export const scrollRoom = (element) => element.scrollHeight - element.clientHeight
// A pixel of rounding is not text past the box.
export function markScrolling (element) {
  element.classList.toggle(SCROLLS_CLASS, scrollRoom(element) > 1)
}
// The note an event's target is in, or null; only while Text Anywhere is current is a note ever the target.
export const noteOf = (event) => event.target instanceof window.Element ? event.target.closest(`#${LAYER_ID} .${TEXT_CLASS}`) : null
export const dialogIsOpen = () => document.querySelector('.dialog') !== null
