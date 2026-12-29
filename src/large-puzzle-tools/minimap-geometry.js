// The minimap's arithmetic, with no page. Three spaces: the screen (px), the board (the SVG's units, a cell is `SvgRenderer.CellSize` wide) and the map (px from its top left).
import { MARGIN_CELLS } from '../../lib/board-picture.js'

export const MINIMAP_CORNERS = ['bottom-left', 'bottom-right', 'top-left', 'top-right']
// The gap between the map and the window's edge.
export const EDGE_PX = 8
export const BORDER_PX = 1
// How far past the map's edge a spot from under it is put, in px of the map: a press this near the board's corner shows the corner whole.
const CLEAR_PX = 4
// A drawing past the grid by less than this share of a cell is the grid's own edge: a grid line's stroke reaches half its width outside it.
const EDGE_SLACK = 0.1
// The pixels of one cell while the picture's frame is found. The stroke of the grid's outline fills one of them past the grid, so a frame's side that near the grid's is the grid's.
export const SCAN_CELL_PX = 8
// The most cells past the grid, at each side, that are looked at for a drawing: something that shows nothing can lie any distance out, and each cell looked at costs time.
export const FAR_CELLS = 50

/**
 * @typedef {{ x: number, y: number, width: number, height: number }} Frame
 * @typedef {{ left: number, top: number, right: number, bottom: number }} Area
 * @typedef {{ svgRect: Area, viewBox: Frame, frame: Frame, size: { width: number, height: number } }} Geometry
 */

/**
 * @param {{ rows: number, cols: number, cell: number }} grid
 * @returns {Frame}
 */
export const gridFrame = ({ rows, cols, cell }) => ({ x: 0, y: 0, width: cols * cell, height: rows * cell })

// The whole cells `bounds` (the board SVG's own bounds) reaches past the grid, [left, top, right, bottom] and at most FAR_CELLS each, or null when it reaches none.
/**
 * @param {Frame} bounds
 * @param {{ rows: number, cols: number, cell: number }} grid
 */
export function reachPastGrid (bounds, { rows, cols, cell }) {
  const past = [-bounds.x, -bounds.y, bounds.x + bounds.width - cols * cell, bounds.y + bounds.height - rows * cell]
  const reach = past.map((value) => Math.min(FAR_CELLS, Math.max(0, Math.ceil(value / cell - EDGE_SLACK))))
  return reach.some(Boolean) ? reach : null
}

// The cells round the grid to look at, at each side, for a board that reaches `reach` past it: one more than the reach, since a line's bounds leave out half its thickness.
/** @param {number[]} reach */
export const scanMargins = (reach) => reach.map((cells) => Math.max(MARGIN_CELLS, cells + 1))

// `frame` with each side that lies within one pixel of the scan of the grid's own side put on it, so the stroke of the grid's outline widens no frame.
/**
 * @param {Frame} frame
 * @param {{ rows: number, cols: number, cell: number }} grid
 * @returns {Frame}
 */
export function snapToGrid (frame, grid) {
  const own = gridFrame(grid)
  /**
   * @param {number} value
   * @param {number} edge
   */
  const snap = (value, edge) => (Math.abs(value - edge) <= grid.cell / SCAN_CELL_PX ? edge : value)
  const [left, top] = [snap(frame.x, own.x), snap(frame.y, own.y)]
  const [right, bottom] = [snap(frame.x + frame.width, own.width), snap(frame.y + frame.height, own.height)]
  return { x: left, y: top, width: right - left, height: bottom - top }
}

// The frame of the pixels `[left, top, right, bottom]` of a raster drawn over `view`, a frame of the board, `scale` px to a board unit.
/**
 * @param {number[]} bounds
 * @param {Frame} view
 * @param {number} scale
 * @returns {Frame}
 */
export const frameOfPixels = ([left, top, right, bottom], view, scale) =>
  ({ x: view.x + left / scale, y: view.y + top / scale, width: (right - left) / scale, height: (bottom - top) / scale })

// The whole cells `frame` reaches into, by more than one pixel of the scan: a box line's stroke lies half in the next cell.
/**
 * @param {Frame} frame
 * @param {number} cell
 * @returns {Area}
 */
export function cellsOf ({ x, y, width, height }, cell) {
  const slack = 1 / SCAN_CELL_PX
  return { left: Math.floor(x / cell + slack), top: Math.floor(y / cell + slack), right: Math.ceil((x + width) / cell - slack), bottom: Math.ceil((y + height) / cell - slack) }
}

// The smallest area of the grid, in cells, that holds every one of `areas`, or null when none reaches into the grid.
/**
 * @param {{ rows: number, cols: number }} grid
 * @param {Area[]} areas
 * @returns {Area | null}
 */
