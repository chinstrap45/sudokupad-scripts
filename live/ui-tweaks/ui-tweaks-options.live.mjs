import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { ONE_COLUMN_BELOW_PX } from '../../lib/two-column.js'
import { AUTO_COLOR_CELLS_BUTTON, GRID_LABELS_BUTTON, numberPadText, TEXT_ANYWHERE_BUTTON, UI_TWEAKS_DIALOG } from '../scripts.mjs'
import { keydownDefaults } from '../input.mjs'
import { closeDialogWith, dialogButton, openScriptDialog, closeDialogsAFailedCaseOpens } from '../settings.mjs'
import { settle } from '../settle.mjs'
import { openWith, reloadWith, IS_FIREFOX, useBrowser } from '../session.mjs'

const SCRIPT_FILE = 'ui-tweaks.user.js'

const DIALOG = UI_TWEAKS_DIALOG
const ROW = '.controls-aux'
const SELECT = `${ROW} [data-control="select"]`
const TOGGLE_BUTTON = 'button[data-control="toggleletter"]'
const DIGITS = '1234567890'
const LETTERS = 'ABCDEFGHIO'
// Stand-ins for the buttons other scripts add to the bottom row: with SudokuPad's own four, seven in all.
const EXTRA_BUTTONS = ['five', 'six', 'seven']

const browser = useBrowser()

const box = (p, id) => p.locator(`${DIALOG} input[data-option="${id}"]`)
const wrapNote = (p) => noteOf(p, 'wrapButtons')
const noteOf = (p, id) => p.locator(`${DIALOG} label:has(input[data-option="${id}"]) small`).textContent()
const openDialog = (p) => openScriptDialog(p, 'UI Tweaks', DIALOG)
async function chooseAndSave (p, choices) {
  await openDialog(p)
  for (const [id, on] of Object.entries(choices)) await box(p, id).setChecked(on)
  await closeDialogWith(p, 'Save', DIALOG)
}
const rowButtons = (p) => p.evaluate((row) => [...document.querySelector(row).children]
  .filter((button) => button.getClientRects().length > 0)
  .map((button) => { const at = button.getBoundingClientRect(); return { id: button.id, x: Math.round(at.x), y: Math.round(at.y), width: Math.round(at.width) } }), ROW)
const belowFirst = async (p) => {
  const found = await rowButtons(p)
  return found.map((b) => b.y > found[0].y)
}
const addExtraButtons = (p) => p.evaluate((names) => {
  names.forEach((name) => Framework.addControlButton({ parent: '.controls-aux', name, title: name, content: `<div class="icon">${name[0]}</div>`, onClick () {} }))
  Framework.app.refreshControls()
}, EXTRA_BUTTONS)

async function ready (p) {
  await addExtraButtons(p)
  await p.evaluate(() => Framework.setSetting('toolletter', true))
  await p.locator(TOGGLE_BUTTON).waitFor({ state: 'attached' })
  await p.locator('#control-seven').waitFor({ state: 'visible' })
}

async function open (scripts = [SCRIPT_FILE]) {
  const opened = await openWith(browser(), scripts)
  await ready(opened.p)
  return opened
}

