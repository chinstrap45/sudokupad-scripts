import { isPlainObject } from '../../lib/basics.js'
import { INDEX_KEY, NOTES_PREFIX } from '../../lib/note-keys.js'
import { KEPT_PUZZLES, moveIndexed, readKeptIndex, saveIndexed, writeAt } from '../../lib/puzzle-index.js'
import { loadEnveloped, saveEnveloped } from '../../lib/store.js'
import { readChanges, sameItems } from './undo-marks.js'
import { DEFAULT_OPACITY, OLD_KINDS, TEXT_KIND } from './constants.js'
import { isNumber, roundToTenth } from './geometry.js'
import { changesKey, notesKey, restartedKey } from './keys.js'
import { savedColorNumber } from './note-look.js'
/** @import { TextNote } from './types.js' */
/**
 * @param {number[]} point
 * @param {string} text
 * @param {number} color
 * @param {number} size
 * @param {boolean} [background]
 * @param {number} [opacity]
 */
export const textNote = ([x, y], text, color, size, background, opacity = DEFAULT_OPACITY) => ({ kind: TEXT_KIND, color, size, opacity, ...(background ? { bg: true } : {}), text, at: [roundToTenth(x), roundToTenth(y)] })

// A saved note is checked against the stored format only, not the panel's slider ranges, so a later change to a slider cannot make a note saved before it unreadable.
const isStoredOpacity = (value) => value === undefined || (isNumber(value) && value > 0 && value <= 100)
const isStoredSize = (value) => Number.isInteger(value) && value > 0
const isPoint = (p) => Array.isArray(p) && p.length === 2 && p.every(isNumber)
const isBox = (box) => isPoint(box) && box.every((side) => side > 0)
const isText = (note) => isPlainObject(note) && note.kind === TEXT_KIND && savedColorNumber(note.color) !== undefined && isStoredOpacity(note.opacity) &&
  (note.bg === undefined || note.bg === true) && (note.box === undefined || isBox(note.box)) && isStoredSize(note.size) && typeof note.text === 'string' && note.text.length > 0 &&
  (isPoint(note.at) ? note.fixed === undefined : note.at === undefined && isPoint(note.fixed))
const isOldEntry = (entry) => isPlainObject(entry) && OLD_KINDS.includes(entry.kind)

// Saved data that is not a list throws rather than read as none. An entry that is not a note, an earlier version's stroke or shape included,
// is kept, never drawn, and saved back as it is.
/** @param {any} saved */
export function readNotes (saved) {
  if (saved === null || saved === undefined) return { notes: [], kept: [] }
  if (!Array.isArray(saved)) throw new Error(`the saved notes are not a list: ${JSON.stringify(saved).slice(0, 200)}`)
  const read = { notes: [], kept: [] }
  for (const entry of saved) (isText(entry) ? read.notes : read.kept).push(entry)
  return read
}

// `unreadable` is the reason when the whole saved value could not be read, and is then copied aside by `loadEnveloped`.
/**
 * @param {Store} store
 * @param {string} key
 */
export function loadNotes (store, key) {
  const { value, unreadable } = loadEnveloped(store, { key: notesKey(key), read: readNotes })
  return { ...(value ?? { notes: [], kept: [] }), unreadable }
}

function forgetPuzzle (store, key) {
  store.removeData(notesKey(key))
  store.removeData(restartedKey(key))
  store.removeData(changesKey(key))
}

const NOTES_INDEX = { prefix: NOTES_PREFIX, indexKey: INDEX_KEY, forget: forgetPuzzle }

function leaveIndexWhenBare (store, key) {
  if (store.getData(notesKey(key)) == null && store.getData(changesKey(key)) == null) store.setData(INDEX_KEY, readKeptIndex(store, NOTES_INDEX).filter((k) => k !== key))
}

/**
 * @param {Store} store
 * @param {string} key
 * @param {TextNote[]} notes
 * @param {any[]} [kept]
 */
export function saveNotesTo (store, key, notes, kept = []) {
  const entries = notes.concat(kept)
  if (entries.length > 0) {
    saveIndexed(store, NOTES_INDEX, key, entries)
    return
  }
  store.removeData(notesKey(key))
  leaveIndexWhenBare(store, key)
}

// A puzzle's changes join the index with its notes: a record of none is no record.
/**
 * @param {Store} store
 * @param {string} key
 * @param {{ start: any[], changes: UndoChange[] }} record
 */
export function saveChangesTo (store, key, record) {
  if (record.changes.length === 0) {
    store.removeData(changesKey(key))
    leaveIndexWhenBare(store, key)
    return
  }
  writeAt(store, NOTES_INDEX, readKeptIndex(store, NOTES_INDEX), key, changesKey(key), record, (k, v) => saveEnveloped(store, k, v))
}

