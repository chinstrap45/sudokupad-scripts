/* global Framework */
// #2230: a pen mark on the grid's border is half outside the grid, where the label bands are.
import { afterEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { cellCentre, clickAt, enter, gridPoint } from '../board.mjs'
import { openPenTool, penEntries } from '../pen.mjs'
import { decode } from '../pixels.mjs'
import { openWith, useBrowser } from '../session.mjs'
import { readUntil, settle } from '../settle.mjs'
import { FILE, MENU, NUMBERS_ID, openMenu, PICK_LINE, plantEarlierInstall } from './adjustable-grid-labels-fixtures.mjs'

const browser = useBrowser()

// How many pixels of the box from one grid point to another are colored, not a shade of gray.
const colored = async (p, from, to) => {
  const [[left, top], [right, bottom]] = [await gridPoint(p, from), await gridPoint(p, to)]
  const { data } = decode(await p.screenshot({ clip: { x: left, y: top, width: right - left, height: bottom - top } }))
  let count = 0
  for (let i = 0; i < data.length; i += 4) if (Math.max(data[i], data[i + 1], data[i + 2]) - Math.min(data[i], data[i + 1], data[i + 2]) > 60) count++
  return count
}

describe('Adjustable Grid Labels and the solver\'s marks', { concurrency: false }, () => {
  let context, p, errors
  afterEach(async () => { try { assert.deepEqual(errors, []) } finally { await context?.close() } })

  for (const [name, seed] of /** @type {[string, ((p: any) => Promise<unknown>) | undefined][]} */ ([['the default look', undefined], ['four sides with colored bands', plantEarlierInstall]])) {
    it(`a pen mark on the grid's top and left border is whole, with ${name}`, async () => {
      ;({ context, p, errors } = await openWith(browser(), [FILE], { seed }))
      await p.evaluate(() => Framework.setSetting('toolpen', true))
      await openPenTool(p)
      await p.click('.tool-pen button[data-key="4"]')
      await clickAt(p, [0, 1.5])
      await clickAt(p, [1.5, 0])
      await readUntil(() => penEntries(p), (entries) => entries.length === 2)
      await p.mouse.move(5, 5)
      // Read inside the border's own line, which is not colored, so both halves are the same shape.
      for (const [side, outside, inside] of /** @type {[string, number[][], number[][]][]} */ ([['top', [[-0.4, 1.1], [0, 1.9]], [[0, 1.1], [0.4, 1.9]]], ['left', [[1.1, -0.4], [1.9, 0]], [[1.1, 0], [1.9, 0.4]]]])) {
        const [out, within] = [await colored(p, ...outside), await colored(p, ...inside)]
        assert.ok(within > 50, `the ${side} mark is drawn: ${within}`)
        assert.ok(out > within * 0.8, `the ${side} mark's outer half shows: ${out} against ${within}`)
      }
    })
  }

  it('in pick mode the cell\'s fill shows under a digit, the digit is not tinted, and the numbers stay over the pen', async () => {
    ;({ context, p, errors } = await openWith(browser(), [FILE]))
    const empty = await p.evaluate(() => { const cell = Framework.app.puzzle.cells.find((c) => !c.given); return [cell.row, cell.col] })
    await enter(p, empty[0], empty[1], '8')
    await p.evaluate(() => Framework.app.deselect())
    const at = await cellCentre(p, empty[0], empty[1])
    const digit = () => p.evaluate(([x, y]) => { const shade = document.querySelector('.adjustable-grid-labels-shade'); const text = [...document.querySelectorAll('#cell-values text')].find((t) => { const r = t.getBoundingClientRect(); return r.left < x && r.right > x && r.top < y && r.bottom > y }); return shade && text ? Boolean(shade.compareDocumentPosition(text) & window.Node.DOCUMENT_POSITION_FOLLOWING) : null }, at)
    await openMenu(p)
    await p.locator(`${MENU} [data-act="pick"]`).click()
    await p.locator(PICK_LINE).waitFor({ state: 'visible' })
    await p.mouse.move(...at)
    assert.equal(await settle(digit, true), true, 'the digit is drawn over the fill')
    assert.equal(await p.evaluate((id) => document.getElementById(id) === Framework.app.svgRenderer.getElem().lastElementChild, NUMBERS_ID), true)
    await p.keyboard.press('Escape')
  })
})
