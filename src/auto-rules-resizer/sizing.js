import { isPlainObject } from '../../lib/basics.js'
import { isKeptSlot } from '../../lib/store.js'
import { loadIndexed, saveIndexed, forgetIndexed } from '../../lib/puzzle-index.js'
import { noRulesDrag } from './fit-math.js'

/** @typedef {import('./fit-math.js').Size} Size */
/** @typedef {import('./fit-math.js').Drag} Drag */
/** @typedef {import('./fit-math.js').Base} Base */
/** @typedef {import('./fit-math.js').Sizing} Sizing */
/** @typedef {import('./fit-math.js').GetStyle} GetStyle */

const SIZING_KEY_PREFIX = 'AutoRulesResizer_sizing_'
/** @returns {Sizing} */
const noSizing = () => ({ fontOffsetPx: 0, box: noRulesDrag() })
/** @param {Drag} box */
const isDragged = ({ w, h, x, y }) => [w, h, x, y].some((n) => n !== 0)
/** @param {Sizing} sizing */
const isDefaultSizing = ({ fontOffsetPx, box }) => fontOffsetPx === 0 && !isDragged(box)

/**
 * @param {any} data
 * @param {readonly string[]} keys
 */
const numbersOf = (data, keys) => {
  if (!isPlainObject(data) || !keys.every((k) => Number.isFinite(data[k]))) return undefined
  return Object.fromEntries(keys.map((k) => [k, data[k]]))
}
const SIZE = ['width', 'height']
const BOX = ['left', 'top', ...SIZE]
const DRAG = /** @type {const} */ (['w', 'h', 'x', 'y'])
// A drag saved before its base was, or with one that cannot be read, is put on a new automatic fit.
/**
 * @param {any} data
 * @returns {Base | undefined}
 */
function savedBase (data) {
  const spot = numbersOf(data, [...BOX, 'boardRight'])
  if (!spot || !isPlainObject(data.limits)) return undefined
  const [own, column, windowSize] = [numbersOf(data.own, SIZE), numbersOf(data.column, BOX), numbersOf(data.window, SIZE)]
  if (!own || !column || !windowSize || !(own.width > 0)) return undefined
  const { maxWidth, maxHeight } = data.limits
  if (![maxWidth, maxHeight].every((limit) => limit === null || Number.isFinite(limit))) return undefined
  return /** @type {Base} */ ({ ...spot, own, column, window: windowSize, limits: { maxWidth, maxHeight } })
}

// Saved as `{ nudgePx, box }`: `nudgePx` is the font offset's name from when the key was first written, kept so saved sizings still read.
// The offset is any finite number, since one stopped at the floor or cap is a fraction of a px.
/**
 * @param {any} data whatever storage holds
 * @returns {Sizing | undefined}
 */
function savedPuzzleSizing (data) {
  if (!isPlainObject(data) || !Number.isFinite(data.nudgePx)) return undefined
  const drag = /** @type {Drag | undefined} */ (numbersOf(data.box, DRAG))
  if (!drag) return undefined
  const base = savedBase(data.box.base)
  return { fontOffsetPx: data.nudgePx, box: base ? { ...drag, base } : drag }
}

const SIZING_INDEX_KEY = 'AutoRulesResizer_index'
const SIZING_KIND = { prefix: SIZING_KEY_PREFIX, indexKey: SIZING_INDEX_KEY, read: savedPuzzleSizing }

/**
 * @param {Store} store
 * @param {string} puzzle
 */
const loadSizing = (store, puzzle) => loadIndexed(store, SIZING_KIND, puzzle) ?? noSizing()

/**
 * @param {Store} store
 * @param {string} puzzle
 */
function openSizing (store, puzzle) {
  const sizing = loadSizing(store, puzzle)
  if (!isDefaultSizing(sizing)) writeSizing(store, puzzle, sizing)
  return sizing
}

// The first run with an index lists every sizing saved before it, in the order of `storageKeys` (the page's localStorage keys, whatever profile prefix SudokuPad puts on them), since nothing says which is oldest. Nothing is removed; the next save trims the list to the newest 50.
/**
 * @param {Store} store
 * @param {string[]} storageKeys
 */
function adoptSizings (store, storageKeys) {
  if (store.getData(SIZING_INDEX_KEY) !== null) return
  const puzzles = storageKeys
    .filter((key) => !isKeptSlot(key))
    .map((key) => (key.includes(SIZING_KEY_PREFIX) ? key.slice(key.indexOf(SIZING_KEY_PREFIX) + SIZING_KEY_PREFIX.length) : ''))
    .filter((puzzle) => puzzle !== '' && store.getData(SIZING_KEY_PREFIX + puzzle) !== null)
  if (puzzles.length > 0) store.setData(SIZING_INDEX_KEY, [...new Set(puzzles)])
}

/**
 * @param {Store} store
 * @param {string} puzzle
 * @param {Sizing} sizing
 */
function writeSizing (store, puzzle, sizing) {
  saveIndexed(store, SIZING_KIND, puzzle, { nudgePx: sizing.fontOffsetPx, box: sizing.box })
}

/**
 * @param {Store} store
 * @param {string} puzzle
 * @param {Sizing} sizing
 */
const saveSizing = (store, puzzle, sizing) => (isDefaultSizing(sizing) ? forgetIndexed(store, SIZING_KIND, puzzle) : writeSizing(store, puzzle, sizing))

// The text size and the drag are saved apart: a tab saves only the part it changed, over the sizing as saved now, so the part another tab saved since is kept.
/**
 * @param {Store} store
 * @param {string} puzzle
 * @param {keyof Sizing} part
 * @param {Sizing} wanted
 */
const savePart = (store, puzzle, part, wanted) => saveSizing(store, puzzle, { ...loadSizing(store, puzzle), [part]: wanted[part] })

// Saves the base a new fit gave a dragged pane, so a reload puts it back there. A drag another tab saved since keeps its own.
/**
 * @param {Store} store
 * @param {{ puzzle: string, wanted: Sizing, applied: Sizing }} now
 */
function saveBase (store, now) {
  const { base } = now.applied.box
  if (!base || base === now.wanted.box.base || !isDragged(now.wanted.box)) return
  const stored = loadSizing(store, now.puzzle)
  if (!DRAG.every((k) => stored.box[k] === now.wanted.box[k])) return
  now.wanted = { ...now.wanted, box: { ...now.wanted.box, base } }
  saveSizing(store, now.puzzle, { ...stored, box: now.wanted.box })
}

// `part` is saved as the fit applied it, so a press the floor or cap cancelled, or a drag past the board, is not kept; a fit that bailed
// (null) leaves the saved sizing as it was. `save` false fits without writing, for a change saved later.
/**
 * @param {Store} store
 * @param {{ puzzle: string, wanted: Sizing, applied: Sizing }} now
 * @template {keyof Sizing} P
 * @param {P} part
 * @param {(applied: Sizing[P]) => unknown} change
 * @param {() => Sizing | null} fit
 * @param {boolean} [save]
 */
function stepSizing (store, now, part, change, fit, save = true) {
  const before = now.wanted
  now.wanted = { ...before, [part]: change(now.applied[part]) }
  const applied = fit()
  if (!applied) {
    now.wanted = before
    return
  }
  now.wanted = { ...now.wanted, [part]: applied[part] }
  if (save) savePart(store, now.puzzle, part, now.wanted)
}

export { isDragged, SIZING_KEY_PREFIX, SIZING_INDEX_KEY, noSizing, loadSizing, openSizing, adoptSizings, saveSizing, savePart, saveBase, stepSizing }
