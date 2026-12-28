// How a Text Anywhere note is drawn, apart from the page it is drawn on: what Text Anywhere puts on the board and what Puzzle History's restore dialog draws in its pictures
// both come from here, so a note looks the same in both.
import { parseColor, savedHex, toHex } from './color-math.js'
import { isPlainObject, rem } from './basics.js'
import { DARK_PAGE_COLOR_VAR } from './page-style-watch.js'
import { PEN_COLOR_NUMBERS } from './pen-presets.js'
import { CHAR_WIDTH, FLAGS, SUBTEXT_OPACITY, levelIndentEm, lineChars, lineScale, markerIndentEm, parsedText, pieceKinds } from './note-markdown.js'
/** @import { TextNote, Run, Piece } from '../src/text-anywhere/types.js' */

export const CLASS_PREFIX = 'text-anywhere-'
export const TEXT_CLASS = `${CLASS_PREFIX}text`
export const TEXT_BACKGROUND_CLASS = `${CLASS_PREFIX}text-bg`
export const CHECK_CLASS = `${CLASS_PREFIX}check`
export const CHECK_DONE_CLASS = `${CLASS_PREFIX}check-done`
export const CODE_CLASS = `${CLASS_PREFIX}code`
export const STRIKE_CLASS = `${CLASS_PREFIX}strike`
export const STRIKE_PIECE_CLASS = `${CLASS_PREFIX}strike-piece`
export const CODE_BLOCK_CLASS = `${CLASS_PREFIX}code-block`
export const SCROLLS_CLASS = `${CLASS_PREFIX}scrolls`
export const DONE_OPACITY = 0.6

// A line's height as a share of the text size, in the font's own spacing, so a note's box is as tall as the note drawn.
export const LINE_HEIGHT = 1.15
export const BOX_WIDTH_EM = 16
export const BOX_LINES = 8
export const BACKGROUND_PAD_X = 0.35
export const BACKGROUND_PAD_Y = 0.15
export const BACKGROUND_RADIUS = 0.3
export const BOX_SHAPE_CSS = `padding: ${BACKGROUND_PAD_Y}em ${BACKGROUND_PAD_X}em; border-radius: ${BACKGROUND_RADIUS}em;`
// An outline is the halo round a note's letters: how far it reaches past them, as a share of the text size. The settings dialog sets one for every note; a
// note's own saved `outline` field is never read.
/** @type {Record<string, number>} */
export const OUTLINE_EM = { none: 0, thin: 0.07, medium: 0.14 }
export const OUTLINES = Object.keys(OUTLINE_EM)
export const DEFAULT_OUTLINE = 'medium'
/** @type {Record<string, string>} */
export const OUTLINE_LABELS = { none: 'None', thin: 'Thin', medium: 'Thick' }
/** @param {any} saved */
export const readOutline = (saved) => OUTLINES.includes(saved) ? saved : DEFAULT_OUTLINE

export const DEFAULT_OPACITY = 100
// A note saves its color as a number, 1 to 9, the number of one of the nine colors, so a recolor recolors it.
export const NOTE_COLOR_COUNT = PEN_COLOR_NUMBERS.length
/** @param {number} n */
export const colorVar = (n) => `--text-anywhere-color-${n}`
// One screen pixel in the units of a note's group, so a note's frame is as thin on the board as off it.
export const PIXEL_VAR = '--text-anywhere-px'
// A note's own opacity, as a number, for the hover look: it draws on the note and the note's opacity multiplies into it.
export const NOTE_OPACITY_VAR = '--text-anywhere-note-opacity'
export const NOTE_COLOR_VAR = '--text-anywhere-note-color'
// The note's saved color, unshaded where the text's is a shade of it; a box is filled from it.
export const NOTE_OWN_COLOR_VAR = '--text-anywhere-own-color'
// The page background, as SudokuPad's buttons use it behind their icons. Dark Page leaves it on the board's box and paints the page around it its own color, which it puts in
// DARK_PAGE_COLOR_VAR (lib/page-style-watch.js, which Dark Page sets it by too): a note off the board takes that.
export const BODY_BG_VAR = '--body-bg'
export const PAGE_BACKGROUND = `var(${BODY_BG_VAR}, #fff)`
export const MARGIN_COLOR = `var(${DARK_PAGE_COLOR_VAR}, ${PAGE_BACKGROUND})`

export const TEXT_KIND = 'text'
// Kinds an earlier version saved; they are kept with the entries no note check passes, stay in storage and are never drawn.
export const OLD_KINDS = ['stroke', 'shape']

