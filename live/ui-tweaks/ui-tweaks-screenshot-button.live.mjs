/* global Framework */
// The Screenshot button in SudokuPad's bottom row (#2366). Live, since only the page shows whether SudokuPad binds the button, what its press opens and where the row puts it.
import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { currentTool, selectCell, selected } from '../board.mjs'
import { puzzleData, puzzleIdFor, loadInPlace } from '../puzzles.mjs'
import { GRID_LABELS_BUTTON, UI_TWEAKS_DIALOG as DIALOG } from '../scripts.mjs'
import { MEGAPACK, openWith, reloadWith, useBrowser, GM_PREFIX } from '../session.mjs'
import { closeDialogsAFailedCaseOpens, closeDialogWith, dialogButton, openScriptDialog } from '../settings.mjs'
import { buttonLook, pressMiddle } from '../off-button.mjs'
import { settle } from '../settle.mjs'
import { SWITCHES_KEY } from '../../src/puzzle-megapack/switches.js'

const SCRIPT_FILE = 'ui-tweaks.user.js'
const BUTTON = '#control-uitweaksscreenshot'
const SCREENSHOT_DIALOG = '.dialog.screenshot-dialog'
const KEY = 'svencodes_UiTweaks_screenshotButton'
const SUDOKUPAD_ROW = ['control-undo', 'control-redo', 'control-check', 'control-select']

const browser = useBrowser()

const box = (p, id) => p.locator(`${DIALOG} input[data-option="${id}"]`)
async function chooseAndSave (p, choices) {
  await openScriptDialog(p, 'UI Tweaks', DIALOG)
  for (const [id, on] of Object.entries(choices)) await box(p, id).setChecked(on)
  await closeDialogWith(p, 'Save', DIALOG)
}
// The shown buttons of the bottom row, line by line.
const rowLines = (p) => p.evaluate(() => {
  /** @type {Map<number, string[]>} */
  const lines = new Map()
  for (const button of document.querySelector('.controls-aux').children) {
    if (button.getClientRects().length === 0) continue
    const y = Math.round(button.getBoundingClientRect().y)
    lines.set(y, [...(lines.get(y) ?? []), button.id])
  }
  return [...lines.values()]
})
const withButton = [...SUDOKUPAD_ROW, BUTTON.slice(1)]
const seedOn = (p) => p.addInitScript((key) => window.localStorage.setItem(key, 'true'), KEY)

// SudokuPad binds the page's buttons a moment after it is asked to (`refreshControls` is throttled), so a press as the button first appears on a load would come too early.
const bound = (p) => p.waitForFunction((selector) => Framework.app.attachedButtons?.includes(document.querySelector(selector)), BUTTON)
async function pressOpensDialog (p) {
  await bound(p)
  await p.click(BUTTON)
  await p.locator(SCREENSHOT_DIALOG).waitFor({ state: 'visible' })
  await p.waitForFunction(() => /** @type {HTMLImageElement | null} */ (document.querySelector('#screenshot_preview'))?.naturalWidth > 0)
}
async function closeScreenshot (p) {
  await dialogButton(p, 'Close').click()
  await p.locator('.dialog-overlay').waitFor({ state: 'detached' })
}

describe('the Screenshot button', { concurrency: false }, () => {
  let context, p, errors

  before(async () => { ;({ context, p, errors } = await openWith(browser(), [SCRIPT_FILE])) })
  after(async () => { await context.close() })
  closeDialogsAFailedCaseOpens(() => p)

  it('is off at first: the row is SudokuPad\'s own', async () => {
    assert.deepEqual(await rowLines(p), [SUDOKUPAD_ROW])
    await openScriptDialog(p, 'UI Tweaks', DIALOG)
    assert.equal(await box(p, 'screenshotButton').isChecked(), false)
    await closeDialogWith(p, 'Cancel', DIALOG)
  })

  it('Save puts it in the bottom row at once, with a tooltip and an accessible name', async () => {
    await chooseAndSave(p, { screenshotButton: true })
    await p.locator(BUTTON).waitFor({ state: 'visible' })
    assert.deepEqual(await rowLines(p), [withButton])
    assert.equal(await p.getByRole('button', { name: 'Screenshot', exact: true }).count(), 1)
    assert.equal(await p.locator(BUTTON).getAttribute('title'), 'Screenshot')
    assert.equal(await p.locator(BUTTON).getAttribute('aria-label'), 'Screenshot')
  })

  it('a press opens SudokuPad\'s Screenshot dialog with the choices last used, and leaves the tool, the selection and those choices alone', async () => {
    const chosen = { width: 300, height: 300, type: 'SVG', trim: true, blank: false, filename: 'mine' }
    await p.evaluate((options) => Framework.setData('screenshot', options), chosen)
    await p.click('#control-corner')
    await selectCell(p, 4, 4)
    await pressOpensDialog(p)
    assert.equal(await p.locator('#ssoption_type').inputValue(), 'SVG')
    assert.equal(await p.locator('#ssoption_filename').inputValue(), 'mine')
    assert.equal(await p.locator('#ssoption_trim').isChecked(), true)
    assert.equal(await p.locator('.dialog').count(), 1)
    await closeScreenshot(p)
    assert.equal(await currentTool(p), 'corner')
    assert.deepEqual(await selected(p), [[4, 4]])
    assert.deepEqual(await p.evaluate(() => { const { type, trim, blank, filename } = Framework.getData('screenshot'); return { type, trim, blank, filename } }),
      { type: 'SVG', trim: true, blank: false, filename: 'mine' })
  })

  it('after Close the puzzle takes digits, and the button opens the dialog again', async () => {
    await p.click('#control-normal')
    const empty = await p.evaluate(() => { const cell = Framework.app.puzzle.cells.find((c) => !c.given && !c.value); return [cell.row, cell.col] })
    await selectCell(p, empty[0], empty[1])
    await p.keyboard.press('5')
    const digit = () => p.evaluate(([r, c]) => String(Framework.app.grid.getCell(r, c).value), empty)
    assert.equal(await settle(digit, '5'), '5')
    await pressOpensDialog(p)
    await closeScreenshot(p)
  })

  it('a second puzzle in the tab keeps it, once, and it still opens the dialog', async () => {
    const puzzle = puzzleData({ id: 'ui-tweaks-screenshot-button' })
    await loadInPlace(p, puzzle.id, { source: await puzzleIdFor(p, puzzle) })
    assert.equal(await p.locator(BUTTON).count(), 1)
    await pressOpensDialog(p)
    await closeScreenshot(p)
  })

  it('with Wrap buttons on, its five fill the first line; with the Select button hidden too, four do', async () => {
    await chooseAndSave(p, { wrapButtons: true })
    assert.deepEqual(await settle(() => rowLines(p), [withButton]), [withButton])
    await chooseAndSave(p, { hideSelect: true })
    const noSelect = withButton.filter((id) => id !== 'control-select')
    assert.deepEqual(await settle(() => rowLines(p), [noSelect]), [noSelect])
    await chooseAndSave(p, { wrapButtons: false, hideSelect: false })
  })

  it('Save with it off takes it away at once, and on again brings one back that works', async () => {
    await chooseAndSave(p, { screenshotButton: false })
    assert.equal(await p.locator(BUTTON).count(), 0)
    assert.deepEqual(await rowLines(p), [SUDOKUPAD_ROW])
    await chooseAndSave(p, { screenshotButton: true })
    await pressOpensDialog(p)
    await closeScreenshot(p)
  })

  it('a reload keeps it', async () => {
    await reloadWith(p, [SCRIPT_FILE])
    await p.locator(BUTTON).waitFor({ state: 'visible' })
    assert.deepEqual(await rowLines(p), [withButton])
  })

  it('the page raised no error', () => assert.deepEqual(errors, []))
})