export function filledCells ({ rows, cols }, areas) {
  const hull = { left: cols, top: rows, right: 0, bottom: 0 }
  for (const { left, top, right, bottom } of areas) {
    hull.left = Math.min(hull.left, Math.max(0, left))
    hull.top = Math.min(hull.top, Math.max(0, top))
    hull.right = Math.max(hull.right, Math.min(cols, right))
    hull.bottom = Math.max(hull.bottom, Math.min(rows, bottom))
  }
  return hull.left < hull.right && hull.top < hull.bottom ? hull : null
}

// `frame`, the grid with what is drawn past it, without the grid's rows and columns outside `filled`. A side with a drawing past it stays: what lies between is no edge.
/**
 * @param {Frame} frame
 * @param {{ rows: number, cols: number, cell: number }} grid
 * @param {Area | null} filled
 * @returns {Frame}
 */
export function croppedFrame (frame, grid, filled) {
  if (!filled) return frame
  const { width, height } = gridFrame(grid)
  const [farX, farY] = [frame.x + frame.width, frame.y + frame.height]
  const [left, top] = [frame.x < 0 ? frame.x : filled.left * grid.cell, frame.y < 0 ? frame.y : filled.top * grid.cell]
  const [right, bottom] = [farX > width ? farX : filled.right * grid.cell, farY > height ? farY : filled.bottom * grid.cell]
  return { x: left, y: top, width: right - left, height: bottom - top }
}

// The longer side of `frame` at `long` px, cut down to fit `room`.
/**
 * @param {Frame} frame
 * @param {number} long
 * @param {{ width: number, height: number }} room
 */
export function mapSize (frame, long, room) {
  const fit = Math.min(long / Math.max(frame.width, frame.height), room.width / frame.width, room.height / frame.height)
  return { width: Math.max(1, Math.floor(frame.width * fit)), height: Math.max(1, Math.floor(frame.height * fit)) }
}

// The least px a cell has on the map for the lines between cells to show. Such a line lies over one or two pixels, by where it falls, so with less room the lines
// cover half the map or more: a grey wash with stripes in it, and no cells to see.
const MIN_LINED_CELL_PX = 4

/**
 * @param {Frame} frame
 * @param {{ width: number, height: number }} size
 * @param {number} cell
 */
export const cellLinesShow = (frame, size, cell) => size.width / frame.width * cell >= MIN_LINED_CELL_PX

// Where the map's own corner `corner` puts it: the style properties of a fixed box, `top` below the top bar.
/**
 * @param {string} corner
 * @param {number} topBarBottom
 */
export function cornerStyle (corner, topBarBottom) {
  const [side, edge] = corner.split('-').reverse()
  return {
    [side]: `${EDGE_PX}px`,
    [edge]: edge === 'top' ? `${topBarBottom + EDGE_PX}px` : `${EDGE_PX}px`
  }
}

/**
 * @param {Geometry} geometry
 * @param {number} sx
 * @param {number} sy
 */
export function screenToMap ({ svgRect, viewBox, frame, size }, sx, sy) {
  const u = viewBox.x + (sx - svgRect.left) / (svgRect.right - svgRect.left) * viewBox.width
  const v = viewBox.y + (sy - svgRect.top) / (svgRect.bottom - svgRect.top) * viewBox.height
  return [(u - frame.x) / frame.width * size.width, (v - frame.y) / frame.height * size.height]
}

// Where the board's point (u, v), in its own units, is on the screen.
/**
 * @param {Geometry} geometry
 * @param {number} u
 * @param {number} v
 */
const boardToScreen = ({ svgRect, viewBox }, u, v) =>
  [svgRect.left + (u - viewBox.x) / viewBox.width * (svgRect.right - svgRect.left), svgRect.top + (v - viewBox.y) / viewBox.height * (svgRect.bottom - svgRect.top)]

/**
 * @param {Geometry} geometry
 * @param {number} mx
 * @param {number} my
 */
export function mapToScreen (geometry, mx, my) {
  const { frame, size } = geometry
  return boardToScreen(geometry, frame.x + mx / size.width * frame.width, frame.y + my / size.height * frame.height)
}

// The part of the board inside `area`, the room the board has, as a box on the map; width and height 0 where none of the board is, or where the controls leave no room.
/**
 * @param {Geometry} geometry
 * @param {Area} area
 */
export function boxOf (geometry, area) {
  const [left, top] = screenToMap(geometry, area.left, area.top)
  const [right, bottom] = screenToMap(geometry, area.right, area.bottom)
  const { width, height } = geometry.size
  /**
   * @param {number} value
   * @param {number} limit
   */
  const within = (value, limit) => Math.min(limit, Math.max(0, value))
  const [x0, x1] = [within(left, width), within(right, width)]
  const [y0, y1] = [within(top, height), within(bottom, height)]
  const empty = x1 <= x0 || y1 <= y0
  return { left: x0, top: y0, width: empty ? 0 : x1 - x0, height: empty ? 0 : y1 - y0 }
}

