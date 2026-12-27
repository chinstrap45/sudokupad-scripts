/* global Framework */
// One digit makes SudokuPad's conflict check once with coloring on, and what the board then shows is what a check of it shows (#2151; docs/research/large-puzzle-speed.md § One check for a digit).
import { after, before, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { BUTTON, openSession, PLANTED_PROFILES, SAVED_MODE, savedProfiles, MODE_STORAGE_KEY } from './auto-color-cells-fixtures.mjs'
import { captureConsoleErrors, startPuzzle } from '../page.mjs'
import { addScripts, scriptSource, useBrowser } from '../session.mjs'
import { CLASSIC_SOLUTION, dialogWith, puzzleData, puzzleIdFor } from '../puzzles.mjs'

const browser = useBrowser()

describe('Auto Color Cells and SudokuPad\'s conflict check', { concurrency: false }, () => {
  let context, p, errors
  before(async () => {
    ;({ context, p, errors } = await openSession(browser(), scriptSource('auto-color-cells.user.js'), {
      saved: { ...savedProfiles(PLANTED_PROFILES), [MODE_STORAGE_KEY]: SAVED_MODE.On },
      seed: captureConsoleErrors
    }))
    await p.evaluate(() => {
      Framework.setSetting('checkpencilmarks', true)
      const { puzzle } = Framework.app
      const stock = puzzle.check
      puzzle.check = function (features) {
        if (features.includes('cellconflicts') && !features.includes('solution')) window.__checks++
        return stock.call(this, features)
      }
    })
  })
  after(async () => { await context.close() })

  // Center marks 2 in r1c3, r1c7 and r2c2, which no given rules out and which the profile (odd 1, even 2) colors 2, and nothing else entered.
  beforeEach(() => p.evaluate(() => {
    const a = Framework.app
    a.deselect()
    a.select(a.puzzle.cells.filter((c) => !c.given))
    for (let i = 0; i < 4; i++) a.act({ type: 'clear' })
    a.deselect()
    a.select([a.grid.getCell(0, 2), a.grid.getCell(0, 6), a.grid.getCell(1, 1)])
    a.act({ type: 'candidates', arg: '2' })
    a.deselect()
  }))

  /** @type {(action: { type: string, arg?: string }, cells?: number[][]) => Promise<number>} the conflict checks one action makes */
  const checksOf = (action, cells) => p.evaluate(([action, cells]) => {
    const a = Framework.app
    if (cells) { a.deselect(); a.select(cells.map(([r, c]) => a.grid.getCell(r, c))) }
    window.__checks = 0
    a.act(action)
    return window.__checks
  }, /** @type {const} */ ([action, cells]))
  const conflicts = () => p.evaluate(() => ({
    cells: Framework.app.puzzle.cells.filter((c) => c.error()).map((c) => c.toRC()),
    marks: [...document.querySelectorAll('#svgrenderer .conflict')].map((mark) => mark.outerHTML)
  }))
  const colors = () => p.evaluate(() => [[0, 2], [0, 6], [1, 1]].map(([r, c]) => Framework.app.grid.getCell(r, c).colours.join()))
  // The board's conflicts, held against a check made now, and the colors of the three cells.
  const shown = async () => {
    const now = await conflicts()
    await p.evaluate(() => { Framework.app.check({ checkConflicts: true }) })
    assert.deepEqual(await conflicts(), now, 'the conflicts shown are those of a check made now')
    return { cells: now.cells.sort(), marks: now.marks.length, colors: await colors() }
  }

  it('makes one check for a digit that changes its cell\'s color, and the conflicts and colors are right after it, its Undo and its Redo', async () => {
    assert.equal(await checksOf({ type: 'value', arg: '5' }, [[0, 2]]), 1)
    const entered = { cells: ['r1c1', 'r1c3'], marks: 0, colors: ['1', '2', '2'] }
    assert.deepEqual(await shown(), entered)
    assert.equal(await checksOf({ type: 'undo' }), 1)
    assert.deepEqual(await shown(), { cells: [], marks: 0, colors: ['2', '2', '2'] })
    assert.equal(await checksOf({ type: 'redo' }), 1)
    assert.deepEqual(await shown(), entered)
    assert.deepEqual(errors, [])
  })

  it('makes one check for a digit in several cells, and for one that ends their conflict', async () => {
    assert.equal(await checksOf({ type: 'value', arg: '2' }, [[0, 2], [1, 1]]), 1)
    assert.deepEqual(await shown(), { cells: ['r1c3', 'r2c2'], marks: 1, colors: ['2', '2', '2'] }, 'the two digits, and the mark 2 of r1c7')
    assert.equal(await checksOf({ type: 'value', arg: '1' }, [[0, 2]]), 1)
    assert.deepEqual(await shown(), { cells: [], marks: 0, colors: ['1', '2', '2'] })
    assert.deepEqual(errors, [])
  })

  it('makes one check for a clear that ends a conflict', async () => {
    await checksOf({ type: 'value', arg: '5' }, [[0, 2]])
    assert.deepEqual((await shown()).cells, ['r1c1', 'r1c3'])
    assert.equal(await checksOf({ type: 'clear' }, [[0, 2]]), 1)
    assert.deepEqual(await shown(), { cells: [], marks: 0, colors: ['2', '2', '2'] }, 'the clear takes the digit alone, so the mark under it shows again')
    assert.deepEqual(errors, [])
  })

  // Check on Finish asks, on the last digit's own act, whether errors show. Nothing but the knight's move breaks here, which only the conflict check sees, so a check held back would say the puzzle is solved.
  it('says nothing of a solve when the last digit leaves conflicts, with Check on Finish switched on', async () => {
    const givens = [...CLASSIC_SOLUTION].flatMap((digit, i) => i === 2 ? [] : [[Math.floor(i / 9), i % 9, Number(digit)]])
    await p.goto(`https://sudokupad.app/${await puzzleIdFor(p, puzzleData({ id: 'one-check-finish', givens, metadata: { title: 'one check', rules: 'Normal sudoku rules apply. Cells a knight\'s move apart cannot contain the same digit.' } }))}`, { waitUntil: 'load' })
    await startPuzzle(p)
    await addScripts(p, ['auto-color-cells.user.js'])
    await p.locator(BUTTON).waitFor({ state: 'visible' })
    const seen = await p.evaluate((last) => {
      const autocheck = /** @type {any} */ (Framework.settingsOpts.find(({ name }) => name === 'autocheck'))
      autocheck.onToggle(false)
      autocheck.onToggle(true)
      const a = Framework.app
      a.deselect()
      a.select(a.grid.getCell(0, 2))
      a.act({ type: 'value', arg: last })
      return { completed: a.puzzle.isCompleted(), errors: a.puzzle.cells.filter((c) => c.error()).length > 0, color: a.grid.getCell(0, 2).colours.join() }
    }, CLASSIC_SOLUTION[2])
    assert.deepEqual(seen, { completed: true, errors: true, color: '1' })
    assert.equal(await dialogWith(p, 'Congrats').count(), 0)
    assert.deepEqual(errors, [])
  })
})
