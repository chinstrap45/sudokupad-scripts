import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { cellOutsideDialog, OFF_DIALOG } from './dialog-point.mjs'
import { openPenTool, penEntries } from './pen.mjs'
import { SETTINGS_SCRIPTS } from './scripts.mjs'
import { openWith, useBrowser } from './session.mjs'
import { settle } from './settle.mjs'

// #1248: SudokuPad closes a dialog on a press on its overlay, so the grid never sees the press. Pen Tool Extras
// catches the release of such a press on its own dialog (#66). This checks that a press on the dim background of
// every other script's dialog leaves no pen mark while the pen tool is on, with Pen Tool Extras installed too.
const EXTRAS = 'pen-tool-extras.user.js'
const browser = useBrowser()

for (const { file, entry, editor, open } of SETTINGS_SCRIPTS.filter((script) => script.file !== EXTRAS)) {
  describe(`a press on the dim background of ${entry}'s dialog`, { concurrency: false }, () => {
    let context, p, errors
    before(async () => {
      ({ context, p, errors } = await openWith(browser(), [EXTRAS, file]))
      await p.evaluate(() => Framework.setSetting('toolpen', true))
      await p.locator('#control-pen').waitFor({ state: 'visible' })
      assert.equal(await openPenTool(p), true, 'the pen tool opened')
    })
    after(async () => { await context?.close() })

    it('closes the dialog and leaves no pen mark', async () => {
      assert.deepEqual(await penEntries(p), [])
      await open(p)
      // The pointer rests on a cell the dialog does not cover, where a release with no press would mark.
      const rest = await cellOutsideDialog(p, [[8, 6], [0, 0], [0, 8], [8, 8], [8, 0]])
      await p.mouse.move(...rest)
      await p.mouse.click(...OFF_DIALOG)
      await p.locator(editor).waitFor({ state: 'detached' })
      // A mark would be made by the release, so wait out a short while for one.
      assert.equal(await settle(async () => (await penEntries(p)).length > 0, true, 400), false, 'the release left a pen mark')
      assert.deepEqual(await penEntries(p), [])
    })

    it('no uncaught page errors', () => {
      assert.deepEqual(errors, [])
    })
  })
}
