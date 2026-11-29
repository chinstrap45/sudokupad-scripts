/* global Framework */
// Live check of Adjustable Grid Labels' corner name (#1335): the name of the selected cells in the square where the top and left bands meet, off by default, a
// bold text in the labels' color that fits the corner, counted from the r1c1 cell, following the selection and, under the pen, the last press.
import { afterEach, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { clickCell, gridPoint, mouseDrag, pickTool } from '../board.mjs'
import { openWith, reloadWith, useBrowser } from '../session.mjs'
import { closeDialogWith, openScriptDialog } from '../settings.mjs'
import { readUntil } from '../settle.mjs'
import { BUTTON, DIALOG, GROUP_ID, LABELS, MENU, openMenu } from './adjustable-grid-labels-fixtures.mjs'

const FILE = 'adjustable-grid-labels.user.js'
const NAME = `#${GROUP_ID} text.adjustable-grid-labels-name`
const BAND = `#${GROUP_ID} rect.adjustable-grid-labels-band`
const browser = useBrowser()

describe('Adjustable Grid Labels\' corner name', { concurrency: false }, () => {
  let context, p, errors

  beforeEach(async () => {
    ;({ context, p, errors } = await openWith(browser(), [FILE]))
    await p.locator(LABELS).first().waitFor({ state: 'attached' })
  })
  afterEach(async () => {
    try {
      assert.deepEqual(errors, [], 'no page error or skip line')
    } finally {
      await context?.close()
    }
  })

  const box = () => p.locator(`${DIALOG} [data-setting="nameSelected"]`)
  const setName = async (on) => {
    await openScriptDialog(p, 'Adjustable Grid Labels', DIALOG)
    await box().setChecked(on)
    await closeDialogWith(p, 'Save', DIALOG)
  }
  // An SVG text has no `innerText`.
  const names = () => p.locator(NAME).evaluateAll((list) => list.map((el) => el.textContent))
  const nameIs = (text) => readUntil(names, (found) => found.join('|') === text)
  const noName = async () => assert.equal(await p.locator(NAME).count(), 0)
  // The name's box and the corner's, in board units, with its fill, weight and the labels' fill.
  const look = () => p.evaluate(([name, group]) => {
    const text = document.querySelector(name)
    const labels = [...document.getElementById(group).querySelectorAll('text')].filter((t) => t !== text)
    const { x, y, width, height } = text.getBBox()
    const style = window.getComputedStyle(text)
    const bands = [...document.getElementById(group).querySelectorAll('rect:not(.adjustable-grid-labels-band)')].map((r) => ['x', 'y', 'width', 'height'].map((k) => Number(r.getAttribute(k))))
    return { box: { x, y, width, height }, bands, weight: style.fontWeight, fill: style.fill, labelFill: window.getComputedStyle(labels[0]).fill, size: Number.parseFloat(style.fontSize), labelSize: Number.parseFloat(window.getComputedStyle(labels[0]).fontSize), pointer: text.style.pointerEvents }
  }, [NAME, GROUP_ID])

  it('is off by default: the dialog has an unticked box, and a selection draws no name', async () => {
    await openScriptDialog(p, 'Adjustable Grid Labels', DIALOG)
    assert.equal(await p.locator(`${DIALOG} label:has([data-setting="nameSelected"])`).innerText(), 'Name selected cells in the top-left corner')
    assert.equal(await box().isChecked(), false)
    await closeDialogWith(p, 'Cancel', DIALOG)
    await clickCell(p, 2, 3)
    await p.locator(BAND).first().waitFor({ state: 'attached' })
    await noName()
  })

  it('ticked and saved, one cell is named from r1c1 in the corner where the top and left bands meet, bold, in the labels\' color, and takes no pointer', async () => {
    await setName(true)
    assert.equal(await p.evaluate(() => Framework.getData('AdjustableGridLabels_nameSelected')?.data), true)
    await noName() // nothing selected, nothing to name
    await clickCell(p, 2, 3)
    await nameIs('r3c4')
    const { box: at, bands, weight, fill, labelFill, size, labelSize, pointer } = await look()
    const left = Math.min(...bands.map(([x]) => x))
    const top = Math.min(...bands.map(([, y]) => y))
    assert.ok(at.x >= left - 0.5 && at.x + at.width <= 0.5 && at.y >= top - 0.5 && at.y + at.height <= 0.5, `inside the corner: ${JSON.stringify(at)} against ${left}, ${top}`)
    assert.ok(Number(weight) >= 700, `bold: ${weight}`)
    assert.equal(fill, labelFill)
    assert.ok(size < labelSize, 'sized down from the labels')
    assert.equal(pointer, 'none')
  })

  it('the name is bold with Bold off, when the numbers are not', async () => {
    await openScriptDialog(p, 'Adjustable Grid Labels', DIALOG)
    await p.locator(`${DIALOG} [data-setting="bold"]`).uncheck()
    await box().check()
    await closeDialogWith(p, 'Save', DIALOG)
    await clickCell(p, 2, 3)
    await nameIs('r3c4')
    const found = await p.evaluate(([name, group]) => {
      const label = [...document.getElementById(group).querySelectorAll('text:not(.adjustable-grid-labels-name)')][0]
      return [document.querySelector(name), label].map((el) => Number(window.getComputedStyle(el).fontWeight))
    }, [NAME, GROUP_ID])
    assert.ok(found[0] >= 700 && found[1] < 700, `name and number weights: ${found}`)
  })

  it('a row of cells, a column of cells and any other set are named compactly, and a click off the grid empties the corner', async () => {
    await setName(true)
    await mouseDrag(p, [[4.5, 3.5], [4.5, 5.5]])
    await nameIs('r5c456')
    await mouseDrag(p, [[6.5, 1.5], [8.5, 1.5]])
    await nameIs('r789c2')
    await mouseDrag(p, [[1.5, 1.5], [1.5, 3.5], [4.5, 3.5]])
    assert.match((await names())[0], /^\d+ cells$/)
    await p.mouse.click(5, 5)
    await readUntil(() => p.locator(NAME).count(), (count) => count === 0)
  })

  it('a long name is smaller than a short one and stays inside the corner', async () => {
    await setName(true)
    await clickCell(p, 4, 4)
    await nameIs('r5c5')
    const short = await look()
    await mouseDrag(p, [[4.5, 0.5], [4.5, 8.5]])
    await nameIs('r5c123456789')
    const long = await look()
    assert.ok(long.size < short.size, `${long.size} < ${short.size}`)
    const [left, top] = [Math.min(...long.bands.map(([x]) => x)), Math.min(...long.bands.map(([, y]) => y))]
    assert.ok(long.box.x >= left - 0.5 && long.box.x + long.box.width <= 0.5 && long.box.y >= top - 0.5 && long.box.y + long.box.height <= 0.5, `inside the corner: ${JSON.stringify(long.box)}`)
  })

  it('follows a picked r1c1 cell and works with 2 sides', async () => {
    await setName(true)
    await clickCell(p, 3, 4)
    await nameIs('r4c5')
    await openMenu(p)
    await p.locator(`${MENU} [data-sides="2"]`).click()
    await p.keyboard.press('Escape')
    await readUntil(() => p.locator(LABELS).count(), (count) => count === 19, 3000) // 18 numbers on 2 sides, and the name
    await nameIs('r4c5')
    await openMenu(p)
    await p.locator(`${MENU} [data-act="pick"]`).click()
    await p.locator(MENU).waitFor({ state: 'detached' })
    await clickCell(p, 1, 1)
    await readUntil(() => p.evaluate((id) => document.getElementById(id).getAttribute('data-r1c1-row'), GROUP_ID), (row) => row === '1')
    await nameIs('r3c4') // the selected cell is named from the new r1c1 at once
    await clickCell(p, 5, 5)
    await nameIs('r5c5')
  })

  it('is independent of the highlight: on with the highlight off, the name shows and no band does', async () => {
    await openScriptDialog(p, 'Adjustable Grid Labels', DIALOG)
    await p.locator(`${DIALOG} [data-setting="highlight"]`).uncheck()
    await box().check()
    await closeDialogWith(p, 'Save', DIALOG)
    await clickCell(p, 6, 2)
    await nameIs('r7c3')
    assert.equal(await p.locator(BAND).count(), 0)
  })

  it('the box previews and Cancel puts it back; unticked after a save, the name goes, also after a reload', async () => {
    await clickCell(p, 2, 2)
    await p.locator(BAND).first().waitFor({ state: 'attached' })
    await openScriptDialog(p, 'Adjustable Grid Labels', DIALOG)
    await box().check()
    await nameIs('r3c3')
    await closeDialogWith(p, 'Cancel', DIALOG)
    await readUntil(() => p.locator(NAME).count(), (count) => count === 0)
    await setName(true)
    await nameIs('r3c3')
    await setName(false)
    await readUntil(() => p.locator(NAME).count(), (count) => count === 0)
    await setName(true)
    await reloadWith(p, [FILE])
    await p.locator(LABELS).first().waitFor({ state: 'attached' })
    await clickCell(p, 5, 5)
    await nameIs('r6c6')
  })

  it('a redraw of the labels (Show labels off and on) keeps the name on the selection, and off draws none', async () => {
    await setName(true)
    await clickCell(p, 3, 5)
    await nameIs('r4c6')
    await p.locator(BUTTON).click()
    await p.locator(`#${GROUP_ID}`).waitFor({ state: 'detached' })
    await p.locator(BUTTON).click()
    await p.locator(LABELS).first().waitFor({ state: 'attached' })
    await nameIs('r4c6')
  })

  describe('under the pen', () => {
    it('with nothing selected the name is the last cell pressed', async () => {
      await setName(true)
      await p.evaluate(() => Framework.setSetting('toolpen', true))
      await pickTool(p, 'pen')
      await p.mouse.click(...await gridPoint(p, [4.5, 6.5]))
      await nameIs('r5c7')
      assert.deepEqual(await p.evaluate(() => Framework.app.puzzle.selectedCells.length), 0)
    })
  })
})
