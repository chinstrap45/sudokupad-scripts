/* global Replay */
import { savedColorSet } from '../../lib/color-set.js'
import { CHANGES_PREFIX, COLORS_KEY, INDEX_KEY, NOTES_PREFIX } from '../../lib/note-keys.js'
import { UNDO_MARK, isUndoMark, readChanges, recordStates, sameItems } from '../../lib/note-record.js'
import { readNotes } from '../../lib/note-render.js'
import { isNoMove, isSelectionEntry, isWaitEntry, undoStackOf } from '../../lib/replay-entries.js'
import { PROGRESS_PREFIX, readProgress, savedTime } from '../../lib/saved-progress.js'
import { puzzleKey, isKeptSlot, readSaved } from '../../lib/store.js'

// Framework.setData saves under `svencodes_` (docs/adr/0001-live-tests-type-storage-keys.md); these are Text Anywhere's notes, their change records, its index and its note colors, one set for all puzzles.
const SAVED_NOTES = `svencodes_${NOTES_PREFIX}`
const SAVED_CHANGES = `svencodes_${CHANGES_PREFIX}`
const NOTES_INDEX_KEY = `svencodes_${INDEX_KEY}`
export const NOTE_COLORS_KEY = `svencodes_${COLORS_KEY}`

/** @typedef {{ text: string, time: number }} Copy a backup copy: the saved value as text, and when SudokuPad saved it (or, for notes and note colors, when it was copied) */

/** @param {string} key a localStorage key */
export const isCopied = (key) => key === NOTES_INDEX_KEY || key === NOTE_COLORS_KEY ||
  ([PROGRESS_PREFIX, SAVED_NOTES, SAVED_CHANGES].some((prefix) => key.startsWith(prefix)) && !isKeptSlot(key))
/** @param {string} key */
export const isProgress = (key) => key.startsWith(PROGRESS_PREFIX)

// A saved replay's actions that are moves: SudokuPad's timer adds `up:` (an unpause, when Start Puzzle comes 1000 ms or more after the page loads)
// and `wt:` entries with no move made, and a click (`sl`), an Escape (`ds`) or a highlight (`hl`) is an entry that moves nothing. Null when `Replay.decode` is missing or throws, or the replay is no text it reads.
/**
 * @param {unknown} replay
 * @returns {string[] | null}
 */
function replayActions (replay) {
  if (Array.isArray(replay)) return replay.map(String)
  if (typeof replay !== 'string' || typeof Replay === 'undefined') return null
  try {
    const { actions } = Replay.decode(replay)
    return Array.isArray(actions) ? actions.map(String) : null
  } catch {
    return null
  }
}

/** @param {unknown} replay */
function moveActions (replay) {
  return replayActions(replay)?.filter((action) => !isSelectionEntry(action) && !isWaitEntry(action)) ?? null
}

// The moves of a saved progress: it without its `time` and with its replay cut to the actions that are moves, so two saves that differ in
// neither hold the same moves. Where the replay cannot be read the whole progress stays. Applying it to its own result, or to the `moves` of a
// marker saved before the `m:` mark (a progress without its `time`), changes nothing more. Null for a text `readProgress` cannot read.
/** @param {string} text */
export function savedMoves (text) {
  const progress = readProgress(text)
  if (!progress) return null
  // SudokuPad stamps `time` afresh on every save.
  const { time, ...moves } = progress
  const actions = moveActions(moves.replay)
  return JSON.stringify(actions ? { ...moves, replay: actions } : moves)
}

// True when a saved progress's replay can be read and holds nothing but selections, their Undos and waits: SudokuPad saves a board a click or an
// Escape has touched, and it is not a puzzle played.
/** @param {string} text */
export const hasNoMoves = (text) => replayActions(readProgress(text)?.replay)?.every(isNoMove) ?? false

// The list a saved value of Text Anywhere's holds in its versioned envelope: empty for none. Null when it cannot be read.
/** @param {string | null} text @returns {unknown[] | null} */
function savedList (text) {
  if (text === null) return []
  try {
    const notes = JSON.parse(text)?.data
    return Array.isArray(notes) ? notes : null
  } catch {
    return null
  }
}

