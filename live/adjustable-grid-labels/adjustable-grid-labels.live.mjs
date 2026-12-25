/* global Framework */
import { afterEach, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { openPage } from '../page.mjs'
import { installAll, loadInPlace, openPuzzleId, puzzleIdFor } from '../puzzles.mjs'
import { scriptSource, useBrowser } from '../session.mjs'
import { settle } from '../settle.mjs'
import { closeClean, expectedLabels as expected, FILE, GROUP_ID, PLAIN, readLabels, RING, RING_CAGE, sidesOf as sides, sudokupadLabels, withPlant, plantEarlierInstall } from './adjustable-grid-labels-fixtures.mjs'
import { GRID_LABELS_STYLE } from '../scripts.mjs'

const browser = useBrowser()

describe('Adjustable Grid Labels on built puzzles, with every script installed', { concurrency: false }, () => {
  let context, p, errors

  beforeEach(async () => { ;({ context, p, errors } = await openPage(browser(), { seed: async (page) => { await plantEarlierInstall(page); await installAll(page) } })) })
  afterEach(() => closeClean({ context, errors }))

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

  it('after the puzzle in the tab changes, the labels fit the new puzzle', async () => {
    const ringId = await puzzleIdFor(p, RING)
    await open(PLAIN)
    const plain = expected({ rows: 9, cols: 9, r1c1: [0, 0] })
    assert.deepEqual(await labelsOf(plain), plain)
    await loadInPlace(p, 'labels-ring-in-place', { source: ringId })
    const ring = expected({ rows: 11, cols: 11, r1c1: [1, 1] })
    assert.deepEqual(await labelsOf(ring), ring)
  })

  // #2042: the tab's load empties the board and fits it with no labels, and a second puzzle of the same size has the same label extent. SudokuPad's own later fit
  // mends the box a few tens of ms on, so the box is read in a `progressloaded` handler added after the script's, the moment its draw is done.
  it('after a puzzle of the same size opens in the tab, every number sits inside the board\'s viewBox as the draw ends', async () => {
    const plainId = await puzzleIdFor(p, PLAIN)
    await open(PLAIN)
    const plain = expected({ rows: 9, cols: 9, r1c1: [0, 0] })
    assert.deepEqual(await labelsOf(plain), plain)
    await p.evaluate((groupId) => {
      window.__insideAtDraw = []
      Framework.app.puzzle.on('progressloaded', () => {
        const box = /** @type {SVGGraphicsElement} */ (/** @type {unknown} */ (document.getElementById(groupId))).getBBox()
        const view = Framework.app.svgRenderer.getElem().viewBox.baseVal
        window.__insideAtDraw.push(box.x >= view.x && box.y >= view.y && box.x + box.width <= view.x + view.width && box.y + box.height <= view.y + view.height)
      })
    }, GROUP_ID)
    await loadInPlace(p, 'labels-plain-in-place', { source: plainId })
    assert.deepEqual(await labelsOf(plain), plain)
    assert.deepEqual(await p.evaluate(() => window.__insideAtDraw), [true], 'the labels sit inside the viewBox when the draw ends')
  })
})

describe('Adjustable Grid Labels with a SudokuPad that has no getMinMaxRC', () => {
  it('turns the labels off with a skip line and no page error, and never hides SudokuPad\'s own labels', async () => {
    const skip = /^adjustable-grid-labels: labels skipped because SudokuPad has no app\.puzzle\.getMinMaxRC$/
    const code = `Framework.app.puzzle.getMinMaxRC = undefined;\n${scriptSource(FILE)}`
    const { context, p, errors, oneSkip } = await withPlant(browser(), code, skip, { seed: plantEarlierInstall })
    try {
      await oneSkip()
      assert.deepEqual(errors, [])
      assert.equal(await p.locator(`#${GROUP_ID}`).count(), 0, 'no label group')
      // SudokuPad's own labels need the planted-away getMinMaxRC too, so what is checked is that the rule hiding them never went in.
      assert.equal(await p.locator(GRID_LABELS_STYLE).count(), 0, 'no rule hides SudokuPad\'s labels')
    } finally {
      await context.close()
    }
  })
})
