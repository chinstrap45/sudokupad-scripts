import { isRefusedWrite } from '../../lib/sudokupad.js'
import { isPlainObject } from '../../lib/basics.js'
import { isKeptSlot, STORE_VERSION } from '../../lib/store.js'
import { LIMIT_BYTES, WARN_BYTES } from './budget.js'
import { hasNoMoves, holdsMoves, isCopied, isProgress, movesMark, nextCopy, ownerProgressKey, progressKey, puzzleIdOf, puzzleSavedKeys, savedTime, shortidOf } from './copies.js'
import { compactRecord, mergePuzzle } from './file.js'
import { gmStore } from './gm-store.js'
import { readDifficulty } from './puzzle-list.js'
/** @import { Copy, Saved } from './copies.js' */
/** @import { PuzzleEntry } from './file.js' */
/** @import { Taken } from './gm-store.js' */
/** @import { Difficulty, PuzzleRecord, Row } from './puzzle-list.js' */

export const { hasWaiting: hasRefused, state: storageState, forgetTotal } = gmStore

// A puzzle's picture, a value apart from its copies: the raster and a mark of the progress it shows.
const PICTURE_PREFIX = 'picture_'
/** @typedef {{ url: string, of: string }} Picture */
/** @param {string} puzzleId @returns {Picture | undefined} */
export const pictureOf = (puzzleId) => gmStore.load(PICTURE_PREFIX + puzzleId, (data) => (isPlainObject(data) && typeof data.url === 'string' && typeof data.of === 'string' ? data : undefined))
// Never one that takes what the script holds past the warning's size; a refused picture is not kept for later.
/** @param {string} puzzleId @param {Picture} picture */
export const savePicture = (puzzleId, picture) => gmStore.write(PICTURE_PREFIX + puzzleId, { v: STORE_VERSION, data: picture }, WARN_BYTES)
export const picturedIds = () => gmStore.keys().filter((key) => key.startsWith(PICTURE_PREFIX) && !isKeptSlot(key)).map((key) => key.slice(PICTURE_PREFIX.length))
/** @param {string} puzzleId */
export const removePicture = (puzzleId) => gmStore.remove(PICTURE_PREFIX + puzzleId)
/** @type {Reader} */
const readCopy = (data) => (isPlainObject(data) && typeof data.text === 'string' && Number.isFinite(data.time) ? data : undefined)

/**
 * @param {string} key
 * @returns {Copy | undefined}
 */
export const backupOf = (key) => gmStore.load(key, readCopy)
/** @param {string} key @returns {Copy | undefined} */
export const latestCopyOf = (key) => gmStore.loadLatest(key, readCopy)

/** @returns {[string, Copy][]} */
export const allCopies = () => gmStore.keys().filter(isCopied).flatMap((key) => {
  const copy = backupOf(key)
  return copy ? [/** @type {[string, Copy]} */([key, copy])] : []
})

// The keys a removal takes with a puzzle's copies. Its difficulty stays, which only a visit to Logic Masters brings, and so does the time of a dismissed
// offer, so a copy Undo brings back is not offered again.
/** @param {string} id */
const ownKeys = (id) => [recordKey(id), PICTURE_PREFIX + id, pendingKey(id)]

// A puzzle's record is a value apart from its copies, so `isCopied` passes it by.
/** @param {string} puzzleId */
const recordKey = (puzzleId) => `record_${puzzleId}`
/** @type {Reader} */
const readSavedRecord = (data) => (isPlainObject(data) ? data : undefined)
/** @param {string} puzzleId @returns {PuzzleRecord | undefined} */
export const recordOf = (puzzleId) => gmStore.loadLatest(recordKey(puzzleId), readSavedRecord)
/** @param {string} puzzleId @param {PuzzleRecord} seen */
export const saveRecord = (puzzleId, seen) => gmStore.save(recordKey(puzzleId), { ...recordOf(puzzleId), ...seen })

// The Logic Masters difficulty of the puzzle a link's id names. Apart from the copies, as a record is.
/** @param {string} id */
const difficultyKey = (id) => `difficulty_${id}`
/** @param {string} id @returns {Difficulty | undefined} */
export const difficultyOf = (id) => gmStore.loadLatest(difficultyKey(id), readDifficulty)
/** @param {string} id @param {Difficulty} difficulty */
export const saveDifficulty = (id, difficulty) => gmStore.save(difficultyKey(id), difficulty)

