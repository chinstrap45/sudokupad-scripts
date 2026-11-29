/* global Framework */
// Live check of Adjustable Grid Labels' frame with Dark Page installed, in each way a script manager can inject: the dark area is one piece in Dark Page's own
// page color, no pixel of the board's box outside the grid is white, a side that is off is still filled, and art drawn outside the grid is left on white. On a
// normal page the bands join at the corners.
import { afterEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { openWith, useBrowser } from '../session.mjs'
import { openPage } from '../page.mjs'
import { readUntil, settle } from '../settle.mjs'
import { installAll, openPuzzleId, puzzleIdFor } from '../puzzles.mjs'
import { LABELS, MENU, openMenu, RING } from './adjustable-grid-labels-fixtures.mjs'

const browser = useBrowser()
const FILES = ['adjustable-grid-labels.user.js', 'dark-page.user.js']

// The pixels of the board's box that are pure white, counting only those more than 2px outside the hole (the grid and the art past it, which stay on white): a
// screenshot of the box, read back in the page.
const whiteOutsideHole = async (p) => {
  const hole = await p.evaluate(() => {
    const svg = Framework.app.svgRenderer.getElem()
    const size = Framework.app.svgRenderer.constructor.CellSize
    const { rows, cols } = Framework.app.puzzle
    const box = svg.getBoundingClientRect()
    const toScreen = (x, y) => new window.DOMPoint(x, y).matrixTransform(svg.getScreenCTM())
    const [from, to] = [toScreen(0, 0), toScreen(cols * size, rows * size)]
    return { left: from.x - box.left, top: from.y - box.top, right: to.x - box.left, bottom: to.y - box.top }
  })
  const png = (await p.locator('#svgrenderer').screenshot()).toString('base64')
  return p.evaluate(async ([base64, h]) => {
    const bitmap = await window.createImageBitmap(await (await fetch(`data:image/png;base64,${base64}`)).blob())
    const canvas = new window.OffscreenCanvas(bitmap.width, bitmap.height)
    const context = canvas.getContext('2d')
    context.drawImage(bitmap, 0, 0)
    const { data, width, height } = context.getImageData(0, 0, bitmap.width, bitmap.height)
    let white = 0
    // The box's own fractional edge leaves a sliver of the page in its last pixel row and column.
    for (let y = 0; y < height - 1; y++) {
      for (let x = 0; x < width - 1; x++) {
        const inside = x >= h.left - 2 && x <= h.right + 2 && y >= h.top - 2 && y <= h.bottom + 2
        const i = (y * width + x) * 4
        if (!inside && data[i] === 255 && data[i + 1] === 255 && data[i + 2] === 255) white++
      }
    }
    return white
  }, [png, hole])
}

// The box's background and the page's, and the hole rect: the first thing in the board SVG, outside the label group.
const frame = (p) => p.evaluate(() => {
  const svg = Framework.app.svgRenderer.getElem()
  const hole = document.getElementById('adjustable-grid-labels-frame')
  return hole && { box: window.getComputedStyle(svg).backgroundColor, page: window.getComputedStyle(document.body).backgroundColor, first: svg.firstElementChild === hole, inGroup: document.getElementById('adjustable-grid-labels').contains(hole) }
})

describe('Adjustable Grid Labels\' frame on a Dark Page', { concurrency: false }, () => {
  let context
  afterEach(async () => { await context?.close() })

  for (const mode of ['before-start', 'after-start', 'document-idle']) {
    it(`injected ${mode}: the box is Dark Page's page color around a hole under the puzzle, and no white lies outside the grid`, async () => {
      const opened = await openWith(browser(), FILES, { mode })
      context = opened.context
      await opened.p.locator(LABELS).first().waitFor({ state: 'attached' })
      const found = await readUntil(() => frame(opened.p), (value) => value !== null && value.first)
      assert.equal(found.box, found.page, 'the box is the page color')
      assert.equal(found.inGroup, false, 'outside the label group')
      assert.equal(await whiteOutsideHole(opened.p), 0)
      assert.deepEqual(opened.errors, [])
    })
  }

  it('with 2 sides the bottom and right are still filled, and there are no numbers there', async () => {
    const opened = await openWith(browser(), FILES, { mode: 'after-start' })
    context = opened.context
    const { p } = opened
    await p.locator(LABELS).first().waitFor({ state: 'attached' })
    await openMenu(p)
    await p.locator(`${MENU} [data-sides="2"]`).click()
    await settle(() => p.locator(LABELS).count(), 18)
    assert.equal(await whiteOutsideHole(p), 0)
    assert.deepEqual(opened.errors, [])
  })

  it('on the ring puzzle, with every script installed, no white outside the grid', async () => {
    const opened = await openPage(browser(), { seed: (page) => installAll(page) })
    context = opened.context
    await openPuzzleId(opened.p, await puzzleIdFor(opened.p, RING))
    await readUntil(() => frame(opened.p), (value) => value !== null && value.first)
    assert.equal(await whiteOutsideHole(opened.p), 0)
  })

  it('the box follows a second dark color', async () => {
    const opened = await openWith(browser(), FILES, { mode: 'after-start' })
    context = opened.context
    const { p } = opened
    await p.locator(LABELS).first().waitFor({ state: 'attached' })
    await p.evaluate(() => document.body.style.setProperty('--dark-page-color', '#223344', 'important'))
    assert.equal((await frame(p)).box, 'rgb(34, 51, 68)')
  })
})

describe('Adjustable Grid Labels\' bands on a normal page', { concurrency: false }, () => {
  let context
  afterEach(async () => { await context?.close() })

  it('join at the corners: with all four sides on, the bands span the grid and the corners between them', async () => {
    const opened = await openWith(browser(), [FILES[0]], { mode: 'after-start' })
    context = opened.context
    const { p } = opened
    await p.locator(LABELS).first().waitFor({ state: 'attached' })
    const rects = await p.evaluate(() => [...document.querySelectorAll('#adjustable-grid-labels rect')].map((r) => ['x', 'y', 'width', 'height'].map((n) => Number(r.getAttribute(n)))))
    const [top, bottom, left, right] = rects
    assert.equal(top[0], left[0], 'the top band starts at the left band\'s outer edge')
    assert.equal(top[0] + top[2], right[0] + right[2], 'and ends at the right band\'s')
    assert.equal(left[1], top[1], 'the left band starts at the top band\'s outer edge')
    assert.equal(left[1] + left[3], bottom[1] + bottom[3], 'and ends at the bottom band\'s')
    assert.equal(await p.locator('#adjustable-grid-labels-frame').count(), 0)
  })
})
