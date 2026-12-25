// The made-up large board: 9x9 grids side by side with every third one left out, each with rows, columns and boxes of its own, as the largest real
// puzzles are laid out. Pure.
const GRID = 9
const BOX = 3
const GRIDS_DOWN = 7
const GRIDS_ACROSS = 9
const BLANK = '.'

// Every grid holds the same solved pattern: each row is the one above it moved three cells, and one more at each new band.
/** @param {number} r @param {number} c */
const digitAt = (r, c) => String((r * BOX + Math.floor(r / BOX) + c) % GRID + 1)

const nine = [...Array(GRID).keys()]

/** @returns {{ id: string, metadata: { title: string, norowcol: boolean, solution: string }, cells: {}[][], regions: number[][][], cages: { cells: string, unique: boolean, type: string }[] }} */
export function madeUpBoard () {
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
      for (const r of nine) for (const c of nine) solution[top + r][left + c] = digitAt(r, c)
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
