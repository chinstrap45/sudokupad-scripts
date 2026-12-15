import { after, afterEach, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { EDITOR } from './auto-color-cells/auto-color-cells-fixtures.mjs'
import { closeDialogWith, openScriptDialog, closeLeftoverDialog } from './settings.mjs'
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

  it('the page raised no error', () => {
    assert.deepEqual(errors, [])
  })
})
