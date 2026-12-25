// The made-up large board: 9x9 grids side by side with every third one left out, each with rows, columns and boxes of its own, as the largest real
// puzzles are laid out. Pure.
const GRID = 9
const BOX = 3
const GRIDS_DOWN = 7
const GRIDS_ACROSS = 9
const BLANK = '.'

// A small fixed random sequence (mulberry32), so every run times the same board.
/** @param {number} seed */
function randomFrom (seed) {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** @template T @param {T[]} list @param {() => number} random */
const shuffled = (list, random) => list.map((item) => ({ item, at: random() })).sort((a, b) => a.at - b.at).map(({ item }) => item)

// The rows of a band swapped among themselves, so a solved grid stays solved.
/** @param {() => number} random */
const shuffledLines = (random) => [0, 1, 2].flatMap((band) => shuffled([0, 1, 2], random).map((line) => band * BOX + line))

/** @param {() => number} random @returns {number[][]} */
function solvedGrid (random) {
  const digits = shuffled([1, 2, 3, 4, 5, 6, 7, 8, 9], random)
  const rows = shuffledLines(random)
  const cols = shuffledLines(random)
  return rows.map((r) => cols.map((c) => digits[(r * BOX + Math.floor(r / BOX) + c) % GRID]))
}

const nine = [...Array(GRID).keys()]

/** @returns {{ id: string, metadata: { title: string, norowcol: boolean, solution: string }, cells: {}[][], regions: number[][][], cages: { cells: string, unique: boolean, type: string }[] }} */
export function madeUpBoard () {
  const random = randomFrom(2113)
  const solution = Array.from({ length: GRIDS_DOWN * GRID }, () => Array(GRIDS_ACROSS * GRID).fill(BLANK))
  const regions = []
  const cages = []
  /** @param {number} top @param {number} left @param {number} bottom @param {number} right */
  const line = (top, left, bottom, right) => cages.push({ cells: `r${top + 1}c${left + 1}-r${bottom + 1}c${right + 1}`, unique: true, type: 'rowcol' })
  for (let down = 0; down < GRIDS_DOWN; down++) {
    for (let across = 0; across < GRIDS_ACROSS; across++) {
      if ((down + across) % 3 === 2) continue
      const top = down * GRID
      const left = across * GRID
      solvedGrid(random).forEach((row, r) => row.forEach((digit, c) => { solution[top + r][left + c] = String(digit) }))
      for (const i of nine) {
        line(top + i, left, top + i, left + GRID - 1)
        line(top, left + i, top + GRID - 1, left + i)
        regions.push(nine.map((k) => [top + Math.floor(i / BOX) * BOX + Math.floor(k / BOX), left + (i % BOX) * BOX + k % BOX]))
      }
    }
  }
  return {
    id: 'large-puzzle-timing',
    // SudokuPad reads the solution from here, not from the puzzle itself.
    metadata: { title: 'Large puzzle timing', norowcol: true, solution: solution.flat().join('') },
    cells: solution.map((row) => row.map(() => ({}))),
    regions,
    cages
  }
}
