import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { pressOverlayLeavesNoMark } from './dialog-point.mjs'
import { openPenTool, penEntries } from './pen.mjs'
import { SETTINGS_SCRIPTS } from './scripts.mjs'
import { openWith, useBrowser } from './session.mjs'

// SudokuPad closes a dialog on a press on its overlay, so the grid never sees the press; the shared dialog code keeps that press's release off the grid (`keepOverlayPressOffGrid`, lib/settings-dialog.js).
const EXTRAS = 'pen-tool-extras.user.js'
const browser = useBrowser()
// Measured: UI Tweaks' dialog is 922 px tall at 1600x1200 and 847 px at 2400x1600, where a row of 141 px cells shows above it for the pointer to rest on.
const ROOMY = { viewport: { width: 2400, height: 1600 } }

for (const { file, entry, editor, open } of SETTINGS_SCRIPTS.filter((script) => script.file !== EXTRAS)) {
  describe(`a press on the dim background of ${entry}'s dialog`, { concurrency: false }, () => {
    let context, p, errors
    before(async () => {
      ({ context, p, errors } = await openWith(browser(), [EXTRAS, file], { contextOptions: ROOMY }))
      await p.evaluate(() => Framework.setSetting('toolpen', true))
      await p.locator('#control-pen').waitFor({ state: 'visible' })
      assert.equal(await openPenTool(p), true, 'the pen tool opened')
    })
    after(async () => { await context?.close() })

    it('closes the dialog and leaves no pen mark', async () => {
      assert.deepEqual(await penEntries(p), [])
      await open(p)
      await pressOverlayLeavesNoMark(p, editor)
    })

    it('no uncaught page errors', () => {
      assert.deepEqual(errors, [])
    })
  })
}
