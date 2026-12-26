import { isRefusedWrite } from '../../lib/sudokupad.js'
import { isPlainObject } from '../../lib/basics.js'
import { isKeptSlot, loadEnveloped, saveEnveloped, STORE_VERSION } from '../../lib/store.js'
import { createBudget, LIMIT_BYTES, WARN_BYTES } from './budget.js'
import { hasNoMoves, isCopied, isProgress, movesMark, nextCopy, ownerProgressKey, progressKey, puzzleIdOf, puzzleSavedKeys, savedTime, shortidOf } from './copies.js'
import { compactRecord, mergePuzzle } from './file.js'
import { readDifficulty } from './puzzle-list.js'
/** @import { Copy } from './copies.js' */
/** @import { PuzzleEntry } from './file.js' */
/** @import { Difficulty, PuzzleRecord, Row } from './puzzle-list.js' */

export const budget = createBudget({
  get: (key) => GM_getValue(key, null),
  set: (key, value) => GM_setValue(key, value),
  remove: (key) => GM_deleteValue(key),
  keys: () => GM_listValues()
}, LIMIT_BYTES)
// The writes the limit refused, the last one of each key. The next copy run tries them again.
/** @type {Map<string, unknown>} */
const refused = new Map()
const gmStore = {
  /** @param {string} key */
  getData: (key) => GM_getValue(key, null),
  /** @param {string} key @param {unknown} value */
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
/** @type {Reader} */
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
/** @param {string} puzzleId */
const recordKey = (puzzleId) => `record_${puzzleId}`
/**
 * @param {string} puzzleId
 * @returns {PuzzleRecord | undefined}
 */
export const recordOf = (puzzleId) => loadEnveloped(gmStore, { key: recordKey(puzzleId), read: (data) => (isPlainObject(data) ? data : undefined) }).value
/** @param {string} puzzleId @param {PuzzleRecord} seen */
export const saveRecord = (puzzleId, seen) => saveEnveloped(gmStore, recordKey(puzzleId), { ...recordOf(puzzleId), ...seen })

// The Logic Masters difficulty of the puzzle a link's id names. Apart from the copies, as a record is.
/** @param {string} id */
const difficultyKey = (id) => `difficulty_${id}`
/** @param {string} id @returns {Difficulty | undefined} */
export const difficultyOf = (id) => loadEnveloped(gmStore, { key: difficultyKey(id), read: readDifficulty }).value
/** @param {string} id @param {Difficulty} difficulty */
export const saveDifficulty = (id, difficulty) => saveEnveloped(gmStore, difficultyKey(id), difficulty)

// A removal leaves a marker: the saved time and a mark of the moves it removed and the keys it covers. The copier skips those keys until SudokuPad saves a
// newer progress with other moves, which drops the marker. A save with the same moves is no move: SudokuPad makes one as the page is left.
const REMOVED_PREFIX = 'removed_'
/** @param {string} puzzleId */
const removedKey = (puzzleId) => REMOVED_PREFIX + puzzleId
/** @returns {Map<string, { id: string, time: number, moves?: string | null }>} each covered key's removal */
function coveredKeys () {
  const covered = new Map()
  for (const key of GM_listValues()) {
    if (!key.startsWith(REMOVED_PREFIX) || isKeptSlot(key)) continue
    const id = key.slice(REMOVED_PREFIX.length)
    const removal = loadEnveloped(gmStore, { key, read: (data) => (isPlainObject(data) && Number.isFinite(data.time) && Array.isArray(data.keys) ? data : undefined) }).value
    if (!removal) continue
    // The one read that writes: a marker saved before holds the whole replay, and is shrunk to its mark here, once (#1944).
    const moves = typeof removal.moves === 'string' ? movesMark(removal.moves) : removal.moves
    if (moves !== removal.moves && moves !== null) saveEnveloped(gmStore, key, { ...removal, moves })
    removal.keys.forEach((/** @type {string} */ covers) => covered.set(covers, { id, time: removal.time, moves }))
  }
  return covered
}

/** @typedef {{ id: string, saved: [string, unknown][] }} Removed what a removal took, for Undo to put back */
// Leaves a marker so the copier does not copy the puzzle again. SudokuPad's own save and Text Anywhere's notes, in the site's storage, are not touched.
/** @param {Pick<Row, 'id' | 'href' | 'time'>[]} rows @returns {Removed[]} */
export function removePuzzles (rows) {
  return rows.map(({ id, href, time }) => {
    const keys = puzzleSavedKeys(id, href)
    const own = [...keys, recordKey(id), PICTURE_PREFIX + id, pendingKey(id)]
    const saved = own.flatMap((key) => { const raw = gmStore.getData(key); return raw === null ? [] : [/** @type {[string, unknown]} */([key, raw])] })
    // What the removal covers is the newer of the copy and SudokuPad's own save, which the copy may not have caught up with.
    const current = savedText(progressKey(id))
    const currentTime = savedTimeOf(progressKey(id))
    const [text, covers] = current !== null && currentTime !== null && currentTime > time ? [current, currentTime] : [backupOf(progressKey(id))?.text, time]
    own.forEach((key) => { budget.remove(key); refused.delete(key) })
    // After the deletes, so the marker finds the room they made.
    saveEnveloped(gmStore, removedKey(id), { time: covers, keys, moves: text == null ? null : movesMark(text) })
    return { id, saved }
  })
}

// Puts back what a removal took, except a value the puzzle has been saved again under since. A puzzle whose values the limit will not take
// back is left removed, as it was, with its marker, and its id is returned.
/** @param {Removed[]} removed @returns {string[]} the ids of the puzzles that did not come back */
export function undoRemoval (removed) {
  const failed = []
  for (const { id, saved } of removed) {
    /** @type {string[]} */
    const written = []
    const restored = saved.every(([key, raw]) => {
      if (GM_getValue(key, null) !== null) return true
      const taken = budget.write(key, raw)
      if (taken) written.push(key)
      return taken
    })
    if (restored) budget.remove(removedKey(id))
    else {
      written.forEach((key) => budget.remove(key))
      failed.push(id)
    }
  }
  return failed
}

// A puzzle's entry in the file: no picture; undefined without saved progress.
/** @param {string} id @returns {PuzzleEntry | undefined} */
export function entryOf (id) {
  const [progressName, notesName, changesName] = puzzleSavedKeys(id, '')
  const progress = backupOf(progressName)
  if (!progress) return undefined
  const notes = backupOf(notesName)
  const changes = backupOf(changesName)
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
    if (!budget.fits(writes, WARN_BYTES)) break
    // A copy the full storage refused earlier is not tried again over what the file brought.
    writes.forEach(([key, value]) => {
      const loadedTime = /** @type {any} */ (value).data?.time
      budget.write(key, value)
      // Only a refused progress no newer than the loaded one: a newer one is still the copy to make.
      if (!isProgress(key) || !(/** @type {any} */ (refused.get(key))?.data?.time > loadedTime)) refused.delete(key)
    })
    budget.remove(removedKey(puzzle.id))
    loaded++
  }
  // A copy loaded over SudokuPad's newer save is made from that save again now: a running copier, in this tab or another, has seen its text and would pass it by (#2155).
  copier(new Set())()
  return { loaded, total: puzzles.length }
}