// Every state of a saved change record, but only when, with the saved progress, the record comes to no notes at all: the player undid, deleted, cleared or restarted them away. Null when it
// has notes, or cannot tell: a text that cannot be read, or more undo marks on the stack than the record has changes. In doubt the notes are not called deleted (#2261).
/** @param {string} progress @param {string} changes @returns {unknown[][] | null} */
function recordStatesIfNoNotes (progress, changes) {
  const actions = replayActions(readProgress(progress)?.replay)
  /** @type {any} */
  let record
  try {
    record = readSaved(JSON.parse(changes), readChanges)
  } catch {
    return null
  }
  if (!actions || !record) return null
  const states = recordStates(record)
  const marks = undoStackOf(actions).filter((entry) => isUndoMark(entry, UNDO_MARK.pen)).length
  return states[marks]?.length === 0 ? states : null
}

// For saved values with no notes beside them.
/** @param {string} progress @param {string} changes */
export const notesAreDeleted = (progress, changes) => recordStatesIfNoNotes(progress, changes) !== null

// A puzzle's copies without notes its own record says were deleted, which an earlier version kept. Notes the record never held stay, as a note still open when it was copied.
/**
 * @template {{ progress?: Copy, notes?: Copy, changes?: Copy }} C
 * @param {C} copies
 * @returns {C}
 */
export function withoutDeletedNotes (copies) {
  const { progress, notes, changes } = copies
  if (!progress || !notes || !changes) return copies
  const list = savedList(notes.text)
  return recordStatesIfNoNotes(progress.text, changes.text)?.some((state) => sameItems(state, list)) ? { ...copies, notes: undefined } : copies
}

/** @param {string | null} text @returns {number | null} */
export const noteCount = (text) => savedList(text)?.length ?? null

// A note an earlier version put at a point of the screen (`fixed`) has no place on a board.
/** @param {string | null} text */
export const drawableNotes = (text) => readNotes(savedList(text)).notes.filter((note) => note.at)

// Null where Text Anywhere would take its note colors for not saved, so its first use would save new ones.
/** @param {string | null} text @returns {ColorSet | null} */
export function noteColorsOf (text) {
  if (text === null) return null
  try {
    return savedColorSet(JSON.parse(text), [])
  } catch {
    return null
  }
}

// A 32-bit hash of a text, for the short marks of a replay and of moves.
/** @param {string} text */
export function hashOf (text) {
  let hash = 0
  for (let i = 0; i < text.length; i++) hash = (Math.imul(hash, 31) + text.charCodeAt(i)) | 0
  return hash
}

// The short mark a removal's marker holds in place of the replay (#1944). A mark, or a marker saved before, which holds the progress without its `time`,
// gives the mark of those moves. Null for a text `readProgress` cannot read.
/** @param {string} text */
export function movesMark (text) {
  if (text.startsWith(MARK_PREFIX)) return text
  const moves = savedMoves(text)
  return moves === null ? null : `${MARK_PREFIX}${moves.length}.${hashOf(moves)}`
}
const MARK_PREFIX = 'm:'

// A notes index's puzzle keys, or null, with a warning, for one that holds no list. Text Anywhere sets such a value aside itself.
/** @param {string} text */
function keyList (text) {
  try {
    const keys = JSON.parse(text)
    if (Array.isArray(keys)) return keys
    console.warn('puzzle-history: a notes index is not a list:', text)
  } catch (error) {
    console.warn('puzzle-history: a notes index is not JSON:', error)
  }
  return null
}

// The puzzle keys of both lists, `newer`'s last, as Text Anywhere's index puts the newest. An unreadable list adds none; null when `newer` is unreadable.
/**
 * @param {string} older
 * @param {string} newer
 */
function mergedIndex (older, newer) {
  const last = keyList(newer)
  return last && JSON.stringify([...(keyList(older) ?? []).filter((key) => !last.includes(key)), ...last])
}

// The copy to save for `key`, whose saved value is now `text`, or null to keep `held`. The index is merged, so an index SudokuPad's cleared
// storage starts over never drops a puzzle from the copy. `removal` is the removal that covers the key: until SudokuPad saves a newer
// progress with other moves, neither the puzzle's progress nor its notes are copied.
/**
 * @param {string} key
 * @param {string} text
 * @param {Copy | undefined} held
 * @param {number} now
 * @param {{ time: number, moves?: string | null }} [removal]
 * @param {number} [dismissed] the `time` of the copy whose offer was dismissed (#2266)
 * @returns {Copy | null}
 */