/** @param {number} value */
export const roundToTenth = (value) => Math.round(value * 10) / 10
/** @param {any} value */
export const isNumber = (value) => typeof value === 'number' && Number.isFinite(value)

// A keypad button's data-value is text, and Framework.getData parses a saved number back as a number.
/** @param {any} value */
export function savedColorNumber (value) {
  const n = typeof value === 'string' && /^[0-9]$/.test(value) ? Number(value) : value
  return Number.isInteger(n) && n >= 1 && n <= NOTE_COLOR_COUNT ? n : undefined
}

// A saved note is checked against the stored format only, not the panel's slider ranges, so a later change to a slider cannot make a note saved before it unreadable.
/** @param {any} value saved data, checked here */
const isStoredOpacity = (value) => value === undefined || (isNumber(value) && value > 0 && value <= 100)
/** @param {any} value saved data, checked here */
const isStoredSize = (value) => Number.isInteger(value) && value > 0
/** @param {any} p saved data, checked here */
const isPoint = (p) => Array.isArray(p) && p.length === 2 && p.every(isNumber)
/** @param {any} box saved data, checked here */
const isBox = (box) => isPoint(box) && box.every((/** @type {number} */ side) => side > 0)
/**
 * @param {unknown} note
 * @returns {note is TextNote}
 */
const isTextNote = (note) => isPlainObject(note) && note.kind === TEXT_KIND && savedColorNumber(note.color) !== undefined && isStoredOpacity(note.opacity) &&
  (note.bg === undefined || note.bg === true) && (note.box === undefined || isBox(note.box)) && isStoredSize(note.size) && typeof note.text === 'string' && note.text.length > 0 &&
  (isPoint(note.at) ? note.fixed === undefined : note.at === undefined && isPoint(note.fixed))

// Saved data that is not a list throws rather than read as none. An entry that is not a note, an earlier version's stroke or shape included,
// is kept, never drawn, and saved back as it is.
/** @param {any} saved */
export function readNotes (saved) {
  if (saved === null || saved === undefined) return { notes: [], kept: [] }
  if (!Array.isArray(saved)) throw new Error(`the saved notes are not a list: ${JSON.stringify(saved).slice(0, 200)}`)
  /** @type {{ notes: TextNote[], kept: unknown[] }} */
  const read = { notes: [], kept: [] }
  for (const entry of saved) (isTextNote(entry) ? read.notes : read.kept).push(entry)
  return read
}

// The size a note was last drawn at, in board units, kept on the note under a symbol, which a spread copies and JSON leaves out, so no save stores it.
export const DRAWN_SIZE = Symbol('drawn size')

/** @param {TextNote} note */
function noteSize (note) {
  if (note.box) return note.box
  if (note[DRAWN_SIZE]) return note[DRAWN_SIZE]
  const lines = parsedText(note.text)
  const widths = lines.map((runs) => Math.max(1, lineChars(runs)) * CHAR_WIDTH)
  const rows = widths.reduce((sum, width, i) => sum + Math.ceil(width / BOX_WIDTH_EM) * lineScale(lines[i]), 0)
  return [Math.min(BOX_WIDTH_EM, Math.max(...widths)) * note.size, Math.min(BOX_LINES, rows) * LINE_HEIGHT * note.size]
}

/** @param {TextNote} note */
export function textRect (note) {
  const [width, height] = noteSize(note)
  const [x, y] = note.at
  return { left: x, right: x + width, top: y, bottom: y + height }
}

/** @param {TextNote} note */
const backgroundPadding = (note) => [BACKGROUND_PAD_X, BACKGROUND_PAD_Y].map((share) => share * note.size)

/**
 * @param {TextNote} note
 * @param {string} outline
 */
export function notePadding (note, outline) {
  return note.bg ? backgroundPadding(note) : Array(2).fill(OUTLINE_EM[outline] * note.size)
}

/**
 * @param {TextNote} note
 * @param {string} outline
 */
export function noteBox (note, outline) {
  const box = textRect(note)
  const [padX, padY] = notePadding(note, outline)
  return { left: box.left - padX, right: box.right + padX, top: box.top - padY, bottom: box.bottom + padY }
}

// text-shadow joins with round corners, which -webkit-text-stroke does not: its miters grow spikes on A, V, W, M and 4. The ring of shadows is in em, so it follows the font size.
const HALO_SHADOWS = 16
/**
 * @param {string} outline
 * @param {string} color
 */
