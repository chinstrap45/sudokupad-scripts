// The puzzle list: its rows, how a row's state is told and what a search keeps. Pure.
import { isProgress, puzzleIdOf } from './copies.js'
/** @import { Copy } from './copies.js' */

/** @typedef {{ title?: string, setter?: string, link?: string, solved?: boolean }} PuzzleRecord what was seen of a puzzle while it was open */
/** @typedef {{ title: string, setter: string, href: string, state: 'solved' | 'in progress' | 'not known', time: number }} Row */

// A record with a title, the empty title of an untitled puzzle included, was made with the puzzle open.
/** @param {PuzzleRecord | undefined} record @returns {Row['state']} */
export function rowState (record) {
  if (record?.solved) return 'solved'
  return typeof record?.title === 'string' ? 'in progress' : 'not known'
}

// One row a saved progress, newest last played first. With no recorded link, the id of the short link SudokuPad saved, or the puzzle's own.
/**
 * @param {[string, Copy][]} copies
 * @param {(puzzleId: string) => PuzzleRecord | undefined} recordOf
 * @returns {Row[]}
 */
export function puzzleRows (copies, recordOf) {
  return copies.filter(([key]) => isProgress(key)).map(([key, copy]) => {
    const puzzleId = puzzleIdOf(key)
    const record = recordOf(puzzleId)
    return {
      title: record?.title ?? '',
      setter: record?.setter ?? '',
      href: record?.link ?? `https://sudokupad.app/${encodeURI(JSON.parse(copy.text).shortid ?? puzzleId)}`,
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
