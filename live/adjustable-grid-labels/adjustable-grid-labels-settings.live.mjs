/* global Framework */
import { afterEach, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { closeDialogWith, dialogButton, openScriptDialog, paste, SAVE_SETTINGS_FRAME } from '../settings.mjs'
import { collectWarnings } from '../page.mjs'
import { openWith, reloadWith, scriptSource, useBrowser } from '../session.mjs'
import { settle } from '../settle.mjs'
import { closeClean, DIALOG, expectedLabels, FILE, fontSize, LABELS, open, readLabels, plantEarlierInstall, savedKeys, sidesOf, toTenth, withPlant } from './adjustable-grid-labels-fixtures.mjs'

const NAME = 'Adjustable Grid Labels'
const ALL_SIDES = expectedLabels({ rows: 9, cols: 9, r1c1: [0, 0] })
const TWO_SIDES = { ...ALL_SIDES, bottom: [], right: [] }
// 60% of Penpa's coordinate size, half a cell of 64 board units.
const DEFAULT_PX = '19.2px'
const GRAY = 'rgb(138, 138, 138)'
const browser = useBrowser()

const field = (p, name) => p.locator(`${DIALOG} [data-setting="${name}"]`)
const openDialog = (p) => openScriptDialog(p, NAME, DIALOG)
const sidesNow = async (p) => sidesOf(await readLabels(p))
const sidesSettle = (p, want) => settle(() => sidesNow(p), want)

describe('Adjustable Grid Labels\' settings dialog', { concurrency: false }, () => {
  let context, p, errors

  beforeEach(async () => { ;({ context, p, errors } = await open(browser())) })
  afterEach(() => closeClean({ context, errors }))

  it('the entry in SudokuPad\'s settings opens the dialog: Font size 60%, the default color and Bold unticked, with no Show labels, sides or r1c1 row', async () => {
    await openDialog(p)
    assert.equal((await p.locator('.dialog b').first().textContent()).trim(), NAME)
    assert.equal(await field(p, 'size').inputValue(), '60')
    assert.equal(await p.locator(`${DIALOG} [data-readout="size"]`).textContent(), '60%')
    assert.equal(await p.locator(`${DIALOG} [data-readout="color"]`).textContent(), 'default')
    assert.equal(await field(p, 'color').inputValue(), '#8a8a8a')
    assert.equal(await field(p, 'bold').isChecked(), false)
    for (const name of ['show', 'top', 'bottom', 'left', 'right']) assert.equal(await field(p, name).count(), 0, name)
    assert.equal(await p.locator(`${DIALOG} [data-pick]`).count(), 0)
    await closeDialogWith(p, 'Cancel', DIALOG)
  })

  it('without Dark Page there is no Frame under Dark Page row, and the unset highlight\'s swatch shows its tint over the band, following the band color', async () => {
    await openDialog(p)
    assert.equal(await field(p, 'frame').count(), 0)
    assert.doesNotMatch(await p.locator(DIALOG).textContent(), /Dark Page/)
    // 8% of #111827 over the default white band.
    assert.equal(await field(p, 'highlightColor').inputValue(), '#ecedee')
    assert.equal(await p.locator(`${DIALOG} [data-readout="highlightColor"]`).textContent(), 'band tint')
    await field(p, 'band').fill('#e4e1d8')
    assert.equal(await field(p, 'highlightColor').inputValue(), '#d3d1ca')
    await p.locator(`${DIALOG} [data-act="default-band"]`).click()
    assert.equal(await field(p, 'highlightColor').inputValue(), '#ecedee')
    await closeDialogWith(p, 'Cancel', DIALOG)
    assert.deepEqual(await savedKeys(p), [])
  })

  it('changing only the Band color and saving leaves the numbers\' Color as it was, the page\'s text color included', async () => {
    // An earlier install: Color is the empty string, which the color input cannot hold, so it shows the page's text color in its place.
    await context.close()
    ;({ context, p, errors } = await open(browser(), { seed: plantEarlierInstall }))
    const look = () => p.evaluate((selector) => ({ fill: window.getComputedStyle(document.querySelector(selector)).fill, saved: Framework.getData('AdjustableGridLabels_color') }), LABELS)
    const before = await look()
    assert.deepEqual(before.saved, { v: 0, data: '' })
    await openDialog(p)
    await field(p, 'band').fill('#223388')
    await closeDialogWith(p, 'Save', DIALOG)
    assert.equal(await p.evaluate(() => Framework.getData('AdjustableGridLabels_bandColor').data), '#223388')
    assert.deepEqual(await look(), before)
  })

  it('a new font size shows on the board after Save, every label shows at 60% and 20%, and survives a reload', async () => {
    assert.equal(await fontSize(p), DEFAULT_PX)
    assert.equal(await settle(async () => (await readLabels(p)).shown, true), true, 'every label shows at 60%')
    await openDialog(p)
    await field(p, 'size').fill('110')
    assert.equal(await p.locator(`${DIALOG} [data-readout="size"]`).textContent(), '110%')
    assert.equal(await settle(() => fontSize(p), '35.2px'), '35.2px', 'the board previews the draft before Save')
    await closeDialogWith(p, 'Save', DIALOG)
    assert.equal(await settle(() => fontSize(p), '35.2px'), '35.2px')
    await reloadWith(p, [FILE])
    await p.locator(LABELS).first().waitFor({ state: 'attached' })
    assert.equal(await settle(() => fontSize(p), '35.2px'), '35.2px')
    assert.deepEqual(await sidesSettle(p, TWO_SIDES), TWO_SIDES)
    await openDialog(p)
    await field(p, 'size').fill('20')
    await closeDialogWith(p, 'Save', DIALOG)
    assert.equal(await settle(() => fontSize(p), '6.4px'), '6.4px')
    assert.equal(await settle(async () => (await readLabels(p)).shown, true), true, 'every label shows at 20%')
  })

  it('with no color chosen the labels are gray and not bold; a chosen color and Bold change them, and the choice survives a reload', async () => {
    const look = () => p.locator(LABELS).first().evaluate((text) => {
      const style = window.getComputedStyle(text)
      return { fill: style.fill, weight: style.fontWeight, numerals: style.fontVariantNumeric }
    })
    const first = await look()
    assert.equal(first.fill, GRAY, 'no color chosen')
    assert.equal(first.weight, '400', 'Bold is off by default')
    assert.equal(first.numerals, 'tabular-nums')
    await openDialog(p)
    await field(p, 'color').fill('#1565c0')
    assert.equal(await p.locator(`${DIALOG} [data-readout="color"]`).textContent(), '#1565c0')
    await field(p, 'bold').check()
    assert.equal(await settle(async () => (await look()).fill, 'rgb(21, 101, 192)'), 'rgb(21, 101, 192)', 'the board previews the draft before Save')
    await closeDialogWith(p, 'Save', DIALOG)
    assert.equal(await settle(async () => (await look()).fill, 'rgb(21, 101, 192)'), 'rgb(21, 101, 192)')
    assert.equal((await look()).weight, '700')
    assert.deepEqual(await savedKeys(p), ['AdjustableGridLabels_color', 'AdjustableGridLabels_bold'])
    await reloadWith(p, [FILE])
    await p.locator(LABELS).first().waitFor({ state: 'attached' })
    assert.equal(await settle(async () => (await look()).fill, 'rgb(21, 101, 192)'), 'rgb(21, 101, 192)')
    await openDialog(p)
    assert.equal(await field(p, 'color').inputValue(), '#1565c0')
    await dialogButton(p, 'Default color').click()
    await closeDialogWith(p, 'Save', DIALOG)
    assert.equal(await settle(async () => (await look()).fill, GRAY), GRAY, 'Default color puts the gray back')
  })

  it('a Dark Page style added to <html> after the labels drew turns the bands Dark Page\'s page color and the numbers white, and removing it turns them back', async () => {
    const fills = () => p.evaluate(() => ({ band: window.getComputedStyle(document.querySelector('#adjustable-grid-labels rect')).fill, number: window.getComputedStyle(document.querySelector('#adjustable-grid-labels text')).fill }))
    const normal = await fills()
    assert.deepEqual(normal, { band: 'rgb(255, 255, 255)', number: GRAY })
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
    await field(p, 'bold').check()
    await closeDialogWith(p, 'Cancel', DIALOG)
    assert.equal(await settle(() => fontSize(p), DEFAULT_PX), DEFAULT_PX)
    assert.deepEqual(await savedKeys(p), [])
    await openDialog(p)
    assert.equal(await field(p, 'size').inputValue(), '60', 'the dialog opens on what is saved')
    await closeDialogWith(p, 'Cancel', DIALOG)
  })

  it('Restore defaults returns every saved setting to its default, the sides and Show labels included, and Save then keeps no key', async () => {
    await p.evaluate(() => {
      for (const key of ['bottom', 'right', 'show']) Framework.setData(`AdjustableGridLabels_${key}`, { v: 0, data: false })
      Framework.setData('AdjustableGridLabels_fontSize', { v: 0, data: 110 })
    })
    await reloadWith(p, [FILE])
    await openDialog(p)
    assert.equal(await field(p, 'size').inputValue(), '110')
    await dialogButton(p, 'Restore defaults').click()
    assert.equal(await field(p, 'size').inputValue(), '60')
    assert.equal(await p.locator(`${DIALOG} [data-readout="size"]`).textContent(), '60%')
    await closeDialogWith(p, 'Save', DIALOG)
    assert.deepEqual(await sidesSettle(p, TWO_SIDES), TWO_SIDES, 'Show labels and the sides are back')
    assert.equal(await settle(() => fontSize(p), DEFAULT_PX), DEFAULT_PX)
    assert.deepEqual(await savedKeys(p), [])
  })

  it('a paste of one setting keeps the others as they were saved', async () => {
    await context.close()
    ;({ context, p, errors } = await open(browser(), { contextOptions: { permissions: ['clipboard-read', 'clipboard-write'] } }))
    await p.evaluate(() => Framework.setData('AdjustableGridLabels_fontSize', { v: 0, data: 110 }))
    await reloadWith(p, [FILE])
    await openDialog(p)
    await paste(p, JSON.stringify({ AdjustableGridLabels_sides: 4 }))
    await closeDialogWith(p, 'Cancel', DIALOG)
    assert.deepEqual(await sidesSettle(p, ALL_SIDES), ALL_SIDES)
    assert.equal(await settle(() => fontSize(p), '35.2px'), '35.2px')
    assert.deepEqual(await savedKeys(p), ['AdjustableGridLabels_sides', 'AdjustableGridLabels_fontSize'])
  })

  it('a malformed saved setting reads as its default, with no page error', async () => {
    await p.evaluate(() => {
      Framework.setData('AdjustableGridLabels_sides', { v: 0, data: 3 })
      Framework.setData('AdjustableGridLabels_fontSize', 'big')
    })
    await reloadWith(p, [FILE])
    assert.deepEqual(await sidesSettle(p, TWO_SIDES), TWO_SIDES, 'both read as their defaults')
    assert.equal(await fontSize(p), DEFAULT_PX)
  })

  it('the four side keys an older version saved become the sides choice once, and are removed', async () => {
    await p.evaluate(() => Framework.setData('AdjustableGridLabels_left', { v: 0, data: true }))
    await reloadWith(p, [FILE])
    assert.deepEqual(await sidesSettle(p, ALL_SIDES), ALL_SIDES, 'all four on is 4 sides')
    assert.deepEqual(await savedKeys(p), ['AdjustableGridLabels_sides'])
    assert.equal(await p.evaluate(() => Framework.getData('AdjustableGridLabels_left')), null)
  })
})

describe('Adjustable Grid Labels on an install from before the quiet look', { concurrency: false }, () => {
  let context, p, errors

  beforeEach(async () => { ;({ context, p, errors } = await open(browser(), { seed: plantEarlierInstall })) })
  afterEach(() => closeClean({ context, errors }))

  const look = async () => p.evaluate(() => {
    const text = window.getComputedStyle(document.querySelector('#adjustable-grid-labels text'))
    return { size: text.fontSize, weight: text.fontWeight, number: text.fill, band: window.getComputedStyle(document.querySelector('#adjustable-grid-labels rect')).fill }
  }).then((read) => ({ ...read, size: toTenth(read.size) }))
  const EARLIER = { size: '32px', weight: '700', number: 'rgb(0, 0, 0)', band: 'rgb(228, 225, 216)' }

  it('keeps its look, saved as its own settings, through a reload; Restore defaults gives the quiet one', async () => {
    assert.deepEqual(await sidesSettle(p, ALL_SIDES), ALL_SIDES)
    assert.deepEqual(await settle(look, EARLIER), EARLIER)
    assert.deepEqual(await savedKeys(p), ['show', 'sides', 'fontSize', 'color', 'bold', 'bandColor'].map((key) => `AdjustableGridLabels_${key}`))
    await reloadWith(p, [FILE])
    await p.locator(LABELS).first().waitFor({ state: 'attached' })
    assert.deepEqual(await settle(look, EARLIER), EARLIER)
    await openDialog(p)
    assert.equal(await p.locator(`${DIALOG} [data-readout="color"]`).textContent(), 'page text color')
    await dialogButton(p, 'Restore defaults').click()
    await closeDialogWith(p, 'Save', DIALOG)
    const quiet = { size: DEFAULT_PX, weight: '400', number: GRAY, band: 'rgb(255, 255, 255)' }
    assert.deepEqual(await settle(look, quiet), quiet)
    assert.deepEqual(await sidesSettle(p, TWO_SIDES), TWO_SIDES)
    assert.deepEqual(await savedKeys(p), [])
  })
})

// A script finds no `Framework.setData`. SudokuPad's own settings save keeps the real one: it runs late, on a timer, and threw here when it found none.
const HIDE_SET_DATA = `{ const setData = Framework.setData; Object.defineProperty(Framework, 'setData', { configurable: true, get: () => (new RegExp(${JSON.stringify(SAVE_SETTINGS_FRAME.source)}).test(new Error().stack) ? setData : undefined) }) }`

describe('Adjustable Grid Labels with a SudokuPad that has no setData', () => {
  it('names it in a skip line, and the labels still draw what was saved: the upgrade, which writes, is not tried', async () => {
    const skipped = /^adjustable-grid-labels: [\w, ]+ skipped because SudokuPad has no Framework\.setData$/
    const warned = []
    const { context, p, errors } = await openWith(browser(), [{ code: `${HIDE_SET_DATA}\n${scriptSource(FILE)}` }], {
      expectedSkips: [skipped],
      seed: async (page) => {
        collectWarnings(page, warned, /^adjustable-grid-labels: /)
        await page.addInitScript(() => window.localStorage.setItem('svencodes_AdjustableGridLabels_sides', JSON.stringify({ v: 0, data: 4 })))
      }
    })
    try {
      assert.deepEqual(await sidesSettle(p, ALL_SIDES), ALL_SIDES)
      assert.equal(warned.some((line) => skipped.test(line) && line.includes(': settings, ')), true, warned.join('\n'))
      assert.equal(warned.some((line) => line.includes('saved settings')), false, warned.join('\n'))
      assert.deepEqual(errors, [])
    } finally {
      await context.close()
    }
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
      assert.deepEqual(await sidesSettle(p, TWO_SIDES), TWO_SIDES)
    } finally {
      await context.close()
    }
  })
})
