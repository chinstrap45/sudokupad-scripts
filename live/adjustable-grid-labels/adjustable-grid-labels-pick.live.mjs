/* global Framework */
// Live check of Adjustable Grid Labels' pick on an outer-ring grid: Pick r1c1 and a press on a cell, the pick surviving a reload and a visit to
// another puzzle, Reset, both cancels, the visible pick mode, the pick press's lack of side effects with Pen Tool Extras loaded in either install order,
// and a malformed saved pick.
import { afterEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { openPage } from '../page.mjs'
import { gridPoint, undoDepth } from '../board.mjs'
import { penEntries, openPenTool } from '../pen.mjs'
import { loadInPlace, openPuzzleId, puzzleIdFor } from '../puzzles.mjs'
import { closeDialogWith, dialogButton, openScriptDialog } from '../settings.mjs'
import { installAtIdle, reloadWith, SCRIPT_FILES, scriptSource, useBrowser } from '../session.mjs'
import { settle } from '../settle.mjs'
import { NUMBERS, PLAIN, readLabels, RING } from './adjustable-grid-labels-fixtures.mjs'

const NAME = 'Adjustable Grid Labels'
const DIALOG = '#adjustable-grid-labels-dialog'
const PICK_LINE = '#adjustable-grid-labels-pick-line'
const PICKING = 'html.adjustable-grid-labels-picking'
const PICK_PREFIX = 'AdjustableGridLabels_pick_'
const PEN = 'pen-tool-extras.user.js'
const GRID = 'adjustable-grid-labels.user.js'
const browser = useBrowser()

// Registers the scripts at idle in this order (every script, since the harness waits for each one's button), `first` ahead of the rest, as a userscript manager runs them, with the page's two stray requests answered as `installAll` does.
async function install (page, first) {
  const files = [first, ...SCRIPT_FILES.filter((file) => file !== first)]
  await page.route(/googletagmanager/, (route) => route.fulfill({ status: 200, contentType: 'application/javascript', body: '' }))
  await page.route(/\/images\/(?:sven)?toby-icon\.png/, (route) => route.fulfill({ status: 200, contentType: 'image/png', body: '' }))
  await installAtIdle(page, files.map((file) => ({ code: scriptSource(file) })))
}

const sidesOf = async (p) => { const { top, bottom, left, right, r1c1 } = await readLabels(p); return { top, bottom, left, right, r1c1 } }
const expectedFor = ([row, col], rows = 11, cols = 11) => {
  const across = NUMBERS(1 - col, cols - col)
  const down = NUMBERS(1 - row, rows - row)
  return { top: across, bottom: across, left: down, right: down, r1c1: [String(row), String(col)] }
}
const labelsAre = (p, want) => settle(() => sidesOf(p), want)
const savedKeys = (p) => p.evaluate(() => Object.keys(window.localStorage).filter((k) => /AdjustableGridLabels_pick/.test(k)).sort())
const startPick = async (p) => {
  await openScriptDialog(p, NAME, DIALOG)
  await dialogButton(p, 'Pick r1c1').click()
  await p.locator(DIALOG).waitFor({ state: 'detached' })
  await p.locator(PICK_LINE).waitFor({ state: 'visible' })
}
const pressCell = async (p, row, col) => p.mouse.click(...await gridPoint(p, [row + 0.5, col + 0.5]))
const board = (p) => p.evaluate(() => JSON.stringify({
  cells: Framework.app.puzzle.cells.map((c) => [c.value ?? null, c.pencilmarks, c.colours, c.pen]),
  selected: Framework.app.puzzle.selectedCells.map((c) => `${c.row},${c.col}`)
}))
const cursorOnBoard = (p) => p.evaluate(() => window.getComputedStyle(document.querySelector('#svgrenderer')).cursor)

describe('Adjustable Grid Labels\' pick, on an outer-ring grid', { concurrency: false }, () => {
  let context, p, errors

  afterEach(async () => {
    try {
      assert.deepEqual(errors, [], 'no page error or skip line')
    } finally {
      await context?.close()
    }
  })

  const open = async (data, first = GRID) => {
    ;({ context, p, errors } = await openPage(browser(), { seed: (page) => install(page, first) }))
    const id = await puzzleIdFor(p, data)
    await openPuzzleId(p, id)
    await settle(async () => (await readLabels(p)).top.length, data === RING ? 11 : 9)
    return id
  }

  it('Pick r1c1 closes the dialog and a press on a cell puts label 1 on its row and column; pick mode shows only while on', async () => {
    await open(RING)
    assert.deepEqual(await labelsAre(p, expectedFor([1, 1])), expectedFor([1, 1]))
    assert.equal(await p.locator(PICK_LINE).count(), 0, 'no line before pick mode')
    await startPick(p)
    assert.equal(await p.locator(PICKING).count(), 1, 'the page is marked while picking')
    assert.equal(await cursorOnBoard(p), 'crosshair')
    assert.equal(await p.evaluate(() => document.documentElement.hasAttribute('data-sudokupad-scripts-press-claimed')), true, 'the shared marker is held')
    await pressCell(p, 3, 2)
    assert.deepEqual(await labelsAre(p, expectedFor([3, 2])), expectedFor([3, 2]))
    assert.equal(await p.locator(PICK_LINE).count(), 0, 'the line is gone')
    assert.equal(await p.locator(PICKING).count(), 0, 'the mark is gone')
    assert.notEqual(await cursorOnBoard(p), 'crosshair')
    assert.equal(await p.evaluate(() => document.documentElement.hasAttribute('data-sudokupad-scripts-press-claimed')), false, 'the shared marker is released')
    assert.deepEqual((await savedKeys(p)).length, 2, 'the pick and the index are saved')
  })

  it('the pick survives a reload and a visit to another puzzle and back; another puzzle has none', async () => {
    const ringId = await open(RING)
    await startPick(p)
    await pressCell(p, 0, 4)
    assert.deepEqual(await labelsAre(p, expectedFor([0, 4])), expectedFor([0, 4]))
    await reloadWith(p, [])
    await settle(async () => (await readLabels(p)).top.length, 11)
    assert.deepEqual(await labelsAre(p, expectedFor([0, 4])), expectedFor([0, 4]), 'after a reload')
    await openPuzzleId(p, await puzzleIdFor(p, PLAIN))
    assert.deepEqual(await labelsAre(p, expectedFor([0, 0], 9, 9)), expectedFor([0, 0], 9, 9), 'another puzzle has no pick')
    await openPuzzleId(p, ringId)
    assert.deepEqual(await labelsAre(p, expectedFor([0, 4])), expectedFor([0, 4]), 'back on the first puzzle')
    await loadInPlace(p, 'labels-ring-in-place', { source: ringId })
    assert.deepEqual(await labelsAre(p, expectedFor([1, 1])), expectedFor([1, 1]), 'a puzzle loaded in the tab has its own, none')
  })

  it('Reset returns label 1 to SudokuPad\'s rule, removes the saved row, and the attributes follow', async () => {
    await open(RING)
    await startPick(p)
    await pressCell(p, 5, 6)
    assert.deepEqual(await labelsAre(p, expectedFor([5, 6])), expectedFor([5, 6]))
    await openScriptDialog(p, NAME, DIALOG)
    await dialogButton(p, 'Reset').click()
    assert.deepEqual(await labelsAre(p, expectedFor([1, 1])), expectedFor([1, 1]))
    assert.deepEqual(await savedKeys(p), [], 'no saved row and no index entry')
    await closeDialogWith(p, 'Cancel', DIALOG)
  })

  it('Escape ends pick mode with the labels and the saved value unchanged', async () => {
    await open(RING)
    await startPick(p)
    await p.keyboard.press('Escape')
    await p.locator(PICK_LINE).waitFor({ state: 'detached' })
    assert.equal(await p.locator(PICKING).count(), 0)
    assert.deepEqual(await sidesOf(p), expectedFor([1, 1]))
    assert.deepEqual(await savedKeys(p), [])
  })

  it('a press that is not on a cell ends pick mode and does nothing else', async () => {
    await open(RING)
    const before = await board(p)
    const depth = await undoDepth(p)
    await startPick(p)
    // The bottom bar, off the board.
    await p.mouse.click(600, 880)
    await p.locator(PICK_LINE).waitFor({ state: 'detached' })
    assert.deepEqual(await sidesOf(p), expectedFor([1, 1]))
    assert.deepEqual(await savedKeys(p), [])
    assert.equal(await board(p), before)
    assert.equal(await undoDepth(p), depth)
    // Pick mode is over: the next press on a cell is SudokuPad's again and selects it.
    await pressCell(p, 4, 4)
    assert.equal(await settle(async () => (await board(p)) !== before, true), true, 'a later press on a cell selects it')
  })

  for (const [name, first] of [['Adjustable Grid Labels', GRID], ['Pen Tool Extras', PEN]]) {
    it(`the pick press leaves no digit, selection, pen mark or undo step with the pen tool on and ${name} installed first`, async () => {
      await open(RING, first)
      assert.equal(await openPenTool(p), true)
      const before = await board(p)
      const pens = await penEntries(p)
      const depth = await undoDepth(p)
      await startPick(p)
      await pressCell(p, 3, 3)
      assert.deepEqual(await labelsAre(p, expectedFor([3, 3])), expectedFor([3, 3]))
      assert.equal(await board(p), before)
      assert.deepEqual(await penEntries(p), pens)
      assert.equal(await undoDepth(p), depth)
    })
  }

  it('the pick press leaves the selection and every cell alone with the digit tool on, where a press on a cell selects it', async () => {
    await open(RING)
    const before = await board(p)
    const depth = await undoDepth(p)
    await startPick(p)
    await pressCell(p, 3, 3)
    assert.deepEqual(await labelsAre(p, expectedFor([3, 3])), expectedFor([3, 3]))
    assert.equal(await board(p), before, 'no selection and no cell changed')
    assert.equal(await undoDepth(p), depth)
    await pressCell(p, 3, 3)
    assert.equal(await settle(async () => (await board(p)) !== before, true), true, 'the next press on the cell selects it')
  })

  it('a malformed saved pick reads as no pick, with no page error', async () => {
    const id = await open(RING)
    await p.evaluate(([key]) => Framework.setData(key, { v: 0, data: { row: 'x', col: 1 } }), [`${PICK_PREFIX}${id}`])
    await reloadWith(p, [])
    await settle(async () => (await readLabels(p)).top.length, 11)
    assert.deepEqual(await labelsAre(p, expectedFor([1, 1])), expectedFor([1, 1]))
  })
})