// A removal leaves a marker: the saved time and a mark of the moves it removed and the keys it covers. The copier skips those keys until SudokuPad saves a
// newer progress with other moves, which drops the marker. A save with the same moves is no move: SudokuPad makes one as the page is left.
const REMOVED_PREFIX = 'removed_'
/** @param {string} puzzleId */
const removedKey = (puzzleId) => REMOVED_PREFIX + puzzleId
/** @returns {Map<string, { id: string, time: number, moves?: string | null }>} each covered key's removal */
function coveredKeys () {
  const covered = new Map()
  for (const key of gmStore.keys()) {
    if (!key.startsWith(REMOVED_PREFIX) || isKeptSlot(key)) continue
    const id = key.slice(REMOVED_PREFIX.length)
    const removal = gmStore.load(key, (data) => (isPlainObject(data) && Number.isFinite(data.time) && Array.isArray(data.keys) ? data : undefined))
    if (!removal) continue
    // The one read that writes: a marker saved before holds the whole replay, and is shrunk to its mark here, once (#1944).
    const moves = typeof removal.moves === 'string' ? movesMark(removal.moves) : removal.moves
    if (moves !== removal.moves && moves !== null) gmStore.save(key, { ...removal, moves })
    removal.keys.forEach((/** @type {string} */ covers) => covered.set(covers, { id, time: removal.time, moves }))
  }
  return covered
}

/** @typedef {{ id: string, saved: Taken[] }} Removed what a removal took, for Undo to put back */
// Leaves a marker so the copier does not copy the puzzle again. SudokuPad's own save and Text Anywhere's notes, in the site's storage, are not touched.
/** @param {Pick<Row, 'id' | 'href' | 'time'>[]} rows @returns {Removed[]} */
export function removePuzzles (rows) {
  return rows.map(({ id, href, time }) => {
    const keys = puzzleSavedKeys(id, href)
    // What the removal covers is the newer of the copy and SudokuPad's own save, which the copy may not have caught up with.
    const current = savedText(progressKey(id))
    const currentTime = savedTimeOf(progressKey(id))
    const [text, covers] = current !== null && currentTime !== null && currentTime > time ? [current, currentTime] : [backupOf(progressKey(id))?.text, time]
    const saved = [...keys, ...ownKeys(id)].map(gmStore.remove)
    // After the deletes, so the marker finds the room they made.
    gmStore.save(removedKey(id), { time: covers, keys, moves: text == null ? null : movesMark(text) })
    return { id, saved }
  })
}

// Puts back what a removal took, except a value the puzzle has been saved again under since. A puzzle whose values the limit will not take
// back is left removed, as it was, with its marker, and its id is returned.
/** @param {Removed[]} removed @returns {string[]} the ids of the puzzles that did not come back */
export function undoRemoval (removed) {
  const failed = []
  for (const { id, saved } of removed) {
    if (gmStore.putBack(saved)) gmStore.remove(removedKey(id))
    else failed.push(id)
  }
  return failed
}

// A puzzle's entry in the file: no picture; undefined without saved progress.
/** @param {string} id @returns {PuzzleEntry | undefined} */
export function entryOf (id) {
  const [progressName, notesName, changesName] = puzzleSavedKeys(id, '')
  const progress = latestCopyOf(progressName)
  if (!progress) return undefined
  const notes = latestCopyOf(notesName)
  const changes = latestCopyOf(changesName)
  const shortid = shortidOf(progress.text)
  const difficulty = (shortid && difficultyOf(shortid)) || difficultyOf(id)
  return {
    id,
    progress,
    ...(notes && { notes }),
    ...(changes && { changes }),
    record: compactRecord(recordOf(id) ?? {}),
    ...(difficulty && { difficulty })
  }
}

