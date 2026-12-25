import { INDEX_KEY } from '../../lib/note-keys.js'
import { readIndex } from '../../lib/puzzle-index.js'
import { tableKeys } from '../../lib/settings-table.js'
import { BACKGROUND_KEY, COLORS_KEY, COLOR_KEY, OLD_KEY_PREFIX, notesKey, oldKey } from './keys.js'
import { LOOKS } from './saved-looks.js'

// Copies the saved value unparsed, so the new key's reader judges it. False when the browser refused the write (a full localStorage).
/**
 * @param {Pick<Store, 'getData' | 'setData'>} store
 * @param {string} key
 */
function copyOldKey (store, key) {
  if (store.getData(key) !== null) return true
  const saved = store.getData(oldKey(key))
  if (saved === null) return true
  store.setData(key, saved)
  return store.getData(key) !== null
}

// The index is copied last, after every puzzle's notes: a saved index marks the copy done, so a refused write is retried at the next start and a puzzle
// cleared since stays cleared. An unreadable old index lists no puzzles: their notes stay under the old keys.
/** @param {Store} store */
export function copyOldKeys (store) {
  for (const key of [COLOR_KEY, BACKGROUND_KEY, COLORS_KEY, ...tableKeys(LOOKS)]) copyOldKey(store, key)
  if (store.getData(INDEX_KEY) !== null) return
  /** @type {string[]} */
  let puzzles = []
  try {
    puzzles = readIndex(store.getData(oldKey(INDEX_KEY)))
  } catch (error) {
    console.warn(`text-anywhere: ${error.message}; the notes it lists stay under ${OLD_KEY_PREFIX} keys only`)
  }
  const copied = puzzles.map((puzzle) => copyOldKey(store, notesKey(puzzle)))
  if (copied.every(Boolean)) copyOldKey(store, INDEX_KEY)
}

// An empty index does not count as saved data: SudokuPad's Restart saves one on an install that has never had a note.
/** @param {Pick<Store, 'getData'>} store */
export function hasSavedData (store) {
  /** @param {string} key */
  const saved = (key) => [key, oldKey(key)].map((name) => store.getData(name)).filter((value) => value !== null)
  if ([COLOR_KEY, BACKGROUND_KEY, COLORS_KEY, ...tableKeys(LOOKS)].some((key) => saved(key).length > 0)) return true
  return saved(INDEX_KEY).some((value) => {
    try {
      return readIndex(value).length > 0
    } catch {
      return true
    }
  })
}
