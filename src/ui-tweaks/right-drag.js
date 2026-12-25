// SudokuPad's Large Puzzle UI pans on a right-drag at every zoom, because its size guard compares with a limit that is never reached
// (docs/research/large-puzzle-ui-right-drag.md). The feature reads its handlers off `this` each time it adds or removes one, so a wrapper put there before any pan starts is
// the one both calls see. Wrapping `handleMousemove`, not listening on `window`, leaves `mousedown` and `mouseup` alone, so a right click still reaches the scripts; at zoom 1
// the moves the feature's handler used to stop reach the page too. `isOn` is read at each call, so the wrapper stays when the option is off. Returns `recentre`.
/**
 * @param {any} feature
 * @param {() => unknown} isOn
 */
export function limitRightDrag (feature, isOn) {
  const { handleMousemove, handleZoomInOut } = feature
  const atZoom1 = () => isOn() && feature.zoomLevel <= 1
  // `panPos` exists only once the setting has been turned on (docs/research/large-puzzle-ui-right-drag.md).
  const recentre = () => {
    if (!atZoom1() || !feature.panPos) return
    feature.panPos = [0, 0]
    feature.updateTransform()
  }
  /** @param {any[]} args the stock handler's own arguments, passed on whole */
  feature.handleMousemove = function (...args) {
    if (!atZoom1()) return handleMousemove.apply(this, args)
  }
  // A zoom back to 1 puts the board at the centre, so a pan made while zoomed in never stays at zoom 1.
  /** @param {any[]} args the stock handler's own arguments, passed on whole */
  feature.handleZoomInOut = function (...args) {
    const result = handleZoomInOut.apply(this, args)
    recentre()
    return result
  }
  return recentre
}
