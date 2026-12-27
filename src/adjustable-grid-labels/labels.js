import { boxAround } from '../../lib/box-around.js'
import { penMarkPoint } from '../../lib/pen-marks.js'
import { GRID_LABELS_FRAME_ID } from '../../lib/grid-labels-marks.js'

/** @typedef {{ rows: number, cols: number }} Grid */
/** @typedef {{ row: number, col: number }} Cell */
/** @typedef {{ x: number, y: number, width: number, height: number }} Rect */
/** @typedef {Rect & { side: string }} Band */
/** @typedef {{ rows: string[], cols: string[] }} Labels `sideLabels`' output. */
/** @typedef {(text: string) => { left: number, right: number, ascent: number, descent: number }} InkOf */
/** @typedef {'top' | 'bottom' | 'left' | 'right'} Side */
/** @typedef {{ top?: number, bottom?: number, left?: number, right?: number }} Reach */
/** @typedef {{ row1: number, col1: number, row2: number, col2: number }} LabelledRange */

/**
 * @param {number} index
 * @param {number} first
 */
export const labelOf = (index, first) => index - first + 1

/** @param {unknown} pair */
const isCell = (pair) => Array.isArray(pair) && pair.length === 2 && pair.every(Number.isInteger)

// SudokuPad's `getMinMaxRC()` gives `[[minRow, minCol], [maxRow, maxCol]]`, and its own labels put 1 on the min row and column.
/** @param {any} range */
export function r1c1OfRange (range) {
  if (!Array.isArray(range) || range.length !== 2 || !range.every(isCell)) throw new Error(`SudokuPad's label range is not two cells: ${JSON.stringify(range)}`)
  const [[row, col]] = range
  return { row, col }
}

/** @param {number} number */
function letterName (number) {
  let rest = number
  let name = ''
  while (rest >= 0) {
    name = String.fromCharCode(65 + (rest % 26)) + name
    rest = Math.floor(rest / 26) - 1
  }
  return name
}

// With `letters`, a ring deeper than label 0 (a -1 or lower) makes every label before 1, 0 included, a letter; a lone 0 stays 0.
/**
 * @param {number} count
 * @param {number} first
 * @param {boolean} letters
 */
function axisLabels (count, first, letters) {
  const lowest = labelOf(0, first)
  return Array.from({ length: count }, (_, index) => {
    const label = labelOf(index, first)
    return letters && lowest < 0 && label < 1 ? letterName(label - lowest) : String(label)
  })
}

// A row or column with no label is ''. `range` is the labelled cells' corners, or none for every row and column. The letters are decided over the
// whole grid, so a range that cuts off the -1 row still shows the 0 row as B.
/**
 * @param {{ rows: number, cols: number }} grid
 * @param {{ row: number, col: number }} r1c1
 * @param {{ letters?: boolean, range?: LabelledRange | null }} [labelling]
 */
export function sideLabels ({ rows, cols }, r1c1, { letters = false, range = null } = {}) {
  /**
   * @param {string[]} labels
   * @param {number} [from]
   * @param {number} [to]
   */
  const within = (labels, from, to) => labels.map((label, index) => (!range || (index >= from && index <= to) ? label : ''))
  return {
    rows: within(axisLabels(rows, r1c1.row, letters), range?.row1, range?.row2),
    cols: within(axisLabels(cols, r1c1.col, letters), range?.col1, range?.col2)
  }
}

/** @type {Side[]} */
export const SIDES = ['top', 'bottom', 'left', 'right']

// Each side's labels sit centred on a band `band` thick outside the grid, as Penpa's sit in its board's gutter: 30px against a 19px label
// (penpa-edit docs/ui/desk.css), so a band is that many times the label's font size.
export const BAND_PER_FONT = 30 / 19

/**
 * @param {Reach} reach
 * @param {Side} side
 */
const reachOf = (reach, side) => Math.max(0, reach[side] || 0)

