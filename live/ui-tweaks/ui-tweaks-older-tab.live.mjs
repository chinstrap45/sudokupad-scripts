/* global Framework */
// #2032: two tabs of one profile, the older not reloaded. A Save writes only what was changed in its tab.
import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { clickCell, pickTool } from '../board.mjs'
import { STATUS, actButton, closeDialogWith, closeDialogsAFailedCaseOpens, dialogButton, openScriptDialog, paste, savedValue } from '../settings.mjs'
import { settle } from '../settle.mjs'
import { addPage, openWith, reloadWith, useBrowser } from '../session.mjs'
import { UI_TWEAKS_DIALOG as DIALOG } from '../scripts.mjs'

const SCRIPT_FILE = 'ui-tweaks.user.js'
const browser = useBrowser()

const box = (p, id) => p.locator(`${DIALOG} input[data-option="${id}"]`)
const openDialog = (p) => openScriptDialog(p, 'UI Tweaks', DIALOG)
const addPageButton = (p) => p.locator(`${DIALOG} [data-color-page="add"]`)
const pageCount = (p) => p.evaluate(() => Framework.app.tools.colour.palette.pages.length)
const storedPageCount = async (p) => (await savedValue(p, 'ToolColor_palette'))?.pages.length ?? 3
const stored = (p, key) => savedValue(p, key)
async function save (p, choices) {
  await openDialog(p)
  for (const [id, on] of Object.entries(choices)) await box(p, id).setChecked(on)
  await dialogButton(p, 'Save').click()
  await p.locator(DIALOG).waitFor({ state: 'detached' })
}

// `older` opens first and is not reloaded; `newer` opens after it.
async function twoTabs () {
  const first = await openWith(browser(), [SCRIPT_FILE], { contextOptions: { permissions: ['clipboard-read', 'clipboard-write'] } })
  const second = await addPage(first.context, [SCRIPT_FILE])
  return { context: first.context, older: first.p, newer: second.p, errors: [...first.errors, ...second.errors] }
}

describe('UI Tweaks: a Save in an older tab (#2032)', { concurrency: false }, () => {
  let tabs
  before(async () => { tabs = await twoTabs() })
  after(async () => { await tabs.context.close() })
  closeDialogsAFailedCaseOpens(() => tabs.older)
  closeDialogsAFailedCaseOpens(() => tabs.newer)

  it('keeps the option the newer tab saved, and a reload shows both', async () => {
    await save(tabs.newer, { hideSelect: true })
    await save(tabs.older, { wrapButtons: true })
    assert.equal(await stored(tabs.older, 'UiTweaks_hideSelect'), true, 'the newer tab\'s option')
    assert.equal(await stored(tabs.older, 'UiTweaks_wrapButtons'), true, 'the older tab\'s option')
    await reloadWith(tabs.older, [SCRIPT_FILE])
    await openDialog(tabs.older)
    assert.deepEqual(await Promise.all(['hideSelect', 'wrapButtons'].map((id) => box(tabs.older, id).isChecked())), [true, true])
    await closeDialogWith(tabs.older, 'Cancel', DIALOG)
  })

  it('Restore defaults still sets every option the dialog shows, the one the newer tab saved included', async () => {
    await save(tabs.newer, { rightDrag: false })
    await openDialog(tabs.older)
    assert.equal(await box(tabs.older, 'rightDrag').isChecked(), true, 'the older tab still shows the default')
    await dialogButton(tabs.older, 'Restore defaults').click()
    await dialogButton(tabs.older, 'Save').click()
    await tabs.older.locator(DIALOG).waitFor({ state: 'detached' })
    assert.equal(await stored(tabs.older, 'UiTweaks_rightDrag'), null, 'back at the default')
    assert.equal(await stored(tabs.older, 'UiTweaks_hideSelect'), null)
    // The older tab is now at every default, so the restored options are all the Save has to write.
    await save(tabs.newer, { wheelMode: true })
    await openDialog(tabs.older)
    await dialogButton(tabs.older, 'Restore defaults').click()
    await closeDialogWith(tabs.older, 'Save', DIALOG)
    assert.equal(await stored(tabs.older, 'UiTweaks_wheelMode'), null, 'back at the default with nothing else to save')
    assert.equal(await stored(tabs.older, 'ToolColor_palette'), null, 'with no added page to take out, SudokuPad\'s default palette is not saved')
  })

  it('Copy settings in the older tab copies what the newer one saved', async () => {
    await save(tabs.newer, { buttonOnly: true })
    await tabs.older.bringToFront()
    await openDialog(tabs.older)
    await actButton(tabs.older, 'copy-settings').click()
    await tabs.older.locator(STATUS).filter({ hasText: 'Settings copied.' }).waitFor()
    const copied = JSON.parse(await tabs.older.evaluate(() => navigator.clipboard.readText()))
    await closeDialogWith(tabs.older, 'Cancel', DIALOG)
    assert.equal(copied.UiTweaks_buttonOnly, true)
  })

  it('Paste settings still sets every option it carries, shows them in the dialog and its sample, and leaves a box ticked before it for Save', async () => {
    const { older } = tabs
    assert.equal(await stored(older, 'UiTweaks_buttonOnly'), true, 'saved by the newer tab')
    await older.bringToFront()
    await openDialog(older)
    await box(older, 'wrapButtons').check()
    await paste(older, JSON.stringify({ UiTweaks_buttonOnly: false, UiTweaks_hideSelect: true, UiTweaks_digitSize: 120 }))
    assert.equal(await stored(older, 'UiTweaks_buttonOnly'), null, 'back at the default')
    assert.equal(await stored(older, 'UiTweaks_wrapButtons'), null, 'the ticked box is not saved yet')
    assert.deepEqual(await Promise.all(['hideSelect', 'wrapButtons'].map((id) => box(older, id).isChecked())), [true, true])
    const givenSize = await older.locator('#ui-tweaks-sample > .sample-given').evaluate((el) => window.getComputedStyle(el).fontSize)
    assert.equal(givenSize, '57.6px', 'the sample shows the pasted size')
    await closeDialogWith(older, 'Save', DIALOG)
    assert.deepEqual(await Promise.all(['hideSelect', 'wrapButtons', 'digitSize'].map((id) => stored(older, `UiTweaks_${id}`))), [true, true, 120])
  })
})

