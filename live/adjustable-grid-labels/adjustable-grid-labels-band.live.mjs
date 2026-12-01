/* global Framework */
// Live check of Adjustable Grid Labels' frame with Dark Page installed, in each way a script manager can inject: the dark area is one piece in Dark Page's own
// page color, no pixel of the board's box outside the grid is white, a side that is off is still filled, and art drawn outside the grid is left on white. On a
// normal page the bands join at the corners.
import { afterEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { openWith, reloadWith, useBrowser } from '../session.mjs'
import { readUntil, settle } from '../settle.mjs'
import { loadInPlace, puzzleIdFor } from '../puzzles.mjs'
import { clickCell } from '../board.mjs'
import { closeDialogWith, openScriptDialog } from '../settings.mjs'
import { DIALOG, LABELS, MENU, openMenu, RING } from './adjustable-grid-labels-fixtures.mjs'

const browser = useBrowser()
const FILES = ['adjustable-grid-labels.user.js', 'dark-page.user.js']

// The pixels of the board's box that are pure white, counting only those more than 2px outside the hole (the grid and the art drawn past it, which stay on white):
// a screenshot of the box, read back in the page.
const whiteOutsideHole = async (p) => {
  const hole = await p.evaluate(() => {
    const box = Framework.app.svgRenderer.getElem().getBoundingClientRect()
    const r = document.getElementById('adjustable-grid-labels-frame').getBoundingClientRect()
    return { left: r.left - box.left, top: r.top - box.top, right: r.right - box.left, bottom: r.bottom - box.top }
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

// The hole in board units, as the script drew it.
const holeBox = (p) => p.evaluate(() => {
  const hole = document.getElementById('adjustable-grid-labels-frame')
  // The art's box is read through the screen matrix, which leaves a trillionth of a unit; `+ 0` turns -0 into 0.
  return ['x', 'y', 'width', 'height'].map((name) => Math.round(Number(hole.getAttribute(name)) * 1e6) / 1e6 + 0)
})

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

  it('no pixel of the box\'s outer edge row or column is lighter than the page color', async () => {
    const opened = await openWith(browser(), FILES)
    context = opened.context
    await opened.p.locator(LABELS).first().waitFor({ state: 'attached' })
    await readUntil(() => frame(opened.p), (value) => value !== null && value.first)
    const box = await opened.p.evaluate(() => {
      const r = Framework.app.svgRenderer.getElem().getBoundingClientRect()
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, page: window.getComputedStyle(document.body).backgroundColor.match(/\d+/g).slice(0, 3).map(Number) }
    })
    const png = (await opened.p.screenshot()).toString('base64')
    const lighter = await opened.p.evaluate(async ([base64, b]) => {
      const bitmap = await window.createImageBitmap(await (await fetch(`data:image/png;base64,${base64}`)).blob())
      const canvas = new window.OffscreenCanvas(bitmap.width, bitmap.height)
      const context = canvas.getContext('2d')
      context.drawImage(bitmap, 0, 0)
      const { data, width } = context.getImageData(0, 0, bitmap.width, bitmap.height)
      const bad = []
      const check = (x, y, edge) => {
        const i = (y * width + x) * 4
        if ([0, 1, 2].some((c) => data[i + c] > b.page[c] + 2)) bad.push(`${edge} (${x},${y}) = ${data[i]},${data[i + 1]},${data[i + 2]}`)
      }
      // Each edge's outermost pixel the box touches, and the one just outside it, along its length less the corners.
      const [x0, y0, x1, y1] = [Math.floor(b.left), Math.floor(b.top), Math.floor(b.right), Math.floor(b.bottom)]
      for (let y = y0 + 1; y < y1; y++) for (const x of [x0 - 1, x0, x1, x1 + 1]) check(x, y, x < b.left + 1 ? 'left' : 'right')
      for (let x = x0 + 1; x < x1; x++) for (const y of [y0 - 1, y0, y1, y1 + 1]) check(x, y, y < b.top + 1 ? 'top' : 'bottom')
      return bad
    }, [png, box])
    assert.deepEqual(lighter, [], 'the box\'s outer edge pixels')
  })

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

  for (const mode of ['before-start', 'after-start', 'document-idle']) {
    it(`injected ${mode}: on the ring puzzle, no white outside the grid`, async () => {
      const opened = await openWith(browser(), FILES, { mode })
      context = opened.context
      await loadInPlace(opened.p, undefined, { source: await puzzleIdFor(opened.p, RING) })
      await readUntil(() => frame(opened.p), (value) => value !== null && value.first)
      const size = await opened.p.evaluate(() => Framework.app.svgRenderer.constructor.CellSize)
      assert.deepEqual(await settle(() => holeBox(opened.p), [0, 0, 11 * size, 11 * size]), [0, 0, 11 * size, 11 * size], 'the ring\'s 11x11 grid')
      assert.equal(await whiteOutsideHole(opened.p), 0)
      assert.deepEqual(opened.errors, [])
    })
  }

  it('with art drawn outside the grid the hole holds it, so it stays on white', async () => {
    const opened = await openWith(browser(), FILES, { mode: 'after-start' })
    context = opened.context
    const { p } = opened
    await p.locator(LABELS).first().waitFor({ state: 'attached' })
    await p.evaluate(() => {
      const size = Framework.app.svgRenderer.constructor.CellSize
      const art = document.createElementNS('http://www.w3.org/2000/svg', 'rect')
      art.setAttribute('id', 'planted-art')
      for (const [name, value] of Object.entries({ x: -3, y: -32, width: 9 * size + 3 + 20, height: 9 * size + 32 - 10 })) art.setAttribute(name, value)
      document.getElementById('overlay').appendChild(art)
      Framework.app.puzzle.trigger('progressloaded')
    })
    const size = await p.evaluate(() => Framework.app.svgRenderer.constructor.CellSize)
    assert.deepEqual(await settle(() => holeBox(p), [-3, -32, 9 * size + 3 + 20, 9 * size + 32]), [-3, -32, 9 * size + 23, 9 * size + 32])
    assert.equal(await whiteOutsideHole(p), 0)
  })

  it('the hole shrinks back when the art outside the grid goes: the old frame is not read as art', async () => {
    const opened = await openWith(browser(), FILES, { mode: 'after-start' })
    context = opened.context
    const { p } = opened
    await p.locator(LABELS).first().waitFor({ state: 'attached' })
    const size = await p.evaluate(() => Framework.app.svgRenderer.constructor.CellSize)
    await p.evaluate(() => {
      const art = document.createElementNS('http://www.w3.org/2000/svg', 'rect')
      art.setAttribute('id', 'planted-art')
      for (const [name, value] of Object.entries({ x: -40, y: -40, width: 700, height: 700 })) art.setAttribute(name, value)
      document.getElementById('overlay').appendChild(art)
      Framework.app.puzzle.trigger('progressloaded')
    })
    assert.deepEqual(await settle(() => holeBox(p), [-40, -40, 700, 700]), [-40, -40, 700, 700])
    await p.evaluate(() => {
      document.getElementById('planted-art').remove()
      Framework.app.puzzle.trigger('progressloaded')
    })
    assert.deepEqual(await settle(() => holeBox(p), [0, 0, 9 * size, 9 * size]), [0, 0, 9 * size, 9 * size])
  })

  it('a second dark color chosen in Dark Page colors the box and the bands, and the hole stays light', async () => {
    const opened = await openWith(browser(), FILES, { mode: 'after-start' })
    context = opened.context
    const { p } = opened
    await p.locator(LABELS).first().waitFor({ state: 'attached' })
    await p.evaluate(() => Framework.setData('DarkPage_color', '#223344'))
    await reloadWith(p, FILES)
    await p.locator(LABELS).first().waitFor({ state: 'attached' })
    const found = await readUntil(() => frame(p), (value) => value !== null && value.box === 'rgb(34, 51, 68)')
    assert.equal(found.page, 'rgb(34, 51, 68)')
    assert.equal(await p.evaluate(() => window.getComputedStyle(document.querySelector('#adjustable-grid-labels rect')).fill), 'rgb(34, 51, 68)')
    assert.equal(await whiteOutsideHole(p), 0)
  })
})

describe('Adjustable Grid Labels\' Light frame under Dark Page', { concurrency: false }, () => {
  let context
  afterEach(async () => { await context?.close() })

  const look = (p) => p.evaluate(() => {
    const css = (element, name) => window.getComputedStyle(element)[name]
    const svg = Framework.app.svgRenderer.getElem()
    return {
      frame: document.getElementById('adjustable-grid-labels-frame') !== null,
      box: css(svg, 'backgroundColor'),
      page: css(document.body, 'backgroundColor'),
      band: css(document.querySelector('#adjustable-grid-labels rect'), 'fill'),
      numbers: css(document.querySelector('#adjustable-grid-labels text'), 'fill')
    }
  })
  // The color input takes its value through the page, as a user's pick does.
  const pick = (p, name, value) => p.locator(`${DIALOG} [data-setting="${name}"]`).evaluate((input, v) => {
    input.value = v
    input.dispatchEvent(new window.Event('input', { bubbles: true }))
  }, value)

  it('a Light frame drops the frame rect and the page-colored box, the bands take the Band color, the numbers are dark and a selected cell\'s highlight is the Highlight color; Dark brings the frame back', async () => {
    const opened = await openWith(browser(), FILES, { mode: 'after-start' })
    context = opened.context
    const { p } = opened
    await p.locator(LABELS).first().waitFor({ state: 'attached' })
    const dark = await readUntil(() => look(p), (value) => value.frame)
    assert.equal(dark.band, dark.box, 'a dark frame: the bands are the box\'s page color')
    await openScriptDialog(p, 'Adjustable Grid Labels', DIALOG)
    await p.locator(`${DIALOG} [data-setting="frame"]`).selectOption('light')
    await pick(p, 'band', '#ffffff')
    await pick(p, 'highlightColor', '#a9d4f5')
    const light = await readUntil(() => look(p), (value) => !value.frame)
    assert.equal(light.band, 'rgb(255, 255, 255)')
    assert.equal(light.numbers, 'rgb(34, 34, 34)')
    assert.notEqual(light.box, light.page, 'the box is not painted in Dark Page\'s page color')
    await closeDialogWith(p, 'Save', DIALOG)
    assert.equal(await p.evaluate(() => Framework.getData('AdjustableGridLabels_frame').data), 'light')
    await clickCell(p, 4, 4)
    const fills = await readUntil(() => p.evaluate(() => [...document.querySelectorAll('#adjustable-grid-labels rect.adjustable-grid-labels-band')].map((rect) => rect.style.fill)), (found) => found.length > 0)
    assert.deepEqual([...new Set(fills)], ['rgb(169, 212, 245)'], 'every highlight square is the chosen color, opaque')
    await reloadWith(p, FILES)
    await p.locator(LABELS).first().waitFor({ state: 'attached' })
    assert.deepEqual(await readUntil(() => look(p), (value) => value.band === 'rgb(255, 255, 255)'), light)
    await openScriptDialog(p, 'Adjustable Grid Labels', DIALOG)
    await p.locator(`${DIALOG} [data-setting="frame"]`).selectOption('dark')
    assert.equal((await readUntil(() => look(p), (value) => value.frame)).frame, true)
    assert.equal(await p.locator(`${DIALOG} [data-readout="band"]`).textContent(), '#ffffff')
    await p.locator(`${DIALOG} [data-act="default-band"]`).click()
    assert.equal(await p.locator(`${DIALOG} [data-readout="band"]`).textContent(), '#e4e1d8')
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

  it('with 2 sides they join at the top-left corner only, and nothing is drawn on the bottom or the right', async () => {
    const opened = await openWith(browser(), [FILES[0]], { mode: 'after-start' })
    context = opened.context
    const { p } = opened
    await p.locator(LABELS).first().waitFor({ state: 'attached' })
    await openMenu(p)
    await p.locator(`${MENU} [data-sides="2"]`).click()
    await settle(() => p.locator('#adjustable-grid-labels rect').count(), 2)
    const [top, left] = await p.evaluate(() => [...document.querySelectorAll('#adjustable-grid-labels rect')].map((r) => ['x', 'y', 'width', 'height'].map((n) => Number(r.getAttribute(n)))))
    const size = await p.evaluate(() => Framework.app.svgRenderer.constructor.CellSize)
    assert.equal(top[0], left[0], 'the top band starts at the left band\'s outer edge')
    assert.equal(top[0] + top[2], 9 * size, 'and stops at the grid\'s right edge')
    assert.equal(left[1], top[1], 'the left band starts at the top band\'s outer edge')
    assert.equal(left[1] + left[3], 9 * size, 'and stops at the grid\'s bottom edge')
  })

  // The pixel of the page at a point, read off a screenshot of it.
  const pixelAt = async (p, [x, y]) => {
    const png = (await p.screenshot()).toString('base64')
    return p.evaluate(async ([base64, at]) => {
      const bitmap = await window.createImageBitmap(await (await fetch(`data:image/png;base64,${base64}`)).blob())
      const context = new window.OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d')
      context.drawImage(bitmap, 0, 0)
      return [...context.getImageData(at[0], at[1], 1, 1).data.slice(0, 3)]
    }, [png, [Math.floor(x), Math.floor(y)]])
  }
  const BAND_LIGHT_RGB = [0xe4, 0xe1, 0xd8]

  it('with 2 sides the top band runs to the box\'s right edge and the left band to its bottom edge, and the box stays where SudokuPad fitted it', async () => {
    const opened = await openWith(browser(), [FILES[0]], { mode: 'after-start' })
    context = opened.context
    const { p } = opened
    await p.locator(LABELS).first().waitFor({ state: 'attached' })
    await openMenu(p)
    await p.locator(`${MENU} [data-sides="2"]`).click()
    await settle(() => p.locator('#adjustable-grid-labels rect').count(), 2)
    // Asked to fit again, the box holds still: the lines past the grid's end are no part of what it fits to.
    const view = () => p.evaluate(() => Framework.app.svgRenderer.getElem().getAttribute('viewBox'))
    const first = await settle(view, await view())
    for (let i = 0; i < 2; i++) {
      await p.evaluate(() => window.dispatchEvent(new window.Event('resize')))
      await p.waitForTimeout(300) // "nothing happened" check: the box stays where the fit put it
    }
    assert.equal(await view(), first, 'the viewBox after two more fits')
    const edges = await p.evaluate(() => {
      const box = Framework.app.svgRenderer.getElem().getBoundingClientRect()
      const [top, left] = [...document.querySelectorAll('#adjustable-grid-labels rect')].map((r) => r.getBoundingClientRect())
      return { box: { right: box.right, bottom: box.bottom }, top: { y: top.top + top.height / 2 }, left: { x: left.left + left.width / 2 } }
    })
    // Two pixels in from the box's edge, in the middle of each band's thickness.
    assert.deepEqual(await pixelAt(p, [edges.box.right - 2, edges.top.y]), BAND_LIGHT_RGB, 'the top band at the box\'s right edge')
    assert.deepEqual(await pixelAt(p, [edges.left.x, edges.box.bottom - 2]), BAND_LIGHT_RGB, 'the left band at the box\'s bottom edge')
    assert.deepEqual(opened.errors, [])
  })

  it('with 2 sides and art drawn outside the grid, the bands still run to the box\'s right and bottom edges past it', async () => {
    const opened = await openWith(browser(), [FILES[0]], { mode: 'after-start' })
    context = opened.context
    const { p } = opened
    await p.locator(LABELS).first().waitFor({ state: 'attached' })
    await openMenu(p)
    await p.locator(`${MENU} [data-sides="2"]`).click()
    await settle(() => p.locator('#adjustable-grid-labels rect').count(), 2)
    const fitted = await p.evaluate(() => Framework.app.svgRenderer.getElem().getAttribute('viewBox'))
    await p.evaluate(() => {
      const size = Framework.app.svgRenderer.constructor.CellSize
      const art = document.createElementNS('http://www.w3.org/2000/svg', 'rect')
      art.setAttribute('id', 'planted-art')
      for (const [name, value] of Object.entries({ x: -3, y: -32, width: 9 * size + 3 + 20, height: 9 * size + 32 + 20 })) art.setAttribute(name, value)
      document.getElementById('overlay').appendChild(art)
      Framework.app.puzzle.trigger('progressloaded')
    })
    // The box grows to hold the art, and the bands are read after it has.
    await p.waitForFunction((before) => Framework.app.svgRenderer.getElem().getAttribute('viewBox') !== before, fitted)
    const edges = await p.evaluate(() => {
      const box = Framework.app.svgRenderer.getElem().getBoundingClientRect()
      const [top, left] = [...document.querySelectorAll('#adjustable-grid-labels rect')].map((r) => r.getBoundingClientRect())
      return { box: { right: box.right, bottom: box.bottom }, top: { y: top.top + top.height / 2 }, left: { x: left.left + left.width / 2 } }
    })
    assert.deepEqual(await pixelAt(p, [edges.box.right - 2, edges.top.y]), BAND_LIGHT_RGB, 'the top band at the box\'s right edge')
    assert.deepEqual(await pixelAt(p, [edges.left.x, edges.box.bottom - 2]), BAND_LIGHT_RGB, 'the left band at the box\'s bottom edge')
    assert.deepEqual(opened.errors, [])
  })
})