// The part of `area` the page's controls column leaves for the board. SudokuPad draws the column over the board once it is zoomed: at its right, below it in a tall window, or at its
// left when its experimental Layout says so. The room each cut leaves tells which, since a column at the right can start left of the window's middle.
/**
 * @param {Area} area
 * @param {Area | null} controls
 * @returns {Area}
 */
export function roomOf (area, controls) {
  if (!controls) return area
  const cuts = [{ ...area, right: Math.min(area.right, controls.left) }, { ...area, bottom: Math.min(area.bottom, controls.top) }, { ...area, left: Math.max(area.left, controls.right) }]
  /** @param {Area} cut */
  const sizeOf = (cut) => Math.max(0, cut.right - cut.left) * Math.max(0, cut.bottom - cut.top)
  return cuts.reduce((best, cut) => sizeOf(cut) > sizeOf(best) ? cut : best)
}

// How far into `room`, at each side, the map `rect` reaches from the side it sits at, so the cell in the map's own corner can be brought clear of it.
/**
 * @param {Area} room
 * @param {Area} rect
 * @returns {Area}
 */
export function coveredBy (room, rect) {
  // A map over the controls covers none of the board's room.
  if (rect.left >= room.right || rect.right <= room.left || rect.top >= room.bottom || rect.bottom <= room.top) return { left: 0, right: 0, top: 0, bottom: 0 }
  const [atLeft, atTop] = [rect.left + rect.right < room.left + room.right, rect.top + rect.bottom < room.top + room.bottom]
  return {
    left: atLeft ? rect.right - room.left : 0,
    right: atLeft ? 0 : room.right - rect.left,
    top: atTop ? rect.bottom - room.top : 0,
    bottom: atTop ? 0 : room.bottom - rect.top
  }
}

// One axis of a press on `spot`, in px of the screen, `step` of them to a px of the map. `shift` keeps the board's edges at the room's; `clear` brings a spot that is `covered` by the map out from under it.
/**
 * @param {number} spot
 * @param {number[]} board
 * @param {number[]} room
 * @param {number[]} past
 * @param {number} step
 * @returns {{ shift: number, covered: boolean, clear: number }}
 */
function axisOf (spot, [low, high], [start, end], [pastStart, pastEnd], step) {
  if (pastEnd) {
    // A map at the far side is one at the near side, seen in a mirror.
    const mirrored = axisOf(-spot, [-high, -low], [-end, -start], [pastEnd, 0], step)
    return { shift: -mirrored.shift, covered: mirrored.covered, clear: -mirrored.clear }
  }
  const middle = (start + end) / 2
  const want = middle - spot
  const shift = high - low <= end - start ? middle - (low + high) / 2 : Math.min(start - low, Math.max(end - high, want))
  const mapEdge = start + pastStart
  // A map that reaches past the middle would still cover a spot put there.
  const uncovered = middle < mapEdge ? mapEdge + CLEAR_PX * step - spot : want
  return { shift, covered: pastStart > 0 && spot + shift < mapEdge - step, clear: Math.max(shift, Math.min(mapEdge - low, uncovered)) }
}

// The pan that puts the map point (mx, my) at the centre of `room`. A pan is the board's position read the other way round: dragging the board
// right by d takes `panPos` down by d (docs/research/large-puzzle-ui-right-drag.md). The board, `edges` in its own units, stays in `room` on each axis it is larger than and is
// centred on each axis it is smaller than; it goes past that by `past` only for a spot the map would cover (#2214).
/**
 * @param {Geometry} geometry
 * @param {Area} room
 * @param {number[]} pan
 * @param {number} mx
 * @param {number} my
 * @param {Area} past
 * @param {Frame} edges
 */
export function panToCentre (geometry, room, pan, mx, my, past, edges) {
  const [sx, sy] = mapToScreen(geometry, mx, my)
  const [left, top] = boardToScreen(geometry, edges.x, edges.y)
  const [right, bottom] = boardToScreen(geometry, edges.x + edges.width, edges.y + edges.height)
  const [mapLeft, mapTop] = mapToScreen(geometry, 0, 0)
  const [nextX, nextY] = mapToScreen(geometry, 1, 1)
  const x = axisOf(sx, [left, right], [room.left, room.right], [past.left, past.right], nextX - mapLeft)
  const y = axisOf(sy, [top, bottom], [room.top, room.bottom], [past.top, past.bottom], nextY - mapTop)
  const move = x.covered && y.covered ? [x.clear, y.clear] : [x.shift, y.shift]
  return [pan[0] - move[0], pan[1] - move[1]]
}
