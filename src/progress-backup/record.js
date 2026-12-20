// What Progress Backup records of a puzzle while it is open: its title, setter and link, and that SudokuPad said it is solved.
import { saveRecord } from './backups.js'

/** @typedef {ReturnType<typeof import('../../lib/sudokupad.js').createGuard>} Guard */

/** @param {Guard} guard */
export function recordPuzzles (guard) {
  const feature = guard.features.records
  const { app } = Framework
  // SudokuPad saves a puzzle's progress under this same text, `undefined` for one with no id.
  const record = (seen) => saveRecord(String(app.puzzle.puzzleId), seen)
  const opened = () => {
    const puzzle = app.puzzle.currentPuzzle
    if (puzzle) record({ title: String(puzzle.title ?? ''), setter: String(puzzle.author ?? ''), link: window.location.href })
  }
  // `dialognoerrors` follows a check that found no error. With no solution and a sudoku conflict the dialog does not claim a solve.
  app.on('dialognoerrors', feature.bind(() => { if (app.puzzle.hasSolution() || !app.puzzle.sudokuConflict) record({ solved: true }) }))
  // `dialogsolved` is the "already solved" dialog, which a reload shows only with SudokuPad's Hide Already Solved on.
  app.on('dialogsolved', feature.bind(() => record({ solved: true })))
  app.puzzle.on('loaded', feature.bind(opened))
  // The puzzle may have loaded before this ran, and its "already solved" dialog been shown: SudokuPad shows it on this condition.
  opened()
  if (app.puzzle.currentPuzzle && Framework.getSetting('hidesolved') && app.puzzle.isCompleted()) record({ solved: true })
}
