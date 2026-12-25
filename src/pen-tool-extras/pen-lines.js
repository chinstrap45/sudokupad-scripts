/** @typedef {import('./mark-rules.js').HeldMarks} HeldMarks */
import { rem } from '../../lib/basics.js'
import { LINE_HIT_RADIUS_MAX, hitRadiusAt } from './mark-rules.js'
import { COLOR_CHARS, penOf, penPageOf } from './pen-values.js'
import { THICKNESS } from './settings.js'

// The pen values (the `pen-<value>` class of a stroke) SudokuPad draws at the full width, from `docs/research/sudokupad-pen-edge-marks.md`: the free lines, and 5 and 6
// (the cell circle and cross). Not 3, 4, b and c (the edge X marks, half the width), nor h to z (the marks this script adds, also half).
export const FULL_WIDTH_VALUES = ['1', '2', '5', '6', '7', '8', '9', 'a', 'd', 'e', 'f', 'g']

// The lines among them, which a dashed page draws as dashes: the cell circle and cross (5 and 6) stay solid. The diagonal ones span a cell's diagonal, 64 * sqrt(2); the others, 64.
export const DIAGONAL_LINES = ['d', 'e', 'f', 'g']

export const ORTHOGONAL_LINES = FULL_WIDTH_VALUES.filter((v) => v !== '5' && v !== '6' && !DIAGONAL_LINES.includes(v))

export const CELL_UNITS = 64

// SudokuPad stores a segment on an edge shared by two cells as the right (7) or bottom (8) edge of the cell before it, and as the left (9) or top (a) edge only on the grid's own
// border, so lineSegment prefers the values in this order.
export const LINE_VALUES = [...ORTHOGONAL_LINES, ...DIAGONAL_LINES]

// Where `renderPen` starts and ends each line value, as [row, col] offsets in cells from its cell's top left corner. A line dragged from start to end is dragged the way
// SudokuPad draws it (forward).
/** @type {Record<string, number[][]>} */
const LINE_PATHS = {
  1: [[0.5, 0.5], [0.5, 1.5]],
  2: [[0.5, 0.5], [1.5, 0.5]],
  7: [[0, 1], [1, 1]],
  8: [[1, 0], [1, 1]],
  9: [[0, 0], [1, 0]],
  a: [[0, 0], [0, 1]],
  d: [[0.5, 0.5], [-0.5, 1.5]],
  e: [[0.5, 0.5], [1.5, 1.5]],
  f: [[0, 1], [1, 0]],
  g: [[0, 0], [1, 1]]
}

/**
 * @param {string} value
 * @param {number} row
 * @param {number} col
 */
export function linePoints (value, row, col) {
  return LINE_PATHS[value].map(([r, c]) => [row + r, col + c])
}

// An arrow is a filled triangle on the line: its base `halfWidth` out to each side of the line's middle and `halfLength` back from it, its tip `halfLength` forward, all times
// `arrowHeadScaleOf`.
export const ARROW_LINE = { halfLength: 1.4375, halfWidth: 2.125, line: 1 }

/** @param {string} char */
export function arrowLineWayOf (char) {
  const entry = COLOR_CHARS.get(char)
  return entry ? entry.forward : null
}

/**
 * @param {string} pen
 * @param {boolean | null} forward
 */
export function directionCharOf (pen, forward) {
  const entry = penOf(pen)
  return forward || !entry || !entry.reverse ? pen : entry.reverse
}

/** @typedef {{ r: number, c: number }} Rc A point in cell units. */
/** @typedef {{ type: string, arg?: any }} Act One of SudokuPad's queued actions. */
/**
 * @param {Rc} from
 * @param {Rc} to
 */
export function lineSegment (from, to) {
  for (const value of LINE_VALUES) {
    const [start, end] = LINE_PATHS[value]
    for (const forward of [true, false]) {
      const [a, b] = forward ? [start, end] : [end, start]
      const row = from.r - a[0]
      const col = from.c - a[1]
      if (row >= 0 && col >= 0 && Number.isInteger(row) && Number.isInteger(col) && row + b[0] === to.r && col + b[1] === to.c) return { value, row, col, forward }
    }
  }
  return null
}

