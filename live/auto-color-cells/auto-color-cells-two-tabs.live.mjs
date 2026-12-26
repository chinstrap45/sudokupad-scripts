// Two tabs of one browser share the saved settings: a pick in one tab's menu keeps what the other tab saved. A Save in the dialog writes only what its tab changed (#2101).
import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { BUTTON, EDITOR, MENU, PROFILE_ROWS, deleteProfileRow, openEditorOn, openMenuOn, openSession, PLANTED_PROFILES, pressTo, SAVED_MODE, savedModeOn, tools, typeProfileName } from './auto-color-cells-fixtures.mjs'
import { closeDialogWith, closeDialogsAFailedCaseOpens, paste } from '../settings.mjs'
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

// #2101: the dialog read the profiles when it opened; a Save in it keeps what another tab saved since.
describe('Auto Color Cells in two tabs: a Save in the dialog', { concurrency: false }, () => {
  let context, a, b, errorsA, errorsB
  const names = async (p) => (await tools(p).getState()).profiles.map((profile) => profile.name)

  before(async () => {
    ({ context, p: a, errors: errorsA } = await openSession(browser(), script, { contextOptions: { permissions: ['clipboard-read', 'clipboard-write'] } }))
    ;({ p: b, errors: errorsB } = await addPage(context, [{ code: script }]))
    await b.locator(BUTTON).waitFor({ state: 'visible' })
  })
  after(async () => { await context.close() })
  closeDialogsAFailedCaseOpens(() => a)
  closeDialogsAFailedCaseOpens(() => b)

  const addInA = async (name) => {
    await a.bringToFront()
    await openEditorOn(a)
    await a.locator(`${EDITOR} button[data-act=new-profile]`).click()
    await typeProfileName(a, name)
    await closeDialogWith(a, 'Save', EDITOR)
  }

  it('keeps a profile the other tab added, after a rename here', async () => {
    await b.bringToFront()
    await openEditorOn(b)
    await addInA('Mine')
    await b.bringToFront()
    await typeProfileName(b, 'Renamed')
    await closeDialogWith(b, 'Save', EDITOR)
    const saved = await names(b)
    assert.equal(saved.includes('Mine'), true, saved.join())
    assert.equal(saved.includes('Renamed'), true, saved.join())
  })

  it('keeps a profile the other tab edited as it left it, after a rename of another here', async () => {
    await b.bringToFront()
    await openEditorOn(b)
    await a.bringToFront()
    await openEditorOn(a)
    await a.locator(`${PROFILE_ROWS}:nth-child(2)`).click()
    await a.locator(`${EDITOR} button[data-act=clear]`).click()
    await closeDialogWith(a, 'Save', EDITOR)
    await b.bringToFront()
    await b.locator(`${PROFILE_ROWS}:nth-child(3)`).click()
    await typeProfileName(b, 'Mine2')
    await closeDialogWith(b, 'Save', EDITOR)
    const saved = (await tools(b).getState()).profiles
    assert.deepEqual(saved.map((profile) => profile.name), ['Renamed', 'Low/5/High', 'Mine2'])
    assert.deepEqual(saved[1].groups, [], 'the other tab\'s edit')
  })

  it('keeps a profile the other tab removed removed, after a rename here', async () => {
    await b.bringToFront()
    await openEditorOn(b)
    await a.bringToFront()
    await openEditorOn(a)
    await deleteProfileRow(a, 2)
    await closeDialogWith(a, 'Save', EDITOR)
    const afterA = await names(a)
    await b.bringToFront()
    await typeProfileName(b, 'Renamed again')
    await closeDialogWith(b, 'Save', EDITOR)
    const saved = await names(b)
    assert.deepEqual(saved, afterA.map((name) => (name === 'Renamed' ? 'Renamed again' : name)))
  })

  it('keeps a profile the other tab added, after only a paste of a preload mark here', async () => {
    await b.bringToFront()
    await openEditorOn(b)
    await addInA('Another')
    await b.bringToFront()
    await paste(b, JSON.stringify({ ColorByDigit_addedPreloads: true }))
    await closeDialogWith(b, 'Cancel', EDITOR)
    const saved = await names(b)
    assert.equal(saved.includes('Another'), true, saved.join())
  })

  it('no uncaught page errors', () => {
    assert.deepEqual([errorsA, errorsB], [[], []])
  })
})
