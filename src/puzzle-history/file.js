// Everything in a file is text from outside, so a value of the wrong kind makes the file unreadable and a link is checked.
import { isPlainObject } from '../../lib/basics.js'
import { savedTime } from '../../lib/saved-progress.js'
import { STORE_VERSION } from '../../lib/store.js'
import { noteColorsOf, notesAreDeleted } from './copies.js'
import { readDifficulty, SUDOKUPAD_HOST } from './puzzle-list.js'
/** @import { Copy } from './copies.js' */
/** @import { Difficulty } from './puzzle-list.js' */

const FILE_APP = 'puzzle-history'
/** @typedef {{ title?: string, setter?: string, link?: string, solved?: boolean, lookup?: { shortid: string, title: string, setter: string } }} FileRecord */
/** @typedef {{ id: string, progress: Copy, notes?: Copy, changes?: Copy, record: FileRecord, difficulty?: Difficulty }} PuzzleEntry one puzzle: its copies, record and difficulty, and no picture */

/** @param {number} now the file's name: puzzle-history-2026-12-22.json, by the date on this computer */
export function fileName (now) {
  const day = new Date(now)
  /** @param {number} number */
  const part = (number) => String(number).padStart(2, '0')
  return `puzzle-history-${day.getFullYear()}-${part(day.getMonth() + 1)}-${part(day.getDate())}.json`
}

// A version from before the note colors reads the puzzles and passes `noteColors` by.
/** @param {PuzzleEntry[]} puzzles @param {number} now @param {Copy} [noteColors] */
export const fileText = (puzzles, now, noteColors) => JSON.stringify({ app: FILE_APP, v: STORE_VERSION, saved: new Date(now).toISOString(), puzzles, noteColors })

/** @param {string} link */
function isPuzzleLink (link) {
  try {
    const { protocol, hostname } = new URL(link)
    return protocol === 'https:' && SUDOKUPAD_HOST.test(hostname)
  } catch {
    return false
  }
}

/**
 * @param {unknown} value
 * @returns {value is string}
 */
const isText = (value) => typeof value === 'string'

/** @param {FileRecord} fields @returns {FileRecord} */
export const compactRecord = ({ title, setter, link, solved, lookup }) => ({
  ...(title !== undefined && { title }), ...(setter !== undefined && { setter }), ...(link !== undefined && { link }), ...(solved && { solved: true }), ...(lookup && { lookup })
})
/** @param {unknown} saved */
const filedCopy = (saved) => (isPlainObject(saved) && isText(saved.text) && Number.isFinite(saved.time) ? { text: saved.text, time: saved.time } : undefined)

// Undefined when a field is of the wrong kind; a link that is no puzzle's is only left out.
/**
 * @param {unknown} saved
 * @returns {FileRecord | undefined}
 */
function readRecord (saved) {
  if (!isPlainObject(saved)) return undefined
  const { title, setter, link, solved, lookup } = saved
  if ([title, setter, link].some((field) => field !== undefined && !isText(field)) || (solved !== undefined && typeof solved !== 'boolean')) return undefined
  const asked = lookup !== undefined && (isPlainObject(lookup) && [lookup.shortid, lookup.title, lookup.setter].every(isText)) ? { shortid: lookup.shortid, title: lookup.title, setter: lookup.setter } : undefined
  if (lookup !== undefined && !asked) return undefined
  return compactRecord({ title, setter, link: link !== undefined && isPuzzleLink(link) ? link : undefined, solved, lookup: asked })
}

/**
 * @param {unknown} saved
 * @returns {PuzzleEntry | undefined}
 */