// Each label's place in board units on each side of `bands` (`bandRects`' output, so only the sides that are on). `inkOf(text)` is the label's ink from the
// start of its baseline, as a canvas measures it: each label is drawn from its start (`x`) on its baseline (`y`), its ink centred across its band and on its row or column.
/**
 * @param {Labels} labels
 * @param {number} cellSize
 * @param {Band[]} bands
 * @param {InkOf} inkOf
 */
export function labelPlacements (labels, cellSize, bands, inkOf) {
  /** @param {number} index */
  const centre = (index) => (index + 0.5) * cellSize
  /**
   * @param {string} text
   * @param {number} middle
   */
  const across = (text, middle) => { const ink = inkOf(text); return middle - (ink.right - ink.left) / 2 }
  /**
   * @param {string} text
   * @param {number} middle
   */
  const down = (text, middle) => { const ink = inkOf(text); return middle + (ink.ascent - ink.descent) / 2 }
  return bands.flatMap(({ side, x, y, width, height }) => {
    const flat = side === 'top' || side === 'bottom'
    return (flat ? labels.cols : labels.rows).flatMap((text, index) => (text === ''
      ? []
      : [{ side, text, x: across(text, flat ? centre(index) : x + width / 2), y: down(text, flat ? y + height / 2 : centre(index)) }]))
  })
}

// The band of each side that is on, in board units: `band` thick, from `reach` past the grid's edge outward (`pairedReach` reads the reach off the
// puzzle's drawing; 0 or less, or none, moves nothing). `border` is half the outer border's width, drawn centred on the grid's edge: no band starts
// nearer than that, so it never paints over the border's outer half. `frameHole` stays at the reach: the strip between it and a band is the
// dark frame's own color. A band runs on into the corner it shares with a neighbouring side that is on, so the two join as one piece. At a side that is
// off it ends at the grid, or with `toReach` at the reach, where a Light frame's light area ends (`lightArea`).
/**
 * @param {Grid} grid
 * @param {number} cellSize
 * @param {Record<string, boolean>} sides
 * @param {number} band
 * @param {Reach} [reach]
 * @param {number} [border]
 * @param {boolean} [toReach]
 */
export function bandRects ({ rows, cols }, cellSize, sides, band, reach = {}, border = 0, toReach = false) {
  const [width, height] = [cols * cellSize, rows * cellSize]
  /** @param {Side} side */
  const from = (side) => Math.max(reachOf(reach, side), border)
  // `0 - n` below and in `frameHole`, not `-n`: a reach of 0 must read as 0 and not -0.
  /** @param {Side} side */
  const into = (side) => (sides[side] ? from(side) + band : toReach ? reachOf(reach, side) : 0)
  const [left, right, top, bottom] = [into('left'), into('right'), into('top'), into('bottom')]
  const rects = {
    top: { x: 0 - left, y: -from('top') - band, width: left + width + right, height: band },
    bottom: { x: 0 - left, y: height + from('bottom'), width: left + width + right, height: band },
    left: { x: -from('left') - band, y: 0 - top, width: band, height: top + height + bottom },
    right: { x: width + from('right'), y: 0 - top, width: band, height: top + height + bottom }
  }
  return SIDES.filter((side) => sides[side]).map((side) => ({ side, ...rects[side] }))
}

// SudokuPad's last fit may predate the labels in their moved-out place, and its box then clips them. `before` is the group's extent at the last change (none
// at the first draw), `extent` its extent now, `view` the board's viewBox. Fit when the labels reach past the view, or take less room than before while the
// box holds more than they need; a redraw of the same labels measures a fraction of a unit differently, which is no change.
/**
 * @param {Rect | null | undefined} before
 * @param {Rect} extent
 * @param {Rect} view
 */
