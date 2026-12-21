// The backup copies in Tampermonkey's storage, one value a saved key, and the writes back into localStorage.
import { isRefusedWrite } from '../../lib/sudokupad.js'
import { isPlainObject } from '../../lib/basics.js'
import { isKeptSlot, loadEnveloped, saveEnveloped, STORE_VERSION } from '../../lib/store.js'
import { createBudget, LIMIT_BYTES, WARN_BYTES } from './budget.js'
import { isCopied, nextCopy } from './copies.js'
import { readDifficulty } from './puzzle-list.js'
/** @import { Copy } from './copies.js' */
/** @import { Difficulty, PuzzleRecord } from './puzzle-list.js' */

export const budget = createBudget({
  get: (key) => GM_getValue(key, null),
  set: (key, value) => GM_setValue(key, value),
  remove: (key) => GM_deleteValue(key),
  keys: () => GM_listValues()
}, LIMIT_BYTES)
// The writes the limit refused, the last one of each key. The next copy run tries them again.
const refused = new Map()
const gmStore = {
  getData: (key) => GM_getValue(key, null),
  setData: (key, value) => {
    if (budget.write(key, value)) refused.delete(key)
    else refused.set(key, value)
  }
}
export const hasRefused = () => refused.size > 0
/** @returns {{ bytes: number, warn: boolean, full: boolean }} how much the script holds, for the list to say */
export function storageState () {
  const bytes = budget.total()
  return { bytes, warn: bytes > WARN_BYTES, full: hasRefused() || bytes >= LIMIT_BYTES }
}

// A puzzle's picture, a value apart from its copies: the raster and a mark of the progress it shows.
const PICTURE_PREFIX = 'picture_'
/** @typedef {{ url: string, of: string }} Picture */
/** @param {string} puzzleId @returns {Picture | undefined} */
export const pictureOf = (puzzleId) => loadEnveloped(gmStore, { key: PICTURE_PREFIX + puzzleId, read: (data) => (isPlainObject(data) && typeof data.url === 'string' && typeof data.of === 'string' ? data : undefined) }).value
// Never one that takes what the script holds past the warning's size; a refused picture is not kept for later.
/** @param {string} puzzleId @param {Picture} picture */
export const savePicture = (puzzleId, picture) => budget.write(PICTURE_PREFIX + puzzleId, { v: STORE_VERSION, data: picture }, WARN_BYTES)
export const picturedIds = () => GM_listValues().filter((key) => key.startsWith(PICTURE_PREFIX) && !isKeptSlot(key)).map((key) => key.slice(PICTURE_PREFIX.length))
/** @param {string} puzzleId */
export const removePicture = (puzzleId) => budget.remove(PICTURE_PREFIX + puzzleId)
const readCopy = (data) => (isPlainObject(data) && typeof data.text === 'string' && Number.isFinite(data.time) ? data : undefined)

/**
 * @param {string} key
 * @returns {Copy | undefined}
 */
export const backupOf = (key) => loadEnveloped(gmStore, { key, read: readCopy }).value

/** @returns {[string, Copy][]} */
export const allCopies = () => GM_listValues().filter(isCopied).flatMap((key) => {
  const copy = backupOf(key)
  return copy ? [/** @type {[string, Copy]} */([key, copy])] : []
})

// A puzzle's record is a value apart from its copies, so `isCopied` passes it by.
const recordKey = (puzzleId) => `record_${puzzleId}`
/**
 * @param {string} puzzleId
 * @returns {PuzzleRecord | undefined}
 */
export const recordOf = (puzzleId) => loadEnveloped(gmStore, { key: recordKey(puzzleId), read: (data) => (isPlainObject(data) ? data : undefined) }).value
/** @param {string} puzzleId @param {PuzzleRecord} seen */
export const saveRecord = (puzzleId, seen) => saveEnveloped(gmStore, recordKey(puzzleId), { ...recordOf(puzzleId), ...seen })

// The Logic Masters difficulty of the puzzle a link's id names. Apart from the copies, as a record is.
const difficultyKey = (id) => `difficulty_${id}`
/** @param {string} id @returns {Difficulty | undefined} */
export const difficultyOf = (id) => loadEnveloped(gmStore, { key: difficultyKey(id), read: readDifficulty }).value
/** @param {string} id @param {Difficulty} difficulty */
export const saveDifficulty = (id, difficulty) => saveEnveloped(gmStore, difficultyKey(id), difficulty)

export const savedText = (key) => window.localStorage.getItem(key)

// A function that copies every saved value that has changed since its last run, leaving out the keys in `held`.
/** @param {Set<string>} held */
export function copier (held) {
  // The text each key had when last looked at: a run every minute then reads and parses only what has changed.
  const seen = new Map()
  return () => {
    for (const [key, value] of refused) gmStore.setData(key, value)
    const storage = window.localStorage
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i)
      if (!isCopied(key) || held.has(key)) continue
      const text = storage.getItem(key)
      if (seen.get(key) === text) continue
      const next = nextCopy(key, text, backupOf(key), Date.now())
      if (next) saveEnveloped(gmStore, key, next)
      seen.set(key, text)
    }
  }
}

// Writes each value in the order given and stops at the first the browser refuses. Returns how many were written.
/** @param {[string, string][]} writes */
export function writeSaved (writes) {
  let written = 0
  try {
    for (const [key, text] of writes) {
      window.localStorage.setItem(key, text)
      written++
    }
  } catch (error) {
    if (!isRefusedWrite(error)) throw error
    console.warn('puzzle-history: the browser has no room left:', error)
  }
  return written
}

// Reloads so the page reads what was just written. SudokuPad's `beforeunload` saves the page's own progress, and removes the key of a board
// with nothing on it, so the values are written again at `pagehide`, which comes after it; until then `held` keeps the copier off them.
/** @param {[string, string][]} writes @param {Set<string>} held */
export function reloadWith (writes, held) {
  writes.forEach(([key]) => held.add(key))
  window.addEventListener('pagehide', () => writeSaved(writes))
  window.location.reload()
}

// The `time` of the copy whose offer was dismissed, so the same copy is not offered at every visit: a restarted puzzle has no saved progress.
const dismissedKey = (key) => `dismissed_copy_${key}`
/** @param {string} key */
export const dismissedTime = (key) => loadEnveloped(gmStore, { key: dismissedKey(key), read: (data) => (Number.isFinite(data) ? data : undefined) }).value ?? 0
/** @param {string} key @param {number} time */
export const rememberDismissed = (key, time) => saveEnveloped(gmStore, dismissedKey(key), time)
