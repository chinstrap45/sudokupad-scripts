// The file Puzzle History saves puzzles to and loads them from: its format, what a read refuses and how a puzzle in the file joins one in the
// list. Pure. Everything in a file is text from outside, so a value of the wrong kind makes the file unreadable and a link is checked.
import { isPlainObject } from '../../lib/basics.js'
import { STORE_VERSION } from '../../lib/store.js'
import { savedTime } from './copies.js'
import { readDifficulty } from './puzzle-list.js'
/** @import { Copy } from './copies.js' */
/** @import { Difficulty } from './puzzle-list.js' */

// What marks a file as this script's.
export const FILE_APP = 'puzzle-history'
/** @typedef {{ title?: string, setter?: string, link?: string, solved?: boolean, lookup?: { shortid: string, title: string, setter: string } }} FileRecord */
/** @typedef {{ id: string, progress: Copy, notes?: Copy, changes?: Copy, record: FileRecord, difficulty?: Difficulty }} PuzzleEntry one puzzle: its copies, record and difficulty, and no picture */

/** @param {number} now the file's name: puzzle-history-2026-12-22.json, by the date on this computer */
export function fileName (now) {
  const day = new Date(now)
  const part = (number) => String(number).padStart(2, '0')
  return `puzzle-history-${day.getFullYear()}-${part(day.getMonth() + 1)}-${part(day.getDate())}.json`
}

/** @param {PuzzleEntry[]} puzzles @param {number} now */
export const fileText = (puzzles, now) => JSON.stringify({ app: FILE_APP, v: STORE_VERSION, saved: new Date(now).toISOString(), puzzles })

// The hosts a puzzle's link can have: the ones the script runs on for SudokuPad, which a link recorded as a puzzle was open has.
const HOSTS = ['sudokupad.app', 'crackingthecryptic.com']
/** @param {string} link */
export function isPuzzleLink (link) {
  try {
    const { protocol, hostname } = new URL(link)
    return protocol === 'https:' && HOSTS.some((host) => hostname === host || hostname.endsWith(`.${host}`))
  } catch {
    return false
  }
}

const isText = (value) => typeof value === 'string'
const filedCopy = (saved) => (isPlainObject(saved) && isText(saved.text) && Number.isFinite(saved.time) ? { text: saved.text, time: saved.time } : undefined)

// The record the file holds, or undefined when a field is of the wrong kind. A link that is no puzzle's is left out.
/** @returns {FileRecord | undefined} */
function readRecord (saved) {
  if (!isPlainObject(saved)) return undefined
  const { title, setter, link, solved, lookup } = saved
  if ([title, setter, link].some((field) => field !== undefined && !isText(field)) || (solved !== undefined && typeof solved !== 'boolean')) return undefined
  const asked = lookup !== undefined && (isPlainObject(lookup) && [lookup.shortid, lookup.title, lookup.setter].every(isText)) ? { shortid: lookup.shortid, title: lookup.title, setter: lookup.setter } : undefined
  if (lookup !== undefined && !asked) return undefined
  return { ...(title !== undefined && { title }), ...(setter !== undefined && { setter }), ...(link !== undefined && isPuzzleLink(link) && { link }), ...(solved && { solved }), ...(asked && { lookup: asked }) }
}

/** @returns {PuzzleEntry | undefined} */
function readPuzzle (saved) {
  if (!isPlainObject(saved) || !isText(saved.id) || saved.id === '') return undefined
  const progress = filedCopy(saved.progress)
  const record = readRecord(saved.record ?? {})
  const optional = ['notes', 'changes'].map((name) => (saved[name] === undefined ? null : filedCopy(saved[name])))
  const difficulty = saved.difficulty === undefined ? null : readDifficulty(saved.difficulty)
  // A progress that is no saved progress of SudokuPad's could never be restored.
  if (!progress || savedTime(progress.text) !== progress.time || !record || optional.includes(undefined) || difficulty === undefined) return undefined
  const [notes, changes] = optional
  return { id: saved.id, progress, record, ...(notes && { notes }), ...(changes && { changes }), ...(difficulty && { difficulty }) }
}

/**
 * What a file holds: its puzzles, or why none of it can be used. A puzzle listed twice counts once, the one with the newer progress.
 * @param {string} text
 * @returns {{ puzzles: PuzzleEntry[] } | { problem: 'not ours' | 'later version' | 'damaged' }}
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
  if (read.includes(undefined)) return { problem: 'damaged' }
  const byId = new Map()
  for (const puzzle of /** @type {PuzzleEntry[]} */ (read)) {
    const had = byId.get(puzzle.id)
    if (!had || puzzle.progress.time > had.progress.time) byId.set(puzzle.id, puzzle)
  }
  return { puzzles: [...byId.values()] }
}

// The first text a field has, an empty one only when that is all there is.
const firstText = (...texts) => texts.find((text) => text) ?? texts.find(isText)

/**
 * The puzzle as it is once `incoming` joins `held`. The newer saved progress stays, and its notes with it: when it has none, the notes the list
 * holds stay and the others are not added. Solved in either stays solved, and a title, setter, link or difficulty missing from one comes from the other.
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
  const notes = winner.notes ?? held.notes
  const changes = winner.changes ?? held.changes
  const difficulty = winner.difficulty ?? other.difficulty
  return {
    id: held.id,
    progress: winner.progress,
    ...(notes && { notes }),
    ...(changes && { changes }),
    record: { ...(title !== undefined && { title }), ...(setter !== undefined && { setter }), ...(link !== undefined && { link }), ...((a.solved || b.solved) && { solved: true }), ...(lookup && { lookup }) },
    ...(difficulty && { difficulty })
  }
}

// The words for a file that could not be loaded.
export const PROBLEMS = {
  'not ours': 'That is not a Puzzle History file, or it was cut short. Nothing was loaded.',
  damaged: 'That Puzzle History file is damaged. Nothing was loaded.',
  'later version': 'That file was saved by a later version of Puzzle History. Update the script to load it. Nothing was loaded.'
}