export function fitDecision (before, extent, view) {
  if (before && /** @type {(keyof Rect)[]} */ (Object.keys(extent)).every((key) => Math.abs(extent[key] - before[key]) < 1)) return { changed: false, refit: false }
  /**
   * @param {Rect} inner
   * @param {Rect} outer
   */
  const pastEdge = (inner, outer) => inner.x < outer.x || inner.y < outer.y || inner.x + inner.width > outer.x + outer.width || inner.y + inner.height > outer.y + outer.height
  const shrunk = Boolean(before) && (extent.x > before.x || extent.y > before.y || extent.x + extent.width < before.x + before.width || extent.y + extent.height < before.y + before.height)
  return { changed: true, refit: extent.width > 0 && (pastEdge(extent, view) || shrunk) }
}

// With a side off, but not under a Light frame, the bands run the board's whole box on their length, so no white is left past the grid's end. SudokuPad fits the box to what the SVG
// draws, in steps (docs/research/adjustable-grid-labels/box-and-bands.md), so a rect to the box's edge would be fitted out again each time. What a filter
// paints is not in what it fits to: each such band has an unstroked line across its far end whose filter floods the band's color from a unit before the
// end to past the board, and the box clips the rest. A wide stroke would not do: Firefox counts strokes in the bounds SudokuPad fits to.
const RUN_SLACK = 64
/** @param {Band[]} bands */
export function bandRuns (bands) {
  if (bands.length === SIDES.length) return []
  const reach = Math.max(...bands.map((rect) => Math.max(rect.width, rect.height))) + RUN_SLACK
  return bands.map(({ side, x, y, width: w, height: h }) => (
    side === 'top' || side === 'bottom'
      ? { side, x1: x + w, y1: y, x2: x + w, y2: y + h, flood: { x: x + w - 1, y, width: reach + 1, height: h } }
      : { side, x1: x, y1: y + h, x2: x + w, y2: y + h, flood: { x, y: y + h - 1, width: w, height: reach + 1 } }
  ))
}

// Dark Page's frame is the board's box in Dark Page's page color, with a rect of the box's own light color where the board stays light: `frameHole`, the grid
// out to `reach` on every side, on or not, or with a Light frame `lightArea`, which holds the bands too. SudokuPad fits the board to everything the SVG draws, so the frame is the box's background, not a shape reaching past the board.
export const BOARD_SELECTOR = '#svgrenderer'
export const FRAME_ID = GRID_LABELS_FRAME_ID
/**
 * @param {Grid} grid
 * @param {number} cellSize
 * @param {Reach} [reach]
 */
export function frameHole ({ rows, cols }, cellSize, reach = {}) {
  /** @param {Side} side */
  const from = (side) => reachOf(reach, side)
  return { x: 0 - from('left'), y: 0 - from('top'), width: from('left') + cols * cellSize + from('right'), height: from('top') + rows * cellSize + from('bottom') }
}

// One rect under the bands, not one that ends where they start: two light shapes that only meet let a dark hairline through at a fraction of a pixel.
/**
 * @param {Grid} grid
 * @param {number} cellSize
 * @param {Band[]} bands
 * @param {Reach} [reach]
 * @returns {Rect}
 */
export const lightArea = (grid, cellSize, bands, reach) => boxAround([frameHole(grid, cellSize, reach), ...bands])

// Whether row or column `index` has a label in `labels` (`sideLabels`' output): one cut off by the labelled range is '', and one not drawn yet is missing.
/**
 * @param {Labels} labels
 * @param {'rows' | 'cols'} side
 * @param {number} index
 */
const hasLabel = (labels, side, index) => Boolean(labels[side][index])

/**
 * @param {Cell[]} cells
 * @param {number} cellSize
 * @param {Band[]} bands
 * @param {Labels} labels
 */
