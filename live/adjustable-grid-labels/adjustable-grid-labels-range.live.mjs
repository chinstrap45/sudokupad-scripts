/* global Framework */
import { afterEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { openPage } from '../page.mjs'
import { clickCell, gridPoint } from '../board.mjs'
import { installAll, openPuzzleId, puzzleData, puzzleIdFor } from '../puzzles.mjs'
import { reloadWith, useBrowser } from '../session.mjs'
import { closeDialogWith, openScriptDialog } from '../settings.mjs'
import { readUntil, settle } from '../settle.mjs'
import { closeClean, DIALOG, FILE, GROUP_ID, MENU, NUMBERS, openMenu, PICK_INDEX_KEY, PICK_LINE, PICK_PREFIX, RANGE_INDEX_KEY, RANGE_PREFIX, readLabels, RING, plantEarlierInstall } from './adjustable-grid-labels-fixtures.mjs'

const NAME = `#${GROUP_ID} text.adjustable-grid-labels-name`
const browser = useBrowser()
// Choco Banana Lies' shape: the last three columns are a notes area.
const WIDE = puzzleData({ id: 'labels-wide', rows: 9, cols: 12, boxCols: 3, givens: [[0, 0, 1]], metadata: { title: 'labels wide' } })

describe('Adjustable Grid Labels\' letters and labelled range', { concurrency: false }, () => {
  let context, p, errors

  afterEach(() => closeClean({ context, errors }))

  const open = async (data, tops) => {
    ;({ context, p, errors } = await openPage(browser(), { seed: async (page) => { await plantEarlierInstall(page); await installAll(page, undefined, { first: FILE }) } }))
    await openPuzzleId(p, await puzzleIdFor(p, data))
    await settle(async () => (await readLabels(p)).top.length, tops)
  }
  const pressCell = async (p, row, col) => p.mouse.click(...await gridPoint(p, [row + 0.5, col + 0.5]))
  const pickRange = async (from, to) => {
    await openMenu(p)
    await p.locator(`${MENU} [data-act="pick-range"]`).click()
    await p.locator(MENU).waitFor({ state: 'detached' })
    await p.locator(PICK_LINE).waitFor({ state: 'visible' })
    await pressCell(p, ...from)
    assert.match(await p.locator(PICK_LINE).innerText(), /last labelled cell/, 'the line asks for the second press')
    await pressCell(p, ...to)
    await p.locator(PICK_LINE).waitFor({ state: 'detached' })
  }
  const pickCorner = async (row, col) => {
    await openMenu(p)
    await p.locator(`${MENU} [data-act="pick"]`).click()
    await p.locator(MENU).waitFor({ state: 'detached' })
    await pressCell(p, row, col)
  }
  const topIs = (want) => readUntil(async () => (await readLabels(p)).top, (got) => got.join(',') === want.join(','))
  const storedKeys = () => p.evaluate(() => Object.keys(window.localStorage).filter((k) => /AdjustableGridLabels_(range|pick)/.test(k)).sort())
  const setLetters = async (on) => {
    await openScriptDialog(p, 'Adjustable Grid Labels', DIALOG)
    assert.equal(await p.locator(`${DIALOG} label:has([data-setting="letters"])`).innerText(), 'Letters for the labels before 1\nRows and columns before 1 read A, B instead of -1, 0. A lone 0 stays 0.')
    await p.locator(`${DIALOG} [data-setting="letters"]`).setChecked(on)
    await closeDialogWith(p, 'Save', DIALOG)
  }

  it('the letters checkbox draws the labels before 1 as letters, A the lowest, on a ring after a pick; a lone 0 stays 0', async () => {
    await open(RING, 11)
    await setLetters(true)
    await topIs(NUMBERS(0, 10))
    await pickCorner(3, 4)
    await topIs(['A', 'B', 'C', 'D', ...NUMBERS(1, 7)])
    assert.deepEqual((await readLabels(p)).left, ['A', 'B', 'C', ...NUMBERS(1, 8)], 'rows are decided apart from columns')
    await setLetters(false)
    await topIs(NUMBERS(-3, 7))
  })

  it('Choose labelled cells… takes two presses, and the rows and columns outside the rectangle get no label on any side', async () => {
    await open(WIDE, 12)
    await pickRange([0, 0], [8, 8])
    const cut = await topIs(NUMBERS(1, 9))
    const read = await readLabels(p)
    assert.deepEqual([cut, read.bottom, read.left, read.right], [NUMBERS(1, 9), NUMBERS(1, 9), NUMBERS(1, 9), NUMBERS(1, 9)])
    assert.equal(await p.locator(`${MENU}`).count(), 0)
    assert.equal((await storedKeys()).length, 2, 'the range and its index are saved')
  })

  it('the range is saved per puzzle and survives a reload', async () => {
    await open(WIDE, 12)
    await pickRange([0, 1], [8, 9])
    await topIs(NUMBERS(2, 10))
    const id = await puzzleIdFor(p, WIDE)
    await openPuzzleId(p, await puzzleIdFor(p, RING))
    await topIs(NUMBERS(0, 10))
    await openPuzzleId(p, id)
    await topIs(NUMBERS(2, 10))
  })

  const startRange = async () => {
    await openMenu(p)
    await p.locator(`${MENU} [data-act="pick-range"]`).click()
    await p.locator(PICK_LINE).waitFor({ state: 'visible' })
  }
  const nothingSaved = async () => {
    await p.locator(PICK_LINE).waitFor({ state: 'detached' })
    assert.deepEqual(await storedKeys(), [])
    assert.equal((await readLabels(p)).top.length, 12)
  }

  it('Escape after the first press ends the range pick with nothing saved', async () => {
    await open(WIDE, 12)
    await startRange()
    await pressCell(p, 0, 0)
    await p.keyboard.press('Escape')
    await nothingSaved()
  })

  it('a second press that is no cell ends the range pick with nothing saved', async () => {
    await open(WIDE, 12)
    await startRange()
    await pressCell(p, 0, 0)
    // The bottom bar, off the board.
    await p.mouse.click(600, 880)
    await nothingSaved()
  })

  it('the two presses may come in either order: the last cell first gives the same range', async () => {
    await open(WIDE, 12)
    await pickRange([8, 8], [0, 0])
    await topIs(NUMBERS(1, 9))
    const saved = await p.evaluate((prefix) => Object.entries(window.localStorage).filter(([k]) => k.includes(prefix)).map(([, v]) => JSON.parse(v)), RANGE_PREFIX)
    assert.deepEqual(saved[0].data, { row1: 0, col1: 0, row2: 8, col2: 8 })
  })

  it('a saved range larger than the grid reads as no range, so every row and column is labelled', async () => {
    await open(WIDE, 12)
    await pickRange([0, 0], [8, 8])
    await topIs(NUMBERS(1, 9))
    await p.evaluate((prefix) => {
      const key = Object.keys(window.localStorage).find((k) => k.includes(prefix))
      window.localStorage.setItem(key, JSON.stringify({ v: 0, data: { row1: 0, col1: 0, row2: 8, col2: 20 } }))
    }, RANGE_PREFIX)
    await reloadWith(p, [])
    await topIs(NUMBERS(1, 12))
  })

  it('opening a puzzle moves its saved pick and range to the newest end, so a later puzzle does not push them out', async () => {
    await open(WIDE, 12)
    await pickCorner(0, 1)
    await pickRange([0, 1], [8, 9])
    await topIs(NUMBERS(1, 9))
    const id = await puzzleIdFor(p, WIDE)
    // This puzzle is the oldest of the 50 kept; the next pick and range saved drop the oldest.
    await p.evaluate((keys) => {
      for (const key of keys) Framework.setData(key, [...Framework.getData(key), ...Array.from({ length: 49 }, (_, i) => `other-${i}`)])
    }, [PICK_INDEX_KEY, RANGE_INDEX_KEY])
    await reloadWith(p, [])
    await topIs(NUMBERS(1, 9))
    await openPuzzleId(p, await puzzleIdFor(p, RING))
    await pickCorner(2, 2)
    await pickRange([2, 2], [9, 9])
    await topIs(NUMBERS(1, 8))
    await openPuzzleId(p, id)
    await topIs(NUMBERS(1, 9))
  })

  it('each Reset clears only its own row: the range and the r1c1 pick are separate', async () => {
    await open(RING, 11)
    await pickCorner(2, 2)
    await pickRange([1, 1], [9, 9])
    assert.equal((await storedKeys()).filter((k) => k.includes(PICK_PREFIX)).length, 1)
    await topIs(NUMBERS(0, 8))
    await openMenu(p)
    const values = () => p.locator(`${MENU} .adjustable-grid-labels-value`).allTextContents()
    assert.deepEqual(await values(), ['r3c3', 'r0c0 – r8c8'], 'the r1c1 cell by its place in the grid, the range by the numbers on the board')
    await p.locator(`${MENU} [data-act="reset"]`).click()
    await topIs(NUMBERS(1, 9))
    assert.deepEqual(await settle(values, ['r2c2', 'r1c1 – r9c9']), ['r2c2', 'r1c1 – r9c9'], 'the r1c1 reset leaves the range')
    await p.keyboard.press('Escape')
    await pickCorner(2, 2)
    await topIs(NUMBERS(0, 8))
    await openMenu(p)
    await p.locator(`${MENU} [data-act="reset-range"]`).click()
    await topIs(NUMBERS(-1, 9))
    assert.deepEqual(await settle(values, ['r3c3', 'all']), ['r3c3', 'all'])
    assert.equal(await p.locator(`${MENU} [data-act="reset-range"]`).count(), 0, 'the reset goes with the range')
    assert.equal((await storedKeys()).length, 2, 'the pick and its index stay')
    await p.locator(`${MENU} [data-act="reset"]`).click()
    await topIs(NUMBERS(0, 10))
    assert.deepEqual(await storedKeys(), [])
  })

  it('with letters, a range that cuts off the -1 row still shows the 0 row as B, and the corner name follows the labels as drawn', async () => {
    await open(RING, 11)
    await setLetters(true)
    await pickCorner(2, 2)
    await pickRange([1, 1], [9, 9])
    const read = await readUntil(() => readLabels(p), (got) => got.left.join(',') === ['B', ...NUMBERS(1, 8)].join(','))
    assert.deepEqual(read.top, ['B', ...NUMBERS(1, 8)])
    await openScriptDialog(p, 'Adjustable Grid Labels', DIALOG)
    await p.locator(`${DIALOG} [data-setting="nameSelected"]`).setChecked(true)
    await closeDialogWith(p, 'Save', DIALOG)
    await clickCell(p, 1, 4)
    const names = () => p.locator(NAME).evaluateAll((list) => list.map((el) => el.textContent))
    assert.deepEqual(await readUntil(names, (found) => found.length === 1), ['rBc3'])
    await clickCell(p, 0, 4)
    assert.deepEqual(await readUntil(names, (found) => found.length === 0), [], 'a cell outside the range has no name')
  })
})