describe('the options dialog', { concurrency: false }, () => {
  let context, p, errors
  const pad = () => numberPadText(p)

  before(async () => { ;({ context, p, errors } = await open()) })
  after(async () => { await context.close() })
  closeDialogsAFailedCaseOpens(() => p)

  it('the entry opens a dialog named UI Tweaks with the version, Tab and Right-drag on and the other two off', async () => {
    await openDialog(p)
    assert.equal((await p.locator('.dialog b').first().textContent()).trim(), 'UI Tweaks')
    assert.match(await p.locator('.dialog small.ui-tweaks-version').textContent(), /^v\d+\.\d+\.\d+ by ChinStrap$/)
    assert.deepEqual(await Promise.all(['tab', 'hideSelect', 'wrapButtons', 'rightDrag'].map((id) => box(p, id).isChecked())), [true, false, false, true])
    await closeDialogWith(p, 'Cancel', DIALOG)
  })

  it('with nothing chosen, the Toggle Selection button shows and the row is one line', async () => {
    await p.locator(SELECT).waitFor({ state: 'visible' })
    const buttons = await rowButtons(p)
    assert.equal(buttons.length, 7)
    assert.equal(new Set(buttons.map((b) => b.y)).size, 1, JSON.stringify(buttons))
  })

  it('Cancel changes nothing', async () => {
    await openDialog(p)
    await box(p, 'hideSelect').check()
    await box(p, 'wrapButtons').check()
    await closeDialogWith(p, 'Cancel', DIALOG)
    await p.locator(SELECT).waitFor({ state: 'visible' })
    assert.equal(new Set((await rowButtons(p)).map((b) => b.y)).size, 1)
  })

  it('Hide the Toggle Selection button hides it at once on Save, and the rest of the row closes up with no gap', async () => {
    const before = await rowButtons(p)
    await chooseAndSave(p, { hideSelect: true })
    await p.locator(SELECT).waitFor({ state: 'hidden' })
    const after = await rowButtons(p)
    assert.deepEqual(after.map((b) => b.id), before.map((b) => b.id).filter((id) => id !== 'control-select'))
    const pitch = after[1].x - after[0].x
    // Positions are rounded to whole px, so one px of difference is rounding.
    after.slice(1).forEach((b, i) => assert.ok(Math.abs(b.x - after[i].x - pitch) <= 1, `gap before ${b.id}: ${JSON.stringify(after)}`))
    assert.equal(after[0].x, before[0].x, 'the row still starts where it did')
    assert.equal(await p.locator('#control-select').count(), 1, 'the button is hidden, not removed')
  })

  it('switching it off shows the button again', async () => {
    await chooseAndSave(p, { hideSelect: false })
    await p.locator(SELECT).waitFor({ state: 'visible' })
    assert.equal((await rowButtons(p)).length, 7)
  })

  it('Wrap buttons puts the sixth button on a second line, and switching it off puts the row on one line again', async () => {
    await chooseAndSave(p, { wrapButtons: true })
    const wrapped = await settle(() => belowFirst(p), [false, false, false, false, false, true, true])
    assert.deepEqual(wrapped, [false, false, false, false, false, true, true])
    await chooseAndSave(p, { wrapButtons: false })
    assert.equal(await settle(async () => new Set((await rowButtons(p)).map((b) => b.y)).size, 1), 1)
  })

  it('Wrap buttons still breaks the row after five when something gives it an inline max-width', async () => {
    await chooseAndSave(p, { wrapButtons: true })
    await p.evaluate(() => { /** @type {HTMLElement} */ (document.querySelector('.controls-aux')).style.maxWidth = '482px' })
    const wrapped = await settle(() => belowFirst(p), [false, false, false, false, false, true, true])
    await p.evaluate(() => { /** @type {HTMLElement} */ (document.querySelector('.controls-aux')).style.maxWidth = '' })
    assert.deepEqual(wrapped, [false, false, false, false, false, true, true])
    await chooseAndSave(p, { wrapButtons: false })
  })

  it('Tab never switches to letters: off, Tab switches the number pad as SudokuPad does; on again, it does not', async () => {
    assert.equal(await pad(), DIGITS)
    await chooseAndSave(p, { tab: false })
    await keydownDefaults(p, 'Tab')
    assert.equal(await settle(pad, LETTERS), LETTERS, 'Tab toggled to letters')
    await keydownDefaults(p, '/')
    assert.equal(await settle(pad, DIGITS), DIGITS)
    await chooseAndSave(p, { tab: true })
    await keydownDefaults(p, 'Tab')
    assert.equal(await pad(), DIGITS, 'Tab left the pad on digits')
  })

  it('Restore defaults puts the defaults in the boxes as a draft: Cancel keeps what was saved, Save stores the defaults', async () => {
    const options = ['tab', 'hideSelect', 'wrapButtons']
    const boxes = () => Promise.all(options.map((id) => box(p, id).isChecked()))
    await chooseAndSave(p, { tab: false, hideSelect: true })
    await p.locator(SELECT).waitFor({ state: 'hidden' })
    await openDialog(p)
    await dialogButton(p, 'Restore defaults').click()
    assert.deepEqual(await boxes(), [true, false, false])
    await closeDialogWith(p, 'Cancel', DIALOG)
    assert.equal(await p.locator(SELECT).isHidden(), true, 'Cancel left the saved Hide the Toggle Selection button')
    await openDialog(p)
    assert.deepEqual(await boxes(), [false, true, false], 'the saved options are still the ones shown')
    await dialogButton(p, 'Restore defaults').click()
    await closeDialogWith(p, 'Save', DIALOG)
    await p.locator(SELECT).waitFor({ state: 'visible' })
    await openDialog(p)
    assert.deepEqual(await boxes(), [true, false, false])
    await closeDialogWith(p, 'Cancel', DIALOG)
  })

  it('the page raised no error', () => {
    assert.deepEqual(errors, [])
  })
})

