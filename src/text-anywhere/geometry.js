import { rem } from '../../lib/basics.js'
import { BACKGROUND_PAD_X, BACKGROUND_PAD_Y, BOX_LINES, BOX_WIDTH_EM, CHAR_WIDTH, CLICK_SLOP, GRABBABLE_EM, LINE_HEIGHT, MIN_BOX_EM, OUTLINE_EM, RECTANGLE_CLICK_PX } from './constants.js'
import { lineChars, lineScale, parsedText } from './markdown.js'
/** @import { TextNote, Rect, PointMap } from './types.js' */

/** @param {number} value */
export const roundToTenth = (value) => Math.round(value * 10) / 10

/**
 * @param {number[]} a
 * @param {number[]} b
 * @param {number[]} c
 */
const cross = ([ax, ay], [bx, by], [cx, cy]) => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
/**
 * @param {number[]} a
 * @param {number[]} b
 * @param {number[]} c
 * @param {number[]} d
 */
const segmentsCross = (a, b, c, d) => cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0

// The size a note was last drawn at, in board units, kept on the note under a symbol, which a spread copies and JSON leaves out, so no save stores it.
export const DRAWN_SIZE = Symbol('drawn size')

/** @param {TextNote} note */
function noteSize (note) {
  if (note.box) return note.box
  if (note[DRAWN_SIZE]) return note[DRAWN_SIZE]
  const lines = parsedText(note.text)
  const widths = lines.map((runs) => Math.max(1, lineChars(runs)) * CHAR_WIDTH)
  const rows = widths.reduce((sum, width, i) => sum + Math.ceil(width / BOX_WIDTH_EM) * lineScale(lines[i]), 0)
  return [Math.min(BOX_WIDTH_EM, Math.max(...widths)) * note.size, Math.min(BOX_LINES, rows) * LINE_HEIGHT * note.size]
}

/** @param {TextNote} note */
export function textRect (note) {
  const [width, height] = noteSize(note)
  const [x, y] = note.at
  return { left: x, right: x + width, top: y, bottom: y + height }
}

/** @param {TextNote} note */
const backgroundPadding = (note) => [BACKGROUND_PAD_X, BACKGROUND_PAD_Y].map((share) => share * note.size)

/**
 * @param {TextNote} note
 * @param {string} outline
 */
export function notePadding (note, outline) {
  return note.bg ? backgroundPadding(note) : Array(2).fill(OUTLINE_EM[outline] * note.size)
}

/**
 * @param {TextNote} note
 * @param {string} outline
 */
export function noteBox (note, outline) {
  const box = textRect(note)
  const [padX, padY] = notePadding(note, outline)
  return { left: box.left - padX, right: box.right + padX, top: box.top - padY, bottom: box.bottom + padY }
}

/**
 * @param {number[]} point
 * @param {Rect} box
 */
export const inBox = ([x, y], box) => x >= box.left && x <= box.right && y >= box.top && y <= box.bottom

/**
 * @param {Rect} box
 * @param {number} margin
 */
export const grownBox = (box, margin) => ({ left: box.left - margin, right: box.right + margin, top: box.top - margin, bottom: box.bottom + margin })

// The last box is the topmost.
/**
 * @param {Rect[]} boxes
 * @param {number[]} point
 * @param {number} margin
 */
export const noteAtPoint = (boxes, point, margin) => boxes.findLastIndex((box) => inBox(point, grownBox(box, margin)))

/**
 * @param {TextNote[]} notes
 * @param {number[]} from
 * @param {number[]} to
 * @param {string} outline
 */
export function notesTouched (notes, [ax, ay], [bx, by], outline) {
  const [left, right, top, bottom] = [Math.min(ax, bx), Math.max(ax, bx), Math.min(ay, by), Math.max(ay, by)]
  return notes.flatMap((note, i) => {
    const box = noteBox(note, outline)
    return box.left <= right && box.right >= left && box.top <= bottom && box.bottom >= top ? [i] : []
  })
}

/**
 * @param {Rect} box
 * @param {number[]} from
 * @param {number[]} to
 */
export function touchesBox (box, from, to) {
  if (inBox(from, box) || inBox(to, box)) return true
  const corners = [[box.left, box.top], [box.right, box.top], [box.right, box.bottom], [box.left, box.bottom]]
  return corners.some((corner, i) => segmentsCross(from, to, corner, corners[(i + 1) % 4]))
}

// A placed note's point is kept to a hundredth, fine enough to put its drawn left and top on a whole device pixel.
/** @param {number[]} point */
export const roundPoint = ([x, y]) => [rem(x), rem(y)]

// A note put down at screen point `point` is stored in board units under `at`, over the board or beside it, so SudokuPad's own relayout (the window, long rules,
// Auto Rules Resizer) moves it with the board. A note saved by an earlier version with a `fixed` screen point is read as it was and takes board units when it is next
// placed.
/**
 * @param {TextNote} note
 * @param {number[]} point
 * @param {{ toBoard: PointMap }} board
 * @returns {TextNote}
 */
export function placedNote (note, point, board) {
  const { at, fixed, ...rest } = note
  return { ...rest, at: roundPoint(board.toBoard(point)) }
}

