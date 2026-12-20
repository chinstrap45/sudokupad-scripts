import { INDEX_KEY } from '../../lib/note-keys.js'
import { readIndex } from '../../lib/puzzle-index.js'
import { tableKeys } from '../../lib/settings-table.js'
import { BACKGROUND_KEY, COLORS_KEY, COLOR_KEY, OLD_KEY_PREFIX, notesKey, oldKey } from './keys.js'
import { LOOKS } from './saved-looks.js'

// A value is copied as it was saved, unreadable or not, so its new key's reader applies lib/store.js's rule to it; a key already saved is never written.
// False when the old value is still not saved under its new key: the store drops a write the browser refuses (a full localStorage).
function copyOldKey (store, key) {
  if (store.getData(key) !== null) return true
  const saved = store.getData(oldKey(key))
  if (saved === null) return true
  store.setData(key, saved)
  return store.getData(key) !== null
}

// The puzzles' notes are copied only while the new index is unsaved, and the index last, once every puzzle's copy is saved: a puzzle cleared
// since the copy is not brought back from its old notes, and a copy the browser refused is tried again at the next start. An old index that
// cannot be read lists no puzzles: their notes stay under the old keys only.
/** @param {Store} store */
export function copyOldKeys (store) {
  for (const key of [COLOR_KEY, BACKGROUND_KEY, COLORS_KEY, ...tableKeys(LOOKS)]) copyOldKey(store, key)
  if (store.getData(INDEX_KEY) !== null) return
  let puzzles = []
  try {
    puzzles = readIndex(store.getData(oldKey(INDEX_KEY)))
  } catch (error) {
    console.warn(`text-anywhere: ${error.message}; the notes it lists stay under ${OLD_KEY_PREFIX} keys only`)
  }
  const copied = puzzles.map((puzzle) => copyOldKey(store, notesKey(puzzle)))
  if (copied.every(Boolean)) copyOldKey(store, INDEX_KEY)
}

// Whether this install has saved any note, color choice or look, so one with no saved colors has been showing the pen colors. The index counts only with a
// puzzle in it (or unreadable): SudokuPad's Restart saves an empty one on an install that has never had a note.
/** @param {Pick<Store, 'getData'>} store */
export function hasSavedData (store) {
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
