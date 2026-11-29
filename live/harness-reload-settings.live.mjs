// `reloadWith` keeps a SudokuPad setting changed just before it (#1269). SudokuPad saves its settings 500 ms after the last change
// (`Framework.setSetting` through a throttle), so a reload sooner than that loaded the page without the change: attack 78 then found
// no pen button on GitHub.
/* global Framework */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { openWith, reloadWith, useBrowser } from './session.mjs'

const browser = useBrowser()

describe('reloadWith and SudokuPad\'s settings', () => {
  it('keeps a setting changed just before the reload', async () => {
    const { context, p } = await openWith(browser(), [])
    try {
      await p.evaluate(() => Framework.setSetting('toolpen', true))
      await reloadWith(p, [])
      assert.equal(await p.evaluate(() => Framework.getSetting('toolpen')), true, 'the pen tool is still on')
      assert.equal(await p.locator('#control-pen').count(), 1, 'its button is in the page')
    } finally {
      await context.close()
    }
  })
})
