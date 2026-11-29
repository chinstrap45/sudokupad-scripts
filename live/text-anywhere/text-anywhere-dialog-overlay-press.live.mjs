import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import * as textAnywhere from './text-anywhere-fixtures.mjs'
import { DIALOG, RESTARTED_PREFIX } from './text-anywhere-fixtures.mjs'
import { cellOutsideDialog, OFF_DIALOG } from '../dialog-point.mjs'
import { restart, typeText } from '../board.mjs'
import { draw, openPenTool, penEntries } from '../pen.mjs'
import { openWith, useBrowser } from '../session.mjs'
import { clickUntil, settle, SETTLE_MS } from '../settle.mjs'

// #1272: Text Anywhere opens its save-failure report straight through Framework.showDialog, not through the shared settings dialog,
// so a press on its dim background must still leave no pen mark (#1248, #66) while the pen tool is on and Pen Tool Extras is installed.
const EXTRAS = 'pen-tool-extras.user.js'
const browser = useBrowser()

describe("a press on the dim background of Text Anywhere's save-failure report", { concurrency: false }, () => {
  let context, p, errors
  before(async () => {
    ({ context, p, errors } = await openWith(browser(), [EXTRAS, textAnywhere.SCRIPT_FILE]))
    await p.locator(textAnywhere.TOOL_BUTTON).waitFor({ state: 'visible' })
    await p.evaluate(() => Framework.setSetting('toolpen', true))
    await p.locator('#control-pen').waitFor({ state: 'visible' })
  })
  after(async () => { await context?.close() })

  // The report is the only one of the two that shows with the pen tool on: Clear's button is in a panel that goes when the tool changes, and SudokuPad ignores a tool pick while a dialog is up.
  // Restart keeps the notes for an Undo; kept notes that cannot be read make that Undo show the report.
  const reportWithPenOn = async () => {
    await textAnywhere.pickTextAnywhere(p)
    await typeText(p, [2.5, 2.5], '15')
    await restart(p)
    await p.evaluate(([k]) => Framework.setData(k, 'not a list {'), [RESTARTED_PREFIX + await textAnywhere.puzzleKey(p)])
    assert.equal(await openPenTool(p), true, 'the pen tool opened')
    assert.deepEqual(await penEntries(p), [])
    await clickUntil(() => p.click('#control-undo'), () => p.locator(DIALOG).isVisible(), true, SETTLE_MS)
    await p.waitForFunction(() => !window.dialogJustShown)
  }

  const pressOverlayLeavesNoMark = async () => {
    const rest = await cellOutsideDialog(p, [[8, 6], [0, 0], [0, 8], [8, 8], [8, 0]])
    await p.mouse.move(...rest)
    await p.mouse.click(...OFF_DIALOG)
    await p.locator(DIALOG).waitFor({ state: 'detached' })
    assert.equal(await settle(async () => (await penEntries(p)).length > 0, true, 400), false, 'the release left a pen mark')
    assert.deepEqual(await penEntries(p), [])
  }

  it('the save-failure report closes and leaves no pen mark', async () => {
    await reportWithPenOn()
    assert.match(await p.locator(DIALOG).textContent(), /cannot read the notes Restart cleared/)
    await pressOverlayLeavesNoMark()
  })

  it('the next pen drag draws normally', async () => {
    await draw(p, 4)
    assert.notDeepEqual(await penEntries(p), [])
  })

  it('no uncaught page errors', () => {
    assert.deepEqual(errors, [])
  })
})
