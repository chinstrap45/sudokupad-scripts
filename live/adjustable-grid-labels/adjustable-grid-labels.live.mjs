/* global Framework */
// Live check of Adjustable Grid Labels on built puzzles: the numbers on all four sides, where label 1 sits against SudokuPad's own
// rule, SudokuPad's labels hidden, the r1c1 attributes, a puzzle change in the tab, and a missing SudokuPad internal.
import { afterEach, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { openPage, collectWarnings } from '../page.mjs'
import { installAll, loadInPlace, openPuzzleId, puzzleIdFor } from '../puzzles.mjs'
import { openWith, scriptSource, useBrowser } from '../session.mjs'
import { settle } from '../settle.mjs'
import { GROUP_ID, NUMBERS, PLAIN, readLabels, RING, RING_CAGE, sudokupadLabels } from './adjustable-grid-labels-fixtures.mjs'
import { GRID_LABELS_STYLE } from '../scripts.mjs'

const FILE = 'adjustable-grid-labels.user.js'
const browser = useBrowser()
// The board SVG's viewBox and its width on screen, which SudokuPad's fit sets.
const boardSize = (p) => p.evaluate(() => [Framework.app.svgRenderer.getElem().getAttribute('viewBox'), Math.round(Framework.app.svgRenderer.getElem().getBoundingClientRect().width)])

// Each side's numbers and the r1c1 attributes, once the labels stop changing.
const sides = (labels) => ({ top: labels.top, bottom: labels.bottom, left: labels.left, right: labels.right, r1c1: labels.r1c1 })
const expected = ({ rows, cols, r1c1: [row, col] }) => {
  const across = NUMBERS(1 - col, cols - col)
  const down = NUMBERS(1 - row, rows - row)
  return { top: across, bottom: across, left: down, right: down, r1c1: [String(row), String(col)] }
}

describe('Adjustable Grid Labels on built puzzles, with every script installed', { concurrency: false }, () => {
  let context, p, errors

  beforeEach(async () => { ;({ context, p, errors } = await openPage(browser(), { seed: (page) => installAll(page) })) })
  afterEach(async () => {
    try {
      assert.deepEqual(errors, [], 'no page error or skip line')
    } finally {
      await context?.close()
    }
  })

  const open = async (data) => openPuzzleId(p, await puzzleIdFor(p, data))
  const labelsOf = async (want) => sides(await settle(async () => {
    const read = await readLabels(p)
    return JSON.stringify(sides(read)) === JSON.stringify(want) ? want : read
  }, want))

  it('a plain 9x9 shows 1 to 9 on all four sides, inside the board\'s box, and r1c1 is the top-left cell', async () => {
    await open(PLAIN)
    const want = expected({ rows: 9, cols: 9, r1c1: [0, 0] })
    assert.deepEqual(await labelsOf(want), want)
    assert.equal((await readLabels(p)).shown, true, 'every label shows inside the board\'s box')
  })

  it('an outer ring with regions over the sudoku only: label 1 is the sudoku\'s first row and column, the ring reads 0 and 10', async () => {
    await open(RING)
    const want = expected({ rows: 11, cols: 11, r1c1: [1, 1] })
    assert.deepEqual(await labelsOf(want), want)
    assert.deepEqual([want.top[0], want.top[10]], ['0', '10'])
    assert.equal((await readLabels(p)).shown, true, 'every label shows inside the board\'s box')
  })

  it('a cage in the ring\'s top row: label 1 agrees with SudokuPad\'s own labels, and only one set of numbers shows', async () => {
    await open(RING_CAGE)
    const want = expected({ rows: 11, cols: 11, r1c1: [0, 1] })
    assert.deepEqual(await labelsOf(want), want)
    const theirs = await sudokupadLabels(p)
    assert.ok(theirs.rows.length > 0 && theirs.cols.length > 0, 'SudokuPad drew its labels')
    for (const [row, text] of theirs.rows) assert.equal(want.left[row], text, `row ${row}`)
    for (const [col, text] of theirs.cols) assert.equal(want.top[col], text, `column ${col}`)
    assert.equal(theirs.display, 'none', 'SudokuPad\'s labels are hidden while the script\'s show')
    assert.equal((await readLabels(p)).shown, true, 'the script\'s labels show')
    assert.equal(await p.evaluate(() => Framework.getSetting('labelrowscols')), true, 'SudokuPad\'s setting is left on')
  })

  it('the board takes its size with the labels at once: SudokuPad\'s next resize leaves it as it is', async () => {
    await open(PLAIN)
    const want = expected({ rows: 9, cols: 9, r1c1: [0, 0] })
    assert.deepEqual(await labelsOf(want), want)
    const drawn = await boardSize(p)
    await p.evaluate(() => Framework.app.resize())
    assert.deepEqual(await boardSize(p), drawn)
    // SudokuPad's own fit makes room for the column labels, a margin of a quarter cell above and below the 9x9's 16-unit one.
    assert.equal(drawn[0], '-16 -32 608 640')
  })

  it('after the puzzle in the tab changes, the labels fit the new puzzle', async () => {
    const ringId = await puzzleIdFor(p, RING)
    await open(PLAIN)
    const plain = expected({ rows: 9, cols: 9, r1c1: [0, 0] })
    assert.deepEqual(await labelsOf(plain), plain)
    await loadInPlace(p, 'labels-ring-in-place', { source: ringId })
    const ring = expected({ rows: 11, cols: 11, r1c1: [1, 1] })
    assert.deepEqual(await labelsOf(ring), ring)
    const drawn = await boardSize(p)
    await p.evaluate(() => Framework.app.resize())
    assert.deepEqual(await boardSize(p), drawn, 'the new puzzle\'s board took its size with the labels at once')
  })
})

describe('Adjustable Grid Labels with a SudokuPad that has no getMinMaxRC', () => {
  it('turns the labels off with a skip line and no page error, and never hides SudokuPad\'s own labels', async () => {
    const skip = /^adjustable-grid-labels: labels skipped because SudokuPad has no app\.puzzle\.getMinMaxRC$/
    const code = `Framework.app.puzzle.getMinMaxRC = undefined;\n${scriptSource(FILE)}`
    const warned = []
    const { context, p, errors } = await openWith(browser(), [{ code }], { expectedSkips: [skip], seed: (page) => collectWarnings(page, warned, /^adjustable-grid-labels: /) })
    try {
      assert.equal(await settle(() => warned.filter((line) => skip.test(line)).length, 1), 1, warned.join('\n'))
      assert.deepEqual(errors, [])
      assert.equal(await p.locator(`#${GROUP_ID}`).count(), 0, 'no label group')
      // SudokuPad's own labels need the planted-away getMinMaxRC too, so what is checked is that the rule hiding them never went in.
      assert.equal(await p.locator(GRID_LABELS_STYLE).count(), 0, 'no rule hides SudokuPad\'s labels')
    } finally {
      await context.close()
    }
  })
})
