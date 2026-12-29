import { isRefusedWrite } from '../../lib/sudokupad.js'

// SudokuPad saves about 1 s after the last move. Returns a function that has it save now, only when this tab has a move whose save it still waits
// to make: a save forced from an idle tab would write its older board over a newer tab's. It returns true when the browser had no room for that save.
/** @param {Guard} guard @returns {() => boolean} */
export function saveUnsavedMove (guard) {
  const feature = guard.features.unsavedMove
  const { puzzle } = Framework.app
  let waiting = false
  // Not SudokuPad's `act` event: it also comes for each saved move played back as a puzzle loads, and for an Undo with nothing to undo.
  feature.wrap(puzzle, 'saveProgress', (/** @type {any} */ stock, /** @type {any[]} */ ...args) => {
    // While moves are played back SudokuPad saves nothing.
    if (!puzzle.replayPlaying) waiting = true
    return stock(...args)
  })
  puzzle.on('progresssaved', feature.bind(() => { waiting = false }))
  // A move belongs to the puzzle it was made on.
  puzzle.on('loaded', feature.bind(() => { waiting = false }))
  return feature.bind(() => {
    if (!waiting) return false
    try {
      puzzle.saveProgress(true)
      return false
    } catch (error) {
      if (!isRefusedWrite(error)) throw error
      console.warn('puzzle-history: the browser has no room for the last move, so the list is without it:', error)
      return true
    }
  }, () => false)
}