function readPuzzle (saved) {
  if (!isPlainObject(saved) || !isText(saved.id) || saved.id === '') return undefined
  const progress = filedCopy(saved.progress)
  const record = readRecord(saved.record ?? {})
  const optional = ['notes', 'changes'].map((name) => (saved[name] === undefined ? null : filedCopy(saved[name])))
  const difficulty = saved.difficulty === undefined ? null : readDifficulty(saved.difficulty)
  // A progress that is no saved progress of SudokuPad's, with its own time, could never be restored.
  if (!progress || savedTime(progress.text) !== progress.time || !record || optional.includes(undefined) || difficulty === undefined) return undefined
  const [notes, changes] = optional
  return { id: saved.id, progress, record, ...(notes && { notes }), ...(changes && { changes }), ...(difficulty && { difficulty }) }
}

/**
 * A puzzle listed twice counts once, the one with the newer progress.
 * @param {string} text
 * @returns {{ puzzles: PuzzleEntry[], noteColors?: Copy } | { problem: 'not ours' | 'later version' | 'damaged' }}
 */
export function readFile (text) {
  let saved
  try {
    saved = JSON.parse(text)
  } catch {
    return { problem: 'not ours' }
  }
  if (!isPlainObject(saved) || saved.app !== FILE_APP || !Number.isInteger(saved.v) || !Array.isArray(saved.puzzles)) return { problem: 'not ours' }
  if (saved.v > STORE_VERSION) return { problem: 'later version' }
  const read = saved.puzzles.map(readPuzzle)
  const noteColors = filedCopy(saved.noteColors)
  if (read.includes(undefined) || (saved.noteColors !== undefined && !noteColorsOf(noteColors?.text ?? null))) return { problem: 'damaged' }
  const byId = new Map()
  for (const puzzle of /** @type {PuzzleEntry[]} */ (read)) {
    const had = byId.get(puzzle.id)
    if (!had || puzzle.progress.time > had.progress.time) byId.set(puzzle.id, puzzle)
  }
  return { puzzles: [...byId.values()], ...(noteColors && { noteColors }) }
}

// The first text a field has, an empty one only when that is all there is.
/** @param {...(string | undefined)} texts */
const firstText = (...texts) => texts.find((text) => text) ?? texts.find(isText)

/**
 * The newer saved progress stays, and its notes with it: when it has none, the notes the list
 * holds stay, unless the newer one's note changes say they were deleted, and the others are not added. Solved in either stays solved, and a title, setter, link or difficulty missing from one comes from the other.
 * @param {PuzzleEntry | undefined} held
 * @param {PuzzleEntry} incoming
 * @returns {PuzzleEntry}
 */
export function mergePuzzle (held, incoming) {
  if (!held) return incoming
  const [winner, other] = incoming.progress.time > held.progress.time ? [incoming, held] : [held, incoming]
  const [a, b] = [winner.record, other.record]
  const title = firstText(a.title, b.title)
  const setter = firstText(a.setter, b.setter)
  const link = firstText(a.link, b.link)
  const lookup = a.lookup ?? b.lookup
  // The same progress in both: a copy dismissed at the restore dialog has lost its notes, and the file brings them back.
  const same = incoming.progress.time === held.progress.time ? incoming : undefined
  const deleted = winner === incoming && incoming.changes !== undefined && notesAreDeleted(incoming.progress.text, incoming.changes.text)
  const notes = winner.notes ?? (deleted ? undefined : held.notes ?? same?.notes)
  const changes = winner.changes ?? held.changes ?? same?.changes
  const difficulty = winner.difficulty ?? other.difficulty
  return {
    id: held.id,
    progress: winner.progress,
    ...(notes && { notes }),
    ...(changes && { changes }),
    record: compactRecord({ title, setter, link, solved: a.solved || b.solved, lookup }),
    ...(difficulty && { difficulty })
  }
}

export const PROBLEMS = {
  'not ours': 'That is not a Puzzle History file, or it was cut short. Nothing was loaded.',
  damaged: 'That Puzzle History file is damaged. Nothing was loaded.',
  'later version': 'That file was saved by a later version of Puzzle History. Update the script to load it. Nothing was loaded.'
}
