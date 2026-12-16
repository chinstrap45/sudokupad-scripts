// Which saved keys are copied, when a copy is replaced and what a restore writes. Pure.
import { puzzleKey } from '../../lib/store.js'

const PROGRESS_PREFIX = 'progress_'
// Framework.setData saves under `svencodes_` (docs/adr/0001-live-tests-type-storage-keys.md); these are Text Anywhere's notes, their change records and its index.
const NOTES_PREFIX = 'svencodes_TextAnywhere_notes_'
const CHANGES_PREFIX = 'svencodes_TextAnywhere_changes_'
export const NOTES_INDEX_KEY = 'svencodes_TextAnywhere_index'

/** @typedef {{ text: string, time: number }} Copy a backup copy: the saved value as text, and when SudokuPad saved it (or, for notes, when it was copied) */

/** @param {string} key a localStorage key */
export const isCopied = (key) => key === NOTES_INDEX_KEY ||
  ([PROGRESS_PREFIX, NOTES_PREFIX, CHANGES_PREFIX].some((prefix) => key.startsWith(prefix)) && !/_unreadable\d*$/.test(key))
/** @param {string} key */
export const isProgress = (key) => key.startsWith(PROGRESS_PREFIX)

// The `time` of a saved progress, or null for a text that holds none.
/** @param {string} text */
export function savedTime (text) {
  let saved
  try {
    saved = JSON.parse(text)
  } catch (error) {
    console.warn('progress-backup: a saved progress is not JSON:', error)
    return null
  }
  return Number.isFinite(saved?.time) ? saved.time : null
}

// The puzzle keys of both lists, `newer`'s last, as Text Anywhere's index puts the newest.
function mergedIndex (older, newer) {
  const list = (text) => {
    const keys = JSON.parse(text)
    if (!Array.isArray(keys)) throw new Error('a notes index is not a list')
    return keys
  }
  const last = list(newer)
  return JSON.stringify([...list(older).filter((key) => !last.includes(key)), ...last])
}

// The copy to save for `key`, whose saved value is now `text`, or null to keep `held`. The index is merged, so an index SudokuPad's cleared
// storage starts over never drops a puzzle from the copy.
/**
 * @param {string} key
 * @param {string} text
 * @param {Copy | undefined} held
 * @param {number} now
 * @returns {Copy | null}
 */
export function nextCopy (key, text, held, now) {
  if (isProgress(key)) {
    const time = savedTime(text)
    return time === null || (held && time <= held.time) ? null : { text, time }
  }
  const next = key === NOTES_INDEX_KEY && held ? mergedIndex(held.text, text) : text
  return held?.text === next ? null : { text: next, time: now }
}

// What a restore writes to localStorage, newest first: saved progress that is missing or older than its copy, notes that are missing, and
// the index with the copy's puzzles added. A saved value is never replaced by an older one.
/**
 * @param {[string, Copy][]} copies
 * @param {(key: string) => string | null} read the saved value now
 * @returns {[string, string][]}
 */
export function restoreWrites (copies, read) {
  return [...copies].sort(([, a], [, b]) => b.time - a.time).flatMap(([key, copy]) => {
    const current = read(key)
    /** @type {[string, string][]} */
    const write = [[key, copy.text]]
    if (current === null) return write
    if (isProgress(key)) {
      const time = savedTime(current)
      return time !== null && time < copy.time ? write : []
    }
    if (key !== NOTES_INDEX_KEY) return []
    const merged = mergedIndex(copy.text, current)
    return merged === current ? [] : [[key, merged]]
  })
}

// The copies a restore of one puzzle takes: its progress, its notes and changes, and its place in the notes index.
/**
 * @param {(key: string) => Copy | undefined} lookUp
 * @param {string} puzzleId
 * @param {string} href
 * @returns {[string, Copy][]}
 */
export function puzzleCopies (lookUp, puzzleId, href) {
  const notesKey = puzzleKey(puzzleId, href)
  const held = [PROGRESS_PREFIX + puzzleId, NOTES_PREFIX + notesKey, CHANGES_PREFIX + notesKey]
    .flatMap((key) => { const copy = lookUp(key); return copy ? [/** @type {[string, Copy]} */([key, copy])] : [] })
  const notes = held.find(([key]) => !isProgress(key))
  return notes ? [...held, [NOTES_INDEX_KEY, { text: JSON.stringify([notesKey]), time: notes[1].time }]] : held
}

/** @param {string} puzzleId */
export const progressKey = (puzzleId) => PROGRESS_PREFIX + puzzleId