// The tool queues one select and one pen action per value over all the cells that hold it, whichever way each was dragged; here the cells of the two ways are split into two
// actions of the same group, so one undo still takes the whole drag back.
/**
 * @param {Act[]} acts
 * @param {Rc[]} path
 * @param {string} pen
 */
export function splitLineActs (acts, path, pen) {
  const ways = new Map()
  for (let i = 1; i < path.length; i++) {
    const segment = lineSegment(path[i - 1], path[i])
    if (segment) ways.set(`${segment.row},${segment.col},${segment.value}`, segment.forward)
  }
  const out = []
  for (let i = 0; i < acts.length; i++) {
    const [select, draw] = [acts[i], acts[i + 1]]
    if (!(select.type === 'select' && draw && draw.type === 'pen' && LINE_VALUES.includes(draw.arg))) {
      out.push(select)
      continue
    }
    /** @param {boolean} forward */
    const cellsOf = (forward) => select.arg.filter((/** @type {{ row: number, col: number }} */ cell) => {
      const way = ways.get(`${cell.row},${cell.col},${draw.arg}`)
      if (way === undefined) throw new RangeError(`pen-tool-extras: no segment of the drag draws ${draw.arg} on row ${cell.row}, col ${cell.col}`)
      return way === forward
    })
    ;[true, false].map((forward) => [forward, cellsOf(forward)]).filter(([, cells]) => cells.length).forEach(([forward, cells], k) => {
      if (k) out.push({ type: 'deselect' })
      out.push({ type: 'select', arg: cells }, { type: 'pen', arg: draw.arg + directionCharOf(pen, forward) })
    })
    i++
  }
  return out
}

/** @param {number[]} point */
const pointText = ([x, y]) => `${rem(x)} ${rem(y)}`

/** @param {number} thickness */
export const arrowHeadScaleOf = (thickness) => 0.8 * THICKNESS.fallback * (thickness / THICKNESS.fallback) ** 0.8

/**
 * @param {number} thickness
 * @param {number} spacing
 */
const arrowGapOf = (thickness, spacing) => spacing * 8 * (thickness / THICKNESS.fallback) ** 0.2

/**
 * @param {number[]} from
 * @param {number[]} to
 * @param {number} headScale
 * @param {number} count
 */
export function arrowHeads (from, to, headScale, count) {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1])
  const [ux, uy] = [(to[0] - from[0]) / length, (to[1] - from[1]) / length]
  const [half, wide] = [ARROW_LINE.halfLength * headScale, ARROW_LINE.halfWidth * headScale]
  let arrows = ''
  for (let i = 0; i < count; i++) {
    const along = (i + 0.5) * length / count
    const [x, y] = [from[0] + ux * along, from[1] + uy * along]
    /** @type {[number, number][]} */
    const corners = [[x - ux * half - uy * wide, y - uy * half + ux * wide], [x + ux * half, y + uy * half], [x - ux * half + uy * wide, y - uy * half - ux * wide]]
    arrows += `M${pointText(corners[0])}L${pointText(corners[1])}L${pointText(corners[2])}Z`
  }
  return arrows
}

// Whole arrows are fitted to the segment, so two segments in a row space them alike across their join. Every segment holds at least one arrow, so a line never loses its direction.
/**
 * @param {number[]} from
 * @param {number[]} to
 * @param {number} thickness
 * @param {number} spacing
 */
export function arrowRun (from, to, thickness, spacing) {
  const count = Math.max(1, Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / arrowGapOf(thickness, spacing)))
  return arrowHeads(from, to, arrowHeadScaleOf(thickness), count)
}

