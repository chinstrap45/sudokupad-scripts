// SudokuPad's Large Puzzle UI pans on a right-drag at every zoom, because its size guard compares with a limit that is never reached
// (docs/research/large-puzzle-ui-right-drag.md). The feature reads its handlers off `this` each time it adds or removes one, so a wrapper put there before any pan starts is
// the one both calls see. Wrapping `handleMousemove`, not listening on `window`, leaves `mousedown` and `mouseup` alone, so a right click still reaches the scripts; at zoom 1
// the moves the feature's handler used to stop reach the page too. `isOn` is read at each call, so the wrapper stays when the option is off.
// Two scripts can limit the same board: the second wrapper calls the first through `stock`, so a move is stopped when either is on, and the board is free only when both are off.
// The wrappers go through the guard (ADR 0006): when one fails, the feature is off for this script and SudokuPad's own drag and zoom run. Returns `recentre`.
/**
 * @param {Feature} guarded the guard's feature for this limit
 * @param {any} feature SudokuPad's Large Puzzle feature
 * @param {() => unknown} isOn
 */
export function limitRightDrag (guarded, feature, isOn) {
  const atZoom1 = () => isOn() && feature.zoomLevel <= 1
  // `panPos` exists only once the setting has been turned on (docs/research/large-puzzle-ui-right-drag.md).
  const centre = () => {
    if (!atZoom1() || !feature.panPos) return
    feature.panPos = [0, 0]
    feature.updateTransform()
  }
  guarded.wrap(feature, 'handleMousemove', (stock, ...args) => {
    if (!atZoom1()) return stock(...args)
  })
  // A zoom back to 1 puts the board at the centre, so a pan made while zoomed in never stays at zoom 1.
  guarded.wrap(feature, 'handleZoomInOut', (stock, ...args) => {
    const result = stock(...args)
    centre()
    return result
  })
  return () => guarded.run(centre)
}

// On the page's root while an always-on limit (Large Puzzle Tools' board lock) holds, so a script whose switch for the same limit can change nothing says so.
const LOCK_ATTRIBUTE = 'data-sudokupad-scripts-board-lock'
export const boardIsLocked = (doc = document) => doc.documentElement.hasAttribute(LOCK_ATTRIBUTE)
/**
 * The limit, always on.
 * @param {Feature} guarded
 * @param {any} feature SudokuPad's Large Puzzle feature
 * @param {Document} [doc]
 */
export function lockBoard (guarded, feature, doc = document) {
  limitRightDrag(guarded, feature, () => true)
  doc.documentElement.setAttribute(LOCK_ATTRIBUTE, '')
  guarded.onSkip(() => doc.documentElement.removeAttribute(LOCK_ATTRIBUTE))
}
