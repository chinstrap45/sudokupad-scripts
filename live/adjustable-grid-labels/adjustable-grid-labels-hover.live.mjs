/* global Framework */
// Live check of Adjustable Grid Labels' hover band on the recorded 9x9: a band behind the hovered cell's row and column labels on every side that is on, moving
// with the pointer and gone off the grid, none with the labels or a side off, the normal and the Dark Page fill, and a press still selecting the cell.
import { afterEach, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { gridPoint, mouseDrag } from '../board.mjs'
import { openWith, reloadWith, scriptSource, useBrowser } from '../session.mjs'
import { actButton, closeDialogWith, dialogButton, openScriptDialog, paste } from '../settings.mjs'
import { collectWarnings } from '../page.mjs'
import { readUntil } from '../settle.mjs'
import { BUTTON, DIALOG, GROUP_ID, LABELS, MENU, openMenu, R1C1_ROW_ATTR } from './adjustable-grid-labels-fixtures.mjs'

const FILE = 'adjustable-grid-labels.user.js'
const DARK_PAGE = 'dark-page.user.js'
const BANDS = `#${GROUP_ID} rect.adjustable-grid-labels-band`
const browser = useBrowser()

// Each band's box in board units, with the side it is on read off where it sits against the grid, sorted by side.
const bands = (p) => p.evaluate((selector) => {
  const size = Framework.app.svgRenderer.constructor.CellSize
  const { rows } = Framework.app.puzzle
  return [...document.querySelectorAll(selector)].map((rect) => {
    const [x, y, width, height] = ['x', 'y', 'width', 'height'].map((name) => Number(rect.getAttribute(name)))
    const side = y + height <= 0 ? 'top' : y >= rows * size ? 'bottom' : x + width <= 0 ? 'left' : 'right'
    return { side, x, y, width, height, fill: rect.style.fill }
  }).sort((a, b) => a.side.localeCompare(b.side))
}, BANDS)
const hoverCell = async (p, row, col) => p.mouse.move(...await gridPoint(p, [row + 0.5, col + 0.5]))
const cellSize = (p) => p.evaluate(() => Framework.app.svgRenderer.constructor.CellSize)
const bandsAre = (p, count) => readUntil(() => bands(p), (found) => found.length === count)

describe('Adjustable Grid Labels\' hover band', { concurrency: false }, () => {
  let context, p, errors

  const start = async (files) => {
    ;({ context, p, errors } = await openWith(browser(), files))
    await p.locator(LABELS).first().waitFor({ state: 'attached' })
  }
  afterEach(async () => {
    try {
      assert.deepEqual(errors, [], 'no page error or skip line')
    } finally {
      await context?.close()
    }
  })

  describe('with the script alone', () => {
    beforeEach(() => start([FILE]))

    it('hovering a cell bands its row and its column on all four sides, and moving to another cell moves them', async () => {
      const size = await cellSize(p)
      assert.deepEqual(await bands(p), [], 'no band before the pointer is over the board')
      await hoverCell(p, 2, 3)
      const found = await bandsAre(p, 4)
      assert.deepEqual(found.map((b) => b.side), ['bottom', 'left', 'right', 'top'])
      const within = (low, length, index) => low >= index * size && low + length <= (index + 1) * size
      for (const b of found) {
        if (b.side === 'top' || b.side === 'bottom') assert.ok(within(b.x, b.width, 3), `${b.side} band is in column 3: ${b.x}`)
        else assert.ok(within(b.y, b.height, 2), `${b.side} band is in row 2: ${b.y}`)
      }
      await hoverCell(p, 5, 6)
      const moved = await readUntil(() => bands(p), (list) => list.length === 4 && list.find((b) => b.side === 'top').x !== found.find((b) => b.side === 'top').x)
      assert.ok(Math.abs(moved.find((b) => b.side === 'top').x - found.find((b) => b.side === 'top').x - 3 * size) < 1e-6)
      assert.ok(Math.abs(moved.find((b) => b.side === 'left').y - found.find((b) => b.side === 'left').y - 3 * size) < 1e-6)
    })

    it('the bands are drawn above the label band and behind the numbers, in the labels\' own group, and take no pointer', async () => {
      await hoverCell(p, 4, 4)
      await bandsAre(p, 4)
      const order = await p.evaluate(([id, cls]) => [...document.getElementById(id).children].map((child) => (child.classList.contains(cls) ? 'hover' : child.tagName.toLowerCase())), [GROUP_ID, 'adjustable-grid-labels-band'])
      assert.deepEqual(order.slice(0, 8), ['rect', 'rect', 'rect', 'rect', 'hover', 'hover', 'hover', 'hover'], 'the four label bands, then the four hover bands')
      assert.equal(order[8], 'text', 'the numbers come after')
      assert.equal(await p.locator(BANDS).first().evaluate((rect) => rect.style.pointerEvents), 'none')
    })

    it('the band is the normal page\'s soft dark one', async () => {
      await hoverCell(p, 4, 4)
      const [first] = await bandsAre(p, 4)
      assert.equal(first.fill, 'rgba(17, 24, 39, 0.2)')
    })

    it('moving the pointer off the grid, or off the board, leaves no band', async () => {
      await hoverCell(p, 4, 4)
      await bandsAre(p, 4)
      await p.mouse.move(...await gridPoint(p, [-0.5, 4.5]))
      await bandsAre(p, 0)
      await hoverCell(p, 4, 4)
      await bandsAre(p, 4)
      await p.mouse.move(1, 1)
      await bandsAre(p, 0)
    })

    it('a press on the hovered cell selects it as before, and the band stays', async () => {
      await hoverCell(p, 1, 2)
      await bandsAre(p, 4)
      await p.mouse.down()
      await p.mouse.up()
      const selected = await readUntil(() => p.evaluate(() => Framework.app.puzzle.selectedCells.map((c) => `${c.row},${c.col}`)), (list) => list.length === 1)
      assert.deepEqual(selected, ['1,2'])
      assert.equal((await bands(p)).length, 4)
    })

    it('leaving the page clears the band, and a pointer over something on top of the grid, a dialog say, shows none', async () => {
      await hoverCell(p, 4, 4)
      await bandsAre(p, 4)
      // The pointer leaving the window: a `pointerout` with nothing it went to.
      await p.evaluate(() => document.body.dispatchEvent(new window.PointerEvent('pointerout', { bubbles: true, relatedTarget: null })))
      await bandsAre(p, 0)
      const [x, y] = await gridPoint(p, [2.5, 2.5])
      await p.evaluate(([cx, cy]) => {
        const cover = document.createElement('div')
        cover.id = 'cover-over-the-grid'
        cover.style.cssText = `position: fixed; left: ${cx - 40}px; top: ${cy - 40}px; width: 80px; height: 80px; z-index: 9999;`
        document.body.appendChild(cover)
      }, [x, y])
      await p.mouse.move(x, y)
      await p.mouse.move(x + 5, y + 5)
      assert.equal(await p.locator(BANDS).count(), 0, 'no band under a cover')
    })

    it('a drag across cells selects them as before, and the band follows the pointer', async () => {
      await mouseDrag(p, [[1.5, 1.5], [1.5, 2.5], [1.5, 3.5]])
      const selected = await p.evaluate(() => Framework.app.puzzle.selectedCells.map((c) => `${c.row},${c.col}`).sort())
      assert.deepEqual(selected, ['1,1', '1,2', '1,3'])
      assert.equal((await bandsAre(p, 4)).length, 4)
    })

    it('in pick mode the band still shows, and a pick keeps it on the same cell with the labels redrawn', async () => {
      await openMenu(p)
      await p.locator(`${MENU} [data-act="pick"]`).click()
      await p.locator(MENU).waitFor({ state: 'detached' })
      await hoverCell(p, 3, 4)
      const before = await bandsAre(p, 4)
      await p.mouse.down()
      await p.mouse.up()
      await readUntil(() => p.evaluate(([id, attr]) => document.getElementById(id).getAttribute(attr), [GROUP_ID, R1C1_ROW_ATTR]), (row) => row === '3')
      // The labels' text changes with the pick, so a side's depth may too: the place along the side is what stays.
      const along = (b) => [b.side, b.side === 'top' || b.side === 'bottom' ? b.x : b.y]
      assert.deepEqual((await bandsAre(p, 4)).map(along), before.map(along))
    })

    it('a side turned off has no band, and with Show labels off there is none at all, the listeners gone', async () => {
      await openMenu(p)
      await p.locator(`${MENU} [data-side="top"]`).click()
      await p.locator(`${MENU} [data-side="left"]`).click()
      await p.keyboard.press('Escape')
      await readUntil(() => p.locator(LABELS).count(), (count) => count === 18)
      await hoverCell(p, 2, 3)
      const found = await bandsAre(p, 2)
      assert.deepEqual(found.map((b) => b.side), ['bottom', 'right'])
      await p.locator(BUTTON).click()
      await p.locator(`#${GROUP_ID}`).waitFor({ state: 'detached' })
      // The script's pointer listener reads the board's element; no read means it is not listening.
      await p.evaluate(() => {
        const renderer = Framework.app.svgRenderer
        const original = renderer.getElem
        window.__getElemReads = 0
        renderer.getElem = function (...args) { window.__getElemReads++; return original.apply(this, args) }
      })
      await hoverCell(p, 3, 3)
      await hoverCell(p, 4, 4)
      assert.equal(await p.locator(BANDS).count(), 0)
      assert.equal(await p.evaluate(() => window.__getElemReads), 0, 'no listener of the script ran')
    })
  })

  describe('with Highlight on hover turned off in the dialog', () => {
    beforeEach(() => start([FILE]))

    const readsOfGetElem = (p) => p.evaluate(() => {
      const renderer = Framework.app.svgRenderer
      const original = renderer.getElem
      window.__getElemReads = 0
      renderer.getElem = function (...args) { window.__getElemReads++; return original.apply(this, args) }
    })
    const setHighlight = async (on) => {
      await openScriptDialog(p, 'Adjustable Grid Labels', DIALOG)
      assert.equal(await p.locator(`${DIALOG} [data-setting="highlight"]`).isChecked(), !on, 'the box shows what is saved')
      await p.locator(`${DIALOG} [data-setting="highlight"]`).setChecked(on)
      await closeDialogWith(p, 'Save', DIALOG)
    }

    it('off and saved, hovering draws no band and no listener of the script runs, also after a reload; on again, the band returns', async () => {
      await hoverCell(p, 2, 3)
      await bandsAre(p, 4)
      await setHighlight(false)
      await bandsAre(p, 0)
      assert.equal(await p.evaluate(() => Framework.getData('AdjustableGridLabels_highlight')?.data), false)
      await readsOfGetElem(p)
      await hoverCell(p, 3, 3)
      await hoverCell(p, 4, 4)
      assert.equal(await p.locator(BANDS).count(), 0)
      assert.equal(await p.evaluate(() => window.__getElemReads), 0, 'no listener of the script ran')
      await reloadWith(p, [FILE])
      await p.locator(LABELS).first().waitFor({ state: 'attached' })
      await readsOfGetElem(p)
      await hoverCell(p, 3, 3)
      await hoverCell(p, 4, 4)
      assert.equal(await p.locator(BANDS).count(), 0, 'still none after the reload')
      assert.equal(await p.evaluate(() => window.__getElemReads), 0, 'no listener after the reload')
      await setHighlight(true)
      await hoverCell(p, 5, 5)
      assert.equal((await bandsAre(p, 4)).length, 4)
      assert.equal(await p.evaluate(() => Framework.getData('AdjustableGridLabels_highlight')), null, 'on is the default, so no key')
    })

    it('the box previews: unticked, the hover listeners are gone before Save, and Cancel puts them back', async () => {
      await readsOfGetElem(p)
      const reads = async () => {
        await p.mouse.move(300, 300)
        await p.mouse.move(320, 320)
        return p.evaluate(() => window.__getElemReads)
      }
      assert.ok(await reads() > 0, 'the listener runs while the box is ticked')
      await openScriptDialog(p, 'Adjustable Grid Labels', DIALOG)
      await p.locator(`${DIALOG} [data-setting="highlight"]`).uncheck()
      await p.evaluate(() => { window.__getElemReads = 0 })
      assert.equal(await reads(), 0, 'no listener runs on the draft')
      await closeDialogWith(p, 'Cancel', DIALOG)
      await p.evaluate(() => { window.__getElemReads = 0 })
      assert.ok(await reads() > 0, 'the listener is back after Cancel')
      assert.equal(await p.evaluate(() => Framework.getData('AdjustableGridLabels_highlight')), null, 'nothing was saved')
      await hoverCell(p, 4, 4)
      assert.equal((await bandsAre(p, 4)).length, 4)
    })

    it('Restore defaults turns it back on, and Cancel leaves it as saved', async () => {
      await setHighlight(false)
      await openScriptDialog(p, 'Adjustable Grid Labels', DIALOG)
      await dialogButton(p, 'Restore defaults').click()
      assert.equal(await p.locator(`${DIALOG} [data-setting="highlight"]`).isChecked(), true)
      await closeDialogWith(p, 'Cancel', DIALOG)
      await hoverCell(p, 2, 2)
      await p.waitForTimeout(300) // "nothing happened" check: the band stays off after Cancel
      assert.equal(await p.locator(BANDS).count(), 0)
      await openScriptDialog(p, 'Adjustable Grid Labels', DIALOG)
      await dialogButton(p, 'Restore defaults').click()
      await closeDialogWith(p, 'Save', DIALOG)
      await hoverCell(p, 3, 3)
      assert.equal((await bandsAre(p, 4)).length, 4)
    })

    it('Copy then Paste settings in a fresh page carries it', async () => {
      await context.close()
      ;({ context, p, errors } = await openWith(browser(), [FILE], { contextOptions: { permissions: ['clipboard-read', 'clipboard-write'] } }))
      await p.locator(LABELS).first().waitFor({ state: 'attached' })
      await setHighlight(false)
      await openScriptDialog(p, 'Adjustable Grid Labels', DIALOG)
      await actButton(p, 'copy-settings').click()
      const text = await p.evaluate(() => navigator.clipboard.readText())
      assert.equal(JSON.parse(text).AdjustableGridLabels_highlight, false)
      await context.close()
      ;({ context, p, errors } = await openWith(browser(), [FILE], { contextOptions: { permissions: ['clipboard-read', 'clipboard-write'] } }))
      await p.locator(LABELS).first().waitFor({ state: 'attached' })
      await openScriptDialog(p, 'Adjustable Grid Labels', DIALOG)
      await paste(p, text)
      assert.equal(await p.locator(`${DIALOG} [data-setting="highlight"]`).isChecked(), false)
      await closeDialogWith(p, 'Save', DIALOG)
      await hoverCell(p, 3, 3)
      assert.equal(await p.locator(BANDS).count(), 0)
    })
  })

  describe('with the labels unable to draw', () => {
    it('no listener of the band runs when the labels are turned off by a failure', async () => {
      const skip = /^adjustable-grid-labels: labels skipped because SudokuPad has no app\.puzzle\.getMinMaxRC$/
      const code = `Framework.app.puzzle.getMinMaxRC = undefined;\n${scriptSource(FILE)}`
      ;({ context, p, errors } = await openWith(browser(), [{ code }], { expectedSkips: [skip], seed: (page) => collectWarnings(page, [], /^adjustable-grid-labels: /) }))
      await p.evaluate(() => {
        const renderer = Framework.app.svgRenderer
        const original = renderer.getElem
        window.__getElemReads = 0
        renderer.getElem = function (...args) { window.__getElemReads++; return original.apply(this, args) }
      })
      await hoverCell(p, 3, 3)
      await hoverCell(p, 4, 4)
      assert.equal(await p.evaluate(() => window.__getElemReads), 0, 'no listener of the script ran')
    })
  })

  describe('with Dark Page on', () => {
    beforeEach(() => start([FILE, DARK_PAGE]))

    it('the band is a soft white one', async () => {
      await hoverCell(p, 4, 4)
      const [first] = await bandsAre(p, 4)
      assert.equal(first.fill, 'rgba(255, 255, 255, 0.3)')
    })
  })
})
