// Text Anywhere's notes drawn into a board's SVG, as Text Anywhere draws them on the board (lib/note-render.js): each note is a box of HTML in a `foreignObject`, placed in board units.
/* global Framework */
import { NOTE_TEXT_CSS, PIXEL_VAR, TEXT_BACKGROUND_CLASS, TEXT_CLASS, applyNoteStyle, noteContent, noteFontFamily, noteStyle, readBoxColor, readFont, readFrame, readOutline, textRect } from '../../lib/note-render.js'
import { hexColor, savedColorSet } from '../../lib/color-set.js'
import { BOX_KEY, COLORS_KEY, FONT_KEY, FRAME_KEY, OUTLINE_KEY } from '../../lib/note-keys.js'
import { readPenColor } from '../../lib/palette.js'
import { SUDOKUPAD_PEN_COLORS } from '../../lib/pen-presets.js'
import { MARGIN_CELLS } from '../../lib/board-picture.js'
/** @import { TextNote } from '../../src/text-anywhere/types.js' */

const SVG_NS = 'http://www.w3.org/2000/svg'
// The picture's own page is white, so a note's halo and a Page box are white behind it.
const BACKDROP = '#fff'
// The settings Text Anywhere saved, read as it reads them; a SudokuPad with no saved data draws the defaults.
const savedData = (/** @type {string} */ key) => typeof Framework.getData === 'function' ? Framework.getData(key) : undefined
const noteLooks = () => ({ outline: readOutline(savedData(OUTLINE_KEY)), boxColor: readBoxColor(savedData(BOX_KEY)), frame: readFrame(savedData(FRAME_KEY)), noteFont: readFont(savedData(FONT_KEY)) })

// The color of each note color the notes use, as Text Anywhere has them: the set it saved, or the pen colors the page has while it has saved none.
// Not read from the variables Text Anywhere sets on the page, which are there only once it has started.
/** @param {TextNote[]} notes */
function colorsOf (notes) {
  const saved = savedColorSet(savedData(COLORS_KEY), [])
  return new Map([...new Set(notes.map(({ color }) => color))].map((n) => [n, saved?.colors[n] ?? hexColor(readPenColor(n)) ?? SUDOKUPAD_PEN_COLORS[n]]))
}

/**
 * @param {TextNote[]} notes
 * @param {{ rows: number, cols: number, cell: number, cellPx: number, hidden: (note: TextNote) => boolean }} board `hidden`: whether the fog hides the note
 * @param {Document} svgDocument the document the SVG is in
 * @returns {Element | null} the notes as a `foreignObject` for the SVG's root, or null when there is none to draw
 */
export function noteLayer (notes, { rows, cols, cell, cellPx, hidden }, svgDocument) {
  // A note an earlier version put at a point of the screen has no place on the board.
  const shown = notes.filter((note) => note.at && !hidden(note))
  if (shown.length === 0) return null
  const look = noteLooks()
  const colors = colorsOf(shown)
  const wrap = document.createElement('div')
  wrap.style.cssText = `position: absolute; left: ${MARGIN_CELLS * cell}px; top: ${MARGIN_CELLS * cell}px; font-family: ${noteFontFamily(look.noteFont, window.getComputedStyle(Framework.app.svgRenderer.getElem()).fontFamily)};`
  wrap.style.setProperty(PIXEL_VAR, `${cell / cellPx}px`)
  for (const note of shown) {
    const box = Object.assign(document.createElement('div'), { className: TEXT_CLASS })
    const ink = colors.get(note.color)
    applyNoteStyle(box, noteStyle(note, note.at, 1, BACKDROP, look, ink, ink))
    box.classList.toggle(TEXT_BACKGROUND_CLASS, Boolean(note.bg))
    box.append(...noteContent(note.text))
    wrap.append(box)
  }
  const style = svgDocument.createElementNS(SVG_NS, 'style')
  style.textContent = NOTE_TEXT_CSS.join('\n')
  const layer = svgDocument.createElementNS(SVG_NS, 'foreignObject')
  const margin = MARGIN_CELLS * cell
  for (const [name, value] of Object.entries({ x: -margin, y: -margin, width: cols * cell + 2 * margin, height: rows * cell + 2 * margin })) layer.setAttribute(name, String(value))
  layer.append(style, svgDocument.importNode(wrap, true))
  return layer
}

// The cell a note's middle is over, or null when it is off the grid.
/** @param {TextNote} note @param {number} cell @param {number} rows @param {number} cols */
export function cellUnder (note, cell, rows, cols) {
  const { left, right, top, bottom } = textRect(note)
  const [col, row] = [(left + right) / 2, (top + bottom) / 2].map((at) => Math.floor(at / cell))
  return row >= 0 && row < rows && col >= 0 && col < cols ? [row, col] : null
}
