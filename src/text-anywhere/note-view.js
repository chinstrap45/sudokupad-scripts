import { PEN_COLOR_NUMBERS } from '../../lib/pen-presets.js'
import { readPenColor } from '../../lib/palette.js'
import { DEFAULT_COLOR, TEXT_BOX_CLASS } from './constants.js'
import { noteMiddle, screenPoint } from './geometry.js'
import { BODY_BG_VAR, BOX_WHITE, MARGIN_COLOR, TEXT_BACKGROUND_CLASS, TEXT_CLASS, applyNoteStyle, noteColorCss, noteContent, noteStyle } from '../../lib/note-render.js'
import { noteBackdrop, offBoardInk, shadedAgainst } from './note-look.js'
import { darkPageColor } from '../../lib/page-style-watch.js'
import { litBox } from './page.js'
/** @import { TextNote, BoardMap } from './types.js' */

/** @param {import('./types.js').Deps} deps */
export function createNoteView ({ state }) {
  // The pen colors the page's styles give. Each read adds a probe element, which has the browser work out the page's styles, so they are read once and again only
  // when the page's styles change (forgetPenColors), not on every zoom or pan of the board.
  /** @type {Map<number, string>} */
  const penColors = new Map()
  /** @param {number} n */
  const penColor = (n) => {
    if (penColors.has(n)) return penColors.get(n)
    const color = readPenColor(n)
    // An empty answer (a palette not applied yet) is read again, never kept.
    if (color) penColors.set(n, color)
    return color
  }
  const forgetPenColors = () => penColors.clear()
  // `offset` is how far on screen a move has the note from where it is saved.
  /**
   * @param {TextNote} note
   * @param {BoardMap} map
   * @param {number[]} [offset]
   */
  const backdropOf = (note, map, offset = [0, 0]) => noteBackdrop(noteMiddle(note, map, state.look.outline).map((v, i) => v + offset[i]), map.lit)
  // The color a note's text is drawn in: its own, or, off the board on Dark Page's color or in a box it does not read on, offBoardInk's. The saved color number stays.
  /**
   * @param {TextNote} note
   * @param {string} backdrop
   */
  function noteInk (note, backdrop) {
    const css = noteColorCss(note.color)
    if (backdrop !== MARGIN_COLOR) return css
    const page = darkPageColor()
    if (!page) return css
    const ink = state.colorSet ? state.colorSet.colors[note.color] : penColor(note.color)
    const light = window.getComputedStyle(document.body).getPropertyValue(BODY_BG_VAR).trim() || BOX_WHITE
    const behind = shadedAgainst(note, state.look.boxColor, { ink, page, light })
    if (!behind) return css
    return offBoardInk(ink, behind, note.color === DEFAULT_COLOR) || css
  }
  // What the shades are drawn from (the light part of the board's box too, which the labels' frame changes), so a change of it draws the notes again; '' without Dark Page, where nothing is shaded.
  function shadeKey () {
    const page = darkPageColor()
    if (!page) return ''
    return JSON.stringify([page, litBox(), state.colorSet?.colors ?? PEN_COLOR_NUMBERS.map(penColor)])
  }
  /**
   * @param {HTMLElement} element
   * @param {TextNote} note
   * @param {BoardMap} map
   */
  function styleNote (element, note, map) {
    const backdrop = backdropOf(note, map)
    applyNoteStyle(element, noteStyle(note, screenPoint(note, map.toScreen), map.scale, backdrop, state.look, noteInk(note, backdrop)))
    element.classList.toggle(TEXT_BACKGROUND_CLASS, Boolean(note.bg))
  }
  /**
   * @param {TextNote} note
   * @param {BoardMap} map
   */
  function newTextBox (note, map) {
    const element = document.createElement('div')
    element.className = `${TEXT_CLASS} ${TEXT_BOX_CLASS}`
    element.textContent = note.text
    styleNote(element, note, map)
    return element
  }

  return { noteInk, noteContent, backdropOf, shadeKey, forgetPenColors, styleNote, newTextBox }
}
