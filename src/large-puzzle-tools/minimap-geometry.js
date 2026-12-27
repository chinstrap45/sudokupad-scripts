// The minimap's arithmetic, with no page. Three spaces: the screen (px), the board (the SVG's units, a cell is `SvgRenderer.CellSize` wide) and the map (px from its top left).
import { MARGIN_CELLS } from '../../lib/board-picture.js'

export const MINIMAP_CORNERS = ['bottom-left', 'bottom-right', 'top-left', 'top-right']
// The gap between the map and the window's edge.
export const EDGE_PX = 8
export const BORDER_PX = 1
// A drawing past the grid by less than this share of a cell is the grid's own edge: a grid line's stroke reaches half its width outside it.
const EDGE_SLACK = 0.1
// The px two edges may differ by and be at the same place.
const SAME = 0.5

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

// The part of `area` the page's controls column leaves for the board. SudokuPad draws the column over the board once it is zoomed: beside it at the right, or below it when the window is tall; null is no column.
/**
 * @param {Area} area
 * @param {Area | null} controls
 * @returns {Area}
 */
export function roomOf (area, controls) {
  if (!controls) return area
  if (controls.left >= (area.left + area.right) / 2) return { ...area, right: controls.left }
  if (controls.top >= (area.top + area.bottom) / 2) return { ...area, bottom: controls.top }
  return area
}

// How far into `room`, at each side, the map `rect` reaches from the side it sits at (0 on the other side): the board may go that far past the room's edge there, so the cell
// in the map's own corner can be brought clear of the map.
/**
 * @param {Area} room
 * @param {Area} rect
 * @returns {Area}
 */
export function coveredBy (room, rect) {
  const [atLeft, atTop] = [rect.left + rect.right < room.left + room.right, rect.top + rect.bottom < room.top + room.bottom]
  return {
    left: atLeft ? Math.max(0, rect.right - room.left) : 0,
    right: atLeft ? 0 : Math.max(0, room.right - rect.left),
    top: atTop ? Math.max(0, rect.bottom - room.top) : 0,
    bottom: atTop ? 0 : Math.max(0, room.bottom - rect.top)
  }
}

// The shift of the board along one axis that is nearest `want` and shows no empty space past the board's edges `[low, high]` in the room `[start, end]`, bar `past` at each end.
/**
 * @param {number} want
 * @param {number[]} board
 * @param {number[]} room
 * @param {number[]} past
 */
function keepInRoom (want, [low, high], [start, end], [pastStart, pastEnd]) {
  if (high - low <= end - start) return (start + end) / 2 - (low + high) / 2
  return Math.min(start + pastStart - low, Math.max(end - pastEnd - high, want))
}

// The pan that puts the map point (mx, my) at the centre of `room`. A pan is the board's position read the other way round: dragging the board
// right by d takes `panPos` down by d (docs/research/large-puzzle-ui-right-drag.md). The board stays in `room` on each axis it is larger than, past it by `past` only where the map covers the board's corner (#2214), and is centred on each axis it is smaller than.
/**
 * @param {Geometry} geometry
 * @param {Area} room
 * @param {number[]} pan
 * @param {number} mx
 * @param {number} my
 * @param {Area} past
 */
export function panToCentre (geometry, room, pan, mx, my, past) {
  const [sx, sy] = mapToScreen(geometry, mx, my)
  const want = [(room.left + room.right) / 2 - sx, (room.top + room.bottom) / 2 - sy]
  const [left, top] = mapToScreen(geometry, 0, 0)
  const [right, bottom] = mapToScreen(geometry, geometry.size.width, geometry.size.height)
  /** @param {Area} allowed */
  const shiftWith = (allowed) => [
    keepInRoom(want[0], [left, right], [room.left, room.right], [allowed.left, allowed.right]),
    keepInRoom(want[1], [top, bottom], [room.top, room.bottom], [allowed.top, allowed.bottom])
  ]
  const shift = shiftWith({ left: 0, top: 0, right: 0, bottom: 0 })
  // The board goes past the room only where the map covers its corner: when the board's corner on the map's side lies under the map.
  const [corner0, corner1] = [(past.left ? left : right) + shift[0], (past.top ? top : bottom) + shift[1]]
  const underX = past.left ? corner0 <= room.left + past.left && corner0 >= room.left - SAME : corner0 >= room.right - past.right && corner0 <= room.right + SAME
  const underY = past.top ? corner1 <= room.top + past.top && corner1 >= room.top - SAME : corner1 >= room.bottom - past.bottom && corner1 <= room.bottom + SAME
  const covered = (past.left || past.right || past.top || past.bottom) && (underX || !(past.left || past.right)) && (underY || !(past.top || past.bottom))
  const final = covered ? shiftWith(past) : shift
  return [pan[0] - final[0], pan[1] - final[1]]
}
