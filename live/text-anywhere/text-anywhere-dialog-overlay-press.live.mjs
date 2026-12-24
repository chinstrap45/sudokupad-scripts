import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import * as textAnywhere from './text-anywhere-fixtures.mjs'
import { DIALOG, NOTES_PREFIX } from './text-anywhere-fixtures.mjs'
import { pressOverlayLeavesNoMark } from '../dialog-point.mjs'
import { draw, openPenTool, penEntries } from '../pen.mjs'
import { openWith, useBrowser } from '../session.mjs'
import { clickUntil, SETTLE_MS } from '../settle.mjs'

// The failure report (`report`) opens straight through Framework.showDialog, not the shared settings dialog, so a press on its dim background
// must still leave no pen mark with the pen tool on and Pen Tool Extras installed.
const EXTRAS = 'pen-tool-extras.user.js'
const browser = useBrowser()

describe("a press on the dim background of Text Anywhere's failure report", { concurrency: false }, () => {
  let context, p, errors
  before(async () => {
    ({ context, p, errors } = await openWith(browser(), [EXTRAS, textAnywhere.SCRIPT_FILE]))
    await p.locator(textAnywhere.TOOL_BUTTON).waitFor({ state: 'visible' })
    await p.evaluate(() => Framework.setSetting('toolpen', true))
    await p.locator('#control-pen').waitFor({ state: 'visible' })
  })
  after(async () => { await context?.close() })

  // Of the two direct dialogs only the report shows with the pen tool on: Clear's button is in a panel that goes when the tool changes, and SudokuPad
  // ignores a tool pick while a dialog is up. The page's own `loaded` event is triggered again with the pen tool on, so the report opens over it.
  it('the failure report closes and leaves no pen mark', async () => {
    await textAnywhere.pickTextAnywhere(p)
    await p.evaluate(([k]) => Framework.setData(k, 'not a list {'), [NOTES_PREFIX + await textAnywhere.puzzleKey(p)])
    assert.equal(await openPenTool(p), true, 'the pen tool opened')
    assert.deepEqual(await penEntries(p), [])
    await clickUntil(() => p.evaluate(() => Framework.app.puzzle.trigger('loaded')), () => p.locator(DIALOG).isVisible(), true, SETTLE_MS)
    await p.waitForFunction(() => !window.dialogJustShown)
    assert.match(await p.locator(DIALOG).textContent(), /saved notes cannot be read/)
    await pressOverlayLeavesNoMark(p, DIALOG)
  })

  it('the next pen drag draws normally', async () => {
    await draw(p, 4)
    assert.notDeepEqual(await penEntries(p), [])
  })

  it('no uncaught page errors', () => {
    assert.deepEqual(errors, [])
  })
})
