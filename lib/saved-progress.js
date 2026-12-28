// SudokuPad's saved progress of a puzzle, one localStorage value each.
import { isPlainObject } from './basics.js'

export const PROGRESS_PREFIX = 'progress_'
/** @param {string} puzzleId */
export const progressKey = (puzzleId) => PROGRESS_PREFIX + puzzleId

// A saved progress as an object, or null, with one warning, for a text that is not JSON or holds no object.
/** @param {string} text @returns {Record<string, any> | null} */
export function readProgress (text) {
  try {
    const progress = JSON.parse(text)
    if (isPlainObject(progress)) return progress
    console.warn('sudokupad-scripts: a saved progress is not an object:', text)
  } catch (error) {
    console.warn('sudokupad-scripts: a saved progress is not JSON:', error)
  }
  return null
}

// When SudokuPad saved a progress, in ms since 1970, or null for a text that does not say.
/** @param {string} text @returns {number | null} */
export function savedTime (text) {
  const time = readProgress(text)?.time
  return Number.isFinite(time) ? time : null
}
