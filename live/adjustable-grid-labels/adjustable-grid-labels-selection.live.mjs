/* global Framework */
import { afterEach, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { clickCell, gridPoint, mouseDrag, pickTool } from '../board.mjs'
import { openWith, reloadWith, scriptSource, useBrowser } from '../session.mjs'
import { actButton, closeDialogWith, dialogButton, openScriptDialog, paste } from '../settings.mjs'
import { readUntil } from '../settle.mjs'
import { loadInPlace } from '../puzzles.mjs'
import { BUTTON, closeClean, DARK_PAGE_COLOR_VAR, DIALOG, FILE, FRAME_ID, GROUP_ID, LABELS, MENU, openMenu, withPlant, plantEarlierInstall } from './adjustable-grid-labels-fixtures.mjs'

const DARK_PAGE = 'dark-page.user.js'
const BAND_CLASS = 'adjustable-grid-labels-band'
const BANDS = `#${GROUP_ID} rect.${BAND_CLASS}`
const browser = useBrowser()

const bands = (p) => p.evaluate((selector) => {
  const size = Framework.app.svgRenderer.constructor.CellSize
  const { rows } = Framework.app.puzzle
  return [...document.querySelectorAll(selector)].map((rect) => {
    const [x, y, width, height] = ['x', 'y', 'width', 'height'].map((name) => Number(rect.getAttribute(name)))
    const side = y + height <= 0 ? 'top' : y >= rows * size ? 'bottom' : x + width <= 0 ? 'left' : 'right'
    return { side, x, y, width, height, fill: rect.style.fill }
  }).sort((a, b) => a.side.localeCompare(b.side))
}, BANDS)
const cellSize = (p) => p.evaluate(() => Framework.app.svgRenderer.constructor.CellSize)
const bandsAre = (p, count) => readUntil(() => bands(p), (found) => found.length === count)
const selected = (p) => p.evaluate(() => Framework.app.puzzle.selectedCells.map((c) => [c.row, c.col]))
const SIDES = ['bottom', 'left', 'right', 'top']
const banded = async (p) => {
  const size = await cellSize(p)
  const found = await bands(p)
  return Object.fromEntries(SIDES.map((side) => [side, found.filter((b) => b.side === side)
    .map((b) => Math.round((side === 'top' || side === 'bottom' ? b.x : b.y) / size)).sort((a, b) => a - b)]))
}
const fromSelection = async (p, sides = SIDES) => {
  const cells = await selected(p)
  const cols = [...new Set(cells.map(([, col]) => col))].sort((a, b) => a - b)
  const rows = [...new Set(cells.map(([row]) => row))].sort((a, b) => a - b)
  return Object.fromEntries(SIDES.map((side) => [side, !sides.includes(side) ? [] : side === 'top' || side === 'bottom' ? cols : rows]))
}
const bandsFollowSelection = async (p, sides) => {
  let expected
  const found = await readUntil(async () => { expected = await fromSelection(p, sides); return banded(p) }, (got) => JSON.stringify(got) === JSON.stringify(expected))
  assert.deepEqual(found, expected)
  return found
}

describe('Adjustable Grid Labels\' selection highlight', { concurrency: false }, () => {
  let context, p, errors

  const start = async (files) => {
    ;({ context, p, errors } = await openWith(browser(), files, { seed: plantEarlierInstall }))
    await p.locator(LABELS).first().waitFor({ state: 'attached' })
  }
  afterEach(() => closeClean({ context, errors }))

  describe('with the script alone', () => {
    beforeEach(() => start([FILE]))

    it('with nothing selected there is no band, and moving the mouse over the board tints nothing', async () => {
      assert.deepEqual(await selected(p), [])
      for (const at of [[2.5, 3.5], [5.5, 6.5], [8.5, 0.5]]) await p.mouse.move(...await gridPoint(p, at), { steps: 4 })
      await p.waitForTimeout(300) // "nothing happened" check: no band follows the mouse
      assert.equal(await p.locator(BANDS).count(), 0)
    })

    it('one cell selected bands its row and its column on all four sides, a whole cell long and the label band\'s whole depth, square', async () => {
      const size = await cellSize(p)
      await clickCell(p, 2, 3)
      const found = await bandsAre(p, 4)
      assert.deepEqual(await selected(p), [[2, 3]])
      assert.deepEqual(await banded(p), { bottom: [3], left: [2], right: [2], top: [3] })
      const full = (actual, length) => Math.abs(actual - length) < 1e-6
      for (const b of found) assert.ok(full(b.side === 'top' || b.side === 'bottom' ? b.width : b.height, size), `${b.side} band is a whole cell long`)
      const rects = await p.locator(BANDS).evaluateAll((list) => list.map((rect) => [rect.getAttribute('rx'), rect.getAttribute('ry')]))
      assert.deepEqual(rects, rects.map(() => [null, null]), 'square corners')
      const labelBands = await p.evaluate(([id, cls]) => [...document.getElementById(id).querySelectorAll(`rect:not(.${cls})`)].map((rect) => [rect.getAttribute('x'), rect.getAttribute('y'), rect.getAttribute('width'), rect.getAttribute('height')].map(Number)), [GROUP_ID, BAND_CLASS])
      const across = (box, side) => (side === 'top' || side === 'bottom' ? [box.y, box.height] : [box.x, box.width])
      const bandBoxes = labelBands.map(([x, y, width, height]) => ({ x, y, width, height }))
      for (const b of found) {
        const depth = across(b, b.side)
        assert.ok(bandBoxes.some((box) => across(box, b.side).every((v, i) => full(v, depth[i]))), `${b.side} band is a label band's whole depth`)
      }
      // Moving the mouse elsewhere leaves the band on the selection.
      await p.mouse.move(...await gridPoint(p, [6.5, 7.5]), { steps: 4 })
      await p.waitForTimeout(300) // "nothing happened" check: the band does not follow the mouse
      assert.deepEqual(await banded(p), { bottom: [3], left: [2], right: [2], top: [3] })
    })

    it('the bands are drawn above the label band and behind the numbers, in the labels\' own group, and take no pointer', async () => {
      await clickCell(p, 4, 4)
      await bandsAre(p, 4)
      const order = await p.evaluate(([id, cls]) => [...document.getElementById(id).children].map((child) => (child.classList.contains(cls) ? 'band' : child.tagName.toLowerCase())), [GROUP_ID, BAND_CLASS])
      assert.equal(order[0], 'style', 'the screenshot rule comes first')
      assert.deepEqual(order.slice(1, 9), ['rect', 'rect', 'rect', 'rect', 'band', 'band', 'band', 'band'], 'the four label bands, then the four selection bands')
      assert.equal(order[9], 'text', 'the numbers come after')
      assert.equal(await p.locator(BANDS).first().evaluate((rect) => rect.style.pointerEvents), 'none')
    })

    it('several cells band every row and every column they span, each once', async () => {
      await mouseDrag(p, [[1.5, 1.5], [1.5, 3.5], [4.5, 3.5]])
      const cells = await selected(p)
      assert.ok(new Set(cells.map(([row]) => row)).size >= 2 && new Set(cells.map(([, col]) => col)).size >= 2, `the drag spans rows and columns: ${JSON.stringify(cells)}`)
      const found = await bandsFollowSelection(p)
      assert.deepEqual(found.top, [1, 2, 3])
      assert.deepEqual(found.left, [1, 2, 3, 4])
      assert.equal(await p.locator(BANDS).count(), 2 * 3 + 2 * 4, 'one band per row and column per side')
    })

    it('the band follows the keyboard arrows, Ctrl+A bands every row and column, and deselecting clears it', async () => {
      await clickCell(p, 4, 4)
      await bandsAre(p, 4)
      await p.keyboard.press('ArrowRight')
      await readUntil(() => selected(p), (cells) => JSON.stringify(cells) === '[[4,5]]')
      assert.deepEqual(await bandsFollowSelection(p), { bottom: [5], left: [4], right: [4], top: [5] })
      await p.keyboard.press('Control+a')
      const all = [0, 1, 2, 3, 4, 5, 6, 7, 8]
      assert.deepEqual(await bandsFollowSelection(p), { bottom: all, left: all, right: all, top: all })
      await p.keyboard.press('Escape')
      await readUntil(() => selected(p), (cells) => cells.length === 0)
      await bandsAre(p, 0)
    })

    it('a click off the grid deselects and clears the band, and Undo, which changes the selection, keeps it on the selection', async () => {
      await clickCell(p, 2, 2)
      await bandsAre(p, 4)
      await p.mouse.click(5, 5)
      await readUntil(() => selected(p), (cells) => cells.length === 0)
      await bandsAre(p, 0)
      await clickCell(p, 6, 1)
      await bandsAre(p, 4)
      await p.keyboard.press('Control+z')
      // Undo of a selection alone changes the selection, and the band is on whatever SudokuPad's selection now is.
      await readUntil(() => selected(p), (cells) => JSON.stringify(cells) !== '[[6,1]]')
      await bandsFollowSelection(p)
    })

    it('a setting that redraws the labels keeps the band on the selection, on the sides that are on', async () => {
      await clickCell(p, 2, 3)
      await bandsAre(p, 4)
      await openMenu(p)
      await p.locator(`${MENU} [data-sides="2"]`).click()
      await p.keyboard.press('Escape')
      await readUntil(() => p.locator(LABELS).count(), (count) => count === 18)
      assert.deepEqual(await bandsFollowSelection(p, ['left', 'top']), { bottom: [], left: [2], right: [], top: [3] })
      await openMenu(p)
      await p.locator(`${MENU} [data-sides="4"]`).click()
      await readUntil(() => p.locator(LABELS).count(), (count) => count === 36)
      assert.deepEqual(await bandsFollowSelection(p), { bottom: [3], left: [2], right: [2], top: [3] })
    })

    it('a press pick mode takes leaves no mark: the picked cell is not banded', async () => {
      await openMenu(p)
      await p.locator(`${MENU} [data-act="pick"]`).click()
      await p.locator(MENU).waitFor({ state: 'detached' })
      await clickCell(p, 3, 4)
      await readUntil(() => p.evaluate((id) => document.getElementById(id).getAttribute('data-r1c1-row'), GROUP_ID), (row) => row === '3')
      await p.waitForTimeout(300) // "nothing happened" check: the claimed press marks nothing
      assert.deepEqual(await selected(p), [])
      assert.equal(await p.locator(BANDS).count(), 0)
    })

    it('a cell click reads no computed style of the page for the dark state', async () => {
      await p.evaluate(() => {
        /** @type {any} */ (window).__bodyStyleReads = 0
        const real = window.getComputedStyle
        window.getComputedStyle = function (element, ...rest) {
          if (element === document.body) /** @type {any} */ (window).__bodyStyleReads++
          return real.call(this, element, ...rest)
        }
      })
      await clickCell(p, 2, 2)
      await bandsAre(p, 4)
      assert.equal(await p.evaluate(() => /** @type {any} */ (window).__bodyStyleReads), 0)
    })

    it('a page that turns dark after the load gives a selection band the dark page\'s fill, not the cached light one', async () => {
      await p.evaluate((name) => {
        document.body.style.setProperty(name, '#000', 'important')
        // The labels look at the page again on a change of its elements, not of an attribute.
        document.head.append(document.createElement('style'))
      }, DARK_PAGE_COLOR_VAR)
      await readUntil(() => p.locator(`#${FRAME_ID}`).count(), (count) => count === 1)
      await clickCell(p, 4, 4)
      const [first] = await bandsAre(p, 4)
      assert.notEqual(first.fill, 'rgba(17, 24, 39, 0.08)')
    })

    it('the band is the normal page\'s soft dark one, 8%', async () => {
      await clickCell(p, 4, 4)
      const [first] = await bandsAre(p, 4)
      assert.equal(first.fill, 'rgba(17, 24, 39, 0.08)')
    })

    it('with Show labels off there is no band, and turning them on again bands the selection', async () => {
      await clickCell(p, 3, 5)
      await bandsAre(p, 4)
      await p.locator(BUTTON).click()
      await p.locator(`#${GROUP_ID}`).waitFor({ state: 'detached' })
      await clickCell(p, 6, 2)
      await readUntil(() => selected(p), (cells) => JSON.stringify(cells) === '[[6,2]]')
      await p.locator(BUTTON).click()
      await p.locator(LABELS).first().waitFor({ state: 'attached' })
      assert.deepEqual(await bandsFollowSelection(p), { bottom: [2], left: [6], right: [6], top: [2] })
    })
  })

  describe('with the pen tool on and nothing selected', () => {
    beforeEach(async () => {
      await start([FILE])
      await p.evaluate(() => Framework.setSetting('toolpen', true))
      await pickTool(p, 'pen')
    })
    const marked = async (top, left) => {
      const want = { bottom: top, left, right: left, top }
      const found = await readUntil(() => banded(p), (got) => JSON.stringify(got) === JSON.stringify(want))
      assert.deepEqual(found, want)
      assert.deepEqual(await selected(p), [], 'the pen leaves nothing selected')
    }
    const penPress = async (at) => p.mouse.click(...await gridPoint(p, at))

    it('a press on a cell bands its row and its column, moving the mouse changes nothing, and the next press moves it', async () => {
      await penPress([4.5, 4.5])
      await marked([4], [4])
      for (const at of [[1.5, 7.5], [7.5, 1.5]]) await p.mouse.move(...await gridPoint(p, at), { steps: 4 })
      await p.waitForTimeout(300) // "nothing happened" check: the mark does not follow the pointer
      await marked([4], [4])
      await penPress([6.5, 2.5])
      await marked([2], [6])
    })

    it('a drag across several cells leaves the mark on the cell it started on', async () => {
      await mouseDrag(p, [[1.5, 1.5], [1.5, 3.5], [3.5, 3.5]])
      await marked([1], [1])
    })

    it('a press the pen snaps to an inner edge bands both cells, and one on a border edge the one cell', async () => {
      await penPress([3.5, 5])
      await marked([4, 5], [3])
      await penPress([7, 2.5])
      await marked([2], [6, 7])
      await penPress([3.5, 0.03])
      await marked([0], [3])
    })

    it('a line the pen starts at a corner bands the corner\'s two rows and two columns', async () => {
      await mouseDrag(p, [[2.04, 2.04], [2.04, 4]])
      await marked([1, 2], [1, 2])
    })

    it('a press on the board outside every cell clears the mark', async () => {
      await penPress([4.5, 4.5])
      await marked([4], [4])
      // Past the grid's corner and over a cell from any edge's middle, so the pen marks nothing there either (docs/research/sudokupad-pen-edge-marks.md).
      await p.mouse.click(...await gridPoint(p, [-0.6, -0.6]))
      await bandsAre(p, 0)
    })

    it('a selection wins over the press while both are there, and a selection under the pen drops the press', async () => {
      // The pen keeps a selection made before it was picked until its first mark, so during the next press both are there.
      await pickTool(p, 'normal')
      await clickCell(p, 2, 2)
      await pickTool(p, 'pen')
      await p.mouse.move(...await gridPoint(p, [6.5, 6.5]))
      await p.mouse.down()
      assert.deepEqual(await bandsFollowSelection(p), { bottom: [2], left: [2], right: [2], top: [2] }, 'the selection, not the press')
      await p.mouse.up()
      await marked([6], [6])
      await p.keyboard.press('Control+a')
      const all = [0, 1, 2, 3, 4, 5, 6, 7, 8]
      assert.deepEqual(await bandsFollowSelection(p), { bottom: all, left: all, right: all, top: all })
      await p.keyboard.press('Escape')
      await readUntil(() => selected(p), (cells) => cells.length === 0)
      await bandsAre(p, 0)
    })

    it('holding Ctrl, Shift or Alt, which puts another tool on for the moment, and Ctrl+Z keep the press', async () => {
      await penPress([4.5, 4.5])
      await marked([4], [4])
      for (const key of ['Control', 'Shift', 'Alt']) {
        await p.keyboard.down(key)
        await p.keyboard.up(key)
      }
      await p.keyboard.press('Control+z')
      await readUntil(() => p.evaluate(() => Framework.app.tool), (tool) => tool === 'pen')
      await p.waitForTimeout(300) // "nothing happened" check: the press outlives the held keys
      await marked([4], [4])
    })

    it('switching to a tool that selects drops the press', async () => {
      await penPress([2.5, 6.5])
      await marked([6], [2])
      await pickTool(p, 'normal')
      await bandsAre(p, 0)
    })

    it('a new puzzle in the tab starts with no press', async () => {
      await penPress([4.5, 4.5])
      await marked([4], [4])
      await loadInPlace(p, 'labels-selection-in-place')
      await p.locator(LABELS).first().waitFor({ state: 'attached' })
      await bandsAre(p, 0)
    })
  })

  describe('with Highlight selected rows and columns turned off in the dialog', () => {
    beforeEach(() => start([FILE]))

    const box = () => p.locator(`${DIALOG} [data-setting="highlight"]`)
    const setHighlight = async (on) => {
      await openScriptDialog(p, 'Adjustable Grid Labels', DIALOG)
      assert.equal(await box().isChecked(), !on, 'the box shows what is saved')
      await box().setChecked(on)
      await closeDialogWith(p, 'Save', DIALOG)
    }

    it('the dialog names it "Highlight selected rows and columns", ticked by default', async () => {
      await openScriptDialog(p, 'Adjustable Grid Labels', DIALOG)
      assert.equal(await p.locator(`${DIALOG} label:has([data-setting="highlight"])`).innerText(), 'Highlight selected rows and columns')
      assert.equal(await box().isChecked(), true)
      await closeDialogWith(p, 'Cancel', DIALOG)
    })

    it('off and saved, a selection draws no band, also after a reload; on again, the band returns on the selection', async () => {
      await clickCell(p, 2, 3)
      await bandsAre(p, 4)
      await setHighlight(false)
      await bandsAre(p, 0)
      assert.equal(await p.evaluate(() => Framework.getData('AdjustableGridLabels_highlight')?.data), false)
      await clickCell(p, 4, 4)
      await readUntil(() => selected(p), (cells) => JSON.stringify(cells) === '[[4,4]]')
      await p.waitForTimeout(300) // "nothing happened" check: no band follows the selection while off
      assert.equal(await p.locator(BANDS).count(), 0)
      await reloadWith(p, [FILE])
      await p.locator(LABELS).first().waitFor({ state: 'attached' })
      await clickCell(p, 5, 5)
      await readUntil(() => selected(p), (cells) => JSON.stringify(cells) === '[[5,5]]')
      await p.waitForTimeout(300) // "nothing happened" check: still off after the reload
      assert.equal(await p.locator(BANDS).count(), 0, 'still none after the reload')
      await setHighlight(true)
      assert.deepEqual(await bandsFollowSelection(p), { bottom: [5], left: [5], right: [5], top: [5] })
      assert.equal(await p.evaluate(() => Framework.getData('AdjustableGridLabels_highlight')), null, 'on is the default, so no key')
    })

    it('the box previews: unticked, the band goes before Save, and Cancel puts it back', async () => {
      await clickCell(p, 4, 4)
      await bandsAre(p, 4)
      await openScriptDialog(p, 'Adjustable Grid Labels', DIALOG)
      await box().uncheck()
      await bandsAre(p, 0)
      await closeDialogWith(p, 'Cancel', DIALOG)
      await bandsAre(p, 4)
      assert.equal(await p.evaluate(() => Framework.getData('AdjustableGridLabels_highlight')), null, 'nothing was saved')
    })

    it('Restore defaults turns it back on, and Cancel leaves it as saved', async () => {
      await setHighlight(false)
      await clickCell(p, 2, 2)
      await openScriptDialog(p, 'Adjustable Grid Labels', DIALOG)
      await dialogButton(p, 'Restore defaults').click()
      assert.equal(await box().isChecked(), true)
      await closeDialogWith(p, 'Cancel', DIALOG)
      await p.waitForTimeout(300) // "nothing happened" check: the band stays off after Cancel
      assert.equal(await p.locator(BANDS).count(), 0)
      await openScriptDialog(p, 'Adjustable Grid Labels', DIALOG)
      await dialogButton(p, 'Restore defaults').click()
      await closeDialogWith(p, 'Save', DIALOG)
      // The defaults are 2 sides, the top and the left (#1519).
      await bandsFollowSelection(p, ['left', 'top'])
      assert.equal(await p.locator(BANDS).count(), 2)
    })

    it('Copy then Paste settings in a fresh page carries it', async () => {
      await context.close()
      ;({ context, p, errors } = await openWith(browser(), [FILE], { seed: plantEarlierInstall, contextOptions: { permissions: ['clipboard-read', 'clipboard-write'] } }))
      await p.locator(LABELS).first().waitFor({ state: 'attached' })
      await setHighlight(false)
      await openScriptDialog(p, 'Adjustable Grid Labels', DIALOG)
      await actButton(p, 'copy-settings').click()
      const text = await p.evaluate(() => navigator.clipboard.readText())
      assert.equal(JSON.parse(text).AdjustableGridLabels_highlight, false)
      await context.close()
      ;({ context, p, errors } = await openWith(browser(), [FILE], { seed: plantEarlierInstall, contextOptions: { permissions: ['clipboard-read', 'clipboard-write'] } }))
      await p.locator(LABELS).first().waitFor({ state: 'attached' })
      await openScriptDialog(p, 'Adjustable Grid Labels', DIALOG)
      await paste(p, text)
      assert.equal(await box().isChecked(), false)
      await closeDialogWith(p, 'Save', DIALOG)
      await clickCell(p, 3, 3)
      await readUntil(() => selected(p), (cells) => JSON.stringify(cells) === '[[3,3]]')
      await p.waitForTimeout(300) // "nothing happened" check: the pasted off holds
      assert.equal(await p.locator(BANDS).count(), 0)
    })
  })

  describe('under the guard', () => {
    it('a throw in the highlight turns only it off with a skip line: the labels stay and a selection still works', async () => {
      const skip = /^adjustable-grid-labels: selection highlight skipped because SudokuPad changed:/
      const code = scriptSource(FILE).replace('function selectionBands(cells, cellSize, bands, labels) {', 'function selectionBands(cells, cellSize, bands, labels) {\n    throw new Error(\'planted\')')
      let oneSkip
      ;({ context, p, errors, oneSkip } = await withPlant(browser(), code, skip, { seed: plantEarlierInstall }))
      await p.locator(LABELS).first().waitFor({ state: 'attached' })
      await clickCell(p, 3, 3)
      await oneSkip()
      await readUntil(() => selected(p), (cells) => JSON.stringify(cells) === '[[3,3]]')
      assert.equal(await p.locator(BANDS).count(), 0)
      assert.equal(await p.locator(LABELS).count(), 36, 'the labels stay')
    })

    it('labels turned off by a failure draw no band, attach none of the highlight\'s listeners, and a selection raises no error', async () => {
      const skip = /^adjustable-grid-labels: labels skipped because SudokuPad has no app\.puzzle\.getMinMaxRC$/
      const code = `Framework.app.puzzle.getMinMaxRC = undefined;\n${scriptSource(FILE)}`
      let oneSkip
      ;({ context, p, errors, oneSkip } = await withPlant(browser(), code, skip, { seed: plantEarlierInstall }))
      await oneSkip()
      await clickCell(p, 3, 3)
      await p.keyboard.press('ArrowDown')
      await readUntil(() => selected(p), (cells) => JSON.stringify(cells) === '[[4,3]]')
      assert.equal(await p.locator(BANDS).count(), 0)
      // The highlight's press listener reads the board's element on every press; SudokuPad reads it on none off the board. No read means it is not listening.
      const reads = await p.evaluate(() => {
        const renderer = Framework.app.svgRenderer
        const original = renderer.getElem
        let count = 0
        renderer.getElem = function (...args) { count++; return original.apply(this, args) }
        document.body.dispatchEvent(new window.PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse' }))
        document.body.dispatchEvent(new window.PointerEvent('pointerup', { bubbles: true, pointerType: 'mouse' }))
        renderer.getElem = original
        return count
      })
      assert.equal(reads, 0, 'no listener of the highlight ran')
    })
  })

  describe('with Dark Page on', () => {
    beforeEach(() => start([FILE, DARK_PAGE]))

    it('the band is a soft white one, 15%', async () => {
      await clickCell(p, 4, 4)
      const [first] = await bandsAre(p, 4)
      assert.equal(first.fill, 'rgba(255, 255, 255, 0.15)')
    })
  })
})