// The values that change when `held` becomes `merged`, as stored.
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
  // later visit tells from a newer board.
  /** @param {string} key */
  const awaitsAnswer = (key) => {
    const owner = isProgress(key) ? key : ownerProgressKey(key)
    const waiting = owner === null ? undefined : pendingTime(puzzleIdOf(owner))
    return waiting !== undefined && waiting === backupOf(/** @type {string} */ (owner))?.time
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
      const next = nextCopy(key, text, backupOf(key), Date.now(), removal)
      if (next) saveEnveloped(gmStore, key, next)
      if (removal && next && isProgress(key)) {
        budget.remove(removedKey(removal.id))
        dropped = true
      }
      if (!removal || next) seen.set(key, text)
    }
    return dropped
  }
  return () => {
    // A refused write of a puzzle another tab has removed since is not tried again: the pass copies from the saved value, which reads the marker (#2147).
    const covered = coveredKeys()
    const removedIds = new Set([...covered.values()].map(({ id }) => id))
    for (const key of [...refused.keys()]) if (covered.has(key) || [...removedIds].some((id) => [recordKey(id), PICTURE_PREFIX + id, pendingKey(id)].includes(key))) refused.delete(key)
    for (const [key, value] of refused) gmStore.setData(key, value)
    if (pass(covered)) pass()
  }
}

// Stops at the first write the browser refuses; returns how many were written.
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

// The `time` of a copy whose restore bar has not been answered (one loaded from a file, or one the bar was shown for), kept until it is.
/** @param {string} puzzleId */
const pendingKey = (puzzleId) => `loaded_copy_${puzzleId}`
/** @param {string} puzzleId @returns {number | undefined} */
export const pendingTime = (puzzleId) => loadEnveloped(gmStore, { key: pendingKey(puzzleId), read: (data) => (Number.isFinite(data) ? data : undefined) }).value
/** @param {string} puzzleId @param {number} time */
export const markPending = (puzzleId, time) => saveEnveloped(gmStore, pendingKey(puzzleId), time)
/** @param {string} puzzleId */
export const answerPending = (puzzleId) => budget.remove(pendingKey(puzzleId))

// The `time` of the copy whose offer was dismissed, so the same copy is not offered at every visit: a restarted puzzle has no saved progress.
/** @param {string} key */
const dismissedKey = (key) => `dismissed_copy_${key}`
/** @param {string} key */
export const dismissedTime = (key) => loadEnveloped(gmStore, { key: dismissedKey(key), read: (data) => (Number.isFinite(data) ? data : undefined) }).value ?? 0
/** @param {string} key @param {number} time */
export const rememberDismissed = (key, time) => saveEnveloped(gmStore, dismissedKey(key), time)
