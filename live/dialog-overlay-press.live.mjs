import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { pressOverlayLeavesNoMark } from './dialog-point.mjs'
import { openPenTool, penEntries } from './pen.mjs'
import { SETTINGS_SCRIPTS } from './scripts.mjs'
import { openWith, useBrowser } from './session.mjs'

// #1248: SudokuPad closes a dialog on a press on its overlay, so the grid never sees the press. Pen Tool Extras
// catches the release of such a press on its own dialog (#66). This checks that a press on the dim background of
// every other script's dialog leaves no pen mark while the pen tool is on, with Pen Tool Extras installed too.
const EXTRAS = 'pen-tool-extras.user.js'
const browser = useBrowser()
// A window big enough that the top and bottom rows of cells show outside the tallest dialog, so the pointer can rest on a cell the dialog
// does not cover. UI Tweaks' with its Board text section fills the harness's 1200x900 and is 922 px at 1600x1200, where the board is
// narrower than it; at 2400x1600 it is 847 px over a board of 141 px cells, which leaves the first row's centers 121 px above it.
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
