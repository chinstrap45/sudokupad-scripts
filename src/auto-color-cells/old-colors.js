// Versions before the script had a layer of its own put its colors on the cells, as the player's are, so a puzzle's saved progress can hold them. They come off once, as the puzzle opens.
import { isNoMove } from '../../lib/replay-entries.js'
import { progressKey, savedTime } from '../../lib/saved-progress.js'
import { oldColorSteps, toPlanCell } from './color-plan.js'

/** @typedef {import('./types.js').Session} Session */
/** @typedef {import('./types.js').App} App */

// A color saved since then is the player's; one saved before it can be the script's.
/**
 * @param {Session} session
 * @param {App} app
 */
function savedBeforeLayer (session, app) {
  const since = session.layerSince()
  const saved = globalThis.localStorage.getItem(progressKey(app.puzzle.puzzleId))
  const time = saved === null ? null : savedTime(saved)
  return since !== null && time !== null && time < since
}

/**
 * @param {Session} session
 * @param {App} app
 */
export function takeOffOldColors (session, app) {
  session.oldColors.run(() => {
    const { puzzle } = app
    // An action empties the redo stack, so a board with moves to redo keeps its colors.
    if (!savedBeforeLayer(session, app) || !puzzle.redoStack.map(String).every(isNoMove)) return
    const { cells } = puzzle
    const { profiles, active } = session.loadState()
    const steps = oldColorSteps(profiles, active, cells.map(toPlanCell))
    if (steps.length === 0) return
    const selection = [...puzzle.selectedCells]
    // SudokuPad undoes everything between groupstart and groupend in one step.
    app.act({ type: 'groupstart' })
    try {
      steps.forEach(({ type, arg, indices }) => {
        app.deselect()
        app.select(indices.map((i) => cells[i]))
        app.act({ type, arg })
      })
    } finally {
      app.deselect()
      if (selection.length > 0) app.select(selection)
      app.act({ type: 'groupend' })
    }
    // Saved at once: the save's new time is what keeps this from happening again, and SudokuPad's own save, a second later, would go under whatever puzzle is open by then.
    puzzle.saveProgress(true)
  })
}
