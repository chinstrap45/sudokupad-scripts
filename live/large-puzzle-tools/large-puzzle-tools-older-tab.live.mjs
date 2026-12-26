// #2115: two tabs of one profile, the older not reloaded. A Save writes only what was changed in its tab.
import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { LARGE_PUZZLE_TOOLS_DIALOG as DIALOG } from '../scripts.mjs'
import { closeDialogsAFailedCaseOpens, dialogButton, openScriptDialog, savedValue } from '../settings.mjs'
import { addPage, openWith, useBrowser } from '../session.mjs'

const SCRIPT_FILE = 'large-puzzle-tools.user.js'
const browser = useBrowser()

const box = (p, id) => p.locator(`${DIALOG} input[data-option="${id}"]`)
const openDialog = (p) => openScriptDialog(p, 'Large Puzzle Tools', DIALOG)
async function save (p, choices) {
  await openDialog(p)
  for (const [id, on] of Object.entries(choices)) await box(p, id).setChecked(on)
  await dialogButton(p, 'Save').click()
  await p.locator(DIALOG).waitFor({ state: 'detached' })
}

describe('Large Puzzle Tools: a Save in an older tab (#2115)', { concurrency: false }, () => {
  let tabs
  before(async () => {
    const first = await openWith(browser(), [SCRIPT_FILE])
    const second = await addPage(first.context, [SCRIPT_FILE])
    tabs = { context: first.context, older: first.p, newer: second.p, errors: [...first.errors, ...second.errors] }
  })
  after(async () => { await tabs.context.close() })
  closeDialogsAFailedCaseOpens(() => tabs.older)
  closeDialogsAFailedCaseOpens(() => tabs.newer)

  it('keeps the option the newer tab saved when the older tab saves another', async () => {
    await save(tabs.newer, { speedFixes: false })
    await save(tabs.older, { minimap: false })
    assert.equal(await savedValue(tabs.older, 'LargePuzzleTools_speedFixes'), false, 'the newer tab\'s option')
    assert.equal(await savedValue(tabs.older, 'LargePuzzleTools_minimap'), false, 'the older tab\'s option')
  })

  it('Restore defaults still sets every option the dialog shows', async () => {
    await openDialog(tabs.newer)
    await tabs.newer.locator(`${DIALOG} [data-option="minimapCorner"]`).selectOption('top-left')
    await dialogButton(tabs.newer, 'Save').click()
    await tabs.newer.locator(DIALOG).waitFor({ state: 'detached' })
    assert.equal(await savedValue(tabs.older, 'LargePuzzleTools_minimapCorner'), 'top-left')
    await openDialog(tabs.older)
    await dialogButton(tabs.older, 'Restore defaults').click()
    await dialogButton(tabs.older, 'Save').click()
    await tabs.older.locator(DIALOG).waitFor({ state: 'detached' })
    assert.equal(await savedValue(tabs.older, 'LargePuzzleTools_speedFixes'), null)
    assert.equal(await savedValue(tabs.older, 'LargePuzzleTools_minimap'), null)
    assert.equal(await savedValue(tabs.older, 'LargePuzzleTools_minimapCorner'), null, 'the corner the newer tab saved')
  })
})
