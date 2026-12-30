/* global Framework */
// The Screenshot button in SudokuPad's bottom row (#2366). Live, since only the page shows whether SudokuPad binds the button, what its press opens and where the row puts it.
import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { currentTool, screenshotShown, selectCell, selected } from '../board.mjs'
import { puzzleData, puzzleIdFor, loadInPlace } from '../puzzles.mjs'
import { GRID_LABELS_BUTTON, UI_TWEAKS_DIALOG as DIALOG } from '../scripts.mjs'
import { MEGAPACK, openWith, reloadWith, useBrowser, GM_PREFIX } from '../session.mjs'
import { closeDialogsAFailedCaseOpens, closeDialogWith, dialogButton, openScriptDialog } from '../settings.mjs'
import { buttonLook, pressMiddle } from '../off-button.mjs'
import { clickUntil, settle, SETTLE_MS } from '../settle.mjs'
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

// A press as the button first appears on a load can come before SudokuPad has bound it.
async function pressOpensDialog (p) {
  const open = () => p.locator(SCREENSHOT_DIALOG).count()
  assert.equal(await clickUntil(() => p.click(BUTTON), open, 1, SETTLE_MS), 1)
  await screenshotShown(p)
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
    // The height is not read back: SudokuPad works it out again from the width and the puzzle's shape at every opening.
    const chosen = { width: 300, height: 300, type: 'SVG', trim: true, blank: false, filename: 'mine' }
    await p.evaluate((options) => Framework.setData('screenshot', options), chosen)
    await p.click('#control-corner')
    await selectCell(p, 4, 4)
    await pressOpensDialog(p)
    assert.equal(await p.locator('#ssoption_width').inputValue(), '300')
    assert.equal(await p.locator('#ssoption_type').inputValue(), 'SVG')
    assert.equal(await p.locator('#ssoption_filename').inputValue(), 'mine')
    assert.equal(await p.locator('#ssoption_trim').isChecked(), true)
    assert.equal(await p.locator('.dialog').count(), 1)
    await closeScreenshot(p)
    assert.equal(await currentTool(p), 'corner')
    assert.deepEqual(await selected(p), [[4, 4]])
    assert.deepEqual(await p.evaluate(() => { const { width, type, trim, blank, filename } = Framework.getData('screenshot'); return { width, type, trim, blank, filename } }),
      { width: 300, type: 'SVG', trim: true, blank: false, filename: 'mine' })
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

  it('with a sixth button beside it, Wrap buttons on puts the sixth on a second line, and hiding the Select button too makes it one line of five', async () => {
    await p.evaluate(() => {
      Framework.addControlButton({ parent: '.controls-aux', name: 'sixth', title: 'sixth', content: '<div class="icon">6</div>', onClick () {} })
      Framework.app.refreshControls()
    })
    const six = [...withButton, 'control-sixth']
    assert.deepEqual(await settle(() => rowLines(p), [six]), [six], 'one line with the option off')
    await chooseAndSave(p, { wrapButtons: true })
    assert.deepEqual(await settle(() => rowLines(p), [withButton, ['control-sixth']]), [withButton, ['control-sixth']])
    await chooseAndSave(p, { hideSelect: true })
    const noSelect = six.filter((id) => id !== 'control-select')
    assert.deepEqual(await settle(() => rowLines(p), [noSelect]), [noSelect])
    await chooseAndSave(p, { wrapButtons: false, hideSelect: false })
    await p.evaluate(() => Framework.removeControlButton('sixth'))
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

for (const [name, broken] of [
  ['is gone', () => { Framework.features.screenshot = {} }],
  ['fails before its dialog is up', () => { Framework.features.screenshot.handleOpenDialog = async () => { throw new Error('no board') } }]
]) {
  it(`a Screenshot feature that ${name} at the press turns only the button off, grayed with the reason, and it stays in the row`, async () => {
    const { context, p, errors } = await openWith(browser(), [SCRIPT_FILE], { seed: seedOn, expectedSkips: [/^ui-tweaks: screenshot button skipped/] })
    try {
      await p.locator(BUTTON).waitFor({ state: 'visible' })
      await p.evaluate(broken)
      const note = 'UI Tweaks: screenshot button is off because SudokuPad changed.'
      const off = { title: note, label: note, disabled: 'true', grayed: true }
      assert.deepEqual(await clickUntil(() => pressMiddle(p, BUTTON), () => buttonLook(p, BUTTON), off, SETTLE_MS), off)
      assert.deepEqual(errors, [])
    } finally {
      await context.close()
    }
  })
}

it('a picture that fails in the open dialog is SudokuPad\'s own error, and the button stays on', async () => {
  const { context, p, errors } = await openWith(browser(), [SCRIPT_FILE], { seed: seedOn })
  try {
    await p.evaluate(() => { Framework.features.screenshot.updateScreenshot = async () => { throw new Error('no picture') } })
    await p.locator(BUTTON).waitFor({ state: 'visible' })
    assert.equal(await clickUntil(() => p.click(BUTTON), () => p.locator(SCREENSHOT_DIALOG).count(), 1, SETTLE_MS), 1)
    assert.equal(await settle(() => errors.length, 1), 1)
    assert.match(String(errors[0]), /no picture/)
    await closeScreenshot(p)
    assert.equal((await buttonLook(p, BUTTON)).disabled, null)
  } finally {
    await context.close()
  }
})

it('a button SudokuPad fails to wire is taken off the page', async () => {
  const failing = { code: "Framework.app.refreshControls = () => { throw new Error('no controls') }" }
  const { context, p, errors } = await openWith(browser(), [failing, SCRIPT_FILE], { seed: seedOn, expectedSkips: [/^ui-tweaks: screenshot button skipped/] })
  try {
    await p.locator('#sudokupad-scripts-notices', { hasText: 'screenshot button is off' }).waitFor({ state: 'visible' })
    assert.equal(await p.locator(BUTTON).count(), 0)
    assert.deepEqual(errors, [])
  } finally {
    await context.close()
  }
})

it('a Screenshot feature that loads after the script still gets its button', async () => {
  const late = { code: 'window.__late = Framework.features.screenshot; delete Framework.features.screenshot' }
  const { context, p, errors } = await openWith(browser(), [late, SCRIPT_FILE], { seed: seedOn })
  try {
    assert.equal(await p.locator(BUTTON).count(), 0)
    await p.evaluate(() => { Framework.features.screenshot = /** @type {any} */ (window).__late })
    await p.locator(BUTTON).waitFor({ state: 'visible' })
    await pressOpensDialog(p)
    await closeScreenshot(p)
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
