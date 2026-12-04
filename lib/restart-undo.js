/* eslint-disable no-unused-vars */
// Which Undo SudokuPad gives to a Restart. Its Undo on an empty undo stack loads the board kept from before the last Restart,
// `app.preRestartSavedProgress`, which it keeps only when something was entered (docs/research/sudokupad-custom-tool.md § Saving the notes).
// A script may act in its own 'restarted' handler, so the stack the Restart leaves is read once every handler has run, and an Undo that finds
// no more than that on it is the Restart's. A reset or a load starts the count again. `wrap` is the caller's guard for the listeners.
/**
 * @param {SudokuPadApp} app
 * @param {(handler: (...args: any[]) => void) => (...args: any[]) => unknown} wrap
 */
function trackRestartUndo (app, wrap) {
  let restartLength = 0
  const atRestart = () => app.puzzle.undoStack.length <= restartLength
  // SudokuPad triggers `act` after the action, so what the stack was before an Undo is read off the event before it.
  let wasAtRestart = false
  const read = () => { wasAtRestart = atRestart() }
  const callbacks = []
  app.on('restarted', wrap(() => queueMicrotask(() => { restartLength = app.puzzle.undoStack.length; read() })))
  const forgetRestart = wrap(() => { restartLength = 0; read() })
  for (const event of ['reset', 'progressloaded']) app.puzzle.on(event, forgetRestart)
  app.puzzle.on('act', wrap((_, action) => {
    const was = wasAtRestart
    read()
    if (action?.type === 'undo' && was) callbacks.forEach((fn) => fn())
  }))
  return {
    loadsBoard: () => atRestart() && app.preRestartSavedProgress !== undefined,
    // `fn` runs after the Undo that found the stack where the Restart left it, whether or not that Undo loaded a board.
    onRestartUndo: (fn) => { callbacks.push(fn) }
  }
}
