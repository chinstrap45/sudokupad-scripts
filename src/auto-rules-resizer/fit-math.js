export const EDGE_PX = 8
const MIN_FONT_RATIO = 0.7
const MAX_FONT_RATIO = 1.5
const REM_PX = 16
export const RULES_MIN = { width: 15 * REM_PX, height: 7 * REM_PX } // css px, where EDGE_PX is visual px
export const RULES_CORNERS = ['ur', 'dl']

/** @typedef {{ width: number, height: number }} Size */
/** @typedef {{ maxWidth: number | null, maxHeight: number | null }} SizeLimits */
/** @typedef {{ left: number, top: number, width: number, height: number }} Box */
/**
 * @typedef {Box & { boardRight: number, own: Size, column: Box, window: Size, limits: SizeLimits }} Base
 *   The pane as the automatic fit placed and sized it, before any drag: `left` and `top` in visual px, `width` and `height` in css px. The rest is what it was fitted to: the board's right
 *   edge, the pane's css size and the controls column's visual box as SudokuPad laid them out, the window and the limits.
 */
/** @typedef {{ w: number, h: number, x: number, y: number, base?: Base }} Drag A drag of the pane's corner, in visual px, and the base it was made on. */
/** @typedef {{ fontOffsetPx: number, box: Drag }} Sizing */
/** @typedef {(el: Element) => CSSStyleDeclaration} GetStyle */

// `fits` must be true up to some size and false past it.
/**
 * @param {(size: number) => boolean} fits
 * @param {number} min
 * @param {number} max
 */
function largestSize (fits, min, max) {
  let lo = min
  let hi = max
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2)
    if (fits(mid)) lo = mid
    else hi = mid - 1
  }
  return lo
}

/** @param {{ rulesTop: number, containerBottom: number, viewportBottom: number, paddingBottom: number }} edges */
function rulesRoom ({ rulesTop, containerBottom, viewportBottom, paddingBottom }) {
  return Math.max(0, Math.min(containerBottom, viewportBottom) - paddingBottom - rulesTop)
}

// `scale` is visual px per css px: SudokuPad scales the whole controls column. Nothing sits right of the pane, so the space up to the window's edge is its to take.
/** @param {{ natural: number, rulesLeft: number, scale: number, viewportWidth: number, maxWidth?: number | null }} pane */
function rulesWidth ({ natural, rulesLeft, scale, viewportWidth, maxWidth = null }) {
  if (!(scale > 0)) return natural
  const edge = Math.floor((viewportWidth - rulesLeft - EDGE_PX) / scale)
  return Math.max(natural, maxWidth === null ? edge : Math.min(edge, maxWidth))
}

/**
 * @param {(size: number) => boolean} fits
 * @param {number} ownPx
 */
function autoFontPx (fits, ownPx) {
  const floor = ownPx * MIN_FONT_RATIO
  if (fits(ownPx)) {
    const larger = largestSize(fits, Math.ceil(ownPx), Math.floor(ownPx * MAX_FONT_RATIO))
    return larger > ownPx && fits(larger) ? larger : ownPx
  }
  const px = largestSize(fits, Math.ceil(floor), Math.floor(ownPx))
  return px < ownPx && fits(px) ? px : floor
}

/**
 * @param {number} autoPx
 * @param {number} fontOffsetPx
 * @param {number} ownPx
 */
function offsetFontPx (autoPx, fontOffsetPx, ownPx) {
  return Math.min(ownPx * MAX_FONT_RATIO, Math.max(ownPx * MIN_FONT_RATIO, autoPx + fontOffsetPx))
}

// The floor and cap are products, which a font reached by adding a saved offset can miss by a rounding error.
const FONT_END_SLACK_PX = 0.01

/**
 * @param {number} fontPx
 * @param {number} ownPx
 */
const fontEndsAt = (fontPx, ownPx) => ({ smaller: fontPx - ownPx * MIN_FONT_RATIO < FONT_END_SLACK_PX, larger: ownPx * MAX_FONT_RATIO - fontPx < FONT_END_SLACK_PX })

// The pane has all the height already; `fits(width, font)` is true from some width up. Width comes first, at SudokuPad's font, then a smaller font at the widest width, then the scroll.
// Rules that fit at SudokuPad's font may grow it. Rules that scroll even at 70% get only the `readable(font)` width: a wider pane would shorten the scroll and lengthen every line.
/** @param {{ natural: number, widthLimit: number, ownPx: number, fits: (width: number, fontPx: number) => boolean, readable?: (fontPx: number) => number }} pane */
function autoPaneFit ({ natural, widthLimit: limit, ownPx, fits, readable = () => Infinity }) {
  if (!fits(limit, ownPx)) {
    const fontPx = autoFontPx((n) => fits(limit, n), ownPx)
    return { width: fits(limit, fontPx) ? limit : Math.max(natural, Math.min(limit, readable(fontPx))), fontPx }
  }
  const width = fits(natural, ownPx) ? natural : limit - largestSize((slack) => fits(limit - slack, ownPx), 0, limit - natural)
  return { width, fontPx: autoFontPx((n) => fits(width, n), ownPx) }
}