// Newest played first, each whole or not at all, stopping before the one that would pass the warning's size. A removed puzzle's marker goes, so it comes back. SudokuPad's own storage is not touched.
/** @param {PuzzleEntry[]} puzzles @returns {{ loaded: number, total: number }} */
export function loadPuzzles (puzzles) {
  let loaded = 0
  for (const puzzle of [...puzzles].sort((a, b) => b.progress.time - a.progress.time)) {
    const held = entryOf(puzzle.id)
    const writes = writesFor(puzzle.id, held, mergePuzzle(held, puzzle))
    if (!gmStore.fits(writes, WARN_BYTES)) break
    writes.forEach(([key, value]) => gmStore.setData(key, value))
    gmStore.remove(removedKey(puzzle.id))
    loaded++
  }
  // A copy loaded over SudokuPad's newer save is made from that save again now: a running copier, in this tab or another, has seen its text and would pass it by (#2155).
  copier(new Set())()
  return { loaded, total: puzzles.length }
}

// The values that change when `held` becomes `merged`, as stored. `held` has the waiting writes in it, so what the file changes replaces them.
/** @param {string} id @param {PuzzleEntry | undefined} held @param {PuzzleEntry} merged @returns {[string, unknown][]} */
function writesFor (id, held, merged) {
  const [progressName, notesName, changesName] = puzzleSavedKeys(id, '')
  /** @type {[string, unknown, unknown][]} */
  const wanted = [[progressName, merged.progress, held?.progress], [notesName, merged.notes, held?.notes], [changesName, merged.changes, held?.changes]]
  const shortid = shortidOf(merged.progress.text)
  // A copy that came from the file waits for an answer at the restore bar, until then the copier leaves it be.
  // Loading asks for the progress again, so a copy dismissed before is offered again (#1949). None is offered over a save of SudokuPad's as new, unless that one holds no move (#2155).
  const saved = savedTimeOf(progressName)
  const newer = saved === null || merged.progress.time > saved || hasNoMoves(/** @type {string} */ (savedText(progressName)))
  if (newer && (merged.progress !== held?.progress || merged.progress.time <= dismissedTime(progressName))) wanted.push([pendingKey(id), merged.progress.time, undefined])
  if (Object.keys(merged.record).length > 0) wanted.push([recordKey(id), { ...recordOf(id), ...merged.record }, recordOf(id)])
  if (merged.difficulty) wanted.push([difficultyKey(shortid || id), merged.difficulty, held?.difficulty])
  return wanted.flatMap(([key, value, had]) => (value === undefined || JSON.stringify(value) === JSON.stringify(had) ? [] : [/** @type {[string, unknown]} */([key, { v: STORE_VERSION, data: value }])]))
}

/** @param {string} key */
export const savedText = (key) => window.localStorage.getItem(key)
/** @param {string} key */
const savedTimeOf = (key) => { const text = savedText(key); return text === null ? null : savedTime(text) }

// A function that copies every saved value that has changed since its last run, leaving out the keys in `held`.
/** @param {Set<string>} held */
export function copier (held) {
  // The text each key had when last looked at: a run every minute then reads and parses only what has changed.
  const seen = new Map()
  // A puzzle's copies, a loaded copy among them, wait for the restore bar's answer: SudokuPad stamps a save with the time the page is left, which no
  // later visit tells from a newer board. A save played on from the copy is that answer: a window that has restored goes on being backed up.
  /** @param {string} key */
  const awaitsAnswer = (key) => {
    const owner = isProgress(key) ? key : ownerProgressKey(key)
    if (owner === null) return false
    const waiting = pendingTime(puzzleIdOf(owner))
    const copy = backupOf(owner)
    if (waiting === undefined || waiting !== copy?.time) return false
    const now = savedText(owner)
    if (now === null || !holdsMoves(now, copy.text)) return true
    answerPending(puzzleIdOf(owner))
    return false
  }
  // One pass over the saved keys. True when it dropped a removal's marker: the puzzle's notes it passed by are then copied by one more.
  const pass = (covered = coveredKeys()) => {
    const storage = window.localStorage
    let dropped = false
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i)
      if (!isCopied(key) || held.has(key)) continue
      const text = storage.getItem(key)
      const removal = covered.get(key)
      // A covered key is looked at every run: the marker can go, and then its text is new to the copier.
      if (!removal && seen.get(key) === text) continue
      if (awaitsAnswer(key)) continue
      const next = nextCopy(key, text, latestCopyOf(key), Date.now(), removal)
      if (next) gmStore.save(key, next)
      if (removal && next && isProgress(key)) {
        gmStore.remove(removedKey(removal.id))
        dropped = true
      }
      if (!removal || next) seen.set(key, text)
    }
    return dropped
  }
  return () => {
    // A waiting write of a puzzle another tab has removed since is not tried again: the pass copies from the saved value, which reads the marker (#2147).
    const covered = coveredKeys()
    gmStore.retryWaiting(new Set([...covered.keys(), ...[...covered.values()].flatMap(({ id }) => ownKeys(id))]))
    if (pass(covered)) pass()
  }
}

