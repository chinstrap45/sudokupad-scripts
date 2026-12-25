import { describe, it, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { LARGE_PUZZLE_TOOLS_DIALOG } from '../scripts.mjs'
import { actButton, closeDialogWith, dialogButton, openScriptDialog, closeDialogsAFailedCaseOpens, STATUS } from '../settings.mjs'
import { openWith, reloadWith, useBrowser } from '../session.mjs'

const SCRIPT_FILE = 'large-puzzle-tools.user.js'
const DIALOG = LARGE_PUZZLE_TOOLS_DIALOG
const MARKER = 'LargePuzzleTools_turnedOn'
const NOTE = `${DIALOG} [data-large-puzzle-note]`

const browser = useBrowser()
const largePuzzleOn = (p) => p.evaluate(() => Framework.getSetting('largepuzzle'))

describe('Large Puzzle Tools first run', { concurrency: false }, () => {
  let context, p, errors
  before(async () => {
    ;({ context, p, errors } = await openWith(browser(), [SCRIPT_FILE], { contextOptions: { permissions: ['clipboard-read', 'clipboard-write'] } }))
    await p.waitForFunction((key) => Framework.getData(key) === true, MARKER)
  })
  after(async () => { await context.close() })
  closeDialogsAFailedCaseOpens(() => p)

  it('turns Test Large Puzzle UI on', async () => {
    assert.equal(await largePuzzleOn(p), true)
  })

  it('says in its dialog that the setting is on', async () => {
    await openScriptDialog(p, 'Large Puzzle Tools', DIALOG)
    assert.match(await p.locator(NOTE).textContent(), /Test Large Puzzle UI is on/)
    await closeDialogWith(p, 'Cancel', DIALOG)
  })

  it('keeps its marker out of Copy settings', async () => {
    await openScriptDialog(p, 'Large Puzzle Tools', DIALOG)
    await actButton(p, 'copy-settings').click()
    await p.locator(STATUS).filter({ hasText: 'Settings copied.' }).waitFor()
    const copied = await p.evaluate(() => navigator.clipboard.readText())
    assert.equal(copied.includes(MARKER), false, copied)
    assert.deepEqual(JSON.parse(copied), { LargePuzzleTools_speedFixes: true, LargePuzzleTools_minimap: true, LargePuzzleTools_minimapCorner: 'bottom-left', LargePuzzleTools_minimapSize: 200 })
    await closeDialogWith(p, 'Cancel', DIALOG)
  })

  it('stays off once the solver turns it off, after a reload and after Restore defaults and a reload', async () => {
    await p.evaluate(() => Framework.setSetting('largepuzzle', false))
    await reloadWith(p, [SCRIPT_FILE])
    await openScriptDialog(p, 'Large Puzzle Tools', DIALOG)
    assert.equal(await largePuzzleOn(p), false, 'off after a reload')
    assert.match(await p.locator(NOTE).textContent(), /Test Large Puzzle UI is off/)
    await dialogButton(p, 'Restore defaults').click()
    await closeDialogWith(p, 'Save', DIALOG)
    assert.equal(await p.evaluate((key) => Framework.getData(key), MARKER), true, 'Restore defaults kept the marker')
    await reloadWith(p, [SCRIPT_FILE])
    await openScriptDialog(p, 'Large Puzzle Tools', DIALOG)
    assert.equal(await largePuzzleOn(p), false, 'off after Restore defaults and a reload')
    await closeDialogWith(p, 'Cancel', DIALOG)
    assert.deepEqual(errors, [])
  })
})
