/** @typedef {import('./pen-lines.js').Act} Act */
/** @typedef {import('./pen-lines.js').Rc} Rc */
import { PEN_CLAIMS } from '../../lib/pen-claims.js'
import { PEN_CORNER_VALUES, PEN_EDGE_MARKS, penMarkPoint } from '../../lib/pen-marks.js'
import { wrapIndex } from '../../lib/basics.js'
import { COLOR_CHARS } from './pen-values.js'
import { CLASS_PREFIX } from './runtime.js'

// Every edge mark, grid-corner mark and cell circle, cross and dot is drawn here, last in the pen layer: SudokuPad adds a cell's strokes in cell order, so a later
// cell's line would otherwise cover an earlier cell's mark. The pen layer's opacity then fades marks and lines as one picture.
export const MARKS_LAYER_ID = `${CLASS_PREFIX}marks`

// SudokuPad's own edge X values with the values this script adds on each edge, in ADDED_ORDER (lib/pen-marks.js). A click on an edge is always one of these
// four. `directions` is the shapes dirA and dirB draw.
/** @type {Record<string, string[]>} */
const EDGE_DIRECTIONS = { 3: ['>', '<'], 4: ['^', 'v'], b: ['>', '<'], c: ['^', 'v'] }

const EDGES = Object.fromEntries(Object.entries(PEN_EDGE_MARKS).map(([edge, { added }]) => [edge, { added, directions: EDGE_DIRECTIONS[edge] }]))

const EDGE_X = Object.keys(EDGES)

const ADDED_ORDER = ['dirA', 'dirB', 'circle']

export const EDGE_CYCLE = {
  types: ['x', 'circle', 'dirA', 'dirB'],
  setting: { x: 'x', dirA: 'directions', dirB: 'directions', circle: 'circle' }
}

// A grid corner has no edge direction for an arrow to name, so it cycles an X and a circle.
const CORNER_CYCLE = {
  types: ['x', 'circle'],
  setting: { x: 'cornerX', circle: 'cornerCircle' }
}

// An edge's midpoint is 0.5 from its corners and a cell's middle 0.71, so neither comes near 0.2, which is a circle about 24 px across at a cell 60 px wide. It takes the corner end
// of an edge click (SudokuPad's edge zone reaches 0.57 along the side from the midpoint).
export const CORNER_RADIUS = 0.2

// A zone in cell units shrinks with the cells: at a 40 px cell 0.2 is 8 px. Both zones are held to at least this many screen pixels (Excalidraw and tldraw keep a constant on-screen hit margin too), each up to a cap: an edge click 0.3 from a corner stays an edge, and a centre line and the edge line beside it (0.5 apart) never both hit.
export const HIT_FLOOR_PX = 10

export const CORNER_RADIUS_MAX = 0.3

export const LINE_HIT_RADIUS_MAX = 0.24

// How a grid corner is stored on one cell: lib/pen-marks.js.
/** @type {Record<string, string[]>} */
export const CORNER_VALUES = PEN_CORNER_VALUES

// A click in a cell's middle cycles SudokuPad's own circle (5) and cross (6), then the dot.
const CELL_CYCLE = {
  types: ['circle', 'cross', 'dot'],
  setting: { circle: 'cellCircle', cross: 'cellCross', dot: 'cellDot' },
  values: { circle: '5', cross: '6', dot: PEN_CLAIMS.cellDot.values[0] }
}

const STOCK_CELL_VALUES = [CELL_CYCLE.values.circle, CELL_CYCLE.values.cross]

const CIRCLE = 'o'

const CIRCLE_RADIUS_PER_HALF_SIZE = 0.83

const DOT = '.'

// About a fifth of a cell across with the default stroke: 2 * 0.65 * 8 + 2.5 is 12.9 of 64 units.
const DOT_RADIUS_PER_HALF_SIZE = 0.65

// A pen stroke has no fill, so the dot is filled in its pen's color by the color character it was stored with, on every page.
export const DOT_FILL_CSS = [...COLOR_CHARS].map(([c, { number }]) => `:root:root .cell-pen.pen-${CELL_CYCLE.values.dot}.pencolor-${c} { fill: var(--puzzle-pencolor-${number}); }`).join('\n')