export function haloShadow (outline, color) {
  const reach = OUTLINE_EM[outline]
  if (reach === 0) return 'none'
  /** @param {number} value */
  const em = (value) => Math.round(value * 1000) / 1000
  return Array.from({ length: HALO_SHADOWS }, (_, k) => {
    const angle = 2 * Math.PI * k / HALO_SHADOWS
    return `${em(reach * Math.cos(angle))}em ${em(reach * Math.sin(angle))}em 0 ${color}`
  }).join(', ')
}

/** @param {{ ink: string, light: string }} colors */
function tintGround ({ ink, light }) {
  const [own, ground] = [ink, light].map(parseColor)
  if (!own || !ground) return null
  return toHex(own.map((channel, i) => channel * BOX_TINT_PERCENT / 100 + ground[i] * (1 - BOX_TINT_PERCENT / 100)))
}

export const BOX_WHITE = '#ffffff'
export const DEFAULT_BOX_COLOR = 'page'
export const BOX_YELLOW = '#fff4b0'
const BOX_TINT_PERCENT = 15
// A box preset is one row of all three facts, so a preset missing one fails the type check: its `label`, its `fill` (the note's color and the backdrop behind it, as `boxFill`) and the
// `ground` its text must read on (shadedAgainst; null where the note keeps its own color).
// `backdrop` is the color behind the note (noteBackdrop). Tint ignores it: 15% of a color on Dark Page's black would be near black.
/** @type {Record<string, { label: string, fill: (noteColor: string, backdrop: string) => string, ground: (colors: { ink: string, page: string, light: string }) => string | null }>} */
export const BOXES = {
  page: { label: 'Page', fill: (_noteColor, backdrop) => backdrop, ground: ({ page }) => page },
  white: { label: 'White', fill: () => BOX_WHITE, ground: () => null },
  yellow: { label: 'Yellow', fill: () => BOX_YELLOW, ground: () => null },
  tint: { label: 'Tint', fill: (noteColor) => `color-mix(in srgb, ${noteColor} ${BOX_TINT_PERCENT}%, ${PAGE_BACKGROUND})`, ground: tintGround }
}
/** @type {Record<string, string>} */
export const BOX_PRESETS = Object.fromEntries(Object.entries(BOXES).map(([name, { label }]) => [name, label]))
/** @param {any} saved */
export const readBoxColor = (saved) => Object.hasOwn(BOX_PRESETS, saved) ? saved : savedHex(saved) ?? DEFAULT_BOX_COLOR
/**
 * @param {string} setting
 * @param {string} noteColor
 * @param {string} [backdrop]
 */
export const boxFill = (setting, noteColor, backdrop = PAGE_BACKGROUND) => Object.hasOwn(BOXES, setting) ? BOXES[setting].fill(noteColor, backdrop) : setting

/** @param {any} saved */
export const readFlag = (saved) => saved === true
export const readFrame = readFlag
export const FRAME_COLOR = '#c4c4c4'
/** @param {boolean} on */
export const frameShadow = (on) => on ? `0 0 0 var(${PIXEL_VAR}, 1px) ${FRAME_COLOR}` : 'none'

const FONT_PROPORTIONAL = 'proportional'
const FONT_FIXED = 'fixed'
export const FONTS = { [FONT_PROPORTIONAL]: 'Proportional', [FONT_FIXED]: 'Fixed width' }
export const DEFAULT_FONT = FONT_PROPORTIONAL
export const FIXED_FONT_STACK = "ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace"
/** @param {any} saved */
export const readFont = (saved) => Object.hasOwn(FONTS, saved) ? saved : DEFAULT_FONT
/**
 * @param {string} font
 * @param {string} boardFont
 */
export const noteFontFamily = (font, boardFont) => font === FONT_FIXED ? FIXED_FONT_STACK : boardFont

/** @param {TextNote} note */
export const noteOpacityPercent = (note) => note.opacity ?? DEFAULT_OPACITY
/** @param {TextNote} note */
export const noteOpacity = (note) => noteOpacityPercent(note) / 100
/** @param {number} n */
export const noteColorCss = (n) => `var(${colorVar(n)}, var(--puzzle-pencolor-${n}))`

// `scale` is pixels of the note's box per board unit. A note with no background is padded by its halo's reach, since its box clips what overflows it.
// `ink` is the color the text is drawn in and `own` the note's saved color, which a box is filled from: each a CSS color, the note's own color's variables by default.
/**
 * @param {TextNote} note
 * @param {number[]} point
 * @param {number} scale
 * @param {string} backdrop
 * @param {{ outline: string, boxColor: string, frame: boolean }} look
 * @param {string} [ink]
 * @param {string} [own]
 */