// The first press of the pen tool makes SudokuPad's number pad a fraction of a px taller, which moves and rescales the column by about as much; a row of buttons gained or lost moves it by far more.
const COLUMN_SLACK_PX = 2
/**
 * @param {Box} was
 * @param {Box} is
 */
const sameColumn = (was, is) => /** @type {const} */ (['left', 'top', 'width', 'height']).every((k) => Math.abs(was[k] - is[k]) <= COLUMN_SLACK_PX)
/**
 * @param {Base} base
 * @param {Size} viewport
 */
const sameWindow = ({ window: was }, viewport) => was.width === viewport.width && was.height === viewport.height
/**
 * @param {Base} base
 * @param {SizeLimits} limits
 */
const sameLimits = ({ limits: was }, limits) => was.maxWidth === limits.maxWidth && was.maxHeight === limits.maxHeight

// A drag is {w, h, x, y} in visual px: extra width, extra height, and how far the controls column moved. "ur" grows the pane right and up, moving the controls up; "dl" grows it left and down, moving them left.
// The controls move by what the pane grew, not by the pointer, so a stopped corner stays under it. `clampDrag` says where the window and the board stop a drag, at each fit.
/** @returns {Drag} */
const noRulesDrag = () => ({ w: 0, h: 0, x: 0, y: 0 })
/**
 * @param {Drag} box
 * @param {string} corner
 * @param {number} dx
 * @param {number} dy
 * @param {Size} paneSize
 * @param {Size} minSize
 */
function dragRulesBox (box, corner, dx, dy, paneSize, minSize) {
  if (!RULES_CORNERS.includes(corner)) throw new Error(`the rules pane has no corner "${corner}"`)
  const ur = corner === 'ur'
  // The floor stops a shrink; it never grows a pane that SudokuPad laid out smaller.
  const growW = Math.max(ur ? dx : -dx, Math.min(0, minSize.width - paneSize.width))
  const growH = Math.max(ur ? -dy : dy, Math.min(0, minSize.height - paneSize.height))
  return {
    w: box.w + growW,
    h: box.h + growH,
    x: ur ? box.x : box.x - growW,
    y: ur ? box.y - growH : box.y
  }
}

// The drag as far as the layout allows now, which can be less than when it was made: the controls column stays inside the window and the pane clear of the board.
// `pane` is the undragged pane's visual left and right, `column` the undragged controls column's visual top and bottom.
/**
 * @param {Drag} box
 * @param {{ pane: { left: number, right: number }, column: { top: number, bottom: number }, boardRight: number, viewport: Size }} layout
 */
function clampDrag (box, { pane, column, boardRight, viewport }) {
  // A move right or down starts with a shrink of the same size, which keeps the column where it was; a later grow at the other corner breaks that pairing. `fitRulesPane` gives back what passes the window's edge on the right; the bottom is paid for here, below.
  const x = Math.max(box.x, boardRight - pane.left)
  const y = Math.max(box.y, -column.top)
  return {
    w: Math.min(box.w, Math.max(0, viewport.width - EDGE_PX - pane.right) - x),
    // Room below the column, less its downward move (`y`, from a shrink): negative when the column has no room for that move, and the pane gives that much up.
    h: Math.min(box.h, viewport.height - column.bottom - y),
    x,
    y
  }
}

// A drag that a pane at full height cannot follow down is cut to the fraction of a px the window has left: that is no change of height, or a sideways drag that drifts would grow the text.
/** @param {Drag} box */
const changesHeight = (box) => box.h < 0 || box.h >= 1

/** @param {{ width: number, room: number, box: Drag, scale: number }} pane */
function draggedPane ({ width, room, box, scale }) {
  return {
    width: box.w ? Math.max(Math.min(RULES_MIN.width, width), width + box.w / scale) : width,
    room: changesHeight(box) ? Math.max(Math.min(RULES_MIN.height, room), room + box.h / scale) : room
  }
}

// SudokuPad's own rule in App.resize.
/** @param {{ width: number, height: number }} gameRect */
const isLandscape = (gameRect) => gameRect.width > gameRect.height

export { largestSize, rulesRoom, rulesWidth, autoFontPx, offsetFontPx, fontEndsAt, autoPaneFit, noRulesDrag, dragRulesBox, clampDrag, changesHeight, draggedPane, isLandscape, sameColumn, sameWindow, sameLimits }
