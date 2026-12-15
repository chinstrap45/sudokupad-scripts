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

  // A stand-in for a dialog: each button or key removes one.
  const standIn = (html, escape) => p.evaluate(([body, onEscape]) => {
    document.body.insertAdjacentHTML('beforeend', body)
    // On top of the app, where a click can reach it.
    for (const el of document.querySelectorAll('.dialog')) el.style.cssText = 'position:fixed;top:0;left:0;z-index:99999;background:#fff'
    for (const button of document.querySelectorAll('.dialog button')) button.onclick = () => button.parentElement.remove()
    if (onEscape) document.addEventListener('keydown', (e) => { if (e.key === 'Escape') document.querySelector('.dialog')?.remove() }, { once: true })
  }, [html, escape])
  const open = () => p.locator('.dialog').count()

  it('closeLeftoverDialog presses Escape where there is no Cancel, goes again for a second dialog, and says when one stays', async () => {
    await standIn('<div class="dialog">no button</div>', true)
    await closeLeftoverDialog(p)
    assert.equal(await open(), 0)
    await standIn('<div class="dialog"><button>Cancel</button></div><div class="dialog"><button>Cancel</button></div>')
    await closeLeftoverDialog(p)
    assert.equal(await open(), 0)
    await standIn('<div class="dialog">stays</div>')
    await assert.rejects(closeLeftoverDialog(p), /would not close/)
    await p.locator('.dialog').evaluate((el) => el.remove())
  })

  it('closeAfterCase closes only the dialog a failed case opened', async () => {
    await standIn('<div class="dialog"><button>Cancel</button></div>')
    await closeAfterCase(p, true, false)
    await closeAfterCase(p, false, true)
    assert.equal(await open(), 1)
    await closeAfterCase(p, false, false)
    assert.equal(await open(), 0)
  })

  it('the page raised no error', () => {
    assert.deepEqual(errors, [])
  })
})