describe('the choices survive a reload', { concurrency: false }, () => {
  let context, p, errors

  before(async () => {
    ;({ context, p, errors } = await open())
    await chooseAndSave(p, { tab: false, hideSelect: true, wrapButtons: true })
    await reloadWith(p, [SCRIPT_FILE])
    await ready(p)
  })
  after(async () => { await context.close() })
  closeDialogsAFailedCaseOpens(() => p)

  it('each saved option is in force with no dialog open', async () => {
    await p.locator(SELECT).waitFor({ state: 'hidden' })
    const buttons = await rowButtons(p)
    assert.deepEqual(buttons.map((b) => b.y > buttons[0].y), [false, false, false, false, false, true], JSON.stringify(buttons))
    await keydownDefaults(p, 'Tab')
    assert.equal(await settle(() => numberPadText(p), LETTERS), LETTERS, 'Tab toggled letters')
  })

  it('the dialog shows what was saved', async () => {
    await openDialog(p)
    assert.deepEqual(await Promise.all(['tab', 'hideSelect', 'wrapButtons'].map((id) => box(p, id).isChecked())), [false, true, true])
    await closeDialogWith(p, 'Cancel', DIALOG)
  })

  it('the page raised no error', () => {
    assert.deepEqual(errors, [])
  })
})

describe('with Auto Color Cells, Pen Tool Extras and Text Anywhere in the row', { concurrency: false }, () => {
  let context, p, errors

  const scripts = ['auto-color-cells.user.js', 'pen-tool-extras.user.js', 'text-anywhere.user.js', SCRIPT_FILE]

  before(async () => {
    ;({ context, p, errors } = await open(scripts))
    await p.evaluate(() => Framework.setSetting('toolpen', true))
    await p.evaluate(() => Framework.setData('UiTweaks_wrapButtons', true))
    await reloadWith(p, scripts)
    await ready(p)
    await p.locator(AUTO_COLOR_CELLS_BUTTON).waitFor({ state: 'visible' })
  })
  after(async () => { await context.close() })
  closeDialogsAFailedCaseOpens(() => p)

  const savedWrap = () => p.evaluate(() => Framework.getData('UiTweaks_wrapButtons'))

  it('Wrap buttons is off to the touch, its note says why, and its saved value is kept by Save and Restore defaults', async () => {
    await openDialog(p)
    assert.equal(await box(p, 'wrapButtons').isDisabled(), true)
    assert.equal(await box(p, 'wrapButtons').isChecked(), true)
    assert.match(await wrapNote(p), /already wraps this row/)
    await dialogButton(p, 'Restore defaults').click()
    await box(p, 'hideSelect').check()
    await closeDialogWith(p, 'Save', DIALOG)
    assert.equal(await savedWrap(), true)
    await chooseAndSave(p, { hideSelect: false })
  })

  it('five buttons are on the first line, Auto Color Cells\'s among them, under an inline max-width too', async () => {
    await p.evaluate(() => { /** @type {HTMLElement} */ (document.querySelector('.controls-aux')).style.maxWidth = '482px' })
    const buttons = await settle(() => belowFirst(p), [false, false, false, false, false, true, true, true])
    await p.evaluate(() => { /** @type {HTMLElement} */ (document.querySelector('.controls-aux')).style.maxWidth = '' })
    assert.deepEqual(buttons, [false, false, false, false, false, true, true, true])
    assert.equal((await rowButtons(p))[4].id, 'control-colorbydigit')
  })

  it('Hide the Toggle Selection button leaves Auto Color Cells\'s button and the others', async () => {
    await chooseAndSave(p, { hideSelect: true })
    await p.locator(SELECT).waitFor({ state: 'hidden' })
    const ids = (await rowButtons(p)).map((b) => b.id)
    assert.deepEqual(ids, ['control-undo', 'control-redo', 'control-check', 'control-colorbydigit', 'control-five', 'control-six', 'control-seven'])
  })

  it('the tool buttons of the other scripts stay visible', async () => {
    assert.equal(await p.locator('#control-pen').isVisible(), true)
    assert.equal(await p.locator(TEXT_ANYWHERE_BUTTON).isVisible(), true)
  })

  it('the page raised no error', () => {
    assert.deepEqual(errors, [])
  })
})