it('beside another script\'s button the row is six, five on the first line, and both buttons work', async () => {
  const { context, p, errors } = await openWith(browser(), ['adjustable-grid-labels.user.js', SCRIPT_FILE], { seed: seedOn })
  try {
    await p.locator(BUTTON).waitFor({ state: 'visible' })
    await p.locator(GRID_LABELS_BUTTON).waitFor({ state: 'visible' })
    const lines = await settle(async () => (await rowLines(p)).map((line) => line.length), [5, 1])
    assert.deepEqual(lines, [5, 1])
    await pressOpensDialog(p)
    await closeScreenshot(p)
    assert.deepEqual(errors, [])
  } finally {
    await context.close()
  }
})

it('a SudokuPad with no Screenshot feature loses only this button, and the setting says so', async () => {
  const skip = /^ui-tweaks: screenshot button skipped/
  const { context, p, errors } = await openWith(browser(), [{ code: 'delete Framework.features.screenshot' }, SCRIPT_FILE], {
    expectedSkips: [skip],
    seed: async (page) => {
      await seedOn(page)
      await page.addInitScript(() => window.localStorage.setItem('svencodes_UiTweaks_hideSelect', 'true'))
    }
  })
  try {
    // The script waits 5 s for a feature SudokuPad loads late.
    await p.locator('#sudokupad-scripts-notices', { hasText: 'screenshot button is off because SudokuPad changed' }).waitFor({ state: 'visible' })
    assert.deepEqual(await rowLines(p), [SUDOKUPAD_ROW.filter((id) => id !== 'control-select')])
    await openScriptDialog(p, 'UI Tweaks', DIALOG)
    assert.equal(await box(p, 'screenshotButton').isDisabled(), true)
    assert.equal(await p.locator(`${DIALOG} label:has(input[data-option="screenshotButton"]) small`).textContent(), 'Off because SudokuPad changed.')
    assert.equal(await box(p, 'hideSelect').isDisabled(), false)
    await closeDialogWith(p, 'Cancel', DIALOG)
    assert.deepEqual(errors, [])
  } finally {
    await context.close()
  }
})

it('a Screenshot feature that is gone at the press turns only the button off, grayed with the reason, and it stays in the row', async () => {
  const { context, p, errors } = await openWith(browser(), [SCRIPT_FILE], { seed: seedOn, expectedSkips: [/^ui-tweaks: screenshot button skipped/] })
  try {
    await p.locator(BUTTON).waitFor({ state: 'visible' })
    await bound(p)
    await p.evaluate(() => { Framework.features.screenshot = {} })
    await pressMiddle(p, BUTTON)
    const note = 'UI Tweaks: screenshot button is off because SudokuPad changed.'
    const off = { title: note, label: note, disabled: 'true', grayed: true }
    assert.deepEqual(await settle(() => buttonLook(p, BUTTON), off), off)
    assert.deepEqual(errors, [])
  } finally {
    await context.close()
  }
})

it('works in the Megapack', async () => {
  const { context, p, errors } = await openWith(browser(), [MEGAPACK], {
    seed: async (page) => {
      await seedOn(page)
      await page.addInitScript(([key, value]) => window.localStorage.setItem(key, value), [GM_PREFIX + SWITCHES_KEY, JSON.stringify({ 'ui-tweaks': true })])
    }
  })
  try {
    await p.locator(BUTTON).waitFor({ state: 'visible' })
    await pressOpensDialog(p)
    await closeScreenshot(p)
    assert.deepEqual(errors, [])
  } finally {
    await context.close()
  }
})
