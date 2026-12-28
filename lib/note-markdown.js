/** @import { Run, Piece } from '../src/text-anywhere/types.js' */

// A character's width as a share of the text size: the widest digit of a sans-serif font, so a hit test errs wide.
export const CHAR_WIDTH = 0.6

/** @type {('bold' | 'italic' | 'strike' | 'underline' | 'code')[]} */
export const FLAGS = ['bold', 'italic', 'strike', 'underline', 'code']
// Markers in the order they are tried, each with the flag it sets. `**` comes before `*` and `__` before `_`, so a double marker is never read as two single ones.
const MARKERS = [['**', 'bold'], ['__', 'underline'], ['~~', 'strike'], ['*', 'italic'], ['_', 'italic']]
// An underscore is not a word character here, so `___a___` opens `_` after the `__`.
/** @param {string | undefined} char */
const isWordChar = (char) => char !== undefined && /[^\W_]/.test(char)
/** @param {string | undefined} char */
const isSpace = (char) => char === undefined || /\s/.test(char)

// A pair of backticks with nothing between is no span; `open` is the last backtick left without a partner.
/** @param {string} line */
function codeSpans (line) {
  /** @type {[number, number][]} */
  const spans = []
  let at = line.indexOf('`')
  while (at !== -1) {
    const end = line.indexOf('`', at + 1)
    if (end === -1) return { spans, open: at }
    if (end > at + 1) {
      spans.push([at, end + 1])
      at = line.indexOf('`', end + 1)
    } else at = end
  }
  return { spans, open: -1 }
}

// One line of a note as runs of text, each `{ text }` with its FLAGS set where they apply. Inside inline code nothing else is read.
// A marker opens only before a non-space and closes only after one, `_` only at a word's edge and never as half of a `__` that did not open, and a marker with no partner shows as typed.
/**
 * @param {string} line
 * @returns {Run[]}
 */
function parseLine (line) {
  /** @type {Map<string, { runs: Run[], end: number, closed: boolean }>} */
  const memo = new Map()
  const codeEnds = new Map(codeSpans(line).spans)
  /**
   * @param {Run[]} runs
   * @param {Run} run
   */
  const add = (runs, run) => {
    const last = runs[runs.length - 1]
    if (last && FLAGS.every((flag) => Boolean(last[flag]) === Boolean(run[flag]))) last.text += run.text
    else runs.push({ ...run })
  }
  // The runs from `at` up to the marker that closes `stop`, or to the end when `stop` is empty; `closed` says whether it was found.
  /**
   * @param {number} at
   * @param {string} stop
   * @returns {{ runs: Run[], end: number, closed: boolean }}
   */
  function read (at, stop) {
    const key = `${stop}@${at}`
    const known = memo.get(key)
    if (known) return known
    /** @type {Run[]} */
    const runs = []
    let i = at
    /** @type {{ runs: Run[], end: number, closed: boolean } | null} */
    let result = null
    while (i < line.length && !result) {
      const codeEnd = codeEnds.get(i)
      const opener = !codeEnd && MARKERS.find(([mark]) => line.startsWith(mark, i) && !isSpace(line[i + mark.length]) && !(mark === '_' && (isWordChar(line[i - 1]) || line[i + 1] === '_')))
      const inner = opener && read(i + opener[0].length, opener[0])
      if (codeEnd) {
        add(runs, { text: line.slice(i + 1, codeEnd - 1), code: true })
        i = codeEnd
      } else if (inner && inner.closed) {
        for (const run of inner.runs) add(runs, { ...run, [opener[1]]: true })
        i = inner.end
      } else if (stop && line.startsWith(stop, i) && i > at && !isSpace(line[i - 1]) && !(stop === '_' && isWordChar(line[i + 1]))) {
        result = { runs, end: i + stop.length, closed: true }
      } else {
        const mark = opener ? opener[0] : line[i]
        add(runs, { text: mark })
        i += mark.length
      }
    }
    result ??= { runs, end: i, closed: false }
    memo.set(key, result)
    return result
  }
  return read(0, '').runs
}