describe('the dialog\'s two columns', { concurrency: false }, () => {
  let context, p, errors
  const size = () => p.locator('.dialog').evaluate((dialog) => ({ scroll: dialog.scrollHeight, client: dialog.clientHeight }))
  const inView = async (selector) => {
    const box = await p.locator(selector).first().boundingBox()
    const view = p.viewportSize()
    return box !== null && box.y >= 0 && box.y + box.height <= view.height
  }
  const SAVE = '.dialog .dialog-options button:has-text("Save")'
  const columns = () => p.locator(`${DIALOG} .ui-tweaks-cell`).evaluateAll((cells) => cells.map((cell) => ({
    x: cell.getBoundingClientRect().x,
    headings: [...cell.querySelectorAll('.ui-tweaks-section-title')].map((el) => el.textContent),
    switches: cell.querySelectorAll('input[type="checkbox"]').length,
    sliders: cell.querySelectorAll('input[type="range"]').length
  })))

  before(async () => { ;({ context, p, errors } = await open()) })
  after(async () => { await context.close() })
  closeDialogsAFailedCaseOpens(() => p)

  it('the switches are on the left, Board text and Color pages on the right', async () => {
    await openDialog(p)
    const [left, right, ...more] = await columns()
    assert.equal(more.length, 0)
    assert.ok(left.x < right.x)
    assert.deepEqual([left.headings, left.switches, left.sliders], [['Keys and buttons'], 6, 0])
    assert.deepEqual([right.headings, right.switches, right.sliders], [['Board text', 'Color pages'], 0, 6])
    await closeDialogWith(p, 'Cancel', DIALOG)
  })

  it('at 1200x900 it fits with no scroll, with Save, the help link and the version in view', async () => {
    await openDialog(p)
    const { scroll, client } = await size()
    assert.equal(scroll, client)
    for (const selector of [SAVE, '.dialog small.ui-tweaks-version', '.dialog a']) assert.equal(await inView(selector), true, selector)
    await closeDialogWith(p, 'Cancel', DIALOG)
  })

  it('at 1366x650 Save stays in view and at most 215 px is below the fold', async () => {
    await p.setViewportSize({ width: 1366, height: 650 })
    await openDialog(p)
    const { scroll, client } = await size()
    // Firefox lays the dialog's controls out about 20 px taller in all.
    const most = IS_FIREFOX ? 235 : 215
    assert.ok(scroll - client <= most, `${scroll - client} px below the fold`)
    assert.equal(await inView(SAVE), true)
    await closeDialogWith(p, 'Cancel', DIALOG)
  })

  it(`below ${ONE_COLUMN_BELOW_PX} px wide the columns stack`, async () => {
    await p.setViewportSize({ width: ONE_COLUMN_BELOW_PX - 40, height: 900 })
    await openDialog(p)
    const [left, right] = await columns()
    assert.equal(left.x, right.x)
    await closeDialogWith(p, 'Cancel', DIALOG)
  })

  it('the page raised no error', () => assert.deepEqual(errors, []))
})

