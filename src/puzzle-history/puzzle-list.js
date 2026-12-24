// The puzzle list: its rows, how a row's state is told, its tabs, search, sorts and dates. Pure.
import { isProgress, puzzleIdOf, shortidOf } from './copies.js'
/** @import { Copy } from './copies.js' */

/** @typedef {{ title?: string, setter?: string, link?: string, solved?: boolean, lookup?: { shortid: string, title: string, setter: string } }} PuzzleRecord what was seen of a puzzle while it was open, and what SudokuPad answered Find missing titles */
/** @typedef {{ level: number, estimated: boolean }} Difficulty Logic Masters' difficulty from 1 to `MAX_LEVEL`: players' rating, or `estimated`, the setter's */
/** @typedef {{ id: string, title: string, setter: string, href: string, shortid?: string, asked?: boolean, failed?: boolean, state: 'Solved' | 'In progress' | 'Not known', time: number, difficulty?: Difficulty }} Row */

// The hosts the script's header matches for SudokuPad, so a link to one of them opens with the script running.
export const SUDOKUPAD_HOST = /(^|\.)(sudokupad\.app|crackingthecryptic\.com)$/
// The top of Logic Masters' difficulty scale.
export const MAX_LEVEL = 5
// A puzzle last played longer ago than this is Older.
const RECENT_DAYS = 90
const DAY_MS = 24 * 60 * 60 * 1000
export const TABS = /** @type {const} */ (['Recent', 'In progress', 'Solved', 'Not known', 'Older'])
export const SORTS = /** @type {const} */ (['Last played', 'Title', 'Difficulty'])

// What was saved as a difficulty, or undefined when it is none. An earlier version saved the confirmed level alone, as a whole number.
/** @param {any} saved @returns {Difficulty | undefined} */
export function readDifficulty (saved) {
  const { level, estimated } = typeof saved === 'number' ? { level: saved, estimated: false } : saved ?? {}
  if (!Number.isInteger(level) || level < 1 || level > MAX_LEVEL || typeof estimated !== 'boolean') return undefined
  return { level, estimated }
}

// A record with a title, the empty title of an untitled puzzle included, was made with the puzzle open.
/** @param {PuzzleRecord | undefined} record @returns {Row['state']} */
export function rowState (record) {
  if (record?.solved) return 'Solved'
  return typeof record?.title === 'string' ? 'In progress' : 'Not known'
}

// One row a saved progress, newest last played first. With no recorded link, the id of the short link SudokuPad saved, or the puzzle's own.
/**
 * @param {[string, Copy][]} copies
 * @param {(puzzleId: string) => PuzzleRecord | undefined} lookUp
 * @param {(id: string) => Difficulty | undefined} saved the Logic Masters difficulty saved under a link's id
 * @returns {Row[]}
 */
export function puzzleRows (copies, lookUp, saved) {
  return copies.filter(([key]) => isProgress(key)).map(([key, copy]) => {
    const puzzleId = puzzleIdOf(key)
    const record = lookUp(puzzleId)
    // A puzzle opened by a short link saves that link's id as `shortid`, and names itself by an id of its own.
    // A damaged copy still has its row, linked by the puzzle's own id.
    const shortid = shortidOf(copy.text)
    const difficulty = (shortid && saved(shortid)) || saved(puzzleId)
    // An answer is its short id's own: the record every puzzle with no id shares may hold another link's.
    const lookup = shortid && record?.lookup?.shortid === shortid ? record.lookup : undefined
    return {
      id: puzzleId,
      ...(difficulty && { difficulty }),
      ...(lookup && { asked: true }),
      title: record?.title || lookup?.title || '',
      setter: record?.setter || lookup?.setter || '',
      ...(shortid && { shortid }),
      href: record?.link ?? `https://sudokupad.app/${encodeURI(shortid || puzzleId)}`,
      state: rowState(record),
      time: copy.time
    }
  }).sort((a, b) => b.time - a.time)
}

/**
 * @template {{ title: string, setter: string }} R
 * @param {R[]} rows
 * @param {string} query
 */
export function filterRows (rows, query) {
  const wanted = query.trim().toLowerCase()
  return rows.filter(({ title, setter }) => [title, setter].some((text) => text.toLowerCase().includes(wanted)))
}

/** @param {number} time when the puzzle was last played @param {number} now */
export const isOlder = (time, now) => now - time > RECENT_DAYS * DAY_MS

/** @param {Row} row @param {typeof TABS[number]} tab @param {number} now */
export function isInTab ({ state, time }, tab, now) {
  const older = isOlder(time, now)
  if (tab === 'Older') return older
  return !older && (tab === 'Recent' || state === tab)
}

/** @param {Row[]} rows @param {number} now @returns {Record<typeof TABS[number], number>} */
export const tabCounts = (rows, now) => /** @type {any} */ (Object.fromEntries(TABS.map((tab) => [tab, rows.filter((row) => isInTab(row, tab, now)).length])))

const ORDERS = {
  'Last played': (a, b) => b.time - a.time,
  // An untitled row goes last.
  Title: (a, b) => (Number(!a.title) - Number(!b.title)) || a.title.localeCompare(b.title, undefined, { sensitivity: 'base' }),
  // Hardest first, an unrated row last.
  Difficulty: (a, b) => (b.difficulty?.level ?? 0) - (a.difficulty?.level ?? 0)
}

// Rows that tie stay newest last played first.
/** @param {Row[]} rows @param {typeof SORTS[number]} by */
export const sortRows = (rows, by) => [...rows].sort((a, b) => ORDERS[by](a, b) || b.time - a.time)

/** @param {number} time @param {number} now */
export function relativeDate (time, now) {
  const startOfDay = (ms) => new Date(ms).setHours(0, 0, 0, 0)
  // Rounded, since a day that a clock change falls in is not 24 hours.
  const days = Math.round((startOfDay(now) - startOfDay(time)) / DAY_MS)
  if (days < 1) return 'Today'
  if (days === 1) return 'Yesterday'
  if (days < 7) return `${days} days ago`
  if (days < 30) return `${Math.floor(days / 7)} wk ago`
  if (days < 365) return `${Math.max(1, Math.floor(days / 30))} mo ago`
  return `${Math.floor(days / 365)} yr ago`
}
