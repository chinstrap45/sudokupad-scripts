// What Puzzle History records of a puzzle while it is open: its title, setter and link, and that SudokuPad said it is solved.
import { backupOf, recordOf, saveRecord } from './backups.js'
import { progressKey } from './copies.js'

/** @typedef {ReturnType<typeof import('../../lib/sudokupad.js').createGuard>} Guard */

// Returns a function that writes the open puzzle's record again when it has a copy and no record with a link: Remove deletes the record, and a
// move made since brings the copy back but loads nothing that would write it (#1945). A removed puzzle with no copy keeps no record.
/** @param {Guard} guard */
export function recordPuzzles (guard) {
  const feature = guard.features.records
  const { app } = Framework
  // SudokuPad saves a puzzle's progress under this same text, `undefined` for one with no id.
  const record = (seen) => saveRecord(String(app.puzzle.puzzleId), seen)
  const opened = () => {
    const puzzle = app.puzzle.currentPuzzle
    if (!puzzle) return
    const link = window.location.href
    // Every puzzle with no id shares one record, so another one opened by a different link starts unsolved. A puzzle with an id keeps `solved` through any URL.
    const recordedLink = recordOf(String(app.puzzle.puzzleId))?.link
    const otherIdlessPuzzle = app.puzzle.puzzleId === undefined && recordedLink !== undefined && recordedLink !== link
    record({ title: String(puzzle.title ?? ''), setter: String(puzzle.author ?? ''), link, ...(otherIdlessPuzzle && { solved: false }) })
  }
  // `dialognoerrors` follows a check that found no error. With no solution and a sudoku conflict the dialog does not claim a solve.
  app.on('dialognoerrors', feature.bind(() => { if (app.puzzle.hasSolution() || !app.puzzle.sudokuConflict) record({ solved: true }) }))
  // `dialogsolved` is the "already solved" dialog, which a reload shows only with SudokuPad's Hide Already Solved on.
  app.on('dialogsolved', feature.bind(() => record({ solved: true })))
  app.puzzle.on('loaded', feature.bind(opened))
  // The puzzle may have loaded before this ran, and its "already solved" dialog been shown: SudokuPad shows it on this condition.
  opened()
  if (app.puzzle.currentPuzzle && Framework.getSetting('hidesolved') && app.puzzle.isCompleted()) record({ solved: true })
  return feature.bind(() => {
    const id = String(app.puzzle.puzzleId)
    if (backupOf(progressKey(id)) && recordOf(id)?.link === undefined) opened()
  })
}