/** @type {Map<string, string>} */
const ADDED_MARKS = new Map([
  ...Object.values(EDGES).flatMap(({ added, directions }) =>
    ADDED_ORDER.map((type, i) => /** @type {[string, string]} */ ([added[i], type === 'circle' ? CIRCLE : directions[i]]))),
  ...Object.values(CORNER_VALUES).flatMap((values) =>
    CORNER_CYCLE.types.map((type, i) => /** @type {[string, string]} */ ([values[i], type === 'x' ? 'x' : CIRCLE]))),
  /** @type {[string, string]} */ ([CELL_CYCLE.values.dot, DOT])
])

export const GROWING_MARKS = [...EDGE_X, ...ADDED_MARKS.keys()]

export const MARK_VALUES = [...EDGE_X, '5', '6', ...ADDED_MARKS.keys()]

/** @typedef {{ types: string[], setting: Record<string, string> }} Cycle The mark types a click steps through, and the setting that ticks each. */
/**
 * @param {string} current
 * @param {Record<string, boolean>} settings
 * @param {Cycle} cycle
 */
export function stepType (current, settings, cycle) {
  const order = [...cycle.types, 'empty']
  const from = order.indexOf(current)
  // `empty` is in the order, so some step always matches.
  return Array.from(order, (_, step) => order[wrapIndex(from, step + 1, order.length)]).find((type) => type === 'empty' || settings[cycle.setting[type]])
}

/**
 * @param {Cycle} cycle
 * @param {Record<string, string>} valueOf
 * @param {string[]} present
 * @param {Record<string, boolean>} settings
 */
function planCycleClick (cycle, valueOf, present, settings) {
  if (!cycle.types.some((type) => settings[cycle.setting[type]])) return null
  const held = cycle.types.filter((type) => present.includes(valueOf[type]))
  const next = stepType(held.length ? held[0] : 'empty', settings, cycle)
  return {
    remove: held.map((type) => valueOf[type]),
    add: next === 'empty' ? null : valueOf[next]
  }
}

// `valueOf` maps each type of `cycle` to its pen value.
/**
 * @param {SudokuCell} cell SudokuPad's cell.
 * @param {Cycle} cycle
 * @param {Record<string, string>} valueOf
 */
function marksOf (cell, cycle, valueOf) {
  return { cell, values: Object.values(valueOf), plan: (/** @type {string[]} */ present, /** @type {Record<string, boolean>} */ settings) => planCycleClick(cycle, valueOf, present, settings) }
}

/**
 * @param {number} base
 * @param {number} cap
 * @param {number} cellPx
 */
export function hitRadiusAt (base, cap, cellPx) {
  return Math.min(cap, Math.max(base, HIT_FLOOR_PX / cellPx))
}

// A point just outside the grid is measured too, so the outer corners can be clicked.
/**
 * @param {number} r
 * @param {number} c
 * @param {number} rows
 * @param {number} cols
 * @param {number} [radius]
 */
export function cornerAt (r, c, rows, cols, radius = CORNER_RADIUS) {
  const row = Math.max(0, Math.min(rows, Math.round(r)))
  const col = Math.max(0, Math.min(cols, Math.round(c)))
  return Math.hypot(r - row, c - col) < radius ? { row, col } : null
}

// `penCornerPoint` (lib/pen-marks.js) is the inverse.
/**
 * @param {number} row
 * @param {number} col
 * @param {number} rows
 * @param {number} cols
 */
export function cornerStorage (row, col, rows, cols) {
  if (row >= 1 && col >= 1) return { kind: 'br', row: row - 1, col: col - 1 }
  if (row < rows && col < cols) return { kind: 'tl', row, col }
  return { kind: 'far', row: row === 0 ? 0 : rows - 1, col: row === 0 ? cols - 1 : 0 }
}

// Relative to the point the mark is centred on, `s` being the half-size in SudokuPad's units; 'x' is SudokuPad's own edge X.
/**
 * @param {string} shape
 * @param {number} s
 */
export function shapePath (shape, s) {
  const r = CIRCLE_RADIUS_PER_HALF_SIZE * s
  switch (shape) {
    case '>': return ` m ${-0.6 * s},${-s} l${1.2 * s},${s} l${-1.2 * s},${s}`
    case '<': return ` m ${0.6 * s},${-s} l${-1.2 * s},${s} l${1.2 * s},${s}`
    case '^': return ` m ${-s},${0.6 * s} l${s},${-1.2 * s} l${s},${1.2 * s}`
    case 'v': return ` m ${-s},${-0.6 * s} l${s},${1.2 * s} l${s},${-1.2 * s}`
    case 'x': return ` m ${-s},${-s} l${2 * s},${2 * s} m ${-2 * s},0 l${2 * s},${-2 * s}`
    case CIRCLE: return ` m ${-r},0 a ${r},${r} 0 1,0 ${2 * r},0 a ${r},${r} 0 1,0 ${-2 * r},0`
    case DOT: {
      const d = DOT_RADIUS_PER_HALF_SIZE * s
      return ` m ${-d},0 a ${d},${d} 0 1,0 ${2 * d},0 a ${d},${d} 0 1,0 ${-2 * d},0`
    }
    default: throw new Error(`pen-tool-extras: no shape named ${shape}`)
  }
}

