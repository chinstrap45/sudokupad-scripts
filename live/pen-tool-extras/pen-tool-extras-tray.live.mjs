// The tray is drawn as one solid control, so a press on it is the panel's (#2246). SudokuPad listens for the press on `window` and goes by coordinates.
/* global Framework, ToolPen */
import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import * as extras from './pen-tool-extras-fixtures.mjs'
import { redoDepth, undoDepth } from '../board.mjs'
import { drag, openPenTool, PAGE_BUTTON, padValues, penEntries } from '../pen.mjs'
import { EXTRAS_EDITOR } from '../scripts.mjs'
import { useBrowser } from '../session.mjs'
import { settle } from '../settle.mjs'
import { assertPressesDoNothing, openBigPuzzle, trayPoints, zoomUnderTray } from '../tray.mjs'

const TRAY = '.pen-tool-extras-tray'
const LINE_MODE_BUTTON = '.pen-tool-extras-mode'
const SETTINGS_BUTTON = '.pen-tool-extras-settings'
const THICKNESS = '#pen-tool-extras-thickness'
// Between the tray's top edge and its buttons.
const TOP_STRIP_PX = 3

const browser = useBrowser()

async function openOnBigPuzzle (scripts, viewport) {
  const opened = await extras.open(browser(), { scripts, contextOptions: { viewport }, mode: 'document-idle' })
  const { p } = opened
  await openBigPuzzle(p)
  await p.evaluate(() => Framework.setSetting('toolpen', true))
  await openPenTool(p)
  await p.locator(TRAY).waitFor({ state: 'visible' })
  return opened
}

const SETUPS = {
  'not zoomed': { viewport: { width: 1280, height: 720 }, scripts: [extras.SCRIPT_FILE], zoomed: false },
  'zoomed in': { viewport: { width: 1200, height: 900 }, scripts: [extras.SCRIPT_FILE], zoomed: true },
  'zoomed in, with Large Puzzle Tools and UI Tweaks': { viewport: { width: 1200, height: 900 }, scripts: [extras.SCRIPT_FILE, 'large-puzzle-tools.user.js', 'ui-tweaks.user.js'], zoomed: true }
}

for (const [name, { viewport, scripts, zoomed }] of Object.entries(SETUPS)) {
  describe(`Pen Tool Extras' tray, the board ${name}`, { concurrency: false }, () => {
    let context, p

    before(async () => {
      ;({ context, p } = await (zoomed ? openOnBigPuzzle(scripts, viewport) : extras.open(browser(), { scripts, contextOptions: { viewport } })))
      for (const row of [1.5, 2.5]) await drag(p, [[row, 0.5], [row, 2.5]])
      await p.click('#control-undo')
      assert.equal(await settle(async () => await redoDepth(p) > 0, true), true, 'one line is drawn and one undone')
      if (zoomed) await zoomUnderTray(p, TRAY)
    })
    after(async () => { await context.close() })

    const board = async () => ({ marks: await penEntries(p), undo: await undoDepth(p), redo: await redoDepth(p) })

    it('a press on it draws nothing and keeps Redo', async () => {
      await assertPressesDoNothing(p, (await trayPoints(p, TRAY)).rest, board)
    })

    it('a press on its rounded corner draws nothing and keeps Redo', async () => {
      await assertPressesDoNothing(p, (await trayPoints(p, TRAY)).corner, board)
    })

    it('its buttons and its slider work', async () => {
      const lineMode = () => p.evaluate(() => ToolPen.tool.lineMode)
      const was = { mode: await lineMode(), page: await padValues(p), board: await board() }
      await p.click(LINE_MODE_BUTTON)
      assert.equal(await settle(async () => await lineMode() !== was.mode, true), true, 'the line mode changed')
      await p.click(PAGE_BUTTON)
      assert.equal(await settle(async () => await padValues(p) !== was.page, true), true, 'the pen page turned')
      const { x, y, width, height } = await p.locator(THICKNESS).boundingBox()
      const thickness = () => p.locator(THICKNESS).inputValue()
      await p.mouse.move(x + width * 0.1, y + height / 2)
      await p.mouse.down()
      const low = Number(await thickness())
      await p.mouse.move(x + width * 0.9, y + height / 2, { steps: 12 })
      await p.mouse.up()
      assert.equal(await settle(async () => Number(await thickness()) > low, true), true, 'the thickness followed the pointer')
      await p.click(SETTINGS_BUTTON)
      await p.locator(EXTRAS_EDITOR).waitFor({ state: 'visible' })
      assert.deepEqual(await board(), was.board)
    })
  })
}

describe('a pen line that starts on the board and crosses Pen Tool Extras\' tray', { concurrency: false }, () => {
  let context, p

  before(async () => {
    ;({ context, p } = await openOnBigPuzzle([extras.SCRIPT_FILE], { width: 1200, height: 900 }))
    await zoomUnderTray(p, TRAY)
  })
  after(async () => { await context.close() })

  it('is drawn on every cell it passes under the tray', async () => {
    const tray = await p.locator(TRAY).boundingBox()
    const y = Math.round(tray.y) + TOP_STRIP_PX
    const [start, end] = [Math.round(tray.x) - 100, Math.round(tray.x + tray.width / 2)]
    assert.equal(await p.evaluate(([x, yy, selector]) => document.elementFromPoint(x, yy).matches(selector), [end, y, TRAY]), true, 'the drag ends on the tray')
    // The cells whose middle column the drag passes, from the one under its start to the one under its end.
    const passed = await p.evaluate(([from, to, yy]) => Framework.app.puzzle.cells.filter((c) => {
      const box = c.elem.getBoundingClientRect()
      return yy >= box.top && yy < box.bottom && box.right > from && box.left <= to
    }).map((c) => `${c.row},${c.col}`), [start, end, y])
    assert.equal(passed.length > 2, true, `the drag passes more than two cells: ${passed.join(' ')}`)
    await p.mouse.move(start, y)
    await p.mouse.down()
    await p.mouse.move(end, y, { steps: 20 })
    await p.mouse.up()
    // A stroke to the right is held by the cell it starts in, so the last cell holds none.
    const expected = passed.slice(0, -1).join(' ')
    const drawnOn = async () => [...new Set((await penEntries(p)).map((entry) => entry.split(':')[0]))].join(' ')
    assert.equal(await settle(drawnOn, expected), expected)
  })
})
