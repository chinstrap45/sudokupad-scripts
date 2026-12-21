// The puzzle list: its rows, how a row's state is told and what a search keeps. Pure.
import { isProgress, puzzleIdOf } from './copies.js'
/** @import { Copy } from './copies.js' */

/** @typedef {{ title?: string, setter?: string, link?: string, solved?: boolean }} PuzzleRecord what was seen of a puzzle while it was open */
/** @typedef {{ title: string, setter: string, href: string, state: 'Solved' | 'In progress' | 'Not known', time: number, difficulty?: number }} Row */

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
 * @param {(id: string) => number | undefined} saved the Logic Masters difficulty saved under a link's id
 * @returns {Row[]}
 */
export function puzzleRows (copies, lookUp, saved) {
  return copies.filter(([key]) => isProgress(key)).map(([key, copy]) => {
    const puzzleId = puzzleIdOf(key)
    const record = lookUp(puzzleId)
    // A puzzle opened by a short link saves that link's id as `shortid`, and names itself by an id of its own.
    let shortid
    try {
      shortid = JSON.parse(copy.text)?.shortid
    } catch (error) {
      // A damaged copy still has its row, linked by the puzzle's own id.
      console.warn(`progress-backup: the saved progress ${key} is not JSON:`, error)
    }
    const difficulty = (shortid && saved(shortid)) || saved(puzzleId)
    return {
      ...(difficulty && { difficulty }),
      title: record?.title ?? '',
      setter: record?.setter ?? '',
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
