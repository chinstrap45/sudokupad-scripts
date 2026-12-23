import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { CLASSIC_GIVENS, CLASSIC_GRID, CLASSIC_SOLUTION } from './puzzles.mjs'

// The grids that fill `cells` (0 for empty) under the rows, columns and boxes of a 9x9, up to `limit` of them.
const solutions = (cells, limit) => {
  const at = cells.indexOf(0)
  if (at < 0) return [cells.join('')]
  const [row, col] = [Math.floor(at / 9), at % 9]
  const found = []
  for (let digit = 1; digit <= 9 && found.length < limit; digit++) {
    const clash = cells.some((d, i) => d === digit && (Math.floor(i / 9) === row || i % 9 === col || (Math.floor(i / 27) === Math.floor(row / 3) && Math.floor((i % 9) / 3) === Math.floor(col / 3))))
    if (clash) continue
    cells[at] = digit
    found.push(...solutions(cells, limit - found.length))
    cells[at] = 0
  }
  return found
}

describe('the live tests\' 9x9 grid', () => {
  const grid = [...CLASSIC_GRID].map(Number)

  it('is 81 cells, with about 30 givens that the solution keeps', () => {
    assert.equal(CLASSIC_GRID.length, 81)
    assert.equal(CLASSIC_GIVENS.length, 30)
    for (const [row, col, value] of CLASSIC_GIVENS) assert.equal(Number(CLASSIC_SOLUTION[row * 9 + col]), value)
  })

  it('has exactly one solution, and it is CLASSIC_SOLUTION', () => {
    assert.deepEqual(solutions(grid.slice(), 2), [CLASSIC_SOLUTION])
  })
})
