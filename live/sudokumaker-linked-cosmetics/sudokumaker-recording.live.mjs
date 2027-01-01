import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { useBrowser } from '../session.mjs'
import { CUSTOM_NAME, closeSudokuMaker, madeUpPuzzle, openSudokuMaker, readElements } from './sudokumaker-page.mjs'

const browser = useBrowser()

describe('SudokuMaker from its recording', () => {
  it('opens a made-up puzzle and reads its Cosmetic lines element and custom constraint back through Api', async () => {
    const { context, page } = await openSudokuMaker(browser())
    try {
      const elements = await readElements(page)
      const lines = elements.find((/** @type {any} */ c) => c.type === 2000)
      assert.deepEqual(lines.lines, [[{ x: 0, y: 0 }, { x: 2, y: 2 }]])
      const custom = elements.find((/** @type {any} */ c) => c.type === 1000)
      assert.equal(custom.definition.name, CUSTOM_NAME)
      assert.equal(await page.evaluate(() => /** @type {any} */ (globalThis).Api.getPuzzle().spec.size.width), madeUpPuzzle().puzzle.width)
    } finally {
      await closeSudokuMaker(context)
    }
  })
})
