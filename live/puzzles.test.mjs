import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { CLASSIC_GIVENS, CLASSIC_GRID, CLASSIC_SOLUTION } from './puzzles.mjs'

// Up to `limit` grids that fill `cells` (0 for empty), always branching on the cell with the fewest digits left.
const solutions = (cells, limit) => {
  const fits = (at, digit) => !cells.some((d, i) => d === digit && (Math.floor(i / 9) === Math.floor(at / 9) || i % 9 === at % 9 ||
    (Math.floor(i / 27) === Math.floor(at / 27) && Math.floor((i % 9) / 3) === Math.floor((at % 9) / 3))))
  let best = -1
  let options = []
  for (let at = 0; at < 81; at++) {
    if (cells[at] !== 0) continue
    const here = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((digit) => fits(at, digit))
    if (best < 0 || here.length < options.length) [best, options] = [at, here]
  }
  if (best < 0) return [cells.join('')]
  const found = []
  for (const digit of options) {
    if (found.length >= limit) break
    cells[best] = digit
    found.push(...solutions(cells, limit - found.length))
    cells[best] = 0
  }
  return found
}

describe('the live tests\' 9x9 grid', () => {
  const grid = [...CLASSIC_GRID].map(Number)

  it('is 81 cells, with 30 givens that the solution keeps', () => {
    assert.equal(CLASSIC_GRID.length, 81)
    assert.equal(CLASSIC_GIVENS.length, 30)
    for (const [row, col, value] of CLASSIC_GIVENS) assert.equal(Number(CLASSIC_SOLUTION[row * 9 + col]), value)
  })

  it('has exactly one solution, and it is CLASSIC_SOLUTION', () => {
    assert.deepEqual(solutions(grid.slice(), 2), [CLASSIC_SOLUTION])
  })
})
