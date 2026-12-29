import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { closeDialogWith, closeDialogsAFailedCaseOpens, dialogButton, actButton, openScriptDialog, paste, savedValue, STATUS } from '../settings.mjs'
import { openWith, useBrowser } from '../session.mjs'

const FILE = 'dark-page.user.js'
const DATA_KEY = 'DarkPage_color'
const PICKER = '.dialog input[type=color]'
const SWATCH = '.dialog .dark-page-swatch'
const PLUM = '#471a52'
const PLUM_RGB = 'rgb(71, 26, 82)'
const NAVY = '#14264d'
const NAVY_RGB = 'rgb(20, 38, 77)'
const browser = useBrowser()

describe('Copy, Paste and a failed Save in the page color dialog', { concurrency: false }, () => {
  let context, p, errors
  const open = () => openScriptDialog(p, 'Dark Page', PICKER)
  const bodyColor = () => p.evaluate(() => window.getComputedStyle(document.body).backgroundColor)
  const swatch = (name) => p.locator(`${SWATCH}[aria-label=${name}]`)
  const ringed = () => p.evaluate(() => [...document.querySelectorAll('.dialog .dark-page-swatch[aria-pressed=true], .dialog .dark-page-custom[data-marked=true]')].map((b) => b.getAttribute('aria-label') || b.textContent))

  before(async () => {
    ({ context, p, errors } = await openWith(browser(), [FILE], { contextOptions: { permissions: ['clipboard-read', 'clipboard-write'] } }))
  })
  after(async () => { await context?.close() })
  closeDialogsAFailedCaseOpens(() => p)

  it('Copy settings with nothing saved copies the default, so a paste can put a page back to it', async () => {
    await open()
    await actButton(p, 'copy-settings').click()
    await p.locator(STATUS).filter({ hasText: 'Settings copied.' }).waitFor()
    assert.deepEqual(JSON.parse(await p.evaluate(() => navigator.clipboard.readText())), { [DATA_KEY]: '#000000' })
    await closeDialogWith(p, 'Cancel', PICKER)
  })

  it('a pasted color is on the page and in the dialog at once, over a pick not saved, and Cancel keeps it', async () => {
    await open()
    await swatch('Navy').click()
    assert.equal(await paste(p, JSON.stringify({ [DATA_KEY]: PLUM })), 'Pasted 1 setting.')
    assert.equal(await bodyColor(), PLUM_RGB)
    assert.equal(await p.locator(PICKER).inputValue(), PLUM)
    assert.deepEqual(await ringed(), ['Plum'])
    await closeDialogWith(p, 'Cancel', PICKER)
    assert.equal(await bodyColor(), PLUM_RGB)
  })

  it('Save after a paste keeps the pasted color, not the one the dialog opened on', async () => {
    await open()
    assert.equal(await paste(p, JSON.stringify({ [DATA_KEY]: NAVY })), 'Pasted 1 setting.')
    await closeDialogWith(p, 'Save', PICKER)
    assert.equal(await savedValue(p, DATA_KEY), NAVY)
    assert.equal(await bodyColor(), NAVY_RGB)
  })

  it('a swatch picked after Restore defaults is what Save saves', async () => {
    await open()
    await dialogButton(p, 'Restore defaults').click()
    await swatch('Plum').click()
    await closeDialogWith(p, 'Save', PICKER)
    assert.equal(await savedValue(p, DATA_KEY), PLUM)
  })

  it('a paste of the color this tab already shows replaces the one another tab saved', async () => {
    await p.evaluate(([key, color]) => Framework.setData(key, color), [DATA_KEY, NAVY]) // as another tab's Save leaves it
    await open()
    assert.equal(await paste(p, JSON.stringify({ [DATA_KEY]: PLUM })), 'Pasted 1 setting.')
    await closeDialogWith(p, 'Cancel', PICKER)
    assert.equal(await savedValue(p, DATA_KEY), PLUM)
  })

  it('a Save that fails says so and stays open, and Cancel then puts the saved color back', async () => {
    await open()
    await swatch('Navy').click()
    await p.evaluate(() => {
      const setData = Framework.setData
      Framework.setData = () => { Framework.setData = setData; throw new Error('planted write failure') }
    })
    await dialogButton(p, 'Save').click()
    await p.locator(STATUS).filter({ hasText: 'Not saved: planted write failure' }).waitFor()
    await closeDialogWith(p, 'Cancel', PICKER)
    assert.equal(await bodyColor(), PLUM_RGB)
    assert.equal(await savedValue(p, DATA_KEY), PLUM)
  })

  it('the page raised no error', () => assert.deepEqual(errors, []))
})
