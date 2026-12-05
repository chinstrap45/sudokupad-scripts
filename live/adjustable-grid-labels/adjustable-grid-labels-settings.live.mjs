/* global Framework */
import { afterEach, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { closeDialogWith, dialogButton, openScriptDialog } from '../settings.mjs'
import { reloadWith, scriptSource, useBrowser } from '../session.mjs'
import { settle } from '../settle.mjs'
import { closeClean, DIALOG, expectedLabels, FILE, fontSize, LABELS, open, readLabels, savedKeys, sidesOf, withPlant } from './adjustable-grid-labels-fixtures.mjs'

const NAME = 'Adjustable Grid Labels'
const ALL_SIDES = expectedLabels({ rows: 9, cols: 9, r1c1: [0, 0] })
// Penpa's coordinate size, half a cell of 64 board units.
const PENPA_SIZE = '32px'
const browser = useBrowser()

const field = (p, name) => p.locator(`${DIALOG} [data-setting="${name}"]`)
const openDialog = (p) => openScriptDialog(p, NAME, DIALOG)
const sidesNow = async (p) => sidesOf(await readLabels(p))
const sidesSettle = (p, want) => settle(() => sidesNow(p), want)

describe('Adjustable Grid Labels\' settings dialog', { concurrency: false }, () => {
  let context, p, errors

  beforeEach(async () => { ;({ context, p, errors } = await open(browser())) })
  afterEach(() => closeClean({ context, errors }))

  it('the entry in SudokuPad\'s settings opens the dialog: Font size 100%, no color chosen and Bold ticked, with no Show labels, sides or r1c1 row', async () => {
    await openDialog(p)
    assert.equal((await p.locator('.dialog b').first().textContent()).trim(), NAME)
    assert.equal(await field(p, 'size').inputValue(), '100')
    assert.equal(await p.locator(`${DIALOG} [data-readout="size"]`).textContent(), '100%')
    assert.equal(await p.locator(`${DIALOG} [data-readout="color"]`).textContent(), 'page text color')
    assert.equal(await field(p, 'bold').isChecked(), true)
    for (const name of ['show', 'top', 'bottom', 'left', 'right']) assert.equal(await field(p, name).count(), 0, name)
    assert.equal(await p.locator(`${DIALOG} [data-pick]`).count(), 0)
    await closeDialogWith(p, 'Cancel', DIALOG)
  })

  it('without Dark Page there is no Frame under Dark Page row, and the unset highlight\'s swatch shows its tint over the band, following the band color', async () => {
    await openDialog(p)
    assert.equal(await field(p, 'frame').count(), 0)
    assert.doesNotMatch(await p.locator(DIALOG).textContent(), /Dark Page/)
    // 8% of #111827 over Penpa's gutter, then over white.
    assert.equal(await field(p, 'highlightColor').inputValue(), '#d3d1ca')
    assert.equal(await p.locator(`${DIALOG} [data-readout="highlightColor"]`).textContent(), 'band tint')
    await field(p, 'band').fill('#ffffff')
    assert.equal(await field(p, 'highlightColor').inputValue(), '#ecedee')
    await p.locator(`${DIALOG} [data-act="default-band"]`).click()
    assert.equal(await field(p, 'highlightColor').inputValue(), '#d3d1ca')
    await closeDialogWith(p, 'Cancel', DIALOG)
    assert.deepEqual(await savedKeys(p), [])
  })

  it('a new font size shows on the board after Save, every label shows at 100% and 20%, and survives a reload', async () => {
    assert.equal(await fontSize(p), PENPA_SIZE)
    assert.equal(await settle(async () => (await readLabels(p)).shown, true), true, 'every label shows at 100%')
    await openDialog(p)
    await field(p, 'size').fill('110')
    assert.equal(await p.locator(`${DIALOG} [data-readout="size"]`).textContent(), '110%')
    assert.equal(await settle(() => fontSize(p), '35.2px'), '35.2px', 'the board previews the draft before Save')
    await closeDialogWith(p, 'Save', DIALOG)
    assert.equal(await settle(() => fontSize(p), '35.2px'), '35.2px')
    await reloadWith(p, [FILE])
    await p.locator(LABELS).first().waitFor({ state: 'attached' })
    assert.equal(await settle(() => fontSize(p), '35.2px'), '35.2px')
    assert.deepEqual(await sidesSettle(p, ALL_SIDES), ALL_SIDES)
    await openDialog(p)
    await field(p, 'size').fill('20')
    await closeDialogWith(p, 'Save', DIALOG)
    assert.equal(await settle(() => fontSize(p), '6.4px'), '6.4px')
    assert.equal(await settle(async () => (await readLabels(p)).shown, true), true, 'every label shows at 20%')
  })

  it('with no color the labels take the page\'s text color; a chosen color and Bold change them, and the choice survives a reload', async () => {
    const look = () => p.locator(LABELS).first().evaluate((text) => {
      const style = window.getComputedStyle(text)
      return { fill: style.fill, weight: style.fontWeight, numerals: style.fontVariantNumeric, page: window.getComputedStyle(document.body).color }
    })
    const first = await look()
    assert.equal(first.fill, first.page, 'no color chosen')
    assert.equal(first.weight, '700', 'Bold is on by default')
    assert.equal(first.numerals, 'tabular-nums')
    await openDialog(p)
    await field(p, 'color').fill('#1565c0')
    assert.equal(await p.locator(`${DIALOG} [data-readout="color"]`).textContent(), '#1565c0')
    await field(p, 'bold').uncheck()
    assert.equal(await settle(async () => (await look()).fill, 'rgb(21, 101, 192)'), 'rgb(21, 101, 192)', 'the board previews the draft before Save')
    await closeDialogWith(p, 'Save', DIALOG)
    assert.equal(await settle(async () => (await look()).fill, 'rgb(21, 101, 192)'), 'rgb(21, 101, 192)')
    assert.equal((await look()).weight, '400')
    assert.deepEqual(await savedKeys(p), ['AdjustableGridLabels_color', 'AdjustableGridLabels_bold'])
    await reloadWith(p, [FILE])
    await p.locator(LABELS).first().waitFor({ state: 'attached' })
    assert.equal(await settle(async () => (await look()).fill, 'rgb(21, 101, 192)'), 'rgb(21, 101, 192)')
    await openDialog(p)
    assert.equal(await field(p, 'color').inputValue(), '#1565c0')
    await dialogButton(p, 'Default color').click()
    await closeDialogWith(p, 'Save', DIALOG)
    assert.equal(await settle(async () => (await look()).fill, first.page), first.page, 'Default color unsets it')
  })

  it('a Dark Page style added to <html> after the labels drew turns the bands Dark Page\'s page color and the numbers white, and removing it turns them back', async () => {
    const fills = () => p.evaluate(() => ({ band: window.getComputedStyle(document.querySelector('#adjustable-grid-labels rect')).fill, number: window.getComputedStyle(document.querySelector('#adjustable-grid-labels text')).fill }))
    const normal = await fills()
    assert.equal(normal.band, 'rgb(228, 225, 216)')
    await p.evaluate(() => {
      const style = document.createElement('style')
      style.id = 'planted-dark-page'
      style.textContent = 'body { --dark-page-color: #000000 }'
      document.documentElement.appendChild(style)
    })
    assert.deepEqual(await settle(fills, { band: 'rgb(0, 0, 0)', number: 'rgb(243, 244, 246)' }), { band: 'rgb(0, 0, 0)', number: 'rgb(243, 244, 246)' })
    await p.evaluate(() => document.getElementById('planted-dark-page').remove())
    assert.deepEqual(await settle(fills, normal), normal)
  })

  it('Cancel changes nothing on the board or in storage', async () => {
    await openDialog(p)
    await field(p, 'size').fill('120')
    await field(p, 'color').fill('#00ff00')
    await field(p, 'bold').uncheck()
    await closeDialogWith(p, 'Cancel', DIALOG)
    assert.equal(await settle(() => fontSize(p), PENPA_SIZE), PENPA_SIZE)
    assert.deepEqual(await savedKeys(p), [])
    await openDialog(p)
    assert.equal(await field(p, 'size').inputValue(), '100', 'the dialog opens on what is saved')
    await closeDialogWith(p, 'Cancel', DIALOG)
  })

  it('Restore defaults returns every saved setting to its default, the sides and Show labels included, and Save then keeps no key', async () => {
    await p.evaluate(() => {
      for (const key of ['bottom', 'right', 'show']) Framework.setData(`AdjustableGridLabels_${key}`, { v: 0, data: false })
      Framework.setData('AdjustableGridLabels_fontSize', { v: 0, data: 60 })
    })
    await reloadWith(p, [FILE])
    await openDialog(p)
    assert.equal(await field(p, 'size').inputValue(), '60')
    await dialogButton(p, 'Restore defaults').click()
    assert.equal(await field(p, 'size').inputValue(), '100')
    assert.equal(await p.locator(`${DIALOG} [data-readout="size"]`).textContent(), '100%')
    await closeDialogWith(p, 'Save', DIALOG)
    assert.deepEqual(await sidesSettle(p, ALL_SIDES), ALL_SIDES, 'Show labels and the sides are back')
    assert.equal(await settle(() => fontSize(p), PENPA_SIZE), PENPA_SIZE)
    assert.deepEqual(await savedKeys(p), [])
  })

  it('a malformed saved setting reads as its default, with no page error', async () => {
    await p.evaluate(() => {
      Framework.setData('AdjustableGridLabels_sides', { v: 0, data: 3 })
      Framework.setData('AdjustableGridLabels_fontSize', 'big')
    })
    await reloadWith(p, [FILE])
    assert.deepEqual(await sidesSettle(p, ALL_SIDES), ALL_SIDES, 'both read as their defaults')
    assert.equal(await fontSize(p), PENPA_SIZE)
  })

  it('the four side keys an older version saved become the 2 sides choice once, and are removed', async () => {
    await p.evaluate(() => Framework.setData('AdjustableGridLabels_left', { v: 0, data: false }))
    await reloadWith(p, [FILE])
    const twoSides = { ...ALL_SIDES, bottom: [], right: [] }
    assert.deepEqual(await sidesSettle(p, twoSides), twoSides)
    assert.deepEqual(await savedKeys(p), ['AdjustableGridLabels_sides'])
    assert.equal(await p.evaluate(() => Framework.getData('AdjustableGridLabels_left')), null)
  })
})

describe('Adjustable Grid Labels with a SudokuPad that has no showDialog', () => {
  it('turns the settings off with a skip line, and the labels still draw', async () => {
    const skip = /^adjustable-grid-labels: settings skipped because SudokuPad has no Framework\.showDialog$/
    const code = `Framework.showDialog = undefined;\n${scriptSource(FILE)}`
    const { context, p, errors, oneSkip } = await withPlant(browser(), code, skip)
    try {
      await oneSkip()
      assert.deepEqual(errors, [])
      assert.deepEqual(await sidesSettle(p, ALL_SIDES), ALL_SIDES)
    } finally {
      await context.close()
    }
  })
})
