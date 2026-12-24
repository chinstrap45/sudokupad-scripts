// Which Undo SudokuPad gives to a Restart. Its Undo on an empty undo stack loads the board kept from before the last Restart,
// `app.preRestartSavedProgress`, which it keeps only when something was entered (docs/research/sudokupad-custom-tool.md § Saving the notes).
// A script may act in its own 'restarted' handler, so the stack the Restart leaves is read once every handler has run, and an Undo that finds
// no more than that on it is the Restart's. A reset or a load starts the count again. `wrap` is the caller's guard for the listeners.
/**
 * @param {SudokuPadApp} app
 * @param {(handler: (...args: any[]) => void) => (...args: any[]) => unknown} wrap
 */
export function trackRestartUndo (app, wrap) {
  let restartLength = 0
  const atRestart = () => app.puzzle.undoStack.length <= restartLength
  // SudokuPad makes a new board object at a Restart only when something was entered; with nothing entered it keeps the one from before the earlier Restart.
  let keptBoard = app.preRestartSavedProgress
  let sameBoard = true
  app.on('restarted', wrap(() => {
    sameBoard = app.preRestartSavedProgress === keptBoard
    keptBoard = app.preRestartSavedProgress
    queueMicrotask(wrap(() => { restartLength = app.puzzle.undoStack.length }))
  }))
  const forgetRestart = wrap(() => { restartLength = 0 })
  for (const event of ['reset', 'progressloaded']) app.puzzle.on(event, forgetRestart)
  return { loadsBoard: () => atRestart() && app.preRestartSavedProgress !== undefined, sameBoard: () => sameBoard }
}
