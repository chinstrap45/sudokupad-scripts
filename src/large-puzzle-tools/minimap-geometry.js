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

// The whole cells `bounds` (the board SVG's own bounds) reaches past the grid, [left, top, right, bottom] and at most MARGIN_CELLS each, or null when it reaches none.
/**
 * @param {Frame} bounds
 * @param {{ rows: number, cols: number, cell: number }} grid
 */
export function reachPastGrid (bounds, { rows, cols, cell }) {
  const past = [-bounds.x, -bounds.y, bounds.x + bounds.width - cols * cell, bounds.y + bounds.height - rows * cell]
  const reach = past.map((value) => Math.min(MARGIN_CELLS, Math.max(0, Math.ceil(value / cell - EDGE_SLACK))))
  return reach.some(Boolean) ? reach : null
}

// `frame` with each side that lies within EDGE_SLACK of a cell of the grid's own side put on it, so the stroke of the grid's outline widens no frame.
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
  const snap = (value, edge) => (Math.abs(value - edge) <= EDGE_SLACK * grid.cell ? edge : value)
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

/**
 * @param {Geometry} geometry
 * @param {number} mx
 * @param {number} my
 */
export function mapToScreen ({ svgRect, viewBox, frame, size }, mx, my) {
  const u = frame.x + mx / size.width * frame.width
  const v = frame.y + my / size.height * frame.height
  return [svgRect.left + (u - viewBox.x) / viewBox.width * (svgRect.right - svgRect.left), svgRect.top + (v - viewBox.y) / viewBox.height * (svgRect.bottom - svgRect.top)]
}

// The part of the board inside `area`, the window below the top bar, as a box on the map; width and height 0 where none of the board is.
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
  return { left: x0, top: y0, width: x1 - x0, height: y1 - y0 }
}

// The part of `area` the page's controls column leaves for the board. SudokuPad draws the column over the board once it is zoomed: beside it at the right, or below it when the window
// is tall. Which one is told by the room each leaves, since a column beside the board can start left of the window's middle. Null, or a column not shown, takes no room.
/**
 * @param {Area} area
 * @param {Area | null} controls
 * @returns {Area}
 */
export function roomOf (area, controls) {
  if (!controls) return area
  const beside = { ...area, right: Math.min(area.right, controls.left) }
  const above = { ...area, bottom: Math.min(area.bottom, controls.top) }
  /** @param {Area} room */
  const sizeOf = (room) => Math.max(0, room.right - room.left) * Math.max(0, room.bottom - room.top)
  const room = sizeOf(beside) >= sizeOf(above) ? beside : above
  return sizeOf(room) ? room : area
}

// How far into `room`, at each side, the map `rect` reaches from the side it sits at (0 on the other side, and 0 for a map that lies beside the room, over the controls): the
// board may go that far past the room's edge there, so the cell in the map's own corner can be brought clear of the map.
/**
 * @param {Area} room
 * @param {Area} rect
 * @returns {Area}
 */
export function coveredBy (room, rect) {
  if (rect.left >= room.right || rect.right <= room.left || rect.top >= room.bottom || rect.bottom <= room.top) return { left: 0, right: 0, top: 0, bottom: 0 }
  const [atLeft, atTop] = [rect.left + rect.right < room.left + room.right, rect.top + rect.bottom < room.top + room.bottom]
  return {
    left: atLeft ? rect.right - room.left : 0,
    right: atLeft ? 0 : room.right - rect.left,
    top: atTop ? rect.bottom - room.top : 0,
    bottom: atTop ? 0 : room.bottom - rect.top
  }
}

// One axis of a press: the board's edges `[low, high]`, the room's `[start, end]`, how far the map reaches into the room from each, `[pastStart, pastEnd]`, and the pressed
// `spot`, all in px of the screen, with `step`, the px one px of the map stands for. `shift` is the board's move that is nearest to the spot in the middle of the room and shows no
// empty space past the board's edges; `covered` says the map would lie over the spot then, and `clear` is the move that brings the spot out from under it, the board's edge at most at the map's.
/**
 * @param {number} spot
 * @param {number[]} board
 * @param {number[]} room
 * @param {number[]} past
 * @param {number} step
 */
function axisOf (spot, [low, high], [start, end], [pastStart, pastEnd], step) {
  const middle = (start + end) / 2
  const want = middle - spot
  const shift = high - low <= end - start ? middle - (low + high) / 2 : Math.min(start - low, Math.max(end - high, want))
  // A map that reaches past the middle would still cover a spot put there, so it goes CLEAR_PX of the map past the map's edge instead.
  if (pastStart) {
    const mapEdge = start + pastStart
    return { shift, covered: spot + shift < mapEdge - step, clear: Math.max(shift, Math.min(mapEdge - low, middle < mapEdge ? mapEdge + CLEAR_PX * step - spot : want)) }
  }
  const mapEdge = end - pastEnd
  return { shift, covered: pastEnd > 0 && spot + shift > mapEdge + step, clear: Math.min(shift, Math.max(mapEdge - high, middle > mapEdge ? mapEdge - CLEAR_PX * step - spot : want)) }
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
 * @param {Frame} [edges] the map's frame, unless more is drawn than the map shows
 */
export function panToCentre (geometry, room, pan, mx, my, past, edges = geometry.frame) {
  const { frame, size } = geometry
  /**
   * @param {number} x
   * @param {number} y
   */
  const onScreen = (x, y) => mapToScreen(geometry, (x - frame.x) / frame.width * size.width, (y - frame.y) / frame.height * size.height)
  const [sx, sy] = mapToScreen(geometry, mx, my)
  const [left, top] = onScreen(edges.x, edges.y)
  const [right, bottom] = onScreen(edges.x + edges.width, edges.y + edges.height)
  const [originX, originY] = mapToScreen(geometry, 0, 0)
  const [nextX, nextY] = mapToScreen(geometry, 1, 1)
  const x = axisOf(sx, [left, right], [room.left, room.right], [past.left, past.right], nextX - originX)
  const y = axisOf(sy, [top, bottom], [room.top, room.bottom], [past.top, past.bottom], nextY - originY)
  const move = x.covered && y.covered ? [x.clear, y.clear] : [x.shift, y.shift]
  return [pan[0] - move[0], pan[1] - move[1]]
}

// The smallest frame that holds every one of `frames`.
/**
 * @param {Frame[]} frames
 * @returns {Frame}
 */
export function frameAround (frames) {
  const [x, y] = [Math.min(...frames.map((each) => each.x)), Math.min(...frames.map((each) => each.y))]
  return { x, y, width: Math.max(...frames.map((each) => each.x + each.width)) - x, height: Math.max(...frames.map((each) => each.y + each.height)) - y }
}