const INDENT_SPACES = 2
const INDENT = `((?:${' '.repeat(INDENT_SPACES)})*)`
const BULLET_MARK = new RegExp(`^${INDENT}[-*] `)
const NUMBER_MARK = new RegExp(`^${INDENT}(\\d+\\.) `)
// The end of the line ends the match too, so an empty item still matches once `closedText` has dropped its trailing space.
const CHECK_MARK = new RegExp(`^${INDENT}([-*] )?\\[([ xX]?)\\](?: |$)`)
const HEADER_MARK = /^(#{1,3}) /
const SUBTEXT_MARK = '-# '
/** @param {string} state */
const isTicked = (state) => /x/i.test(state)
/**
 * @param {string | undefined} indent
 * @param {Run} mark
 * @returns {Run}
 */
const listMark = (indent, mark) => ({ ...mark, bullet: true, ...(indent && { level: indent.length / INDENT_SPACES }) })
// A list line's first run is its marker, `{ text: '•', bullet: true }`, with `level` when nested. A numbered item's marker is its number as typed, with `numbered: true`.
// A checklist line takes the bullet's place with `{ text: '☐' | '☑', bullet: true, checked }`. A header line's first run is `{ text: '', header: 1 | 2 | 3 }`, a subtext line's `{ text: '', subtext: true }`.
/**
 * @param {string} line
 * @returns {Run[]}
 */
function parseBlock (line) {
  const check = CHECK_MARK.exec(line)
  if (check) {
    const checked = isTicked(check[3])
    return [listMark(check[1], { text: checked ? '☑' : '☐', checked }), ...parseLine(line.slice(check[0].length))]
  }
  const bullet = BULLET_MARK.exec(line)
  if (bullet) return [listMark(bullet[1], { text: '•' }), ...parseLine(line.slice(bullet[0].length))]
  const number = NUMBER_MARK.exec(line)
  if (number) return [listMark(number[1], { text: number[2], numbered: true }), ...parseLine(line.slice(number[0].length))]
  const header = HEADER_MARK.exec(line)
  if (header) return [{ text: '', header: header[1].length }, ...parseLine(line.slice(header[0].length))]
  return line.startsWith(SUBTEXT_MARK) ? [{ text: '', subtext: true }, ...parseLine(line.slice(SUBTEXT_MARK.length))] : parseLine(line)
}

const FENCE_OPEN = /^```[^\s`]*[ \t]*$/
const FENCE_CLOSE = /^```[ \t]*$/
/** @param {string[]} lines */
function lineKinds (lines) {
  let fenced = false
  return lines.map((line) => {
    if ((fenced ? FENCE_CLOSE : FENCE_OPEN).test(line)) {
      fenced = !fenced
      return 'fence'
    }
    return fenced ? 'code' : 'text'
  })
}

// Whether the character at index `at` of `text` is code: in a block or in inline code. While `typing`, text after a backtick with no partner yet counts too, since the typist is mid-span.
/**
 * @param {string} text
 * @param {number} at
 * @param {boolean} typing
 */
function inCode (text, at, typing) {
  const lineStart = at === 0 ? 0 : text.lastIndexOf('\n', at - 1) + 1
  const lines = text.slice(0, at).split('\n')
  if (lineKinds(lines).pop() === 'code') return true
  const lineEnd = text.indexOf('\n', lineStart)
  const { spans, open } = codeSpans(text.slice(lineStart, lineEnd === -1 ? text.length : lineEnd))
  const index = at - lineStart
  return (typing && open !== -1 && index > open) || spans.some(([start, end]) => index > start && index < end)
}

/**
 * @param {string} text
 * @param {number} index
 */
export function toggledCheck (text, index) {
  return text.split('\n').map((line, i) => i === index ? line.replace(CHECK_MARK, (mark, indent, dash = '', state) => `${indent}${dash}[${isTicked(state) ? ' ' : 'x'}]${mark.endsWith(' ') ? ' ' : ''}`) : line).join('\n')
}

// Symbols typed as ASCII. `sum` is a word of its own, so "summary" stays.
/** @type {Record<string, string>} */
const SYMBOLS = { '->': '→', '<-': '←', '!=': '≠', '<=': '≤', '>=': '≥', sum: 'Σ' }
const SYMBOL_PATTERN = /->|<-|!=|<=|>=|\bsum\b/g
// A note that ends in the word `sum` has no character typed after it to complete it, so closing the note does.
/** @param {string} text */
export const closedSymbols = (text) => inCode(text, text.length - 1, false) ? text : text.replace(/\bsum$/, SYMBOLS.sum)

/** @param {string} typed */
export const closedText = (typed) => typed.replace(/\r\n?/g, '\n').replace(/[ \t]+$/gm, '').replace(/^\n+|\n+$/g, '')

// The symbol the character just typed before `caret` completed, or null. A pair is complete at the caret; `sum` only once a character that is not part of a word follows it.
/**
 * @param {string} text
 * @param {number} caret
 */
export function symbolJustTyped (text, caret) {
  for (const found of text.slice(0, caret).matchAll(SYMBOL_PATTERN)) {
    const end = found.index + found[0].length
    if (inCode(text, end - 1, true)) continue
    if (end === caret && found[0] !== 'sum') return { start: found.index, end, symbol: SYMBOLS[found[0]] }
    if (end === caret - 1 && found[0] === 'sum') return { start: found.index, end, symbol: SYMBOLS.sum }
  }
  return null
}

/** @param {Run[]} runs */
const isBullet = (runs) => Boolean(runs[0]?.bullet)
const BULLET_INDENT_EM = 1.2
const NUMBER_DIGIT_EM = 0.5
const HEADER_SCALES = [1.5, 1.25, 1.1]
const SUBTEXT_SCALE = 0.8
export const SUBTEXT_OPACITY = 0.6
/** @param {Run} mark */
export const levelIndentEm = (mark) => (mark.level ?? 0) * BULLET_INDENT_EM
/** @param {Run} mark */
export const markerIndentEm = (mark) => BULLET_INDENT_EM + (mark.numbered ? Math.max(0, mark.text.length - 2) * NUMBER_DIGIT_EM : 0)
/** @param {Run[]} runs */
const isSizedLine = (runs) => Boolean(runs[0]?.header || runs[0]?.subtext)
/** @param {Run[]} runs */
export const lineScale = (runs) => runs[0]?.header ? HEADER_SCALES[runs[0].header - 1] : runs[0]?.subtext ? SUBTEXT_SCALE : 1

/**
 * @param {string} text
 * @returns {Run[][]}
 */
export function parseMarkdown (text) {
  const lines = text.split('\n')
  const kinds = lineKinds(lines)
  return lines.map((line, i) => kinds[i] === 'fence' ? [{ text: '', fence: true }] : kinds[i] === 'code' ? [{ text: line }] : parseBlock(line))
}

// Each text parsed once: a redraw, a move or a recolor reads a note's runs again without parsing it again.
/** @type {Map<string, Run[][]>} */
export const parsedTexts = new Map()
/** @param {string} text */
export function parsedText (text) {
  if (!parsedTexts.has(text)) parsedTexts.set(text, parseMarkdown(text))
  return /** @type {Run[][]} */ (parsedTexts.get(text))
}

/** @param {Run[]} runs */
const shownLength = (runs) => runs.reduce((sum, run) => sum + run.text.length, 0)

/** @param {Run[]} runs */
export function lineChars (runs) {
  const markerChars = isBullet(runs) ? (levelIndentEm(runs[0]) + markerIndentEm(runs[0])) / CHAR_WIDTH - runs[0].text.length : 0
  return (shownLength(runs) + markerChars) * lineScale(runs)
}

/** @param {Run[]} runs */
const isFence = (runs) => Boolean(runs[0]?.fence)

/**
 * @param {Run[][]} lines
 * @returns {Piece[]}
 */
export function pieceKinds (lines) {
  const pieces = []
  for (let i = 0; i < lines.length; i++) {
    const runs = lines[i]
    if (isFence(runs)) {
      const body = []
      for (i++; i < lines.length && !isFence(lines[i]); i++) body.push(lines[i][0].text)
      if (body.length) pieces.push({ kind: 'code', block: true, empty: false, lines: body })
    } else if (isBullet(runs)) pieces.push({ kind: 'bullet', block: true, empty: false, runs, index: i })
    else if (isSizedLine(runs)) pieces.push({ kind: 'sized', block: true, empty: false, runs })
    else pieces.push({ kind: 'plain', block: false, empty: runs.length === 0, runs })
  }
  return pieces
}

// The offset in `raw` of the character that `shown` has at `index`: the shown text is the raw text with its markers left out and a bullet put in, so
// each shown character is matched to the next like one in the raw text, and a shown character with no like one after the last match has none. An index past the end is the end.
/**
 * @param {string} raw
 * @param {string} shown
 * @param {number} index
 */
export function rawOffset (raw, shown, index) {
  let cursor = 0
  for (let i = 0; i < Math.min(index, shown.length); i++) {
    const found = raw.indexOf(shown[i], cursor)
    if (found !== -1) cursor = found + 1
  }
  if (index >= shown.length) return raw.length
  const next = raw.indexOf(shown[index], cursor)
  return next === -1 ? cursor : next
}
