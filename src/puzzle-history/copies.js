/* global Replay */
import { isPlainObject } from '../../lib/basics.js'
import { CHANGES_PREFIX, INDEX_KEY, NOTES_PREFIX } from '../../lib/note-keys.js'
import { isNoMove, isSelectionEntry, isWaitEntry } from '../../lib/replay-entries.js'
import { puzzleKey, isKeptSlot } from '../../lib/store.js'

const PROGRESS_PREFIX = 'progress_'
// Framework.setData saves under `svencodes_` (docs/adr/0001-live-tests-type-storage-keys.md); these are Text Anywhere's notes, their change records and its index.
const SAVED_NOTES = `svencodes_${NOTES_PREFIX}`
const SAVED_CHANGES = `svencodes_${CHANGES_PREFIX}`
const NOTES_INDEX_KEY = `svencodes_${INDEX_KEY}`

/** @typedef {{ text: string, time: number }} Copy a backup copy: the saved value as text, and when SudokuPad saved it (or, for notes, when it was copied) */

/** @typedef {{ progress: string, notes: Map<string, string | null> }} Saved a puzzle's progress and, by key, the notes and their history saved with it; null for none */

/** @param {string} key a localStorage key */
export const isCopied = (key) => key === NOTES_INDEX_KEY ||
  ([PROGRESS_PREFIX, SAVED_NOTES, SAVED_CHANGES].some((prefix) => key.startsWith(prefix)) && !isKeptSlot(key))
/** @param {string} key */
export const isProgress = (key) => key.startsWith(PROGRESS_PREFIX)

// A saved progress as an object, or null, with one warning, for a text that is not JSON or holds no object.
/** @param {string} text @returns {Record<string, any> | null} */
export function readProgress (text) {
  try {
    const progress = JSON.parse(text)
    if (isPlainObject(progress)) return progress
    console.warn('puzzle-history: a saved progress is not an object:', text)
  } catch (error) {
    console.warn('puzzle-history: a saved progress is not JSON:', error)
  }
  return null
}

// The `time` of a saved progress, or null for a text that holds none, which never replaces a copy.
/** @param {string} text @returns {number | null} */
export function savedTime (text) {
  const time = readProgress(text)?.time
  return Number.isFinite(time) ? time : null
}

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

// Each move of a replay with the cells it was made in: a digit's own entry does not name them. `atLoad` leaves out the end SudokuPad cuts off a replay it
// loads (`Replay.fixReplay`: one move made after the last unpause). Null for a replay that cannot be read.
/** @param {unknown} replay @param {{ atLoad?: boolean }} [options] */
function placedMoves (replay, { atLoad = false } = {}) {
  const read = replayActions(replay)
  if (!read) return null
  /** @type {string[]} */
  const actions = atLoad && typeof Replay.fixReplay === 'function' ? Replay.fixReplay({ actions: read }).actions : read
  /** @type {Set<string>} */
  const selected = new Set()
  return actions.flatMap((action) => {
    const cells = action.match(/r\d+c\d+/gi) ?? []
    if (action.startsWith('sl')) cells.forEach((cell) => selected.add(cell))
    if (action.startsWith('ds')) (cells.length > 0 ? cells : [...selected]).forEach((cell) => selected.delete(cell))
    return isSelectionEntry(action) || isWaitEntry(action) ? [] : [`${action}@${[...selected].sort().join()}`]
  })
}

// Whether the moves of a saved progress begin with all of another's, as SudokuPad loads it: it was played on from it. An Undo is an action of its own, so it
// takes none away. Null when that cannot be told: one of them cannot be read, or the other has no move left to compare.
/** @param {string} text @param {string} earlier @returns {boolean | null} */
export function holdsMoves (text, earlier) {
  const moves = placedMoves(readProgress(text)?.replay)
  const first = placedMoves(readProgress(earlier)?.replay, { atLoad: true })
  return moves && first && first.length > 0 ? first.every((move, i) => moves[i] === move) : null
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
 * @returns {Copy | null}
 */
export function nextCopy (key, text, held, now, removal) {
  if (isProgress(key)) {
    const time = savedTime(text)
    const removed = removal !== undefined && (time === null || time <= removal.time || (removal.moves != null && movesMark(text) === movesMark(removal.moves)))
    return time === null || (held && time <= held.time) || removed || hasNoMoves(text) ? null : { text, time }
  }
  if (removal !== undefined && key !== NOTES_INDEX_KEY) return null
  const next = key === NOTES_INDEX_KEY ? mergedIndex(held?.text ?? '[]', text) : text
  return next === null || held?.text === next ? null : { text: next, time: now }
}

// What a restore writes to localStorage: the saved progress, over whatever a move made while the offer was up has saved, notes that are
// missing, and the index with the copy's puzzles added. Notes written since the copy are never replaced, unless the offer was made over a
// saved progress SudokuPad holds (`replaceNotes`): the notes of a copy loaded from a file are those of the progress it brings.
/**
 * @param {[string, Copy][]} copies
 * @param {(key: string) => string | null} read the saved value now
 * @param {{ replaceNotes?: boolean }} [options]
 * @returns {[string, string][]}
 */
export function restoreWrites (copies, read, { replaceNotes = false } = {}) {
  return copies.flatMap(([key, copy]) => {
    const current = isProgress(key) ? null : read(key)
    /** @type {[string, string][]} */
    const write = [[key, copy.text]]
    if (current === null) return write
    if (key !== NOTES_INDEX_KEY) return replaceNotes && current !== copy.text ? write : []
    const merged = mergedIndex(copy.text, current)
    return merged === null || merged === current ? [] : [[key, merged]]
  })
}

/** @param {string} puzzleId @param {string} href */
export function puzzleSavedKeys (puzzleId, href) {
  const notesKey = puzzleKey(puzzleId, href)
  return [PROGRESS_PREFIX + puzzleId, SAVED_NOTES + notesKey, SAVED_CHANGES + notesKey]
}

// The copies a restore of one puzzle takes: those of its own keys, and its place in the notes index.
/**
 * @param {(key: string) => Copy | undefined} lookUp
 * @param {string} puzzleId
 * @param {string} href
 * @returns {[string, Copy][]}
 */
export function puzzleCopies (lookUp, puzzleId, href) {
  const notesKey = puzzleKey(puzzleId, href)
  const held = puzzleSavedKeys(puzzleId, href)
    .flatMap((key) => { const copy = lookUp(key); return copy ? [/** @type {[string, Copy]} */([key, copy])] : [] })
  const notes = held.find(([key]) => !isProgress(key))
  return notes ? [...held, [NOTES_INDEX_KEY, { text: JSON.stringify([notesKey]), time: notes[1].time }]] : held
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

/** @param {string} puzzleId */
export const progressKey = (puzzleId) => PROGRESS_PREFIX + puzzleId
/** @param {string} key a saved progress's key */
export const puzzleIdOf = (key) => key.slice(PROGRESS_PREFIX.length)
