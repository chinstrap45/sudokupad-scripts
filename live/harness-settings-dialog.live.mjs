import { after, afterEach, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { EDITOR } from './auto-color-cells/auto-color-cells-fixtures.mjs'
import { closeDialogWith, closeLeftoverDialog, openScriptDialog } from './settings.mjs'
import { stable } from './settle.mjs'
import { openWith, useBrowser } from './session.mjs'

const browser = useBrowser()

describe('openScriptDialog', { concurrency: false }, () => {
  let context, p, errors
  before(async () => {
    ({ context, p, errors } = await openWith(browser(), ['auto-color-cells.user.js']))
  })
  after(async () => { await context?.close() })
  afterEach(() => closeLeftoverDialog(p))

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

  it('the page raised no error', () => {
    assert.deepEqual(errors, [])
  })
})
