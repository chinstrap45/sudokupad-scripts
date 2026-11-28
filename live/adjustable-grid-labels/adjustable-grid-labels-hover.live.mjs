/* global Framework */
// Live check of Adjustable Grid Labels' hover band on the recorded 9x9: a band behind the hovered cell's row and column labels on every side that is on, moving
// with the pointer and gone off the grid, none with the labels or a side off, the normal and the Dark Page fill, and a press still selecting the cell.
import { afterEach, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { closeDialogWith, dialogButton, openScriptDialog } from '../settings.mjs'
import { gridPoint, mouseDrag } from '../board.mjs'
import { openWith, scriptSource, useBrowser } from '../session.mjs'
import { collectWarnings } from '../page.mjs'
import { readUntil } from '../settle.mjs'
import { DIALOG, GROUP_ID, LABELS, R1C1_ROW_ATTR } from './adjustable-grid-labels-fixtures.mjs'

const FILE = 'adjustable-grid-labels.user.js'
const DARK_PAGE = 'dark-page.user.js'
const NAME = 'Adjustable Grid Labels'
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
const field = (p, name) => p.locator(`${DIALOG} [data-setting="${name}"]`)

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
      assert.equal(moved.find((b) => b.side === 'top').x - found.find((b) => b.side === 'top').x, 3 * size)
      assert.equal(moved.find((b) => b.side === 'left').y - found.find((b) => b.side === 'left').y, 3 * size)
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
      await openScriptDialog(p, NAME, DIALOG)
      await dialogButton(p, 'Pick r1c1').click()
      await p.locator(DIALOG).waitFor({ state: 'detached' })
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
      await openScriptDialog(p, NAME, DIALOG)
      await field(p, 'top').uncheck()
      await field(p, 'left').uncheck()
      await closeDialogWith(p, 'Save', DIALOG)
      await readUntil(() => p.locator(LABELS).count(), (count) => count === 18)
      await hoverCell(p, 2, 3)
      const found = await bandsAre(p, 2)
      assert.deepEqual(found.map((b) => b.side), ['bottom', 'right'])
      await openScriptDialog(p, NAME, DIALOG)
      await field(p, 'show').uncheck()
      await closeDialogWith(p, 'Save', DIALOG)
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