export function nextCopy (key, text, held, now, removal, dismissed = 0) {
  if (isProgress(key)) {
    const time = savedTime(text)
    const removed = removal !== undefined && (time === null || time <= removal.time || (removal.moves != null && movesMark(text) === movesMark(removal.moves)))
    // A copy dated ahead of the clock holds out every older save, until it is dismissed.
    const guarded = held !== undefined && time !== null && time <= held.time && held.time > dismissed
    return time === null || guarded || held?.text === text || removed || hasNoMoves(text) ? null : { text, time }
  }
  if (key === NOTE_COLORS_KEY && !noteColorsOf(text)) return null
  if (removal !== undefined && key !== NOTES_INDEX_KEY) return null
  const next = key === NOTES_INDEX_KEY ? mergedIndex(held?.text ?? '[]', text) : text
  return next === null || held?.text === next ? null : { text: next, time: now }
}

// What a restore writes to localStorage: the puzzle's saved progress and notes as the backup has them, null for a value it has none of, the notes index
// with the backup's puzzles added, and the backup's note colors where Text Anywhere has none.
/**
 * @param {[string, Copy][]} copies
 * @param {(key: string) => string | null} read the saved value now
 * @param {string[]} keys the puzzle's own saved keys
 * @returns {[string, string | null][]}
 */
export function restoreWrites (copies, read, keys) {
  const held = new Map(copies)
  const index = held.get(NOTES_INDEX_KEY)
  const merged = index && mergedIndex(index.text, read(NOTES_INDEX_KEY) ?? '[]')
  /** @type {[string, string | null][]} */
  const writes = keys.map((key) => [key, held.get(key)?.text ?? null])
  if (merged) writes.push([NOTES_INDEX_KEY, merged])
  const colors = held.get(NOTE_COLORS_KEY)
  if (colors && !noteColorsOf(read(NOTE_COLORS_KEY))) writes.push([NOTE_COLORS_KEY, colors.text])
  return writes
}

/** @param {string} puzzleId @param {string} href */
export function puzzleSavedKeys (puzzleId, href) {
  const notesKey = puzzleKey(puzzleId, href)
  return [PROGRESS_PREFIX + puzzleId, SAVED_NOTES + notesKey, SAVED_CHANGES + notesKey]
}

// The copies a restore of one puzzle takes: those of its own keys, without notes that were deleted, its place in the notes index, and the note colors.
/**
 * @param {(key: string) => Copy | undefined} lookUp
 * @param {string} puzzleId
 * @param {string} href
 * @returns {[string, Copy][]}
 */
export function puzzleCopies (lookUp, puzzleId, href) {
  const notesKey = puzzleKey(puzzleId, href)
  const keys = puzzleSavedKeys(puzzleId, href)
  const [progress, savedNotes, changes] = keys.map(lookUp)
  const held = [progress, withoutDeletedNotes({ progress, notes: savedNotes, changes }).notes, changes].flatMap((copy, i) => copy ? [/** @type {[string, Copy]} */([keys[i], copy])] : [])
  const notes = held.find(([key]) => !isProgress(key))
  if (notes) held.push([NOTES_INDEX_KEY, { text: JSON.stringify([notesKey]), time: notes[1].time }])
  const colors = lookUp(NOTE_COLORS_KEY)
  return colors ? [...held, [NOTE_COLORS_KEY, colors]] : held
}

// The key of the saved progress a puzzle's notes, or the changes to them, belong to, or null for any other key.
/** @param {string} key */
export function ownerProgressKey (key) {
  const prefix = [SAVED_NOTES, SAVED_CHANGES].find((each) => key.startsWith(each))
  return prefix === undefined ? null : PROGRESS_PREFIX + key.slice(prefix.length)
}

// The `shortid` SudokuPad saved with a progress, which a puzzle opened by a short link has; undefined for none or a text `readProgress` cannot read.
/** @param {string} text @returns {string | undefined} */
export const shortidOf = (text) => readProgress(text)?.shortid

/** @param {string} key a saved progress's key */
export const puzzleIdOf = (key) => key.slice(PROGRESS_PREFIX.length)
