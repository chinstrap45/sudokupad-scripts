// A press that only closes Auto Color Cells's profile menu, or ends color edit mode, reaches nothing of Pen Tool Extras' (#1249).
import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { setTimeout as sleep } from 'node:timers/promises'
import * as extras from '../pen-tool-extras/pen-tool-extras-fixtures.mjs'
import { holdUntil } from '../input.mjs'
import { cellCentre, mouseDrag, undoAll, undoDepth } from '../board.mjs'
import { draw, penEntries } from '../pen.mjs'
import { settle } from '../settle.mjs'
import { useBrowser } from '../session.mjs'
import { COLOR_BY_DIGIT_BUTTON } from '../scripts.mjs'
import { MENU, openMenuOn } from './auto-color-cells-fixtures.mjs'

const PEN_PICKERS = '.tool-pen .pen-tool-extras-picker'
const CLAIM = 'html[data-sudokupad-scripts-press-claimed]'
// A press this far from where it began is a slid click, which Pen Tool Extras places a mark for when SudokuPad's own click did not come (SudokuPad's DoubleInputDistance is 6).
const SLIDE_PX = 8

const browser = useBrowser()

describe('a press that only closes a layer, with Pen Tool Extras and Auto Color Cells both loaded', { concurrency: false }, () => {
  let context, p

  // A cell away from the menu, which opens above the button at the foot of the page.
  const CELL = [2, 2]
  const slidClick = async () => {
    const [x, y] = await cellCentre(p, ...CELL)
    await p.mouse.move(x, y)
    await p.mouse.down()
    await p.mouse.move(x + SLIDE_PX, y + SLIDE_PX, { steps: 4 })
    await p.mouse.up()
    // The mark, when one is placed, follows the release in a later task: this waits for "nothing happened in 250 ms".
    await sleep(250)
  }
  const rightDragAcrossLine = () => mouseDrag(p, [[7.5, 3.5], [7.5, 6.5]], { button: 'right' })
  const claimCount = () => p.locator(CLAIM).count()

  before(async () => {
    ;({ context, p } = await extras.open(browser(), { scripts: [extras.SCRIPT_FILE, 'auto-color-cells.user.js'] }))
    await p.locator(COLOR_BY_DIGIT_BUTTON).waitFor({ state: 'visible' })
  })
  after(async () => { await context.close() })

  it('with no layer open, a slid left click places a mark', async () => {
    await slidClick()
    assert.equal((await settle(async () => (await penEntries(p)).length, 1)), 1)
    await undoAll(p)
    assert.deepEqual(await penEntries(p), [])
  })

  it('a press on the grid that closes the profile menu erases no line and places no mark', async () => {
    await draw(p, 7, { col: 3, dx: 110, dy: 0 })
    const lines = await p.locator('.cell-pen').count()
    const depth = await undoDepth(p)
    const entries = await penEntries(p)
    await openMenuOn(p)
    assert.equal(await claimCount(), 1, 'the open menu claims the press')

    await rightDragAcrossLine()
    await p.locator(MENU).waitFor({ state: 'detached' })
    assert.equal(await p.locator('.cell-pen').count(), lines, 'the right press erased nothing')
    assert.equal(await undoDepth(p), depth)
    assert.equal(await claimCount(), 0, 'the closed menu gives the claim back')

    await openMenuOn(p)
    await slidClick()
    await p.locator(MENU).waitFor({ state: 'detached' })
    assert.deepEqual(await penEntries(p), entries, 'the slid click placed no mark')
    assert.equal(await undoDepth(p), depth)
    await undoAll(p)
  })

  it('picking a profile closes the menu and gives the press claim back', async () => {
    await openMenuOn(p)
    assert.equal(await claimCount(), 1)
    await p.locator(`${MENU} [data-act=pick]`).first().click()
    await p.locator(MENU).waitFor({ state: 'detached' })
    assert.equal(await claimCount(), 0)
  })

  it('a press on the grid that ends color edit mode erases no line and places no mark', async () => {
    await draw(p, 7, { col: 3, dx: 110, dy: 0 })
    const lines = await p.locator('.cell-pen').count()
    const depth = await undoDepth(p)
    const entries = await penEntries(p)
    await holdUntil(p, '.tool-pen .controls-input button[data-key="4"]', PEN_PICKERS, { state: 'visible', timeout: extras.HOLD_WAIT_MS })
    assert.equal(await claimCount(), 1, 'edit mode claims the press')

    await rightDragAcrossLine()
    assert.equal(await settle(() => p.locator(PEN_PICKERS).count(), 0), 0, 'the press ended edit mode')
    assert.equal(await p.locator('.cell-pen').count(), lines, 'the right press erased nothing')
    assert.equal(await undoDepth(p), depth)
    assert.equal(await claimCount(), 0)

    await holdUntil(p, '.tool-pen .controls-input button[data-key="4"]', PEN_PICKERS, { state: 'visible', timeout: extras.HOLD_WAIT_MS })
    await slidClick()
    assert.equal(await settle(() => p.locator(PEN_PICKERS).count(), 0), 0)
    assert.deepEqual(await penEntries(p), entries, 'the slid click placed no mark')
    assert.equal(await undoDepth(p), depth)
  })

  it('once the layers are closed, a slid left click places a mark again', async () => {
    await undoAll(p)
    await p.locator('.tool-pen').waitFor({ state: 'visible' })
    await slidClick()
    assert.equal((await settle(async () => (await penEntries(p)).length, 1)), 1)
  })
})
