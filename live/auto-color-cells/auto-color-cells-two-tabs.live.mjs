// Two tabs of one browser share the saved settings: a pick in one tab's menu keeps what the other tab saved. A Save in the dialog does not yet (#2101).
import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { BUTTON, EDITOR, MENU, openEditorOn, openMenuOn, openSession, PLANTED_PROFILES, pressTo, SAVED_MODE, savedModeOn, tools, typeProfileName } from './auto-color-cells-fixtures.mjs'
import { closeDialogWith, closeDialogsAFailedCaseOpens } from '../settings.mjs'
import { addPage, scriptSource, useBrowser } from '../session.mjs'

const script = scriptSource('auto-color-cells.user.js')

const browser = useBrowser()

describe('Auto Color Cells in two tabs', { concurrency: false }, () => {
  let context, a, b, errorsA, errorsB

  before(async () => {
    ({ context, p: a, errors: errorsA } = await openSession(browser(), script))
    ;({ p: b, errors: errorsB } = await addPage(context, [{ code: script }]))
    await b.locator(BUTTON).waitFor({ state: 'visible' })
  })
  after(async () => { await context.close() })
  closeDialogsAFailedCaseOpens(() => a)

  it('a menu pick in one tab keeps the profile name the other tab saved', async () => {
    // Each tab has read the profiles once before the other changes them.
    await b.bringToFront()
    await openMenuOn(b)
    await b.locator(`${MENU} [data-act=pick]`).filter({ hasText: 'Low/5/High' }).click()
    await a.bringToFront()
    await openEditorOn(a)
    await typeProfileName(a, 'Mine')
    await closeDialogWith(a, 'Save', EDITOR)
    const names = async () => (await tools(b).getState()).profiles.map((profile) => profile.name)
    const saved = await names()
    assert.equal(saved.includes('Mine'), true, saved.join())
    await b.bringToFront()
    await openMenuOn(b)
    await b.locator(`${MENU} [data-act=pick][aria-checked=false]`).first().click()
    assert.deepEqual(await names(), saved)
    assert.equal(saved.length, PLANTED_PROFILES.profiles.length)
  })

  it('a menu pick in one tab leaves the on or off the other tab saved', async () => {
    await a.bringToFront()
    await pressTo(a, 'On')
    await b.bringToFront()
    await openMenuOn(b)
    await b.locator(`${MENU} [data-act=pick][aria-checked=false]`).first().click()
    assert.deepEqual(await savedModeOn(b), SAVED_MODE.On)
  })

  it('no uncaught page errors', () => {
    assert.deepEqual([errorsA, errorsB], [[], []])
  })
})