/**
 * @param {string} value
 * @param {boolean} forward
 * @param {number} row
 * @param {number} col
 * @param {number} thickness
 * @param {number} spacing
 */
export function arrowLine (value, forward, row, col, thickness, spacing) {
  const points = linePoints(value, row, col)
  const [from, to] = (forward ? points : points.reverse()).map(([r, c]) => [c * CELL_UNITS, r * CELL_UNITS])
  return {
    line: `M${pointText(from)}L${pointText(to)}`,
    arrows: arrowRun(from, to, thickness, spacing),
    lineWidth: ARROW_LINE.line * thickness
  }
}

// An arrow line's class holds a page 3 color character, as in `cell-pen pen-1 pencolor-j`.
/** @param {any} opts */
export function arrowLineOf (opts) {
  const match = /(?:^|\s)pencolor-(\S+)$/.exec(opts.className || '')
  return match && LINE_VALUES.includes(opts.value) ? arrowLineWayOf(match[1]) : null
}

// The line type is the pen's page, so both ways of an arrow pen are one type; a color no page holds draws solid, as page 1 does.
/** @param {string} color */
const lineTypeOf = (color) => Math.max(0, penPageOf(lineIdentityOf(color)))

/**
 * @param {{ pen: string[] }} cell
 * @param {string} value
 * @param {string} pen
 */
export function holdsLineOfType (cell, value, pen) {
  return cell.pen.some((entry) => entry[0] === value && lineTypeOf(entry.slice(1)) === lineTypeOf(pen))
}

// SudokuPad's pen action only toggles by value: a segment held by another type is taken off before the drag's own action adds it.
/** @param {Act[]} acts */
export function lineReplaceActs (acts) {
  return acts.flatMap((act, i) => {
    const draw = acts[i + 1]
    if (!(act.type === 'select' && draw?.type === 'pen' && LINE_VALUES.includes(draw.arg[0]))) return [act]
    const value = draw.arg[0]
    const held = act.arg.filter((/** @type {{ pen: string[] }} */ cell) => cell.pen.some((entry) => entry[0] === value))
    return held.length ? [{ type: 'select', arg: held }, { type: 'pen', arg: value }, { type: 'deselect' }, act] : [act]
  })
}

export const LINE_HIT_RADIUS = 0.2

// A drag is tested every this many cells along its way, so a fast move cannot step over a line (LINE_HIT_RADIUS) or a mark.
const ERASE_SAMPLE_STEP = 0.1

// An arrow pen's two direction characters are one pen.
/** @param {string} color */
export function lineIdentityOf (color) {
  const entry = COLOR_CHARS.get(color)
  return entry ? entry.pen : color
}

/**
 * @param {number[]} point
 * @param {number[]} a
 * @param {number[]} b
 */
function distanceToSegment (point, a, b) {
  const [dr, dc] = [b[0] - a[0], b[1] - a[1]]
  const t = Math.max(0, Math.min(1, ((point[0] - a[0]) * dr + (point[1] - a[1]) * dc) / (dr * dr + dc * dc)))
  return Math.hypot(point[0] - (a[0] + t * dr), point[1] - (a[1] + t * dc))
}

/** @typedef {{ value: string, row: number, col: number, color?: string }} Segment One line value on a cell. */
/**
 * @param {number[]} point
 * @param {Segment[]} segments
 * @param {number} radius
 */
export function segmentNear (point, segments, radius) {
  let best = null
  let bestDistance = radius
  for (const segment of segments) {
    const [a, b] = linePoints(segment.value, segment.row, segment.col)
    const distance = distanceToSegment(point, a, b)
    if (distance <= bestDistance) {
      best = segment
      bestDistance = distance
    }
  }
  return best
}

/**
 * @param {Segment[]} segments
 * @param {Segment} start
 */
