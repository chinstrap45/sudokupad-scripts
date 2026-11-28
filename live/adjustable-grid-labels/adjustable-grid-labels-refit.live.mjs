/* global Framework */
// Live check that Adjustable Grid Labels asks SudokuPad to fit the board again when a redraw leaves its labels reaching past the board's box (#1291),
// at each of the three install times, on the recorded page with a rect planted outside the grid; and that a redraw that changes nothing asks for no fit.
import { afterEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { MODES } from '../page.mjs'
import { openWith, useBrowser } from '../session.mjs'
import { settle } from '../settle.mjs'
import { GROUP_ID } from './adjustable-grid-labels-fixtures.mjs'

const FILE = 'adjustable-grid-labels.user.js'
const browser = useBrowser()

// The label group's extent and the board SVG's viewBox, both in board units.
const extents = (p) => p.evaluate((groupId) => {
  const svg = Framework.app.svgRenderer.getElem()
  const box = document.getElementById(groupId).getBBox()
  const view = svg.viewBox.baseVal
  return {
    inside: box.x >= view.x && box.y >= view.y && box.x + box.width <= view.x + view.width && box.y + box.height <= view.y + view.height,
    view: [view.x, view.y, view.width, view.height].join(' ')
  }
}, GROUP_ID)
// Art 48 units past the grid on every side, in SudokuPad's overlay layer, then a redraw as a puzzle load makes it; the fit is counted from here.
const plant = (p) => p.evaluate(() => {
  window.__fits = 0
  window.addEventListener('resize', () => { window.__fits += 1 })
  const size = Framework.app.svgRenderer.constructor.CellSize
  const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect')
  rect.setAttribute('x', -48)
  rect.setAttribute('y', -48)
  rect.setAttribute('width', 9 * size + 96)
  rect.setAttribute('height', 9 * size + 96)
  document.getElementById('overlay').appendChild(rect)
  Framework.app.puzzle.trigger('progressloaded')
})
const fits = (p) => p.evaluate(() => window.__fits)

describe('Adjustable Grid Labels refit the board after a redraw', { concurrency: false }, () => {
  let context
  afterEach(async () => { await context?.close() })

  for (const mode of MODES) {
    it(`${mode}: art past the grid leaves the labels inside the board's viewBox, with one fit`, async () => {
      let p, errors
      ;({ context, p, errors } = await openWith(browser(), [FILE], { mode }))
      await plant(p)
      const after = await settle(async () => (await extents(p)).inside, true)
      assert.equal(after, true, JSON.stringify(await extents(p)))
      assert.equal(await fits(p), 1, 'one fit for the one change of extent')
      assert.deepEqual(errors, [])
    })
  }

  it('a redraw that changes nothing asks for no fit, and a plain puzzle gets none', async () => {
    let p
    ;({ context, p } = await openWith(browser(), [FILE]))
    await p.evaluate(() => { window.__fits = 0; window.addEventListener('resize', () => { window.__fits += 1 }) })
    await p.evaluate(() => Framework.app.puzzle.trigger('progressloaded'))
    await settle(() => fits(p), 0)
    assert.equal(await fits(p), 0)
    await plant(p)
    await settle(async () => (await extents(p)).inside, true)
    const once = await fits(p)
    await p.evaluate(() => Framework.app.puzzle.trigger('progressloaded'))
    assert.equal(await settle(() => fits(p), once), once, 'the same extent asks for no second fit')
  })
})
