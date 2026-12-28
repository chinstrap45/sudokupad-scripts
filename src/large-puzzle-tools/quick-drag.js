// While the Large Puzzle UI pans, its `handleMousemove` keeps every move from SudokuPad's app, so 500 ms after the press (`App.LongInputTimeout`) the app finds the pointer where
// it was pressed, takes the drag for a press and hold and compares every cell with the pressed one (`Puzzle.smartSelectCell`): a freeze of about 500 ms on a board of 4,941 cells.
// For the same reason the drag counts as the first press of a double press. Once a press pans, both waits are ended.

/**
 * @param {Guard['features'][string]} guarded the guard's `quickDrag` feature
 * @param {any} feature SudokuPad's Large Puzzle feature
 * @param {any} app SudokuPad's app
 * @param {() => unknown} isOn read at each call, so the wrapper stays when the switch is off
 */
export function endPressOnPan (guarded, feature, app, isOn) {
  guarded.wrap(feature, 'handleMousemove', (stock, ...args) => {
    const panned = feature.hasPanned
    stock(...args)
    // `specialInputPos` is where the app's last press was: with none, there is no wait to end.
    if (panned || !feature.hasPanned || !isOn() || !app.specialInputPos) return
    if (app.longInputTimoutId === undefined || app.waitingForDoubleInput === undefined) throw new Error('SudokuPad no longer keeps its press and hold in longInputTimoutId and waitingForDoubleInput')
    clearTimeout(app.longInputTimoutId)
    app.waitingForDoubleInput = false
  })
}
