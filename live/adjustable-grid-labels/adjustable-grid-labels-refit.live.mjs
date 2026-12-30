/* global Framework */
import { afterEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { setTimeout as sleep } from 'node:timers/promises'
import { MODES } from '../page.mjs'
import { openWith, useBrowser } from '../session.mjs'
import { settle } from '../settle.mjs'
import { FILE, GROUP_ID, plantEarlierInstall } from './adjustable-grid-labels-fixtures.mjs'

const DARK_PAGE = 'dark-page.user.js'
const browser = useBrowser()

const extents = (p) => p.evaluate((groupId) => {
  const svg = Framework.app.svgRenderer.getElem()
  const box = /** @type {SVGGraphicsElement} */ (/** @type {Element} */ (document.getElementById(groupId))).getBBox()
  const view = svg.viewBox.baseVal
  return {
    inside: box.x >= view.x && box.y >= view.y && box.x + box.width <= view.x + view.width && box.y + box.height <= view.y + view.height,
    view: [view.x, view.y, view.width, view.height].join(' ')
  }
}, GROUP_ID)
const plant = (p, reach) => p.evaluate((r) => {
  window.__fits = 0
  window.addEventListener('resize', () => { window.__fits += 1 })
  const size = Framework.app.svgRenderer.constructor.CellSize
  const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect')
  rect.setAttribute('x', -r)
  rect.setAttribute('y', -r)
  rect.setAttribute('width', 9 * size + 2 * r)
  rect.setAttribute('height', 9 * size + 2 * r)
  document.getElementById('overlay').appendChild(rect)
  Framework.app.puzzle.trigger('progressloaded')
}, reach)
const labelsBox = (p) => p.evaluate((groupId) => {
  const { x, y, width, height } = /** @type {SVGGraphicsElement} */ (/** @type {Element} */ (document.getElementById(groupId))).getBBox()
  return [x, y, width, height]
}, GROUP_ID)
const redraw = (p) => p.evaluate(() => Framework.app.puzzle.trigger('progressloaded'))
const fits = (p) => p.evaluate(() => window.__fits)
// A redraw's fit is sent in the same task; this wait shows none came.
const QUIET_MS = 500
const quiet = () => sleep(QUIET_MS)

describe('Adjustable Grid Labels refit the board after a redraw', { concurrency: false }, () => {
  let context
  afterEach(async () => { await context?.close() })

  for (const scripts of [[FILE], [DARK_PAGE, FILE]]) {
    for (const mode of MODES) {
      it(`${mode}${scripts.length > 1 ? ' with Dark Page' : ''}: art past the grid leaves the labels inside the board's viewBox, with one fit`, async () => {
        let p, errors
        ;({ context, p, errors } = await openWith(browser(), scripts, { seed: plantEarlierInstall, mode }))
        await plant(p, 48)
        const after = await settle(async () => (await extents(p)).inside, true)
        assert.equal(after, true, JSON.stringify(await extents(p)))
        await quiet()
        assert.equal(await fits(p), 1, 'one fit for the one change of extent')
        assert.deepEqual(errors, [])
      })
    }
  }

  it('art the box already holds moves the labels and asks for no fit', async () => {
    let p
    ;({ context, p } = await openWith(browser(), [FILE], { seed: plantEarlierInstall }))
    const before = await labelsBox(p)
    await plant(p, 8)
    await quiet()
    assert.notDeepEqual(await labelsBox(p), before, 'the labels moved out to clear the art')
    assert.equal((await extents(p)).inside, true, 'the labels still sit inside the box')
    assert.equal(await fits(p), 0)
  })

  it('a redraw that changes nothing asks for no fit, even when the fit did not hold the labels', async () => {
    let p
    ;({ context, p } = await openWith(browser(), [FILE], { seed: plantEarlierInstall }))
    await p.evaluate(() => {
      const board = Framework.app.svgRenderer.getElem()
      const set = board.setAttribute.bind(board)
      board.setAttribute = (name, value) => name === 'viewBox' ? undefined : set(name, value)
    })
    await plant(p, 48)
    await quiet()
    assert.equal(await fits(p), 1)
    assert.equal((await extents(p)).inside, false, 'the labels still reach past the box')
    await redraw(p)
    await quiet()
    assert.equal(await fits(p), 1, 'the unchanged extent asks for no second fit, so a fit that does not hold cannot loop')
  })

  it('labels taking less room than before refit the board', async () => {
    let p
    ;({ context, p } = await openWith(browser(), [FILE], { seed: plantEarlierInstall }))
    await plant(p, 48)
    await settle(async () => (await extents(p)).inside, true)
    await p.evaluate(() => document.getElementById('overlay').lastElementChild.remove())
    await redraw(p)
    await quiet()
    assert.equal(await fits(p), 2, 'removing the art freed room, and the board was fitted again')
  })
})