// A note out of reach is drawn at a point it can be reached at, kept under this symbol with the stored point it was worked out for, in that point's own units (board units for `at`, screen pixels for `fixed`).
// Never saved, as DRAWN_SIZE; a note given a new point is drawn at that one.
export const SHOWN_AT = Symbol('shown at')

// The note's stored point: screen pixels for an earlier version's `fixed` note, board units for the rest.
/** @param {TextNote} note */
export const storedPoint = (note) => note.fixed ?? note.at

/** @param {TextNote} note */
export const drawnPoint = (note) => {
  const stored = storedPoint(note)
  return note[SHOWN_AT]?.from === stored ? note[SHOWN_AT].point : stored
}

// The note in board units, wherever it is stored and wherever it is drawn, so a selection rectangle and an erase test notes on and off the board alike.
/**
 * @param {TextNote} note
 * @param {PointMap} toBoard
 */
export function boardView (note, toBoard) {
  if (note.fixed) return { ...note, at: toBoard(drawnPoint(note)) }
  return drawnPoint(note) === note.at ? note : { ...note, at: drawnPoint(note) }
}

/**
 * @param {TextNote} note
 * @param {PointMap} toScreen
 */
export const screenPoint = (note, toScreen) => note.fixed ? drawnPoint(note) : toScreen(drawnPoint(note))

/**
 * @param {TextNote} note
 * @param {{ toBoard: PointMap, toScreen: PointMap }} map
 * @param {string} outline
 */
export function noteScreenBox (note, map, outline) {
  const box = noteBox(boardView(note, map.toBoard), outline)
  const [left, top] = map.toScreen([box.left, box.top])
  const [right, bottom] = map.toScreen([box.right, box.bottom])
  return { left, right, top, bottom }
}

/**
 * @param {TextNote} note
 * @param {{ toBoard: PointMap, toScreen: PointMap }} map
 * @param {string} outline
 */
export function noteMiddle (note, map, outline) {
  const { left, right, top, bottom } = noteScreenBox(note, map, outline)
  return [(left + right) / 2, (top + bottom) / 2]
}

// The gap left to the window's edge, so the half pixel a note's measured size and its rounded point can differ by never puts it back out of reach.
export const REACH_MARGIN_PX = 1
export const PIXEL_SNAP_EPSILON_PX = 0.005

// The point nearest `[x, y]` for the middle of a note box `width` by `height` that lies wholly inside `win`, in screen pixels.
/**
 * @param {number[]} middle
 * @param {number[]} size
 * @param {{ left: number, top: number, right: number, bottom: number }} win
 */
export function reachablePoint ([x, y], [width, height], win) {
  if (win.right <= win.left || win.bottom <= win.top) return [x, y]
  /**
   * @param {number} value
   * @param {number} low
   * @param {number} high
   */
  const clamp = (value, low, high) => low > high ? (low + high) / 2 : Math.min(high, Math.max(low, value))
  const [spanX, spanY] = [width / 2 + REACH_MARGIN_PX, height / 2 + REACH_MARGIN_PX]
  return [clamp(x, win.left + spanX, win.right - spanX), clamp(y, win.top + spanY, win.bottom - spanY)]
}

export const CORNERS = { topLeft: [-1, -1], topRight: [1, -1], bottomLeft: [-1, 1], bottomRight: [1, 1] }

// `anchor` and `point` are screen points. The box is in board units on the board and off it, since a note off the board is drawn at the board's scale too; the note's point moves to the box's new top left.
// A short note can shrink back to its `autoSize`, which is why the floor is not MIN_BOX_EM alone.
/**
 * @param {TextNote} note
 * @param {number[]} anchor
 * @param {number[]} point
 * @param {{ scale: number, toBoard: PointMap }} board
 * @param {number[]} corner
 * @param {number[]} autoSize
 * @returns {TextNote}
 */
export function resizedNote (note, anchor, point, board, corner, autoSize) {
  const box = [0, 1].map((i) => roundToTenth(Math.max(GRABBABLE_EM * note.size, Math.min(MIN_BOX_EM[i] * note.size, autoSize[i]), corner[i] * (point[i] - anchor[i]) / board.scale)))
  const topLeft = [0, 1].map((i) => corner[i] < 0 ? anchor[i] - box[i] * board.scale : anchor[i])
  const { at, fixed, ...rest } = note
  return { ...rest, box, at: roundPoint(board.toBoard(topLeft)) }
}

/** @param {TextNote} note */
export function autoSized (note) {
  const { box, ...rest } = note
  return rest
}

/** @param {number[][]} points */
export const isClick = (points) => points.every(([x, y]) => Math.hypot(x - points[0][0], y - points[0][1]) <= CLICK_SLOP)

/** @param {number[][]} points */
export const isSmallRectangle = (points) => {
  const [[ax, ay], [bx, by]] = [points[0], points[points.length - 1]]
  return Math.abs(bx - ax) < RECTANGLE_CLICK_PX && Math.abs(by - ay) < RECTANGLE_CLICK_PX
}

/** @param {any} value */
export const isNumber = (value) => typeof value === 'number' && Number.isFinite(value)
