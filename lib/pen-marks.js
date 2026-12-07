/* eslint-disable no-unused-vars */
// Where a pen mark sits, read off the cell it is stored on (docs/research/sudokupad-pen-edge-marks.md). Pen Tool Extras draws these marks and Adjustable Grid Labels
// reads a pressed one to tell which cells the press touched. The values Pen Tool Extras adds are claimed in lib/pen-claims.js.
/* global PEN_CLAIMS */
// Keyed by the pen value of SudokuPad's own edge X on a cell's right, bottom, left and top edge. An edge between two cells is stored on one of them. `midpoint` is the
// edge's middle as a [row, col] offset from the cell's top left corner. `added` is the values Pen Tool Extras adds on that edge: SudokuPad's own pen values stop at `g`, so
// `h` onward are free, and they stay lowercase letters because SudokuPad lowercases a pen value when it undoes or replays one.
const PEN_EDGE_MARKS = {
  3: { midpoint: [0.5, 1], added: PEN_CLAIMS.edgeRight.values },
  4: { midpoint: [1, 0.5], added: PEN_CLAIMS.edgeBottom.values },
  b: { midpoint: [0.5, 0], added: PEN_CLAIMS.edgeLeft.values },
  c: { midpoint: [0, 0.5], added: PEN_CLAIMS.edgeTop.values }
}

// A grid corner is stored as a mark on one cell. `br` is a cell's bottom right corner, which is every corner with a cell up and to the left of it, so a corner shared by four
// cells is stored once; `tl` is the top left corner, for the grid's top and left edge; `far` is the top right corner of the top row's last cell or the bottom left corner of the
// bottom row's first, the two grid corners the other kinds cannot reach. Each kind lists the X, then the circle.
const PEN_CORNER_VALUES = { tl: PEN_CLAIMS.cornerTopLeft.values, br: PEN_CLAIMS.cornerBottomRight.values, far: PEN_CLAIMS.cornerFar.values }

/**
 * @param {string} kind
 * @param {number} row
 * @param {number} col
 * @param {number} cols
 */
function penCornerPoint (kind, row, col, cols) {
  switch (kind) {
    case 'br': return [row + 1, col + 1]
    case 'tl': return [row, col]
    default: return row === 0 && col === cols - 1 ? [row, col + 1] : [row + 1, col]
  }
}

// Where a mark of `value` stored on (row, col) sits, as [row, col] in cell units: an edge mark its edge's middle, a corner mark its corner. Null for any other value (a
// cell mark, a line, a value neither script knows).
/**
 * @param {string} value
 * @param {number} row
 * @param {number} col
 * @param {number} cols
 */
function penMarkPoint (value, row, col, cols) {
  for (const [edge, { midpoint: [dr, dc], added }] of Object.entries(PEN_EDGE_MARKS)) {
    if (value === edge || added.includes(value)) return [row + dr, col + dc]
  }
  for (const [kind, values] of Object.entries(PEN_CORNER_VALUES)) {
    if (values.includes(value)) return penCornerPoint(kind, row, col, cols)
  }
  return null
}
