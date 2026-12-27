// The tray is drawn as one solid control, so a press on it is the panel's (#2246). A press the tool leaves to SudokuPad selects the cell under the panel.
import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import * as textAnywhere from './text-anywhere-fixtures.mjs'
import { clickCell, redoDepth, undoDepth } from '../board.mjs'
import { openWith, useBrowser } from '../session.mjs'
import { settle } from '../settle.mjs'
import { assertPressesDoNothing, openBigPuzzle, trayPoints, zoomUnderTray } from '../tray.mjs'

const { BACKGROUND_BUTTON, DIALOG, HIDE_BUTTON, SETTINGS_BUTTON, SIZE_SLIDER, TOOL_BUTTON, TRAY } = textAnywhere

const browser = useBrowser()

const SETUPS = {
  'not zoomed': { viewport: { width: 1280, height: 720 }, scripts: [textAnywhere.SCRIPT_FILE], zoomed: false },
  'zoomed in': { viewport: { width: 1200, height: 900 }, scripts: [textAnywhere.SCRIPT_FILE], zoomed: true },
  'zoomed in, with Large Puzzle Tools and UI Tweaks': { viewport: { width: 1200, height: 900 }, scripts: [textAnywhere.SCRIPT_FILE, 'large-puzzle-tools.user.js', 'ui-tweaks.user.js'], zoomed: true }
}

for (const [name, { viewport, scripts, zoomed }] of Object.entries(SETUPS)) {
  describe(`Text Anywhere's tray, the board ${name}`, { concurrency: false }, () => {
    let context, p

    before(async () => {
      ;({ context, p } = await openWith(browser(), scripts, { contextOptions: { viewport }, mode: 'document-idle' }))
      if (zoomed) await openBigPuzzle(p)
      await p.locator(TOOL_BUTTON).waitFor({ state: 'visible' })
      await clickCell(p, 0, 0)
      await p.keyboard.press('5')
      await p.click('#control-undo')
      assert.equal(await settle(async () => await redoDepth(p) > 0, true), true, 'a digit is typed and undone')
      await textAnywhere.pickTextAnywhere(p)
      if (zoomed) await zoomUnderTray(p, TRAY)
    })
    after(async () => { await context.close() })

    const board = async () => ({ selected: await textAnywhere.cellCursor(p), boxes: await p.locator(textAnywhere.TEXT_BOX).count(), notes: await p.locator(textAnywhere.TEXTS).count(), undo: await undoDepth(p), redo: await redoDepth(p) })

    it('a press on it selects nothing, places no note and keeps Redo', async () => {
      await assertPressesDoNothing(p, (await trayPoints(p, TRAY)).rest, board)
    })

    it('a press on its rounded corner selects nothing, places no note and keeps Redo', async () => {
      await assertPressesDoNothing(p, (await trayPoints(p, TRAY)).corner, board)
    })

    it('its buttons and its slider work', async () => {
      const was = await board()
      const pressed = (selector) => p.locator(selector).getAttribute('aria-pressed')
      for (const button of [BACKGROUND_BUTTON, HIDE_BUTTON]) {
        const before = await pressed(button)
        await p.click(button)
        assert.equal(await settle(async () => await pressed(button) !== before, true), true, `${button} was pressed`)
      }
      const { x, y, width, height } = await p.locator(SIZE_SLIDER).boundingBox()
      await p.mouse.move(x + width * 0.1, y + height / 2)
      await p.mouse.down()
      const low = await textAnywhere.valueOf(p, SIZE_SLIDER)
      await p.mouse.move(x + width * 0.9, y + height / 2, { steps: 12 })
      await p.mouse.up()
      assert.equal(await settle(async () => await textAnywhere.valueOf(p, SIZE_SLIDER) > low, true), true, 'the size followed the pointer')
      await p.click(SETTINGS_BUTTON)
      await p.locator(DIALOG).waitFor({ state: 'visible' })
      assert.deepEqual(await board(), was)
    })
  })
}