const UNREADABLE_CHANGES_MESSAGE = 'This puzzle\'s note history cannot be read, so Text Anywhere sets it aside: the notes stay as they are, but Undo does not bring back the note changes made before now.'
const UNSAVABLE_MESSAGE = 'This puzzle\'s saved notes cannot be read, so Text Anywhere leaves them as they are and does not save notes on this puzzle. Clear all or Restart replaces them.'

// `store` is the script's guarded store (`guard.storeFor`), so a read or write that throws follows the guard's one failure policy; a throw that still reaches here is told through `report(message, id)` and never skips the next step.
// Saved notes the script cannot read are the browser's and not SudokuPad's, so they are left as they are and never turn the saved data off.
/** @param {{ store: Store, report: (message: string, id?: string) => void }} deps */
export function noteSession ({ store, report }) {
  // The puzzle the notes were loaded for, so a save lands there even when the page's puzzle has changed since; null before the first load.
  let key = null
  let kept = []
  // False while this puzzle's saved notes cannot be read: no save writes over them but an explicit wipe's.
  let savable = true

  // Once a puzzle, so a second puzzle with an unreadable note is told too.
  const reportKept = () => {
    const unread = kept.filter((entry) => !isOldEntry(entry)).length
    if (unread > 0) report(`${unread} of this puzzle's saved notes could not be read, so Text Anywhere does not show them and keeps them as they are.`, `kept ${key}`)
  }

  function dropLeftoverRestarted () {
    if (key === null) return
    try {
      store.removeData(restartedKey(key))
    } catch (err) {
      report(`Text Anywhere could not remove the notes an earlier version kept for Restart: ${err.message}`)
    }
  }

  // Opening a puzzle with notes makes it the newest in the index, as saving does, and writes no notes. An index not yet saved is left for
  // `copyOldKeys`, which saves it once every old puzzle is copied.
  function touchOpened (loaded) {
    if (loaded.notes.length + loaded.kept.length === 0) return
    try {
      if (store.getData(INDEX_KEY) !== null) moveIndexed(store, NOTES_INDEX, readKeptIndex(store, NOTES_INDEX), key)
    } catch (err) {
      report(`Text Anywhere could not keep this puzzle's notes among the ${KEPT_PUZZLES} kept: ${err.message}`)
    }
  }

  return {
    load (puzzle) {
      key = puzzle
      dropLeftoverRestarted()
      const loaded = loadNotes(store, key)
      kept = loaded.kept
      savable = loaded.unreadable === undefined
      if (!savable) report(UNSAVABLE_MESSAGE, `unsavable ${key}`)
      reportKept()
      touchOpened(loaded)
      return loaded.notes
    },
    save (notes) {
      if (key === null) return
      reportKept()
      if (!savable) {
        report(UNSAVABLE_MESSAGE, `unsavable ${key}`)
        return
      }
      try {
        saveNotesTo(store, key, notes, kept)
      } catch (err) {
        report(`Text Anywhere could not save this puzzle's notes: ${err.message}`)
      }
    },
    // A record that cannot be read is copied aside by `loadEnveloped` and reads as none, and the solver is told, as for notes that cannot be read.
    loadChanges () {
      if (key === null) return null
      try {
        const { value, unreadable } = loadEnveloped(store, { key: changesKey(key), read: readChanges })
        if (unreadable !== undefined) report(UNREADABLE_CHANGES_MESSAGE, `unreadable changes ${key}`)
        return value ?? null
      } catch (err) {
        report(`Text Anywhere cannot read this puzzle's note history, so Undo does not bring back its note changes: ${err.message}`)
        return null
      }
    },
    saveChanges (record) {
      if (key === null) return
      try {
        saveChangesTo(store, key, record)
      } catch (err) {
        report(`Text Anywhere could not save this puzzle's note history: ${err.message}`)
      }
    },
    // Whether the store holds these notes and this record, each only when given, as another tab of the puzzle may have written over them. Saved values that cannot be read are the
    // browser's to keep, so they count as held.
    /** @param {{ notes?: any[], record?: { start: any[], changes: UndoChange[] } }} given */
    holds ({ notes, record }) {
      if (key === null) return true
      try {
        const saved = loadEnveloped(store, { key: notesKey(key), read: readNotes })
        const changes = loadEnveloped(store, { key: changesKey(key), read: readChanges })
        if (saved.unreadable !== undefined || changes.unreadable !== undefined) return true
        return (!notes || sameItems(saved.value?.notes ?? [], notes)) && (!record || sameItems(changes.value ?? null, record.changes.length > 0 ? record : null))
      } catch (err) {
        report(`Text Anywhere cannot read this puzzle's saved notes, so it does not save them again now: ${err.message}`, `unheld ${key}`)
        return true
      }
    },
    // An explicit wipe (Clear all, Restart) may write over saved notes that could not be read.
    replaceUnreadable () { savable = true }
  }
}