export function selectionBands (cells, cellSize, bands, labels) {
  /** @param {'rows' | 'cols'} side */
  const labelled = (side) => (/** @type {number} */ index) => hasLabel(labels, side, index)
  const rows = [...new Set(cells.map((cell) => cell.row))].filter(labelled('rows'))
  const cols = [...new Set(cells.map((cell) => cell.col))].filter(labelled('cols'))
  return bands.flatMap(({ side, x, y, width, height }) => side === 'top' || side === 'bottom'
    ? cols.map((col) => ({ side, x: col * cellSize, y, width: cellSize, height }))
    : rows.map((row) => ({ side, x, y: row * cellSize, width, height: cellSize })))
}

// The name of `cells` by the labels as drawn (`sideLabels`' output). A label that is not one character (10, 0, -1) puts commas between a run's labels,
// so `r1c9,10` is not read as column 910. A cell with no label (outside the labelled range) is left out.
/**
 * @param {Cell[]} cells
 * @param {Labels} labels
 */
export function cellsName (cells, labels) {
  const named = cells.filter((cell) => hasLabel(labels, 'rows', cell.row) && hasLabel(labels, 'cols', cell.col))
  /**
   * @param {'row' | 'col'} key
   * @param {'rows' | 'cols'} side
   */
  const along = (key, side) => [...new Set(named.map((cell) => cell[key]))].sort((a, b) => a - b).map((index) => labels[side][index])
  const [rows, cols] = [along('row', 'rows'), along('col', 'cols')]
  /** @param {string[]} names */
  const join = (names) => names.join(names.every((label) => label.length === 1) ? '' : ',')
  if (named.length === 0) return ''
  if (rows.length === 1 || cols.length === 1) return `r${join(rows)}c${join(cols)}`
  return `${named.length} cells`
}

// The square where the top and left bands cross: the bands' own corner, not the drawing's area, when the puzzle draws past the grid.
// Null when either side is off. `bands` is `bandRects`' output.
/** @param {Band[]} bands */
export function cornerBox (bands) {
  const top = bands.find((band) => band.side === 'top')
  const left = bands.find((band) => band.side === 'left')
  return top && left ? { x: left.x, y: top.y, width: left.width, height: top.height } : null
}

const CORNER_NAME_PER_LABEL = 0.62
const CORNER_NAME_FILL = 0.9
/**
 * @param {string} text
 * @param {Rect} box
 * @param {number} fontSize
 * @param {InkOf} inkOf
 */
export function cornerName (text, box, fontSize, inkOf) {
  if (text === '') return null
  const ink = inkOf(text)
  const [wide, high] = [ink.left + ink.right, ink.ascent + ink.descent]
  const fit = Math.min(...[[wide, box.width], [high, box.height]].filter(([need]) => need > 0).map(([need, room]) => fontSize * CORNER_NAME_FILL * room / need))
  const size = Math.min(fontSize * CORNER_NAME_PER_LABEL, fit)
  const scale = size / fontSize
  return {
    text,
    size,
    x: box.x + box.width / 2 - (ink.right - ink.left) * scale / 2,
    y: box.y + box.height / 2 + (ink.ascent - ink.descent) * scale / 2
  }
}

/** @param {Cell} cell */
export const cellMiddle = ({ row, col }) => ({ r: row + 0.5, c: col + 0.5 })
// Where a pen click that marked `cell` with `value` was put, on a grid `cols` wide: an edge mark's edge or a corner mark's corner, SudokuPad's own or Pen Tool
// Extras' (lib/pen-marks.js). Null for any other mark, whose cell is the one pressed.
/**
 * @param {Cell} cell
 * @param {string} value
 * @param {number} cols
 */
export function penSpot ({ row, col }, value, cols) {
  const point = penMarkPoint(value, row, col, cols)
  return point && { r: point[0], c: point[1] }
}

// The cells of a `rows` by `cols` grid that touch a spot in cell units: a cell's middle is that cell, an edge the cells either side of it, a corner the
// cells around it, and a spot on the grid's border only the cells inside it.
/**
 * @param {{ r: number, c: number }} spot
 * @param {Grid} grid
 */