export function noteStyle (note, [x, y], scale, backdrop, look, ink = noteColorCss(note.color), own = noteColorCss(note.color)) {
  /** @param {number} units */
  const px = (units) => `${roundToTenth(units * scale)}px`
  const [width, height] = note.box ? note.box.map(px) : ['', '']
  const limit = note.box ? 'none' : ''
  const pad = notePadding(note, look.outline)
  const [padX, padY] = pad.map(px)
  return {
    left: `${rem(x - pad[0] * scale)}px`,
    top: `${rem(y - pad[1] * scale)}px`,
    caretColor: ink,
    fontSize: px(note.size),
    width,
    height,
    maxWidth: limit,
    maxHeight: limit,
    color: ink,
    opacity: String(noteOpacity(note)),
    [NOTE_OPACITY_VAR]: String(noteOpacity(note)),
    [NOTE_COLOR_VAR]: ink,
    [NOTE_OWN_COLOR_VAR]: own,
    backgroundColor: note.bg ? boxFill(look.boxColor, own, backdrop) : 'transparent',
    boxShadow: note.bg ? frameShadow(look.frame) : 'none',
    textShadow: note.bg ? 'none' : haloShadow(look.outline, backdrop),
    padding: `${padY} ${padX}`,
    borderRadius: note.bg ? px(BACKGROUND_RADIUS * note.size) : '0'
  }
}

/** @param {Run} run */
export const flagStyle = (run) => ({ ...(run.bold && { fontWeight: 'bold' }), ...(run.italic && { fontStyle: 'italic' }), ...(run.underline && { textDecoration: 'underline' }) })

// A custom property needs setProperty: assigning to the style's own fields does not set it.
/**
 * @param {HTMLElement} target
 * @param {Record<string, string>} style
 */
export function applyNoteStyle (target, style) {
  for (const [name, value] of Object.entries(style)) {
    if (name.startsWith('--')) target.style.setProperty(name, value)
    else Object.assign(target.style, { [name]: value })
  }
}

// The rules of what a note holds, shared by every page a note is drawn on.
export const NOTE_TEXT_CSS = [
  // A line as tall as the hit box, so a note's background box is as tall as a digit and covers one under it.
  // SudokuPad sizes every box border-box; a note's sizes are its text's, as its hit box is, with the padding around them.
  `.${TEXT_CLASS} { position: absolute; box-sizing: content-box; line-height: ${LINE_HEIGHT}; white-space: pre-wrap; overflow-wrap: anywhere; width: max-content; max-width: ${BOX_WIDTH_EM}em; max-height: ${roundToTenth(BOX_LINES * LINE_HEIGHT)}em; overflow: hidden; }`,
  `.${CHECK_CLASS} { display: inline-block; box-sizing: border-box; width: 0.8em; height: 0.8em; border: 2px solid currentColor; border-radius: 3px; vertical-align: -0.05em; position: relative; }`,
  `.${CODE_CLASS} { font-family: ${FIXED_FONT_STACK}; font-size: 0.9em; background: color-mix(in srgb, currentColor 15%, transparent); border-radius: 0.25em; padding: 0.05em 0.25em; box-decoration-break: clone; -webkit-box-decoration-break: clone; }`,
  // A struck run is a stacking context of its own, so its lines paint with it: a note drawn later still covers them.
  `.${STRIKE_CLASS} { isolation: isolate; }`,
  `.${STRIKE_PIECE_CLASS} { position: relative; }`,
  `.${STRIKE_PIECE_CLASS}::after { content: ''; position: absolute; left: 0; right: 0; top: 52%; height: 0.07em; background: currentColor; }`,
  `.${CODE_BLOCK_CLASS} { display: block; ${BOX_SHAPE_CSS} }`,
  `.${CHECK_DONE_CLASS}::after { content: ''; position: absolute; left: 0.2em; top: -0.1em; width: 0.25em; height: 0.5em; border: solid currentColor; border-width: 0 2px 2px 0; transform: rotate(45deg); }`
]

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
  const span = document.createElement('span')
  if (run.strike) span.append(...struckPieces(run.text))
  else span.textContent = run.text
  span.className = [run.code && CODE_CLASS, run.strike && STRIKE_CLASS].filter(Boolean).join(' ')
  Object.assign(span.style, flagStyle(run))
  return span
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
/**
 * @param {string} text
 * @returns {(string | HTMLElement)[]} what a note with this text holds, in the page's document
 */
export function noteContent (text) {
  const pieces = notePieces(parsedText(text))
  return pieces.flatMap((piece, i) => [...(i && breaksBefore(piece, pieces[i - 1]) ? ['\n'] : []), ...piece.content])
}
