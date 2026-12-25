// Opening a puzzle with saved progress replays every saved move with SudokuPad's rendering off, and SudokuPad's Conflict Checker feature runs a full check
// (`Framework.app.check({ checkConflicts: true })`) after each value or mark of it, though nothing is drawn until the end (docs/research/large-puzzle-speed.md).
// While the replay is playing and the rendering is off, that check is skipped, and one check when the replay is done gives the final errors: only saved progress gets one of the
// feature's own (on `progressloaded`), not a jump of the Replay tool or a blank Screenshot. SudokuPad's undo turns the rendering back on, so it is turned off again until the replay
// ends. A replay at a visible speed has its rendering on, so it checks as SudokuPad does.

/**
 * Whether a conflict check is skipped now: a replay is playing with SudokuPad's cell rendering off.
 * @param {{ replayPlaying: unknown, cellRendering: unknown }} state
 */
export const skipsCheck = ({ replayPlaying, cellRendering }) => replayPlaying === true && cellRendering === false

/**
 * @param {ReturnType<typeof import('../../lib/sudokupad.js').createGuard>['features'][string]} guarded the guard's `fastReopen` feature
 * @param {any} checker SudokuPad's Conflict Checker feature, `Framework.features.conflictchecker`
 * @param {any} app SudokuPad's app
 * @param {() => unknown} isOn read at each call, so the wrapper stays when the switch is off
 */
export function skipReplayChecks (guarded, checker, app, isOn) {
  const skips = () => isOn() && skipsCheck({ replayPlaying: app.puzzle.replayPlaying, cellRendering: app.cellRendering })
  let skipped = false
  guarded.wrap(checker, 'checkConflicts', (stock) => {
    if (!skips()) return stock()
    skipped = true
  })
  guarded.wrap(app.puzzle, 'execUndo', (stock) => {
    const hidden = skips()
    const undone = stock()
    if (hidden) app.disableRendering()
    return undone
  })
  app.puzzle.on('replaydone', guarded.bind(() => {
    if (!skipped) return
    skipped = false
    checker.checkConflicts()
  }))
}