// Makes what another page has played the puzzle's backup, its notes with it, though a newer one may hold what was typed under a bar. A full storage keeps the
// backup it has, and a puzzle with none was removed from the list.
/** @param {string} progressName @param {Saved} saved */
export function backUp (progressName, { progress, notes }) {
  const time = savedTime(progress)
  if (time === null || !backupOf(progressName)) return
  /** @type {[string, unknown][]} */
  const writes = [[progressName, progress], ...notes].flatMap(([key, text]) => (text === null ? [] : [[key, { v: STORE_VERSION, data: { text, time } }]]))
  if (!gmStore.fits(writes, LIMIT_BYTES)) {
    console.warn('puzzle-history: the storage is full: what another window has played is not backed up')
    return
  }
  for (const [key, text] of notes) if (text === null) gmStore.remove(key)
  writes.forEach(([key, value]) => gmStore.setData(key, value))
}

// Writes every value, or none when the browser refuses one, so a progress never stands beside the notes of another. A null removes its key.
/** @param {[string, string | null][]} writes @returns {boolean} */
export function writeSaved (writes) {
  const before = writes.map(([key]) => /** @type {[string, string | null]} */ ([key, savedText(key)]))
  try {
    putAll(writes)
    return true
  } catch (error) {
    if (!isRefusedWrite(error)) throw error
    console.warn('puzzle-history: the browser has no room left:', error)
    // The room they had is there again once every key is empty.
    putAll(writes.map(([key]) => /** @type {[string, null]} */ ([key, null])))
    putAll(before)
    return false
  }
}
/** @param {[string, string | null][]} writes */
function putAll (writes) {
  for (const [key, text] of writes) {
    if (text === null) window.localStorage.removeItem(key)
    else window.localStorage.setItem(key, text)
  }
}

// Reloads so the page reads what was just written. SudokuPad's `beforeunload` saves the page's own progress, and removes the key of a board
// with nothing on it, so the values are written again at `pagehide`, which comes after it; until then `held` keeps the copier off them.
/** @param {[string, string | null][]} writes @param {Set<string>} held */
export function reloadWith (writes, held) {
  writes.forEach(([key]) => held.add(key))
  window.addEventListener('pagehide', () => writeSaved(writes))
  window.location.reload()
}

// The `time` of a copy whose restore bar has not been answered (one loaded from a file, or one the bar was shown for), kept until it is.
// Where the storage is full the mark waits, and holds in this page all the same.
/** @param {string} puzzleId */
const pendingKey = (puzzleId) => `loaded_copy_${puzzleId}`
/** @param {string} puzzleId @returns {number | undefined} */
export const pendingTime = (puzzleId) => gmStore.loadLatest(pendingKey(puzzleId), (data) => (Number.isFinite(data) ? data : undefined))
/** @param {string} puzzleId @param {number} time */
export const markPending = (puzzleId, time) => gmStore.save(pendingKey(puzzleId), time)
/** @param {string} puzzleId */
export const answerPending = (puzzleId) => gmStore.remove(pendingKey(puzzleId))

// The `time` of the copy whose offer was dismissed, so the same copy is not offered at every visit: a restarted puzzle has no saved progress.
/** @param {string} key */
const dismissedKey = (key) => `dismissed_copy_${key}`
/** @param {string} key */
export const dismissedTime = (key) => gmStore.load(dismissedKey(key), (data) => (Number.isFinite(data) ? data : undefined)) ?? 0
/** @param {string} key @param {number} time */
export const rememberDismissed = (key, time) => gmStore.save(dismissedKey(key), time)