describe('UI Tweaks: color pages and a Save in an older tab (#2032)', { concurrency: false }, () => {
  let tabs
  before(async () => { tabs = await twoTabs() })
  after(async () => { await tabs.context.close() })
  closeDialogsAFailedCaseOpens(() => tabs.older)
  closeDialogsAFailedCaseOpens(() => tabs.newer)

  it('a page added in the newer tab survives a Save in the older one, and the cells painted from it keep their color', async () => {
    const { newer, older } = tabs
    await openDialog(newer)
    await addPageButton(newer).click()
    await dialogButton(newer, 'Save').click()
    await newer.locator(DIALOG).waitFor({ state: 'detached' })
    assert.equal(await storedPageCount(newer), 4)
    await pickTool(newer, 'colour')
    await newer.evaluate(() => Framework.app.tools.colour.setPage(3))
    await clickCell(newer, 0, 0)
    await newer.locator('.controls-input button.digit[data-value="u3"]').click()
    const painted = () => newer.evaluate(() => {
      const el = document.querySelector('#cell-colors .color-u3')
      return el && window.getComputedStyle(el).fill
    })
    const color = await settle(async () => (await painted()) !== null && (await painted()) !== 'none', true).then(painted)
    await save(older, { hideSelect: true })
    assert.equal(await storedPageCount(older), 4, 'the saved palette still has the page')
    await reloadWith(newer, [SCRIPT_FILE])
    assert.equal(await pageCount(newer), 4)
    assert.equal(await settle(painted, color), color, 'the painted cell keeps its color')
  })

  it('a page added in the older tab is added to the saved palette, not to its own copy of it', async () => {
    const { newer, older } = tabs
    await openDialog(newer)
    await addPageButton(newer).click()
    await dialogButton(newer, 'Save').click()
    await newer.locator(DIALOG).waitFor({ state: 'detached' })
    assert.equal(await storedPageCount(newer), 5)
    await openDialog(older)
    await addPageButton(older).click()
    await dialogButton(older, 'Save').click()
    await older.locator(DIALOG).waitFor({ state: 'detached' })
    assert.equal(await storedPageCount(older), 6)
  })

  it('no page error', () => assert.deepEqual(tabs.errors, []))
})

