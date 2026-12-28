import { isPlainObject } from '../../lib/basics.js'
import { forgetIndexed, loadIndexed, saveIndexed } from '../../lib/puzzle-index.js'
import { puzzleKey } from '../../lib/store.js'
import { UNKNOWN_COLORS } from './undo-history.js'

/** @typedef {import('./undo-history.js').ColorSpan} ColorSpan */
/** @typedef {{ depth: number, spans: ColorSpan[] }} SavedColors `depth`: the undo stack's length the spans were saved at. */

/** @param {unknown} colors */
const isSpanColors = (colors) => colors === null || colors === UNKNOWN_COLORS || (Array.isArray(colors) && colors.every((key) => typeof key === 'string'))
/** @param {any} data whatever storage holds */
export const readSavedColors = (data) =>
  isPlainObject(data) && Number.isInteger(data.depth) && Array.isArray(data.spans) && data.spans.every((/** @type {any} */ span) => isPlainObject(span) && Number.isInteger(span.from) && isSpanColors(span.colors))
    ? { depth: data.depth, spans: data.spans }
    : undefined

// Which group colors are on each puzzle's undo stack, saved while coloring is off there, since its saved progress holds colors the board does not show. Kept for the newest 50 puzzles (`lib/puzzle-index.js`).
const COLORS_KIND = { prefix: 'ColorByDigit_hidden_', indexKey: 'ColorByDigit_hiddenIndex', read: readSavedColors }

/**
 * @param {Store} store
 * @param {import('./types.js').App} app
 */
export function savedColors (store, app) {
  const currentKey = () => puzzleKey(app.puzzle.puzzleId, window.location.href)
  /** @type {string | null} */
  let opened = null
  // SudokuPad can save as the next puzzle comes in, when the colors known are still the last one's.
  const isOpen = () => opened !== null && opened === currentKey()
  return {
    open () { opened = currentKey() },
    /** @returns {SavedColors | undefined} */
    read: () => loadIndexed(store, COLORS_KIND, currentKey()),
    /** @param {SavedColors} colors */
    write (colors) { if (isOpen()) saveIndexed(store, COLORS_KIND, currentKey(), colors) },
    forget () { if (isOpen()) forgetIndexed(store, COLORS_KIND, currentKey()) }
  }
}
