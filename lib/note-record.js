// Text Anywhere's saved record of a puzzle's note changes, under `CHANGES_PREFIX`: a starting set of notes, and the change each undo mark on SudokuPad's undo stack carries.
// A change is a list of splices, `{ at, removed, added }`.
import { PEN_CLAIMS } from './pen-claims.js'

/** One entry of a saved or shown note list: a note, or an entry of an earlier version that is kept and saved back as it is, so its shape is anything. @typedef {any} Entry */

export const UNDO_MARK = { pen: PEN_CLAIMS.textAnywhereUndoMark.values[0], row: PEN_CLAIMS.textAnywhereUndoMark.row, col: PEN_CLAIMS.textAnywhereUndoMark.col }

/**
 * @template T
 * @param {T} item
 * @returns {T}
 */
export const plainItem = (item) => JSON.parse(JSON.stringify(item))
/**
 * @param {unknown} a
 * @param {unknown} b
 */
export const sameItems = (a, b) => JSON.stringify(a) === JSON.stringify(b)

// Where `removed` sits in `items`: at `at` when it is there, else the first place it is found; -1 when it is gone.
/**
 * @param {Entry[]} items
 * @param {UndoChange[number]} splice
 */
const placeOf = (items, { at, removed }) => {
  if (removed.length === 0) return Math.min(at, items.length)
  /** @param {number} i */
  const here = (i) => i + removed.length <= items.length && removed.every((item, k) => sameItems(items[i + k], item))
  if (here(at)) return at
  for (let i = 0; i < items.length; i++) if (here(i)) return i
  return -1
}

// A splice whose items are gone is skipped, and every item it does not touch stays the same object.
/**
 * @param {Entry[]} items
 * @param {UndoChange} change
 */
export function applyChange (items, change) {
  const next = items.slice()
  for (const splice of change) {
    const place = placeOf(next, splice)
    if (place !== -1) next.splice(place, splice.removed.length, ...splice.added.map(plainItem))
  }
  return next
}

// An entry is a mark by its prefix and its place on the stack, never by comparing a whole stack: a reload writes `ds` as `ds:r1c1`.
/**
 * @param {unknown} entry
 * @param {string} pen
 */
export const isUndoMark = (entry, pen) => typeof entry === 'string' && entry.startsWith(`pe:${pen}`)

// The notes as they were at each step of a record: its starting set, then with one more change applied at a time.
/** @param {{ start: Entry[], changes: UndoChange[] }} record */
export function recordStates ({ start, changes }) {
  const states = [start]
  for (const change of changes) states.push(applyChange(states[states.length - 1], change))
  return states
}

/** @param {any} splice saved data, checked here */
const isSplice = (splice) => splice !== null && typeof splice === 'object' && Number.isInteger(splice.at) && splice.at >= 0 && Array.isArray(splice.removed) && Array.isArray(splice.added)

// The saved record of a puzzle's starting set and changes; saved data that is not that throws, so `loadEnveloped` sets it aside.
/**
 * @param {any} saved
 */
export function readChanges (saved) {
  if (saved === null || saved === undefined) return null
  if (typeof saved !== 'object' || !Array.isArray(saved.start) || !Array.isArray(saved.changes) || !saved.changes.every((/** @type {any} */ change) => Array.isArray(change) && change.every(isSplice))) {
    throw new Error(`the saved changes are not a starting set and a list of changes: ${JSON.stringify(saved).slice(0, 200)}`)
  }
  return saved
}