describe('UI Tweaks: Remove color page in an older tab (#2032)', { concurrency: false }, () => {
  let tabs
  before(async () => { tabs = await twoTabs() })
  after(async () => { await tabs.context.close() })
  closeDialogsAFailedCaseOpens(() => tabs.older)
  closeDialogsAFailedCaseOpens(() => tabs.newer)

  const addAndSave = async (p) => {
    await openDialog(p)
    await addPageButton(p).click()
    await dialogButton(p, 'Save').click()
    await p.locator(DIALOG).waitFor({ state: 'detached' })
  }

  it('removes the page the older tab showed, not the one the newer tab added since', async () => {
    const { newer, older } = tabs
    await addAndSave(newer)
    await reloadWith(older, [SCRIPT_FILE])
    const shown = await older.evaluate(() => Framework.app.tools.colour.palette.pages.at(-1))
    await addAndSave(newer)
    assert.equal(await storedPageCount(older), 5)
    await openDialog(older)
    await older.locator(`${DIALOG} [data-color-page="remove"]`).click()
    await dialogButton(older, 'Save').click()
    await older.locator(DIALOG).waitFor({ state: 'detached' })
    assert.equal(await storedPageCount(older), 4, 'one page removed')
    const keys = Object.keys((await savedValue(older, 'ToolColor_palette')).colors)
    assert.equal(shown.some((key) => keys.includes(key)), false, 'the page the older tab showed is gone')
  })

  it('Restore defaults removes the pages the older tab shows and the one the newer tab added since', async () => {
    const { newer, older } = tabs
    await reloadWith(older, [SCRIPT_FILE])
    await addAndSave(newer)
    assert.equal(await storedPageCount(older), 5)
    await openDialog(older)
    await dialogButton(older, 'Restore defaults').click()
    await closeDialogWith(older, 'Save', DIALOG)
    assert.equal(await storedPageCount(older), 3)
  })
})

// #2192: the older tab, opened first, shows no added page in any case here.
describe('UI Tweaks: a color page the older tab never showed (#2192)', { concurrency: false }, () => {
  let tabs
  before(async () => { tabs = await twoTabs() })
  after(async () => { await tabs.context.close() })
  closeDialogsAFailedCaseOpens(() => tabs.older)
  closeDialogsAFailedCaseOpens(() => tabs.newer)

  const removePageButton = (p) => p.locator(`${DIALOG} [data-color-page="remove"]`)
  const storedPalette = (p) => savedValue(p, 'ToolColor_palette')

  it('Add, Remove, Add in the older tab adds one page and leaves the newer tab\'s page and its colors', async () => {
    const { newer, older } = tabs
    await openDialog(newer)
    await addPageButton(newer).click()
    await closeDialogWith(newer, 'Save', DIALOG)
    // What SudokuPad's own edit mode does to a color.
    await newer.evaluate(() => {
      const tool = Framework.app.tools.colour
      tool.setColor('u1', 'rgb(1, 2, 3)')
      tool.savePalette(tool.palette)
    })
    const saved = await storedPalette(newer)
    assert.equal(saved.colors.u1, 'rgb(1, 2, 3)', 'the recolor is saved')
    assert.equal(await pageCount(older), 3, 'the older tab does not show the page')
    await openDialog(older)
    await addPageButton(older).click()
    await removePageButton(older).click()
    await addPageButton(older).click()
    await closeDialogWith(older, 'Save', DIALOG)
    const after = await storedPalette(older)
    assert.deepEqual(after.pages.slice(0, -1), saved.pages, 'the pages the newer tab saved, and one more')
    assert.deepEqual(Object.fromEntries(Object.keys(saved.colors).map((key) => [key, after.colors[key]])), saved.colors)
  })

  it('Restore defaults in the older tab removes the page the newer tab added', async () => {
    const { newer, older } = tabs
    await reloadWith(newer, [SCRIPT_FILE])
    await openDialog(newer)
    await dialogButton(newer, 'Restore defaults').click()
    await closeDialogWith(newer, 'Save', DIALOG)
    await reloadWith(older, [SCRIPT_FILE])
    assert.equal(await pageCount(older), 3)
    await openDialog(newer)
    await addPageButton(newer).click()
    await closeDialogWith(newer, 'Save', DIALOG)
    assert.equal(await storedPageCount(newer), 4)
    await openDialog(older)
    await dialogButton(older, 'Restore defaults').click()
    await closeDialogWith(older, 'Save', DIALOG)
    assert.equal(await storedPageCount(older), 3)
  })

  it('no page error', () => assert.deepEqual(tabs.errors, []))
})
