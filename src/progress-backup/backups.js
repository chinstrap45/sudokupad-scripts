// The backup copies in Tampermonkey's storage, one value a saved key, and the writes back into localStorage.
import { isPlainObject } from '../../lib/plain.js'
import { loadEnveloped, saveEnveloped } from '../../lib/store.js'
import { isCopied, nextCopy } from './copies.js'
/** @import { Copy } from './copies.js' */

const gmStore = {
  getData: (key) => GM_getValue(key, null),
  setData: (key, value) => GM_setValue(key, value)
}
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

export const savedText = (key) => window.localStorage.getItem(key)

// A function that copies every saved value that has changed since its last run, leaving out the keys in `held`.
/** @param {Set<string>} held */
export function copier (held) {
  // The text each key had when last looked at: a run every minute then reads and parses only what has changed.
  const seen = new Map()
  return () => {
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

// Writes each value, newest first, and stops at the first the browser refuses. Returns how many were written.
/** @param {[string, string][]} writes */
export function writeSaved (writes) {
  let written = 0
  try {
    for (const [key, text] of writes) {
      window.localStorage.setItem(key, text)
      written++
    }
  } catch (error) {
    if (error.name !== 'QuotaExceededError') throw error
    console.warn('progress-backup: the browser has no room left:', error)
  }
  return written
}

// SudokuPad's `beforeunload` saves the page's own progress, and removes the key of a board with nothing on it, so the values are written
// again at `pagehide`, which comes after it.
/** @param {[string, string][]} writes */
export function restoreAndReload (writes) {
  writeSaved(writes)
  window.addEventListener('pagehide', () => writeSaved(writes))
  window.location.reload()
}