/**
 * @param {string} value
 * @param {number} row
 * @param {number} col
 * @param {number} cols
 */
export function addedMark (value, row, col, cols) {
  const shape = ADDED_MARKS.get(value)
  if (!shape) return null
  const point = value === CELL_CYCLE.values.dot ? [row + 0.5, col + 0.5] : penMarkPoint(value, row, col, cols)
  return { point, shape }
}

/** @param {Act[] | null} acts */
export function isEdgeActs (acts) {
  return acts !== null && acts.length === 2 && acts[0].type === 'select' && acts[1].type === 'pen' && EDGE_X.includes(acts[1].arg)
}

// SudokuPad's own cell click queues a `select` and then one or two toggles of its circle and cross.
/** @param {Act[] | null} acts */
function isCellActs (acts) {
  return acts !== null && acts.length >= 2 && acts[0].type === 'select' && acts.slice(1).every((act) => act.type === 'pen' && STOCK_CELL_VALUES.includes(act.arg))
}

// What SudokuPad's own click hit, from the actions it queued: the marks of an edge or of a cell's middle, or null when it hit neither.
/** @param {Act[] | null} acts */
export function clickedMarks (acts) {
  if (isEdgeActs(acts)) {
    const edge = acts[1].arg
    const added = ADDED_ORDER.map((type, i) => [type, EDGES[edge].added[i]])
    return marksOf(acts[0].arg[0], EDGE_CYCLE, { x: edge, ...Object.fromEntries(added) })
  }
  if (isCellActs(acts)) return marksOf(acts[0].arg[0], CELL_CYCLE, CELL_CYCLE.values)
  return null
}

/**
 * @param {string} kind
 * @param {SudokuCell} cell SudokuPad's cell.
 */
export function cornerMarks (kind, cell) {
  const [x, circle] = CORNER_VALUES[kind]
  return marksOf(cell, CORNER_CYCLE, { x, circle })
}

/** @param {{ pen?: string[] }} cell */
export function penValuesOf (cell) {
  return (cell.pen || []).map((valueColor) => valueColor[0])
}

/** @typedef {{ cell: SudokuCell, values: string[] }} HeldMarks A cell and the mark values meant on it. */
/** @param {HeldMarks} marks */
export function holdsMark (marks) {
  return marks.values.some((value) => penValuesOf(marks.cell).includes(value))
}

// The marks a click or an erase at `point` reaches: `marks` is marksOf's result, or null.
// A grid corner within `radius` is checked first, and taken when `takesCorner(marks)` says so: `corner` is then true, and SudokuPad's own click does not run.
// Otherwise `queued` is what SudokuPad's own click there (`stockActs(point)`) queued, null when it queued nothing.
/**
 * @param {Rc} point
 * @param {{ grid: any, radius: number, takesCorner: (marks: HeldMarks) => boolean, stockActs: (point: Rc) => Act[] | null }} options
 */
export function marksAtPoint (point, { grid, radius, takesCorner, stockActs }) {
  const corner = cornerAt(point.r, point.c, grid.rows, grid.cols, radius)
  if (corner !== null) {
    const { kind, row, col } = cornerStorage(corner.row, corner.col, grid.rows, grid.cols)
    const marks = cornerMarks(kind, grid.getCell(row, col))
    if (takesCorner(marks)) return { marks, corner: true, queued: null }
  }
  const queued = stockActs(point)
  return { marks: clickedMarks(queued), corner: false, queued }
}

/**
 * @param {SudokuCell} cell SudokuPad's cell.
 * @param {{ remove: string[], add: string | null }} plan
 */
export function planActs (cell, plan) {
  return [
    { type: 'select', arg: [cell] },
    ...plan.remove.map((arg) => ({ type: 'pen', arg })),
    ...(plan.add === null ? [] : [{ type: 'pen', arg: plan.add }])
  ]
}
