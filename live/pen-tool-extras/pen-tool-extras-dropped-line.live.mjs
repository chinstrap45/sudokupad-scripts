/* global Framework */
// SudokuPad gives a drag's release to the tool now chosen, so a tool change during a pen drag leaves the pen tool's line open, its preview on the board (#2346).
import { before, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import * as extras from './pen-tool-extras-fixtures.mjs'
import { restartPuzzle } from '../page.mjs'
import { clickAt, gridPoint, placeNote, undoDepth } from '../board.mjs'
import { drag, openPenTool, penEntries, selectPenOnPage } from '../pen.mjs'
import { settle } from '../settle.mjs'
import { useBrowser } from '../session.mjs'

const browser = useBrowser()
const HINTS = '.penhint, #pen-tool-extras-hint *'
const LINE = [[1.5, 1.5], [1.5, 4.5]]
const LINE_ELSEWHERE = [[6.5, 1.5], [6.5, 3.5]]
const ELSEWHERE = { 1: ['6,1:11', '6,2:11'], 3: ['6,1:1j', '6,2:1j'] }

describe('Pen Tool Extras: a line whose drag ends in another tool', { concurrency: false }, () => {
  let p, errors

  const hints = () => p.locator(HINTS).count()
  const tool = () => p.evaluate(() => Framework.app.tool)
  const holding = (key) => async () => {
    await p.keyboard.down(key)
    await p.mouse.up()
    await p.keyboard.up(key)
  }
  const ENDS = {
    'a tool key pressed': async () => { await p.keyboard.press('x'); await p.mouse.up() },
    'Shift held at the release': holding('Shift'),
    'Ctrl held at the release': holding('Control'),
    'Alt held at the release': holding('Alt')
  }
  // The page's own scripts never hear of the release.
  const unseen = async () => {
    await p.evaluate(() => { window.__dropRelease = true })
    await p.mouse.up()
    await p.evaluate(() => { window.__dropRelease = false })
  }
  const startLine = async () => {
    // SudokuPad reads a press soon after another on one spot as a double input; a click off the grid ends that.
    await p.mouse.click(5, 5)
    await p.mouse.move(...await gridPoint(p, LINE[0]))
    await p.mouse.down()
    await p.mouse.move(...await gridPoint(p, LINE[1]), { steps: 8 })
    assert.ok(await hints() > 0, 'the drag shows its preview')
  }
  const board = async () => ({ entries: await penEntries(p), depth: await undoDepth(p) })
  const dropLine = async (end) => {
    const was = await board()
    await startLine()
    await end()
    assert.equal(await settle(hints, 0), 0, 'no preview is left')
    assert.deepEqual(await board(), was, 'nothing is drawn and there is no undo step')
    await openPenTool(p)
  }
  const nextLineIsAlone = async (page = 1) => {
    const { entries } = await board()
    await p.mouse.move(...await gridPoint(p, LINE_ELSEWHERE[0]))
    await p.mouse.down()
    assert.equal(await settle(hints, 0), 0, 'the press shows no preview of the line before it')
    await p.mouse.move(...await gridPoint(p, LINE_ELSEWHERE[1]), { steps: 8 })
    await p.mouse.up()
    assert.deepEqual(await settle(() => penEntries(p), [...entries, ...ELSEWHERE[page]].sort()), [...entries, ...ELSEWHERE[page]].sort())
    assert.equal(await settle(hints, 0), 0)
    await p.click('#control-undo')
    assert.deepEqual(await settle(() => penEntries(p), entries), entries, 'one Undo takes it back')
  }

  before(async () => {
    ;({ p, errors } = await extras.open(browser(), {
      scripts: [extras.SCRIPT_FILE, 'text-anywhere.user.js'],
      seed: (page) => page.addInitScript(() => {
        for (const type of ['pointerup', 'mouseup']) window.addEventListener(type, (event) => { if (window.__dropRelease) event.stopImmediatePropagation() }, true)
      })
    }))
  })
  beforeEach(async () => {
    await restartPuzzle(p)
    await selectPenOnPage(p, 1, 1)
  })

  for (const [what, end] of Object.entries(ENDS)) {
    it(`${what}: the line is dropped, and the next one is drawn alone`, async () => {
      await dropLine(end)
      await nextLineIsAlone()
    })
  }

  it('a release the page never saw: the next press drops the line', async () => {
    await startLine()
    await unseen()
    await nextLineIsAlone()
  })

  for (const [what, end] of Object.entries({ 'a tool key pressed': ENDS['a tool key pressed'], 'a release the page never saw': unseen })) {
    it(`${what} while the drag erases a line: the line stays`, async () => {
      await drag(p, LINE)
      await startLine()
      assert.equal(await p.locator('.penhint.pencolor-erase').count(), 1, 'the drag erases')
      const { entries } = await board()
      await end()
      await openPenTool(p)
      await nextLineIsAlone()
      assert.deepEqual(await penEntries(p), entries)
    })

    it(`${what} with an arrow pen: its arrowheads go with the line`, async () => {
      await selectPenOnPage(p, 3, 1)
      await startLine()
      assert.equal(await hints(), 2, 'the line and its arrowheads')
      await end()
      await openPenTool(p)
      await nextLineIsAlone(3)
    })
  }

  it('a click begun with Shift held and ended without it draws no mark after a dropped line', async () => {
    await dropLine(ENDS['Shift held at the release'])
    await p.mouse.move(...await gridPoint(p, [4.5, 4.5]))
    await p.keyboard.down('Shift')
    await p.mouse.down()
    await p.keyboard.up('Shift')
    assert.equal(await settle(tool, 'pen'), 'pen')
    await p.mouse.up()
    await clickAt(p, [7.5, 7.5])
    assert.deepEqual(await settle(() => penEntries(p), ['7,7:51']), ['7,7:51'], 'only the next click marks')
  })

  it('Shift tapped during a drag: the line is drawn', async () => {
    await startLine()
    await p.keyboard.press('Shift')
    await p.mouse.up()
    const drawn = ['1,1:11', '1,2:11', '1,3:11']
    assert.deepEqual(await settle(() => penEntries(p), drawn), drawn)
    assert.equal(await settle(hints, 0), 0)
  })

  it('Ctrl+Z during a drag: the line before it is undone, and the drag draws its own', async () => {
    await drag(p, LINE_ELSEWHERE)
    await startLine()
    await p.keyboard.press('Control+z')
    assert.deepEqual(await settle(() => penEntries(p), []), [])
    await p.mouse.up()
    const drawn = ['1,1:11', '1,2:11', '1,3:11']
    assert.deepEqual(await settle(() => penEntries(p), drawn), drawn)
    assert.equal(await settle(hints, 0), 0)
  })

  it('a drag taken back almost to where it began leaves no preview behind', async () => {
    await startLine()
    for (const c of [3.5, 2.5, 1.75]) await p.mouse.move(...await gridPoint(p, [1.5, c]), { steps: 8 })
    await p.mouse.up()
    assert.deepEqual(await penEntries(p), [])
    assert.equal(await settle(hints, 0), 0)
  })

  it('a mark click, a right click erase and a Text Anywhere note work straight after a dropped line', async () => {
    const drop = () => dropLine(ENDS['a tool key pressed'])
    await drop()
    await clickAt(p, [4.5, 4.5])
    assert.deepEqual(await settle(() => penEntries(p), ['4,4:51']), ['4,4:51'])
    await drop()
    await clickAt(p, [4.5, 4.5], { button: 'right' })
    assert.deepEqual(await settle(() => penEntries(p), []), [])
    await drop()
    await placeNote(p, [4.5, 2.5], 'hi')
    assert.equal(await tool(), 'textanywhere')
  })

  it('logs no errors', () => assert.deepEqual(errors, []))
})