export function connectedLine (segments, start) {
  const pen = lineIdentityOf(start.color)
  /** @param {number[]} point */
  const key = (point) => point.join(',')
  const at = new Map()
  for (const segment of segments) {
    if (lineIdentityOf(segment.color) !== pen) continue
    for (const point of linePoints(segment.value, segment.row, segment.col)) {
      if (!at.has(key(point))) at.set(key(point), [])
      at.get(key(point)).push(segment)
    }
  }
  const found = new Set([start])
  const queue = [start]
  while (queue.length) {
    const segment = queue.pop()
    for (const point of linePoints(segment.value, segment.row, segment.col)) {
      for (const next of at.get(key(point)) || []) {
        if (found.has(next)) continue
        found.add(next)
        queue.push(next)
      }
    }
  }
  return [...found]
}

// The bare value toggles a stroke or a mark off whichever color character it was stored with. One group sends the actions, so one undo restores everything erased.
/**
 * @param {Segment[]} segments
 * @param {HeldMarks[]} marks
 * @param {(row: number, col: number) => any} cellAt
 */
export function eraseActs (segments, marks, cellAt) {
  const cellsOf = Map.groupBy(segments, ({ value }) => value)
  const groups = [
    ...[...cellsOf].map(([value, group]) => [{ type: 'select', arg: group.map(({ row, col }) => cellAt(row, col)) }, { type: 'pen', arg: value }]),
    ...marks.map(({ cell, values }) => [{ type: 'select', arg: [cell] }, ...values.map((arg) => ({ type: 'pen', arg }))])
  ]
  return groups.flatMap((group, i) => i === 0 ? group : [{ type: 'deselect' }, ...group])
}

/** @param {Record<string, any>[]} cells SudokuPad's cells, which hold their pen strokes as `pen`, a list of value-and-color strings. */
export function lineSegmentsOf (cells) {
  return cells.flatMap((cell) => (cell.pen || [])
    .filter((/** @type {string} */ valueColor) => LINE_VALUES.includes(valueColor[0]))
    .map((/** @type {string} */ valueColor) => ({ value: valueColor[0], row: cell.row, col: cell.col, color: valueColor.slice(1) })))
}

/**
 * @param {Segment[]} segments
 * @param {Rc} point
 * @param {number} cellPx
 */
export function lineAtPoint (segments, point, cellPx) {
  return segmentNear([point.r, point.c], segments, hitRadiusAt(LINE_HIT_RADIUS, LINE_HIT_RADIUS_MAX, cellPx))
}

/** @typedef {{ segments: Segment[], lines: Set<Segment>, marks: Map<any, Set<string>>, at: Rc }} Erase What a right drag has crossed so far. */
/**
 * @param {(point: Rc) => HeldMarks | null} marksAt
 * @param {Erase} erase
 * @param {Rc} point
 * @param {number} cellPx
 */
export function crossPoint (marksAt, erase, point, cellPx) {
  const hit = lineAtPoint(erase.segments, point, cellPx)
  if (hit !== null) {
    // A line already crossed has all its segments in `lines`, so the walk over every segment is done once.
    if (erase.lines.has(hit)) return
    connectedLine(erase.segments, hit).forEach((segment) => erase.lines.add(segment))
    return
  }
  const found = marksAt(point)
  if (found === null) return
  const values = erase.marks.get(found.cell) || new Set()
  found.values.forEach((value) => values.add(value))
  erase.marks.set(found.cell, values)
}

/**
 * @param {(point: Rc) => HeldMarks | null} marksAt
 * @param {Erase} erase
 * @param {Rc} to
 * @param {number} cellPx
 */
export function crossTo (marksAt, erase, to, cellPx) {
  const length = Math.hypot(to.r - erase.at.r, to.c - erase.at.c)
  const samples = Math.max(1, Math.ceil(length / ERASE_SAMPLE_STEP))
  for (let i = 1; i <= samples; i++) {
    const t = i / samples
    crossPoint(marksAt, erase, { r: erase.at.r + t * (to.r - erase.at.r), c: erase.at.c + t * (to.c - erase.at.c) }, cellPx)
  }
  erase.at = to
}
