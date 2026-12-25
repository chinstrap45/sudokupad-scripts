// #2032: two tabs of one profile, the older not reloaded. A save, a button press or a menu change writes only what was changed in its tab.
import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { closeDialogWith, closeDialogsAFailedCaseOpens, dialogButton, openScriptDialog, paste, savedState, savedValue } from '../settings.mjs'
import { addPage, reloadWith, useBrowser } from '../session.mjs'
import { settle } from '../settle.mjs'
import { BUTTON, DIALOG, FILE, open } from './adjustable-grid-labels-fixtures.mjs'

const NAME = 'Adjustable Grid Labels'
const browser = useBrowser()
const field = (p, name) => p.locator(`${DIALOG} [data-setting="${name}"]`)
const openDialog = (p) => openScriptDialog(p, NAME, DIALOG)
const stored = async (p, name) => savedState(await savedValue(p, `AdjustableGridLabels_${name}`))
async function save (p, choices) {
  await openDialog(p)
  for (const [name, on] of Object.entries(choices)) await field(p, name).setChecked(on)
  await dialogButton(p, 'Save').click()
  await p.locator(DIALOG).waitFor({ state: 'detached' })
}

describe('Adjustable Grid Labels: an older tab (#2032)', { concurrency: false }, () => {
  let context, older, newer, errors
  before(async () => {
    const first = await open(browser(), { contextOptions: { permissions: ['clipboard-read', 'clipboard-write'] } })
    const second = await addPage(first.context, [FILE])
    ;({ context, p: older } = first)
    newer = second.p
    errors = [...first.errors, ...second.errors]
  })
  after(async () => { await context.close() })
  closeDialogsAFailedCaseOpens(() => older)
  closeDialogsAFailedCaseOpens(() => newer)

  it('a Save keeps the setting the newer tab saved, and a reload shows both', async () => {
    await save(newer, { bold: true })
    await save(older, { letters: true })
    assert.equal(await stored(older, 'bold'), true, 'the newer tab\'s setting')
    assert.equal(await stored(older, 'letters'), true, 'the older tab\'s setting')
    await reloadWith(older, [FILE])
    await openDialog(older)
    assert.deepEqual(await Promise.all(['bold', 'letters'].map((name) => field(older, name).isChecked())), [true, true])
    await closeDialogWith(older, 'Cancel', DIALOG)
  })

  it('a press of the on/off button keeps the setting the newer tab saved', async () => {
    await save(newer, { nameSelected: true })
    await older.locator(BUTTON).click()
    assert.equal(await settle(() => stored(older, 'show'), false), false, 'the button\'s own change')
    assert.equal(await stored(older, 'nameSelected'), true, 'the newer tab\'s setting')
    assert.equal(await stored(older, 'bold'), true)
    await older.locator(BUTTON).click()
  })

  it('Restore defaults still sets every setting the dialog shows', async () => {
    await save(newer, { highlight: false })
    await openDialog(older)
    assert.equal(await field(older, 'highlight').isChecked(), true, 'the older tab still shows the default')
    await dialogButton(older, 'Restore defaults').click()
    await dialogButton(older, 'Save').click()
    await older.locator(DIALOG).waitFor({ state: 'detached' })
    assert.equal(await stored(older, 'highlight'), null, 'back at the default')
    assert.equal(await stored(older, 'bold'), null)
  })

  it('Paste settings still sets every setting it carries', async () => {
    await save(newer, { highlight: false, letters: true })
    await older.bringToFront()
    await openDialog(older)
    await paste(older, JSON.stringify({ AdjustableGridLabels_highlight: true }))
    assert.equal(await stored(older, 'highlight'), null, 'back at the default')
    assert.equal(await stored(older, 'letters'), true, 'a setting the paste does not carry is left')
    await closeDialogWith(older, 'Cancel', DIALOG)
  })

  it('no page error', () => assert.deepEqual(errors, []))
})
