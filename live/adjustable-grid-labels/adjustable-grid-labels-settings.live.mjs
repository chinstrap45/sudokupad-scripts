/* global Framework */
// Live check of Adjustable Grid Labels' settings dialog on the recorded 9x9: its entry, each side's box, the font size, Show labels
// against SudokuPad's own labels, Cancel, Restore defaults, a malformed saved setting, and a SudokuPad with no showDialog.
import { afterEach, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { collectWarnings } from '../page.mjs'
import { closeDialogWith, dialogButton, openScriptDialog } from '../settings.mjs'
import { openWith, reloadWith, scriptSource, useBrowser } from '../session.mjs'
import { settle } from '../settle.mjs'
import { GROUP_ID, LABELS, NUMBERS, readLabels, SUDOKUPAD_LABELS } from './adjustable-grid-labels-fixtures.mjs'

const FILE = 'adjustable-grid-labels.user.js'
const NAME = 'Adjustable Grid Labels'
const DIALOG = '#adjustable-grid-labels-dialog'
const KEYS = ['show', 'top', 'bottom', 'left', 'right', 'fontSize'].map((name) => `AdjustableGridLabels_${name}`)
const NINE = NUMBERS(1, 9)
const ALL_SIDES = { top: NINE, bottom: NINE, left: NINE, right: NINE }
// SudokuPad's own label size, 0.9rem at the page's 16px root.
const SUDOKUPAD_SIZE = '14.4px'
const browser = useBrowser()

const field = (p, name) => p.locator(`${DIALOG} [data-setting="${name}"]`)
const openDialog = (p) => openScriptDialog(p, NAME, DIALOG)
const sidesOf = async (p) => { const { top, bottom, left, right } = await readLabels(p); return { top, bottom, left, right } }
const sidesSettle = (p, want) => settle(() => sidesOf(p), want)
const fontSize = (p) => p.locator(LABELS).first().evaluate((text) => window.getComputedStyle(text).fontSize)
const savedKeys = (p) => p.evaluate((keys) => keys.filter((key) => Framework.getData(key) !== null), KEYS)
const viewBox = (p) => p.evaluate(() => Framework.app.svgRenderer.getElem().getAttribute('viewBox').split(' ').map(Number))

describe('Adjustable Grid Labels\' settings dialog', { concurrency: false }, () => {
  let context, p, errors

  beforeEach(async () => {
    ;({ context, p, errors } = await openWith(browser(), [FILE]))
    await p.locator(LABELS).first().waitFor({ state: 'attached' })
  })
  afterEach(async () => {
    try {
      assert.deepEqual(errors, [], 'no page error or skip line')
    } finally {
      await context?.close()
    }
  })

  it('the entry in SudokuPad\'s settings opens the dialog: Show labels and the four sides ticked, the font size 100%', async () => {
    await openDialog(p)
    assert.equal((await p.locator('.dialog b').first().textContent()).trim(), NAME)
    for (const name of ['show', 'top', 'bottom', 'left', 'right']) assert.equal(await field(p, name).isChecked(), true, name)
    assert.equal(await field(p, 'size').inputValue(), '100')
    assert.equal(await p.locator(`${DIALOG} output`).textContent(), '100%')
    await closeDialogWith(p, 'Cancel', DIALOG)
  })

  it('unticking a side and saving removes its numbers and leaves the others, the board refits, and the choice survives a reload', async () => {
    assert.deepEqual(await sidesSettle(p, ALL_SIDES), ALL_SIDES)
    await openDialog(p)
    await field(p, 'top').uncheck()
    await closeDialogWith(p, 'Save', DIALOG)
    const noTop = { ...ALL_SIDES, top: [] }
    assert.deepEqual(await sidesSettle(p, noTop), noTop)
    // SudokuPad refits to what is drawn: room on the left, right and bottom, and none above.
    const [x, y] = await settle(() => viewBox(p), [-32, -16, 640, 624])
    assert.deepEqual([x, y], [-32, -16], 'the board refitted with no room above')
    await reloadWith(p, [FILE])
    assert.deepEqual(await sidesSettle(p, noTop), noTop)
  })

  it('a new font size shows on the board after Save and survives a reload', async () => {
    assert.equal(await fontSize(p), SUDOKUPAD_SIZE)
    await openDialog(p)
    await field(p, 'size').fill('150')
    assert.equal(await p.locator(`${DIALOG} output`).textContent(), '150%')
    assert.equal(await fontSize(p), SUDOKUPAD_SIZE, 'the board waits for Save')
    await closeDialogWith(p, 'Save', DIALOG)
    assert.equal(await settle(() => fontSize(p), '21.6px'), '21.6px')
    await reloadWith(p, [FILE])
    await p.locator(LABELS).first().waitFor({ state: 'attached' })
    assert.equal(await settle(() => fontSize(p), '21.6px'), '21.6px')
    assert.deepEqual(await sidesSettle(p, ALL_SIDES), ALL_SIDES)
  })

  it('Show labels off removes the script\'s numbers and shows SudokuPad\'s own; on again reverses both', async () => {
    const theirs = () => p.locator(SUDOKUPAD_LABELS).evaluate((group) => window.getComputedStyle(group).display)
    await p.evaluate(() => Framework.setSetting('labelrowscols', true))
    await p.locator(`${SUDOKUPAD_LABELS} text`).first().waitFor({ state: 'attached' })
    assert.equal(await theirs(), 'none')
    await openDialog(p)
    await field(p, 'show').uncheck()
    await closeDialogWith(p, 'Save', DIALOG)
    assert.equal(await settle(() => p.locator(`#${GROUP_ID}`).count(), 0), 0, 'the label group is gone')
    const shown = async () => (await theirs()) !== 'none'
    assert.equal(await settle(shown, true), true, 'SudokuPad\'s labels are no longer hidden')
    assert.equal(await p.locator(`${SUDOKUPAD_LABELS} text`).first().isVisible(), true)
    await openDialog(p)
    await field(p, 'show').check()
    await closeDialogWith(p, 'Save', DIALOG)
    assert.deepEqual(await sidesSettle(p, ALL_SIDES), ALL_SIDES)
    assert.equal(await settle(theirs, 'none'), 'none', 'SudokuPad\'s labels are hidden again')
  })

  it('Cancel changes nothing on the board or in storage', async () => {
    await openDialog(p)
    await field(p, 'show').uncheck()
    await field(p, 'left').uncheck()
    await field(p, 'size').fill('200')
    await closeDialogWith(p, 'Cancel', DIALOG)
    assert.deepEqual(await sidesOf(p), ALL_SIDES)
    assert.equal(await fontSize(p), SUDOKUPAD_SIZE)
    assert.deepEqual(await savedKeys(p), [])
    await openDialog(p)
    assert.equal(await field(p, 'show').isChecked(), true, 'the dialog opens on what is saved')
    await closeDialogWith(p, 'Cancel', DIALOG)
  })

  it('Restore defaults returns every setting to its default, and Save then keeps no key', async () => {
    await openDialog(p)
    for (const name of ['bottom', 'right']) await field(p, name).uncheck()
    await field(p, 'size').fill('60')
    await closeDialogWith(p, 'Save', DIALOG)
    assert.deepEqual(await savedKeys(p), ['AdjustableGridLabels_bottom', 'AdjustableGridLabels_right', 'AdjustableGridLabels_fontSize'])
    await openDialog(p)
    await field(p, 'show').uncheck()
    await dialogButton(p, 'Restore defaults').click()
    for (const name of ['show', 'top', 'bottom', 'left', 'right']) assert.equal(await field(p, name).isChecked(), true, name)
    assert.equal(await field(p, 'size').inputValue(), '100')
    assert.equal(await p.locator(`${DIALOG} output`).textContent(), '100%')
    await closeDialogWith(p, 'Save', DIALOG)
    assert.deepEqual(await sidesSettle(p, ALL_SIDES), ALL_SIDES)
    assert.equal(await settle(() => fontSize(p), SUDOKUPAD_SIZE), SUDOKUPAD_SIZE)
    assert.deepEqual(await savedKeys(p), [])
  })

  it('a malformed saved setting reads as its default, with no page error', async () => {
    await p.evaluate(() => {
      Framework.setData('AdjustableGridLabels_top', { v: 0, data: 'no' })
      Framework.setData('AdjustableGridLabels_fontSize', 'big')
      Framework.setData('AdjustableGridLabels_left', { v: 0, data: false })
    })
    await reloadWith(p, [FILE])
    const noLeft = { ...ALL_SIDES, left: [] }
    assert.deepEqual(await sidesSettle(p, noLeft), noLeft, 'the readable setting stands and the others are their defaults')
    assert.equal(await fontSize(p), SUDOKUPAD_SIZE)
  })
})

describe('Adjustable Grid Labels with a SudokuPad that has no showDialog', () => {
  it('turns the settings off with a skip line, and the labels still draw', async () => {
    const skip = /^adjustable-grid-labels: settings skipped because SudokuPad has no Framework\.showDialog$/
    const code = `Framework.showDialog = undefined;\n${scriptSource(FILE)}`
    const warned = []
    const { context, p, errors } = await openWith(browser(), [{ code }], { expectedSkips: [skip], seed: (page) => collectWarnings(page, warned, /^adjustable-grid-labels: /) })
    try {
      assert.equal(await settle(() => warned.filter((line) => skip.test(line)).length, 1), 1, warned.join('\n'))
      assert.deepEqual(errors, [])
      assert.deepEqual(await sidesSettle(p, ALL_SIDES), ALL_SIDES)
    } finally {
      await context.close()
    }
  })
})
