import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { EDITOR } from './auto-color-cells/auto-color-cells-fixtures.mjs'
import { closeDialogWith, openScriptDialog, closeAfterCase, closeDialogsAFailedCaseOpens, closeLeftoverDialog } from './settings.mjs'
import { stable } from './settle.mjs'
import { openWith, useBrowser } from './session.mjs'

const browser = useBrowser()

describe('openScriptDialog', { concurrency: false }, () => {
  let context, p, errors
  before(async () => {
    ({ context, p, errors } = await openWith(browser(), ['auto-color-cells.user.js']))
  })
  after(async () => { await context?.close() })
  closeDialogsAFailedCaseOpens(() => p)

  it('returns with the dialog at rest, where it stays', async () => {
    await openScriptDialog(p, 'Auto Color Cells', EDITOR)
    const atReturn = await p.locator(EDITOR).boundingBox()
    assert.deepEqual(atReturn, await stable(() => p.locator(EDITOR).boundingBox()))
    await closeDialogWith(p, 'Cancel', EDITOR)
  })

  it('closeLeftoverDialog closes a dialog left open, and does nothing with none', async () => {
    await openScriptDialog(p, 'Auto Color Cells', EDITOR)
    await closeLeftoverDialog(p)
    assert.equal(await p.locator('.dialog').count(), 0)
    await closeLeftoverDialog(p)
    assert.equal(await p.locator('.dialog').count(), 0)
  })

  // Stand-ins for dialogs on a blank page, clear of SudokuPad's styles: each button or Escape removes one.
  const standIn = async (html, escape) => {
    const blank = await context.newPage()
    await blank.setContent(html)
    await blank.evaluate((onEscape) => {
      for (const button of document.querySelectorAll('button')) button.addEventListener('click', () => button.parentElement?.remove())
      if (onEscape) document.addEventListener('keydown', (e) => { if (e.key === 'Escape') document.querySelector('.dialog')?.remove() })
    }, escape)
    return blank
  }
  const cancellable = '<div class="dialog"><button>Cancel</button></div>'
  const open = (page) => page.locator('.dialog').count()

  it('closeLeftoverDialog presses Escape where there is no Cancel, goes again for a second dialog, and says when one stays', async () => {
    const escaping = await standIn('<div class="dialog">no button</div>', true)
    await closeLeftoverDialog(escaping)
    assert.equal(await open(escaping), 0)
    const two = await standIn(cancellable + cancellable)
    await closeLeftoverDialog(two)
    assert.equal(await open(two), 0)
    await assert.rejects(async () => closeLeftoverDialog(await standIn('<div class="dialog">stays</div>')), /would not close/)
  })

  it('closeAfterCase closes only the dialog a failed case opened', async () => {
    const page = await standIn(cancellable)
    await closeAfterCase(page, true, false)
    await closeAfterCase(page, false, true)
    assert.equal(await open(page), 1)
    await closeAfterCase(page, false, false)
    assert.equal(await open(page), 0)
  })

  it('the page raised no error', () => {
    assert.deepEqual(errors, [])
  })
})
