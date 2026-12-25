import { PEN_COLOR_NUMBERS } from '../../lib/pen-presets.js'
import { readPenColor } from '../../lib/palette.js'
import { BODY_BG_VAR, CHECK_CLASS, CHECK_DONE_CLASS, CODE_BLOCK_CLASS, CODE_CLASS, DEFAULT_COLOR, DONE_OPACITY, MARGIN_COLOR, STRIKE_CLASS, STRIKE_PIECE_CLASS, TEXT_BACKGROUND_CLASS, TEXT_BOX_CLASS, TEXT_CLASS } from './constants.js'
import { noteMiddle, screenPoint } from './geometry.js'
import { FLAGS, SUBTEXT_OPACITY, levelIndentEm, lineScale, markerIndentEm, parsedText, pieceKinds } from './markdown.js'
import { BOX_WHITE, flagStyle, noteBackdrop, noteColorCss, noteStyle, offBoardInk, shadedAgainst } from './note-look.js'
import { darkPageColor } from '../../lib/page-style-watch.js'
import { applyNoteStyle, litBox } from './page.js'
/** @import { TextNote, Run, Piece, BoardMap } from './types.js' */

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
  // A struck run is drawn by its own line, not `text-decoration: line-through`: the browser paints a decoration's halo shadow over the letters, which hides their top half. Each word and each
  // gap is a piece with its own line (a stylesheet rule), so the line follows the text over a wrapped line, and the text itself stays as it was.
  /** @param {string} text */
  function struckPieces (text) {
    return text.split(/(\s+)/).filter(Boolean).map((part) => {
      const piece = document.createElement('span')
      piece.className = STRIKE_PIECE_CLASS
      piece.textContent = part
      return piece
    })
  }
  /**
   * @param {Run} run
   * @returns {string | HTMLElement}
   */
  function runElement (run) {
    if (!FLAGS.some((flag) => run[flag])) return run.text
    const element = document.createElement('span')
    if (run.strike) element.append(...struckPieces(run.text))
    else element.textContent = run.text
    element.className = [run.code && CODE_CLASS, run.strike && STRIKE_CLASS].filter(Boolean).join(' ')
    Object.assign(element.style, flagStyle(run))
    return element
  }
  /**
   * @param {boolean} checked
   * @param {number} lineIndex
   */
  function checkBox (checked, lineIndex) {
    const box = document.createElement('span')
    box.className = checked ? `${CHECK_CLASS} ${CHECK_DONE_CLASS}` : CHECK_CLASS
    box.dataset.line = String(lineIndex)
    return box
  }
  /**
   * @param {Run[]} line
   * @param {number} lineIndex
   */
  function bulletElement ([mark, ...runs], lineIndex) {
    const line = document.createElement('div')
    const indent = markerIndentEm(mark)
    Object.assign(line.style, { marginLeft: `${levelIndentEm(mark)}em`, paddingLeft: `${indent}em`, textIndent: `-${indent}em` })
    const bullet = document.createElement('span')
    if (mark.checked === undefined) bullet.textContent = mark.text
    else {
      bullet.append(checkBox(mark.checked, lineIndex))
      if (mark.checked) line.style.opacity = String(DONE_OPACITY)
    }
    Object.assign(bullet.style, { display: 'inline-block', width: `${indent}em`, textIndent: '0' })
    line.append(bullet, ...runs.map((run) => runElement(mark.checked ? { ...run, strike: true } : run)))
    return line
  }
  /** @param {Run[]} line */
  function sizedLineElement ([mark, ...runs]) {
    const line = document.createElement('div')
    Object.assign(line.style, { fontSize: `${lineScale([mark])}em`, ...(mark.header ? { fontWeight: 'bold' } : { opacity: String(SUBTEXT_OPACITY) }) })
    line.append(...runs.map(runElement))
    return line
  }
  // A trailing empty line needs a second line feed to show, since a single one at the end of a block is dropped.
  /** @param {string[]} lines */
  function codeBlockElement (lines) {
    const block = document.createElement('div')
    block.className = `${CODE_CLASS} ${CODE_BLOCK_CLASS}`
    block.textContent = lines.join('\n') + (lines[lines.length - 1] === '' ? '\n' : '')
    return block
  }
  /** @type {Record<string, (piece: Piece) => (string | HTMLElement)[]>} */
  const PIECE_BUILDERS = {
    code: (piece) => [codeBlockElement(piece.lines)],
    bullet: (piece) => [bulletElement(piece.runs, piece.index)],
    sized: (piece) => [sizedLineElement(piece.runs)],
    plain: (piece) => piece.runs.map(runElement)
  }
  /** @param {Run[][]} lines */
  const notePieces = (lines) => pieceKinds(lines).map((piece) => ({ block: piece.block, empty: piece.empty, content: PIECE_BUILDERS[piece.kind](piece) }))
  // A block ends its own line, so a line break goes only between two plain lines, and before a block that follows an empty line.
  /**
   * @param {{ block: boolean }} piece
   * @param {{ block: boolean, empty: boolean }} previous
   */
  const breaksBefore = (piece, previous) => piece.block ? previous.empty : !previous.block
  /** @param {string} text */
  function noteContent (text) {
    const pieces = notePieces(parsedText(text))
    return pieces.flatMap((piece, i) => [...(i && breaksBefore(piece, pieces[i - 1]) ? ['\n'] : []), ...piece.content])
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
