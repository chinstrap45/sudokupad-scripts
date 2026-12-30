/* global Framework */
// SudokuPad gives a drag's release to the tool now chosen, so a key pressed during a pen drag leaves the pen tool's line open, its preview on the board (#2346).
import { before, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import * as extras from './pen-tool-extras-fixtures.mjs'
import { restartPuzzle } from '../page.mjs'
import { clickAt, currentTool, gridPoint, placeNote, redoDepth, redoOnce, undoDepth, undoOnce } from '../board.mjs'
import { openPenTool, penEntries, penValuesAt, selectPenOnPage } from '../pen.mjs'
import { settle } from '../settle.mjs'
import { useBrowser } from '../session.mjs'

const browser = useBrowser()
const SCRIPTS = [extras.SCRIPT_FILE, 'text-anywhere.user.js']
const LINE = [[1.5, 1.5], [1.5, 4.5]]
const DRAWN = ['1,1:11', '1,2:11', '1,3:11']
const LINE_ELSEWHERE = [[6.5, 1.5], [6.5, 3.5]]
const ELSEWHERE = { 1: ['6,1:11', '6,2:11'], 3: ['6,1:1j', '6,2:1j'] }
// The edge right of cell (3, 2), counted from 0.
const EDGE = [3.5, 3]

describe('Pen Tool Extras: a line whose drag a key cuts short', { concurrency: false }, () => {
  let p, errors

  const hints = () => p.locator(extras.HINTS).count()
  const holding = (key) => async () => {
    await p.keyboard.down(key)
    await p.mouse.up()
    await p.keyboard.up(key)
  }
  const toolKey = async () => { await p.keyboard.press('x'); await p.mouse.up() }
  // The page's own scripts never hear of the release.
  const unseen = async () => {
    await p.evaluate(() => { window.__dropRelease = true })
    await p.mouse.up()
    await p.evaluate(() => { window.__dropRelease = false })
  }
  /** @param {number[][]} path */
  const press = async (path) => {
    const [from, ...points] = path
    // SudokuPad reads a press soon after another on one spot as a double input; a click off the grid ends that.
    await p.mouse.click(5, 5)
    await p.mouse.move(...await gridPoint(p, from))
    await p.mouse.down()
    for (const point of points) await p.mouse.move(...await gridPoint(p, point), { steps: 8 })
  }
  const startLine = async (points = LINE) => {
    await press(points)
    assert.ok(await hints() > 0, 'the drag shows its preview')
  }
  const drawLine = async (points) => { await startLine(points); await p.mouse.up() }
  const board = async () => ({ entries: await penEntries(p), undo: await undoDepth(p), redo: await redoDepth(p) })
  const holds = async (entries, why) => assert.deepEqual(await settle(() => penEntries(p), entries), entries, why)
  const noPreview = async () => assert.equal(await settle(hints, 0), 0, 'no preview is left')
  const older = async () => {
    await clickAt(p, EDGE)
    await drawLine([[8.5, 5.5], [8.5, 7.5]])
    const entries = await penEntries(p)
    assert.equal(entries.length, 3, 'an edge mark and a line')
    return entries
  }
  // A tap on the edge mark steps it and does nothing else.
  const tapStepsTheMark = async () => {
    const others = async () => (await penEntries(p)).filter((entry) => !entry.startsWith('3,2:'))
    const was = { mark: await penValuesAt(p, 3, 2), others: await others() }
    await p.mouse.click(5, 5)
    await clickAt(p, EDGE)
    assert.equal(await settle(async () => (await penValuesAt(p, 3, 2)).join() !== was.mark.join(), true), true, 'the tap steps the mark')
    assert.deepEqual(await others(), was.others)
    await noPreview()
  }
  const dropLine = async (end = toolKey) => {
    const was = await board()
    await startLine()
    await end()
    await noPreview()
    assert.deepEqual(await board(), was, 'nothing is drawn, and Undo and Redo hold what they did')
    await openPenTool(p)
  }
  const nextLineIsAlone = async (page = 1) => {
    const entries = await penEntries(p)
    await press([LINE_ELSEWHERE[0]])
    await noPreview()
    await p.mouse.move(...await gridPoint(p, LINE_ELSEWHERE[1]), { steps: 8 })
    await p.mouse.up()
    await holds([...entries, ...ELSEWHERE[page]].sort())
    await noPreview()
    await undoOnce(p)
    await holds(entries, 'one Undo takes it back')
  }

  before(async () => {
    ;({ p, errors } = await extras.open(browser(), {
      scripts: SCRIPTS,
      seed: (page) => page.addInitScript(() => {
        for (const type of ['pointerup', 'mouseup']) window.addEventListener(type, (event) => { if (window.__dropRelease) event.stopImmediatePropagation() }, true)
      })
    }))
  })
  beforeEach(async () => {
    await restartPuzzle(p)
    await selectPenOnPage(p, 1, 1)
  })

  for (const key of ['Shift', 'Control', 'Alt']) {
    it(`${key} held at the release: the line is finished, in one undo step`, async () => {
      const old = await older()
      await startLine()
      await holding(key)()
      await holds([...DRAWN, ...old].sort())
      await noPreview()
      await undoOnce(p, 'Ctrl+Z')
      await holds(old, 'Undo takes the line and nothing older')
      await tapStepsTheMark()
    })
  }

  it('Ctrl down, the release, then Z: the line goes and nothing older', async () => {
    const old = await older()
    await startLine()
    await p.keyboard.down('Control')
    await p.mouse.up()
    await p.keyboard.press('z')
    await p.keyboard.up('Control')
    await holds(old)
    assert.ok(await redoDepth(p) > 0, 'Redo holds the line')
    await noPreview()
    await redoOnce(p)
    await holds([...DRAWN, ...old].sort())
    await tapStepsTheMark()
  })

  it('Ctrl held at the release of a drag that erases: the line is erased, in one undo step', async () => {
    const old = await older()
    await drawLine(LINE)
    await startLine()
    await holding('Control')()
    await holds(old)
    await noPreview()
    await undoOnce(p)
    await holds([...DRAWN, ...old].sort())
  })

  it('Ctrl held at the release with an arrow pen: the arrow line is drawn and its arrowheads leave the preview', async () => {
    await selectPenOnPage(p, 3, 1)
    await startLine()
    assert.equal(await hints(), 2, 'the line and its arrowheads')
    await holding('Control')()
    await holds(['1,1:1j', '1,2:1j', '1,3:1j'])
    await noPreview()
  })

  for (const [key, what] of [['Control+z', 'Ctrl+Z'], ['Meta+z', 'Cmd+Z']]) {
    it(`${what} during a drag: the line is cancelled, nothing else is undone and Redo is as it was`, async () => {
      const old = await older()
      await drawLine(LINE_ELSEWHERE)
      await undoOnce(p)
      await holds(old)
      const was = await board()
      await startLine()
      await p.keyboard.press(key)
      await noPreview()
      await p.mouse.move(...await gridPoint(p, [4.5, 4.5]), { steps: 8 })
      await p.mouse.up()
      // The release's own work is done in a timer.
      await p.evaluate(() => new Promise((resolve) => setTimeout(resolve, 0)))
      assert.equal(await hints(), 0, 'a move with the button still down starts no line')
      assert.deepEqual(await board(), was)
      await tapStepsTheMark()
    })
  }

  it('Ctrl+Z during a drag with an arrow pen: its arrowheads go at once', async () => {
    await selectPenOnPage(p, 3, 1)
    await startLine()
    await p.keyboard.press('Control+z')
    await noPreview()
    await p.mouse.up()
    assert.deepEqual(await penEntries(p), [])
  })

  it('a tool key pressed: the line is dropped, and the next one is drawn alone', async () => {
    const old = await older()
    await dropLine()
    await nextLineIsAlone()
    await tapStepsTheMark()
    await dropLine()
    await undoOnce(p, 'Ctrl+Z')
    await holds(old, 'Ctrl+Z is an ordinary Undo again')
  })

  it('a release the page never saw: the next press drops the line', async () => {
    await older()
    await startLine()
    await unseen()
    await nextLineIsAlone()
    await startLine()
    await unseen()
    await tapStepsTheMark()
  })

  it('a release the page never saw, then a right click: no preview follows the mouse, and the next drag draws its own line alone (#2359)', async () => {
    const old = await older()
    await startLine()
    await unseen()
    await clickAt(p, [4.5, 4.5], { button: 'right' })
    await p.mouse.move(...await gridPoint(p, [2.5, 6.5]), { steps: 8 })
    assert.equal(await hints(), 0, 'a move with no button down starts no line')
    await holds(old)
    await nextLineIsAlone()
  })

  it('a tool key pressed while the drag erases a line: the line stays', async () => {
    await drawLine(LINE)
    await startLine()
    assert.equal(await p.locator('.penhint.pencolor-erase').count(), 1, 'the drag erases')
    await toolKey()
    await noPreview()
    await openPenTool(p)
    await holds(DRAWN)
    await nextLineIsAlone()
  })

  it('a release the page never saw while the drag erases a line: the line stays', async () => {
    await drawLine(LINE)
    await startLine()
    await unseen()
    await nextLineIsAlone()
    await holds(DRAWN)
  })

  it('a tool key or a release the page never saw, with an arrow pen: its arrowheads go with the line', async () => {
    await selectPenOnPage(p, 3, 1)
    await dropLine()
    await startLine()
    await unseen()
    assert.equal(await hints(), 2, 'the line and its arrowheads wait for the next press')
    await nextLineIsAlone(3)
  })

  it('Shift tapped during a drag: the line is drawn', async () => {
    await startLine()
    await p.keyboard.press('Shift')
    await p.mouse.up()
    await holds(DRAWN)
    await noPreview()
  })

  it('a click begun with Shift held and ended without it draws no mark after a line finished with Shift held', async () => {
    await startLine()
    await holding('Shift')()
    await holds(DRAWN)
    await p.mouse.move(...await gridPoint(p, [4.5, 4.5]))
    await p.keyboard.down('Shift')
    await p.mouse.down()
    await p.keyboard.up('Shift')
    assert.equal(await settle(() => currentTool(p), 'pen'), 'pen')
    await p.mouse.up()
    await clickAt(p, [7.5, 7.5])
    await holds([...DRAWN, '7,7:51'], 'only the next click marks')
  })

  it('a drag taken back almost to where it began leaves no preview behind', async () => {
    await startLine()
    for (const c of [3.5, 2.5, 1.75]) await p.mouse.move(...await gridPoint(p, [1.5, c]), { steps: 8 })
    await p.mouse.up()
    assert.deepEqual(await penEntries(p), [])
    await noPreview()
  })

  it('a mark click, a right click erase and a Text Anywhere note work straight after a dropped line', async () => {
    await dropLine()
    await clickAt(p, [4.5, 4.5])
    await holds(['4,4:51'])
    await dropLine()
    await clickAt(p, [4.5, 4.5], { button: 'right' })
    await holds([])
    await dropLine()
    await placeNote(p, [4.5, 2.5], 'hi')
    assert.equal(await currentTool(p), 'textanywhere')
  })

  it('Ctrl+Z during a drag along one edge with the corner boxes unticked: its release makes no mark on that edge', async () => {
    await p.evaluate((key) => Framework.setData(key, { cornerX: false, cornerCircle: false }), extras.MARKS_DATA_KEY)
    await extras.reload(p, { scripts: SCRIPTS })
    await selectPenOnPage(p, 1, 1)
    await startLine([[5.1, 6], [5.9, 6]])
    await p.keyboard.press('Control+z')
    await p.mouse.up()
    // The release's own work is done in a timer.
    await p.evaluate(() => new Promise((resolve) => setTimeout(resolve, 0)))
    assert.deepEqual(await penEntries(p), [])
  })

  it('logs no errors', () => assert.deepEqual(errors, []))
})