export function cellsTouching ({ r, c }, { rows, cols }) {
  /**
   * @param {number} at
   * @param {number} count
   */
  const touching = (at, count) => {
    const whole = Math.round(at)
    return (Math.abs(at - whole) < 1e-6 ? [whole - 1, whole] : [Math.floor(at)]).filter((index) => index >= 0 && index < count)
  }
  return touching(r, rows).flatMap((row) => touching(c, cols).map((col) => ({ row, col })))
}

// Opposite sides take the larger of their two reaches, so a drawing past three sides does not look lopsided (Chris, 2026-12-03).
/**
 * @param {Rect[]} boxes
 * @param {Grid} grid
 * @param {number} cellSize
 */
export function pairedReach (boxes, { rows, cols }, cellSize) {
  const drawn = boxes.filter((box) => box.width > 0 || box.height > 0)
  if (drawn.length === 0) return { top: 0, bottom: 0, left: 0, right: 0 }
  /**
   * @param {'x' | 'y'} at
   * @param {'width' | 'height'} size
   * @param {number} length
   */
  const past = (at, size, length) => Math.max(-Math.min(...drawn.map((box) => box[at])), Math.max(...drawn.map((box) => box[at] + box[size])) - length)
  const upDown = past('y', 'height', rows * cellSize)
  const across = past('x', 'width', cols * cellSize)
  return { top: upDown, bottom: upDown, left: across, right: across }
}

/**
 * @param {any} range
 * @param {Cell | null | undefined} pick
 * @param {Grid} grid
 */
export const r1c1For = (range, pick, { rows, cols }) => (pick && pick.row < rows && pick.col < cols ? { row: pick.row, col: pick.col } : r1c1OfRange(range))

/**
 * @param {LabelledRange | null | undefined} range
 * @param {Grid} grid
 */
export const labelledRangeIn = (range, { rows, cols }) => (range && range.row2 < rows && range.col2 < cols ? range : null)

/**
 * @param {Cell} one
 * @param {Cell} other
 * @returns {LabelledRange}
 */
export const rangeOfCells = (one, other) => ({ row1: Math.min(one.row, other.row), col1: Math.min(one.col, other.col), row2: Math.max(one.row, other.row), col2: Math.max(one.col, other.col) })

// What the menu's numbering rows say. r1c1 is named by its place in the whole grid, since the numbers on the board count from it; the labelled cells
// are named by those numbers. Each is changed when it differs from what an unpicked puzzle has.
/**
 * @param {Grid} grid
 * @param {any} minMax
 * @param {{ picked?: Cell | null, range?: LabelledRange | null, letters?: boolean }} [saved]
 */
export function numberingOf (grid, minMax, { picked, range, letters = false } = {}) {
  const rule = r1c1OfRange(minMax)
  const cell = r1c1For(minMax, picked, grid)
  const inGrid = labelledRangeIn(range, grid)
  const rangeChanged = Boolean(inGrid) && !(inGrid.row1 === 0 && inGrid.col1 === 0 && inGrid.row2 === grid.rows - 1 && inGrid.col2 === grid.cols - 1)
  const { rows, cols } = sideLabels(grid, cell, { letters })
  return {
    r1c1: cell.row === 0 && cell.col === 0 ? 'top left' : `r${cell.row + 1}c${cell.col + 1}`,
    r1c1Changed: cell.row !== rule.row || cell.col !== rule.col,
    range: rangeChanged ? `r${rows[inGrid.row1]}c${cols[inGrid.col1]} – r${rows[inGrid.row2]}c${cols[inGrid.col2]}` : 'all',
    rangeChanged
  }
}

/**
 * @param {{ x: number, y: number }} point
 * @param {Grid} grid
 * @param {number} cellSize
 */
export function cellAtPoint ({ x, y }, { rows, cols }, cellSize) {
  const row = Math.floor(y / cellSize)
  const col = Math.floor(x / cellSize)
  return row >= 0 && row < rows && col >= 0 && col < cols ? { row, col } : null
}
