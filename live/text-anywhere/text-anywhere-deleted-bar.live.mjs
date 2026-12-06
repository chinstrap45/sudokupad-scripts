// #1500.
import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import * as textAnywhere from './text-anywhere-fixtures.mjs'
import { CLEAR_BUTTON, DIALOG, DIGIT_BUTTON, HIDE_BUTTON, SELECTED, TEXT_BOX } from './text-anywhere-fixtures.mjs'
import { settle, SETTLE_MS } from '../settle.mjs'
import { openWith, useBrowser } from '../session.mjs'
import { clickAt, finishNote, gridPoint, mouseDrag, restart, selectCell, typeText, undoDepth } from '../board.mjs'
import { loadInPlace } from '../puzzles.mjs'

const { DELETED_BAR_MS } = createRequire(import.meta.url)('../../text-anywhere.user.js')

const BAR = '.text-anywhere-deleted'
const SAID = '.text-anywhere-deleted-said'
const UNDO = `${BAR} button[data-role="undo"]`
const CLOSE = `${BAR} button[data-role="close"]`
// Three notes, in cells from the grid's top left.
const ONE = [1.5, 1.5]
const TWO = [3.5, 1.5]
const THREE = [5.5, 1.5]
// How long past the bar's own time it is still looked for, or waited out.
const PAST_MS = 1000

const browser = useBrowser()

