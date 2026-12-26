// The made-up large board: 9x9 grids side by side with every third one left out, each with rows, columns and boxes of its own, as the largest real
// puzzles are laid out, with as much artwork as a heavily drawn real one. Pure.
const GRID = 9
const BOX = 3
const GRIDS_DOWN = 7
const GRIDS_ACROSS = 9
const BLANK = '.'

// Every grid holds the same solved pattern: each row is the one above it moved three cells, and one more at each new band.
/** @param {number} r @param {number} c */
const digitAt = (r, c) => String((r * BOX + Math.floor(r / BOX) + c) % GRID + 1)

const nine = [...Array(GRID).keys()]

// How much is drawn, kind by kind: the counts and widths of a real puzzle of about 5,000 cells (docs/research/large-puzzle-speed.md § What the made-up board copies). On a
// board with none of it, all nine scripts are not slow.
const LINES = [
  { count: 640, points: 2, thickness: 1, color: '#444444' },
  { count: 87, points: 3, thickness: 12.8, color: '#a3c9e8' },
  { count: 27, points: 7, thickness: 12.8, color: '#e8c3a3' },
  { count: 23, points: 4, thickness: 19.2, color: '#cccccc' },
  { count: 100, points: 2, thickness: 4.48, color: '#c0392b', target: 'overlay' },
  { count: 60, points: 3, thickness: 5.12, color: '#2e7d4f', target: 'overlay' },
  { count: 51, points: 5, thickness: 7.04, color: '#6b4fa0', target: 'overlay' }
]
const ARROWS = [
  { count: 104, points: 3, thickness: 2, color: '#000000', headLength: 0.3 },
  { count: 17, points: 6, thickness: 2, color: '#000000', headLength: 0.3 }
]
const SQUARE = { count: 45, width: 0.8, height: 0.8, backgroundColor: '#dfe8c8' }
const CIRCLE = { count: 72, width: 0.85, height: 0.85, rounded: true, borderColor: '#000000', borderThickness: 2 }
const TEXT = { count: 332, width: 0.4, height: 0.4, fontSize: 18, color: '#000000' }
const KILLER_CAGES = 88

// As many copies of a kind as its count says: each grid in turn, and another cell of it each time round. `reach` is how many cells the drawing goes right or down, so it stays
// inside its grid, and the count also shifts the first cell, so two kinds do not lie on the same ones.
/** @template {{ count: number }} K @template T @param {number[][]} grids @param {K} kind @param {number} reach @param {(place: { r: number, c: number }, look: Omit<K, 'count'>, i: number) => T} draw */
function drawnBy (grids, { count, ...look }, reach, draw) {
  const room = GRID - reach
  return Array.from({ length: count }, (_, i) => {
    const [top, left] = grids[i % grids.length]
    const cell = (count * 5 + i % grids.length * 7 + Math.floor(i / grids.length) * 11) % (room * room)
    return draw({ r: top + Math.floor(cell / room), c: left + cell % room }, look, i)
  })
}

/** @param {number[][]} grids */
function artwork (grids) {
  /** @param {{ r: number, c: number }} place @param {{ points: number }} look */
  const stairs = ({ r, c }, { points, ...look }) => ({ ...look, wayPoints: Array.from({ length: points }, (_, k) => [r + Math.floor(k / 2) + 0.5, c + Math.ceil(k / 2) + 0.5]) })
  /** @param {{ r: number, c: number }} place @param {{}} look */
  const box = ({ r, c }, look) => ({ ...look, center: [r + 0.5, c + 0.5] })
  return {
    lines: LINES.flatMap((kind) => drawnBy(grids, kind, Math.floor(kind.points / 2), stairs)),
    arrows: ARROWS.flatMap((kind) => drawnBy(grids, kind, Math.floor(kind.points / 2), stairs)),
    underlays: drawnBy(grids, SQUARE, 0, box),
    overlays: [
      ...drawnBy(grids, CIRCLE, 0, box),
      // On the line between two cells, as such letters are.
      ...drawnBy(grids, TEXT, 1, ({ r, c }, look, i) => ({ ...look, text: 'XVKB'[i % 4], center: [r + 0.5, c + 1] }))
    ],
    killers: drawnBy(grids, { count: KILLER_CAGES }, 1, ({ r, c }, _, i) => ({ cells: i % 2 ? [[r, c], [r, c + 1], [r + 1, c]] : [[r, c], [r, c + 1]], value: String(3 + i % 25) }))
  }
}

export function madeUpBoard () {
  const solution = Array.from({ length: GRIDS_DOWN * GRID }, () => Array(GRIDS_ACROSS * GRID).fill(BLANK))
  const regions = []
  const cages = []
  const grids = []
  // The rows and columns as lists of cells: SudokuPad drops a cage written as a range (`r1c1-r1c9`) without a word, and checking them is most of what a move costs.
  /** @param {number[][]} cells */
  const line = (cells) => cages.push({ cells, unique: true, type: 'rowcol' })
  for (let down = 0; down < GRIDS_DOWN; down++) {
    for (let across = 0; across < GRIDS_ACROSS; across++) {
      if ((down + across) % 3 === 2) continue
      const top = down * GRID
      const left = across * GRID
      grids.push([top, left])
      for (const r of nine) for (const c of nine) solution[top + r][left + c] = digitAt(r, c)
      for (const i of nine) {
        line(nine.map((k) => [top + i, left + k]))
        line(nine.map((k) => [top + k, left + i]))
        regions.push(nine.map((k) => [top + Math.floor(i / BOX) * BOX + Math.floor(k / BOX), left + (i % BOX) * BOX + k % BOX]))
      }
    }
  }
  const { killers, ...drawn } = artwork(grids)
  return {
    id: 'large-puzzle-timing',
    // SudokuPad reads the solution from here, not from the puzzle itself.
    metadata: { title: 'Large puzzle timing', norowcol: true, solution: solution.flat().join('') },
    cells: solution.map((row) => row.map(() => ({}))),
    regions,
    cages: [...cages, ...killers],
    ...drawn
  }
}