describe('with Adjustable Grid Labels', { concurrency: false }, () => {
  let context, p

  before(async () => {
    ;({ context, p } = await open(['adjustable-grid-labels.user.js', SCRIPT_FILE]))
    await p.locator(GRID_LABELS_BUTTON).waitFor({ state: 'attached' })
  })
  after(async () => { await context.close() })
  closeDialogsAFailedCaseOpens(() => p)

  it('Wrap buttons is disabled', async () => {
    await openDialog(p)
    assert.equal(await box(p, 'wrapButtons').isDisabled(), true)
    assert.match(await wrapNote(p), /already wraps this row/)
    await closeDialogWith(p, 'Cancel', DIALOG)
  })
})

describe('with Large Puzzle Tools', { concurrency: false }, () => {
  let context, p
  const rightDrag = () => box(p, 'rightDrag')

  before(async () => {
    ;({ context, p } = await open(['large-puzzle-tools.user.js', SCRIPT_FILE]))
    await p.evaluate(() => Framework.setData('UiTweaks_rightDrag', false))
    await reloadWith(p, ['large-puzzle-tools.user.js', SCRIPT_FILE])
  })
  after(async () => { await context.close() })
  closeDialogsAFailedCaseOpens(() => p)

  it('Right-drag pans only when zoomed in is off to the touch while the board lock holds, says why, and Restore defaults and Save keep its value (#2232)', async () => {
    await openDialog(p)
    assert.equal(await rightDrag().isDisabled(), true)
    assert.equal(await rightDrag().isChecked(), false)
    assert.equal(await noteOf(p, 'rightDrag'), 'Large Puzzle Tools always does this, so this has no effect.')
    await dialogButton(p, 'Restore defaults').click()
    await closeDialogWith(p, 'Save', DIALOG)
    assert.equal(await p.evaluate(() => Framework.getData('UiTweaks_rightDrag')), false)
  })

  it('it works again once the lock has failed', async () => {
    await p.evaluate(() => {
      const feature = Framework.features.largepuzzle
      Object.defineProperty(feature, 'zoomLevel', { configurable: true, get () { throw new Error('planted') } })
      try { feature.handleMousemove({}) } catch {}
      delete feature.zoomLevel
      feature.zoomLevel = 1
    })
    await openDialog(p)
    assert.equal(await rightDrag().isDisabled(), false)
    assert.equal(await noteOf(p, 'rightDrag'), 'Zooming back out centers the board.')
    await closeDialogWith(p, 'Cancel', DIALOG)
  })
})

describe('the Halo strength row', { concurrency: false }, () => {
  let context, p
  const strength = () => p.locator(`${DIALOG} input[data-option="haloStrength"]`)
  const halo = () => p.locator(`${DIALOG} input[data-option="markHalo"]`)

  before(async () => { ;({ context, p } = await open([SCRIPT_FILE])) })
  after(async () => { await context.close() })
  closeDialogsAFailedCaseOpens(() => p)

  it('shows only while Halo size is not Off, and the rows below keep their place (#2232)', async () => {
    await openDialog(p)
    const digitSizeTop = () => p.locator(`${DIALOG} input[data-option="digitSize"]`).evaluate((el) => el.getBoundingClientRect().top)
    const top = await digitSizeTop()
    assert.equal(await strength().isVisible(), false)
    await halo().fill('4')
    assert.equal(await strength().isVisible(), true)
    assert.equal(await digitSizeTop(), top)
    await halo().fill('0')
    assert.equal(await strength().isVisible(), false)
    await halo().fill('4')
    await closeDialogWith(p, 'Save', DIALOG)
    await openDialog(p)
    assert.equal(await strength().isVisible(), true)
    await dialogButton(p, 'Restore defaults').click()
    assert.equal(await strength().isVisible(), false)
    await closeDialogWith(p, 'Cancel', DIALOG)
  })
})