describe('Text Anywhere\'s bar after a delete', { concurrency: false }, () => {
  let context, p, errors

  const texts = () => textAnywhere.texts(p)
  const saved = () => textAnywhere.saved(p)
  const barShown = () => p.locator(BAR).isVisible()
  const barText = () => p.locator(`${BAR} span`).textContent()
  const rightClick = async (at) => p.mouse.click(...await gridPoint(p, at), { button: 'right' })
  const undo = () => p.click(UNDO)
  // Leaves the pointer off the bar and every note.
  const park = () => p.mouse.move(2, 400)
  const fresh = async () => {
    await textAnywhere.forgetNotes(p)
    await textAnywhere.reloadOnTextAnywhere(p)
    await typeText(p, ONE, 'one')
    await typeText(p, TWO, 'two')
    await typeText(p, THREE, 'three')
    assert.deepEqual(await texts(), ['one', 'two', 'three'])
  }
  const select = async (...spots) => {
    for (const [i, at] of spots.entries()) {
      await p.keyboard.down('Shift')
      const point = await textAnywhere.noteAt(p, at)
      await p.mouse.click(...point)
      await p.keyboard.up('Shift')
      assert.equal(await p.locator(SELECTED).count(), i + 1)
    }
  }

  before(async () => {
    ;({ context, p, errors } = await textAnywhere.open(browser()))
    await textAnywhere.pickTextAnywhere(p)
  })
  after(async () => { await context.close() })

  it('a right click on a note shows "Note deleted." with Undo, announced, and leaves the focus where it was', async () => {
    await fresh()
    assert.equal(await barShown(), false, 'no bar before a delete')
    const focused = () => p.evaluate(() => document.activeElement.tagName)
    const was = await focused()
    await rightClick(TWO)
    assert.deepEqual(await texts(), ['one', 'three'])
    assert.equal(await barShown(), true)
    assert.equal(await barText(), 'Note deleted.')
    assert.equal(await p.locator(`${SAID}[role="status"]`).textContent(), 'Note deleted.')
    assert.equal(await p.locator(UNDO).textContent(), 'Undo')
    assert.equal(await focused(), was)
  })

  it('Undo puts the note back as it was, in its place in the order, and saves it', async () => {
    await fresh()
    const before = await saved()
    const looks = await textAnywhere.noteLooks(p)
    await rightClick(TWO)
    await undo()
    assert.deepEqual(await texts(), ['one', 'two', 'three'])
    assert.deepEqual(await saved(), before)
    assert.deepEqual(await textAnywhere.noteLooks(p), looks)
    assert.equal(await barShown(), false)
    await textAnywhere.reload(p)
    assert.deepEqual(await settle(texts, ['one', 'two', 'three']), ['one', 'two', 'three'])
  })

  it('an erasing drag across two notes is one bar and one Undo', async () => {
    await fresh()
    const before = await saved()
    await mouseDrag(p, [ONE, TWO], { button: 'right' })
    assert.deepEqual(await texts(), ['three'])
    assert.equal(await barText(), '2 notes deleted.')
    await undo()
    assert.deepEqual(await saved(), before)
  })

  for (const key of ['Delete', 'Backspace']) {
    it(`${key} on selected notes shows the bar, and Undo brings them back in order`, async () => {
      await fresh()
      const before = await saved()
      await select(ONE, THREE)
      await p.keyboard.press(key)
      assert.deepEqual(await texts(), ['two'])
      assert.equal(await barText(), '2 notes deleted.')
      await undo()
      assert.deepEqual(await texts(), ['one', 'two', 'three'])
      assert.deepEqual(await saved(), before)
    })
  }

  it('the trash button on a selected note shows the bar', async () => {
    await fresh()
    await select(ONE)
    await p.click(CLEAR_BUTTON)
    assert.equal(await barText(), 'Note deleted.')
  })

  it('a delete and its bar\'s Undo are each an undo mark, and SudokuPad\'s Undo, Redo, Ctrl+Z and Ctrl+Y in a row leave the held note alone', async () => {
    await fresh()
    const depth = await undoDepth(p)
    await rightClick(TWO)
    await p.click('#control-undo')
    await p.click('#control-redo')
    await p.keyboard.press('Control+z')
    await p.keyboard.press('Control+y')
    assert.deepEqual(await settle(texts, ['one', 'three']), ['one', 'three'])
    assert.equal(await barShown(), true)
    await undo()
    assert.deepEqual(await texts(), ['one', 'two', 'three'])
    assert.equal(await undoDepth(p) > depth, true, 'the delete and its restore are marks on the stack')
  })

  it('a new delete replaces the last one', async () => {
    await fresh()
    await rightClick(ONE)
    await rightClick(TWO)
    assert.equal(await barText(), 'Note deleted.')
    await undo()
    assert.deepEqual(await texts(), ['two', 'three'])
  })

  it('a note typed since the delete stays on top of the one Undo brings back', async () => {
    await fresh()
    await rightClick(THREE)
    await typeText(p, [7.5, 1.5], 'four')
    await undo()
    assert.deepEqual(await texts(), ['one', 'two', 'three', 'four'])
  })

  it('an empty note that vanishes when it is finished shows no bar', async () => {
    await fresh()
    await clickAt(p, [7.5, 7.5])
    await p.locator(TEXT_BOX).waitFor({ state: 'attached' })
    await p.keyboard.press('Escape')
    await p.locator(TEXT_BOX).waitFor({ state: 'detached' })
    assert.equal(await barShown(), false)
  })

  it('Undo with the notes hidden shows them again', async () => {
    await fresh()
    await rightClick(TWO)
    await p.click(HIDE_BUTTON)
    await undo()
    assert.equal(await p.locator(HIDE_BUTTON).getAttribute('aria-pressed'), 'false')
    assert.deepEqual(await texts(), ['one', 'two', 'three'])
  })

  it('Delete in the middle of a resize holds the note as it was at the press', async () => {
    await fresh()
    const before = await saved()
    await select(ONE)
    const handle = await p.locator(textAnywhere.HANDLES).last().boundingBox()
    await p.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2)
    await p.mouse.down()
    await p.mouse.move(handle.x + 150, handle.y + 90, { steps: 5 })
    await textAnywhere.frames(p)
    await p.keyboard.press('Delete')
    await p.mouse.up()
    await undo()
    assert.deepEqual(await saved(), before)
  })

  it('the close button takes the bar away, and the note stays deleted', async () => {
    await fresh()
    await rightClick(TWO)
    await p.click(CLOSE)
    assert.equal(await barShown(), false)
    assert.deepEqual(await texts(), ['one', 'three'])
  })

  it('Clear all drops the held delete', async () => {
    await fresh()
    await rightClick(TWO)
    await p.click(CLEAR_BUTTON)
    await p.locator(`${DIALOG} button`).filter({ hasText: 'Delete all' }).click()
    await p.locator(DIALOG).waitFor({ state: 'detached' })
    assert.equal(await barShown(), false)
  })

  it('Restart drops the held delete', async () => {
    await fresh()
    await rightClick(TWO)
    await restart(p)
    assert.equal(await settle(barShown, false), false)
  })

  it('loading another puzzle drops the held delete', async () => {
    await fresh()
    await rightClick(TWO)
    await loadInPlace(p, 'puzzle-deleted-1500')
    assert.equal(await settle(barShown, false), false)
  })

  it('the bar goes after a few seconds, and stays while the pointer is on it', async () => {
    await fresh()
    await rightClick(TWO)
    await p.hover(`${BAR} span`)
    // Waited out: the bar must still be there past its own time.
    await p.waitForTimeout(DELETED_BAR_MS + PAST_MS)
    assert.equal(await barShown(), true, 'it stays under the pointer')
    await park()
    // A "still there N ms after the pointer left" check: its time started over.
    await p.waitForTimeout(DELETED_BAR_MS / 2)
    assert.equal(await barShown(), true, 'it has time left half way through')
    await p.locator(BAR).waitFor({ state: 'hidden', timeout: DELETED_BAR_MS + SETTLE_MS })
    assert.deepEqual(await texts(), ['one', 'three'])
  })

  it('the bar stays while the keyboard focus is on it, and Enter on Undo brings the note back', async () => {
    await fresh()
    await rightClick(TWO)
    await park()
    await p.locator(UNDO).focus()
    // The pointer coming and going leaves the focused bar where it is.
    await p.hover(`${BAR} span`)
    await park()
    // A "nothing happened past the bar's own time" check.
    await p.waitForTimeout(DELETED_BAR_MS + PAST_MS)
    assert.equal(await barShown(), true)
    await p.keyboard.press('Tab')
    assert.equal(await p.evaluate(() => document.activeElement.getAttribute('data-role')), 'close')
    await p.keyboard.press('Shift+Tab')
    await p.keyboard.press('Enter')
    assert.deepEqual(await texts(), ['one', 'two', 'three'])
    assert.equal(await textAnywhere.tool(p), 'textanywhere')
    assert.equal(await p.locator(TEXT_BOX).count(), 0)
  })

  it('Enter on Undo keeps the notes that were selected', async () => {
    await fresh()
    await select(ONE)
    await rightClick(THREE)
    assert.equal(await p.locator(SELECTED).count(), 1)
    await p.locator(UNDO).focus()
    await p.keyboard.press('Enter')
    assert.deepEqual(await texts(), ['one', 'two', 'three'])
    await textAnywhere.frames(p)
    assert.equal(await p.locator(SELECTED).count(), 1)
  })

  it('Space on the focused close button closes the bar and enters nothing', async () => {
    await fresh()
    await rightClick(TWO)
    await p.locator(CLOSE).focus()
    await p.keyboard.press('Space')
    assert.equal(await barShown(), false)
    assert.equal(await textAnywhere.tool(p), 'textanywhere')
  })

  it('a press on the bar reaches no note and no cell', async () => {
    await fresh()
    await rightClick(TWO)
    const { x, y, width, height } = await p.locator(`${BAR} span`).boundingBox()
    const middle = [x + width / 2, y + height / 2]
    // A note fixed beside the board where the bar's message is, so the next bar lies over it.
    await p.click(CLOSE)
    await p.mouse.click(...middle)
    await p.locator(TEXT_BOX).waitFor({ state: 'attached' })
    await p.keyboard.type('under')
    await finishNote(p)
    await rightClick(ONE)
    await selectCell(p, 8, 8)
    const cells = () => p.evaluate(() => Framework.app.puzzle.selectedCells.map((c) => `${c.row},${c.col}`))
    const was = await cells()
    assert.equal(was.length, 1)
    const notes = await saved()
    assert.deepEqual(await texts(), ['three', 'under'])
    await p.mouse.click(...middle)
    await p.mouse.click(...middle, { button: 'right' })
    await p.mouse.dblclick(...middle)
    await textAnywhere.frames(p)
    assert.deepEqual(await cells(), was)
    assert.equal(await p.locator(TEXT_BOX).count(), 0, 'no note opened')
    assert.equal(await p.locator(SELECTED).count(), 0, 'no note selected')
    assert.deepEqual(await saved(), notes, 'no note erased')
    assert.equal(await barShown(), true)
  })

  it('a press on the bar over a note closes a box opened from another mode and goes back to that mode', async () => {
    await fresh()
    await rightClick(TWO)
    const { x, y, width, height } = await p.locator(`${BAR} span`).boundingBox()
    const middle = [x + width / 2, y + height / 2]
    await p.click(CLOSE)
    await p.mouse.click(...middle)
    await p.locator(TEXT_BOX).waitFor({ state: 'attached' })
    await p.keyboard.type('under')
    await finishNote(p)
    await rightClick(THREE)
    await p.click(DIGIT_BUTTON)
    await p.mouse.dblclick(...await textAnywhere.noteAt(p, ONE))
    await p.locator(TEXT_BOX).waitFor({ state: 'attached' })
    await p.mouse.click(...middle)
    await p.locator(TEXT_BOX).waitFor({ state: 'detached' })
    assert.equal(await settle(() => textAnywhere.tool(p), 'normal'), 'normal')
    // From the other mode a double click on the bar opens no note under it.
    await p.mouse.dblclick(...middle)
    await textAnywhere.frames(p)
    assert.equal(await p.locator(TEXT_BOX).count(), 0)
    assert.equal(await textAnywhere.tool(p), 'normal')
  })

  for (const viewport of [{ width: 1280, height: 720 }, { width: 800, height: 600 }, { width: 1920, height: 1080 }, { width: 700, height: 900 }, { width: 1000, height: 1100 }, { width: 500, height: 800 }]) {
    it(`at ${viewport.width}x${viewport.height} the bar is in the window and covers neither the board nor the controls`, async () => {
      await p.setViewportSize({ width: 1280, height: 720 })
      await fresh()
      await rightClick(TWO)
      await p.setViewportSize(viewport)
      const read = () => p.evaluate((selector) => {
        const bar = document.querySelector(selector).getBoundingClientRect()
        const covers = (of) => { const b = document.querySelector(of).getBoundingClientRect(); return bar.left < b.right && bar.right > b.left && bar.top < b.bottom && bar.bottom > b.top }
        // A board that reaches higher than the bar is tall raises it past the window's top by the difference, a few pixels.
        const inside = bar.left >= 0 && bar.top >= -4 && bar.right <= window.innerWidth && bar.bottom <= window.innerHeight
        return { inside, board: covers('#svgrenderer'), controls: covers('#controls'), menu: covers('.topbar button'), timer: covers('.topbar .timer, .topbar .game-clock') }
      }, BAR)
      const clear = { inside: true, board: false, controls: false, menu: false, timer: false }
      assert.deepEqual(await settle(read, clear), clear)
    })
  }

  it('opens no page error', () => {
    assert.deepEqual(errors, [])
  })
})

describe('Text Anywhere\'s bar after a delete, with Dark Page on', { concurrency: false }, () => {
  let context, p, errors

  before(async () => {
    ;({ context, p, errors } = await openWith(browser(), [textAnywhere.SCRIPT_FILE, 'dark-page.user.js']))
    await textAnywhere.pickTextAnywhere(p)
  })
  after(async () => { await context.close() })

  it('keeps its own colors, so its message and buttons read', async () => {
    await typeText(p, ONE, 'one')
    await p.mouse.click(...await gridPoint(p, ONE), { button: 'right' })
    const looks = await p.evaluate((selector) => [selector, `${selector} span`, `${selector} button[data-role="undo"]`, `${selector} button[data-role="close"]`].map((s) => {
      const style = window.getComputedStyle(document.querySelector(s))
      return [style.color, style.backgroundColor, style.filter]
    }), BAR)
    const [white, purple, clear] = ['rgb(255, 255, 255)', 'rgb(106, 27, 154)', 'rgba(0, 0, 0, 0)']
    assert.deepEqual(looks, [[white, purple, 'none'], [white, clear, 'none'], [purple, white, 'none'], [white, clear, 'none']])
    assert.deepEqual(errors, [])
  })
})
