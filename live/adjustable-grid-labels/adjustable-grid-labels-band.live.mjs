/* global Framework */
import { afterEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { openWith, reloadWith, useBrowser } from '../session.mjs'
import { readUntil, settle } from '../settle.mjs'
import { loadInPlace, puzzleIdFor } from '../puzzles.mjs'
import { clickCell } from '../board.mjs'
import { closeDialogWith, openScriptDialog } from '../settings.mjs'
import { DIALOG, LABELS, MENU, openMenu, RING, plantEarlierInstall } from './adjustable-grid-labels-fixtures.mjs'
import { decode } from '../pixels.mjs'

const browser = useBrowser()
const FILES = ['adjustable-grid-labels.user.js', 'dark-page.user.js']

const whiteOutsideHole = async (p) => {
  const hole = await p.evaluate(() => {
    const box = Framework.app.svgRenderer.getElem().getBoundingClientRect()
    const r = document.getElementById('adjustable-grid-labels-frame').getBoundingClientRect()
    return { left: r.left - box.left, top: r.top - box.top, right: r.right - box.left, bottom: r.bottom - box.top }
  })
  const { data, width, height } = decode(await p.locator('#svgrenderer').screenshot())
  let white = 0
  // The box's own fractional edge leaves a sliver of the page in its last pixel row and column.
  for (let y = 0; y < height - 1; y++) {
    for (let x = 0; x < width - 1; x++) {
      const inside = x >= hole.left - 2 && x <= hole.right + 2 && y >= hole.top - 2 && y <= hole.bottom + 2
      const i = (y * width + x) * 4
      if (!inside && data[i] === 255 && data[i + 1] === 255 && data[i + 2] === 255) white++
    }
  }
  return white
}

const holeBox = (p) => p.evaluate(() => {
  const hole = document.getElementById('adjustable-grid-labels-frame')
  // The art's box is read through the screen matrix, which leaves a trillionth of a unit; `+ 0` turns -0 into 0.
  return ['x', 'y', 'width', 'height'].map((name) => Math.round(Number(hole.getAttribute(name)) * 1e6) / 1e6 + 0)
})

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
      const opened = await openWith(browser(), FILES, { seed: plantEarlierInstall, mode })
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
    const opened = await openWith(browser(), FILES, { seed: plantEarlierInstall })
    context = opened.context
    await opened.p.locator(LABELS).first().waitFor({ state: 'attached' })
    await readUntil(() => frame(opened.p), (value) => value !== null && value.first)
    const box = await opened.p.evaluate(() => {
      const r = Framework.app.svgRenderer.getElem().getBoundingClientRect()
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, page: window.getComputedStyle(document.body).backgroundColor.match(/\d+/g).slice(0, 3).map(Number) }
    })
    const { data, width } = decode(await opened.p.screenshot())
    const lighter = []
    const check = (x, y, edge) => {
      const i = (y * width + x) * 4
      if ([0, 1, 2].some((c) => data[i + c] > box.page[c] + 2)) lighter.push(`${edge} (${x},${y}) = ${data[i]},${data[i + 1]},${data[i + 2]}`)
    }
    const [x0, y0, x1, y1] = [Math.floor(box.left), Math.floor(box.top), Math.floor(box.right), Math.floor(box.bottom)]
    for (let y = y0 + 1; y < y1; y++) for (const x of [x0 - 1, x0, x1, x1 + 1]) check(x, y, x < box.left + 1 ? 'left' : 'right')
    for (let x = x0 + 1; x < x1; x++) for (const y of [y0 - 1, y0, y1, y1 + 1]) check(x, y, y < box.top + 1 ? 'top' : 'bottom')
    assert.deepEqual(lighter, [], 'the box\'s outer edge pixels')
  })

  it('with 2 sides the bottom and right are still filled, and there are no numbers there', async () => {
    const opened = await openWith(browser(), FILES, { seed: plantEarlierInstall, mode: 'after-start' })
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
      const opened = await openWith(browser(), FILES, { seed: plantEarlierInstall, mode })
      context = opened.context
      await loadInPlace(opened.p, undefined, { source: await puzzleIdFor(opened.p, RING) })
      await readUntil(() => frame(opened.p), (value) => value !== null && value.first)
      const size = await opened.p.evaluate(() => Framework.app.svgRenderer.constructor.CellSize)
      assert.deepEqual(await settle(() => holeBox(opened.p), [0, 0, 11 * size, 11 * size]), [0, 0, 11 * size, 11 * size], 'the ring\'s 11x11 grid')
      assert.equal(await whiteOutsideHole(opened.p), 0)
      assert.deepEqual(opened.errors, [])
    })
  }

  it('with art drawn outside the grid the hole holds it, as far out on the opposite side, so it stays on white', async () => {
    const opened = await openWith(browser(), FILES, { seed: plantEarlierInstall, mode: 'after-start' })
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
    assert.deepEqual(await settle(() => holeBox(p), [-20, -32, 9 * size + 40, 9 * size + 64]), [-20, -32, 9 * size + 40, 9 * size + 64])
    assert.equal(await whiteOutsideHole(p), 0)
  })

  it('with 2 sides, art past the left and bottom only: the hole reaches as far past the right and top, and the board\'s box holds all of it', async () => {
    const opened = await openWith(browser(), FILES, { seed: plantEarlierInstall, mode: 'after-start' })
    context = opened.context
    const { p } = opened
    await p.locator(LABELS).first().waitFor({ state: 'attached' })
    await openMenu(p)
    await p.locator(`${MENU} [data-sides="2"]`).click()
    await settle(() => p.locator('#adjustable-grid-labels rect').count(), 2)
    const size = await p.evaluate(() => Framework.app.svgRenderer.constructor.CellSize)
    await p.evaluate((cell) => {
      const art = document.createElementNS('http://www.w3.org/2000/svg', 'rect')
      art.setAttribute('id', 'planted-art')
      for (const [name, value] of Object.entries({ x: -2 * cell, y: 0, width: 11 * cell, height: 11 * cell })) art.setAttribute(name, value)
      document.getElementById('overlay').appendChild(art)
      Framework.app.puzzle.trigger('progressloaded')
    }, size)
    // Two cells out: further than the box fitted for 4 sides reaches, so only a fit made after the art can hold the hole.
    const wanted = [-2 * size, -2 * size, 13 * size, 13 * size]
    assert.deepEqual(await settle(() => holeBox(p), wanted), wanted)
    const held = () => p.evaluate(() => {
      const view = Framework.app.svgRenderer.getElem().viewBox.baseVal
      const hole = /** @type {SVGGraphicsElement} */ (/** @type {unknown} */ (document.getElementById('adjustable-grid-labels-frame'))).getBBox()
      return hole.x >= view.x && hole.y >= view.y && hole.x + hole.width <= view.x + view.width && hole.y + hole.height <= view.y + view.height
    })
    assert.equal(await settle(held, true), true, 'the viewBox holds the hole')
    assert.deepEqual(opened.errors, [])
  })

  it('the hole shrinks back when the art outside the grid goes: the old frame is not read as art', async () => {
    const opened = await openWith(browser(), FILES, { seed: plantEarlierInstall, mode: 'after-start' })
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
    assert.deepEqual(await settle(() => holeBox(p), [-84, -84, 744, 744]), [-84, -84, 744, 744])
    await p.evaluate(() => {
      document.getElementById('planted-art').remove()
      Framework.app.puzzle.trigger('progressloaded')
    })
    assert.deepEqual(await settle(() => holeBox(p), [0, 0, 9 * size, 9 * size]), [0, 0, 9 * size, 9 * size])
  })

  it('a second dark color chosen in Dark Page colors the box and the bands, and the hole stays light', async () => {
    const opened = await openWith(browser(), FILES, { seed: plantEarlierInstall, mode: 'after-start' })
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
      numbers: css(document.querySelector('#adjustable-grid-labels-numbers text'), 'fill')
    }
  })
  const pick = (p, name, value) => p.locator(`${DIALOG} [data-setting="${name}"]`).evaluate((input, v) => {
    input.value = v
    input.dispatchEvent(new window.Event('input', { bubbles: true }))
  }, value)

  it('a Light frame keeps the page-colored box round a light area that holds the bands: the bands take the Band color, the numbers are dark and a selected cell\'s highlight is the Highlight color; Dark brings the dark bands back', async () => {
    const opened = await openWith(browser(), FILES, { seed: plantEarlierInstall, mode: 'after-start' })
    context = opened.context
    const { p } = opened
    await p.locator(LABELS).first().waitFor({ state: 'attached' })
    const dark = await readUntil(() => look(p), (value) => value.frame)
    const darkHole = await holeBox(p)
    assert.equal(dark.band, dark.box, 'a dark frame: the bands are the box\'s page color')
    await openScriptDialog(p, 'Adjustable Grid Labels', DIALOG)
    await p.locator(`${DIALOG} [data-setting="frame"]`).selectOption('light')
    await pick(p, 'band', '#eeeeee')
    await pick(p, 'highlightColor', '#a9d4f5')
    const light = await readUntil(() => look(p), (value) => value.band === 'rgb(238, 238, 238)')
    assert.equal(light.frame, true)
    assert.equal(light.numbers, 'rgb(34, 34, 34)')
    assert.equal(light.box, light.page, 'the box is Dark Page\'s page color')
    assert.notDeepEqual(await holeBox(p), darkHole, 'the light area holds the bands too')
    await closeDialogWith(p, 'Save', DIALOG)
    assert.equal(await p.evaluate(() => Framework.getData('AdjustableGridLabels_frame').data), 'light')
    await clickCell(p, 4, 4)
    const fills = await readUntil(() => p.evaluate(() => /** @type {SVGRectElement[]} */ ([...document.querySelectorAll('#adjustable-grid-labels rect.adjustable-grid-labels-band')]).map((rect) => rect.style.fill)), (found) => found.length > 0)
    assert.deepEqual([...new Set(fills)], ['rgb(169, 212, 245)'], 'every highlight square is the chosen color, opaque')
    await reloadWith(p, FILES)
    await p.locator(LABELS).first().waitFor({ state: 'attached' })
    assert.deepEqual(await readUntil(() => look(p), (value) => value.band === 'rgb(238, 238, 238)'), light)
    await openScriptDialog(p, 'Adjustable Grid Labels', DIALOG)
    await p.locator(`${DIALOG} [data-setting="frame"]`).selectOption('dark')
    assert.deepEqual(await readUntil(() => look(p), (value) => value.band === dark.band), dark)
    assert.deepEqual(await holeBox(p), darkHole)
    assert.equal(await p.locator(`${DIALOG} [data-readout="band"]`).textContent(), '#eeeeee')
    await p.locator(`${DIALOG} [data-act="default-band"]`).click()
    assert.equal(await p.locator(`${DIALOG} [data-readout="band"]`).textContent(), 'default')
  })

  const plantLight = (saved) => async (p) => {
    await plantEarlierInstall(p)
    await p.addInitScript((settings) => {
      for (const [name, data] of Object.entries(settings)) window.localStorage.setItem('svencodes_AdjustableGridLabels_' + name, JSON.stringify({ v: 0, data }))
    }, { frame: 'light', ...saved })
  }

  // The colors either side of the edge of what is to be light: the grid, `art` units round it and the bands, read off the page and not off the script's own rect. `outside` is
  // every color from there to two pixels past the board's box, `inside` those of the ring just within it.
  const colorsAtEdge = async (p, art = 0) => {
    const { box, light } = await p.evaluate((reach) => {
      const svg = Framework.app.svgRenderer.getElem()
      const { a, e, f } = svg.getScreenCTM()
      const { rows, cols } = Framework.app.puzzle
      const size = Framework.app.svgRenderer.constructor.CellSize
      const bands = [...document.querySelectorAll('#adjustable-grid-labels rect')].map((rect) => rect.getBoundingClientRect())
      const r = svg.getBoundingClientRect()
      return {
        box: { left: r.left, top: r.top, right: r.right, bottom: r.bottom },
        light: {
          left: Math.min(e - reach * a, ...bands.map((rect) => rect.left)),
          top: Math.min(f - reach * a, ...bands.map((rect) => rect.top)),
          right: Math.max(e + (cols * size + reach) * a, ...bands.map((rect) => rect.right)),
          bottom: Math.max(f + (rows * size + reach) * a, ...bands.map((rect) => rect.bottom))
        }
      }
    }, art)
    const { data, width } = decode(await p.screenshot())
    const outside = new Set()
    const inside = new Set()
    // Three pixels clear of the edge: half the grid's own border lies outside the grid, and a pixel may be partly covered.
    const CLEAR = 3
    for (let y = Math.floor(box.top) - 2; y < box.bottom + 2; y++) {
      for (let x = Math.floor(box.left) - 2; x < box.right + 2; x++) {
        const past = Math.max(light.left - x, light.top - y, x + 1 - light.right, y + 1 - light.bottom)
        const i = (y * width + x) * 4
        const color = [...data.subarray(i, i + 3)].join()
        if (past >= CLEAR) outside.add(color)
        else if (past <= -CLEAR && past > -CLEAR - 1) inside.add(color)
      }
    }
    return { outside: [...outside], inside: [...inside] }
  }
  const pageColor = (p) => p.evaluate(() => window.getComputedStyle(document.body).backgroundColor.match(/\d+/g).slice(0, 3).join())

  for (const [name, bandColor, band] of [['a chosen Band color', '#e4e1d8', '228,225,216'], ['the default white', '#ffffff', '255,255,255']]) {
    for (const sides of [2, 4]) {
      it(`with ${sides} sides and ${name}, every pixel from the bands and the board out past the box's edge is the page color`, async () => {
        const opened = await openWith(browser(), FILES, { seed: plantLight({ sides, bandColor }), mode: 'after-start' })
        context = opened.context
        const { p } = opened
        await p.locator(LABELS).first().waitFor({ state: 'attached' })
        assert.equal(await settle(() => p.locator('#adjustable-grid-labels rect').count(), sides), sides)
        const wanted = [await pageColor(p)]
        const { outside, inside } = await readUntil(() => colorsAtEdge(p), (found) => found.outside.join(' ') === wanted[0])
        assert.deepEqual(outside, wanted)
        assert.equal(inside.includes(band), true, `the bands are the Band color to their edge: ${inside.join(' ')}`)
        assert.deepEqual(opened.errors, [])
      })
    }
  }

  it('with 2 sides and art past the grid, the art sits on light and the bands end where the light does', async () => {
    const opened = await openWith(browser(), FILES, { seed: plantLight({ sides: 2, bandColor: '#e4e1d8' }), mode: 'after-start' })
    context = opened.context
    const { p } = opened
    await p.locator(LABELS).first().waitFor({ state: 'attached' })
    const ART = 40
    const size = await p.evaluate(() => Framework.app.svgRenderer.constructor.CellSize)
    await p.evaluate(([cell, reach]) => {
      const art = document.createElementNS('http://www.w3.org/2000/svg', 'rect')
      art.setAttribute('id', 'planted-art')
      // All but see-through, so the pixels under it are read.
      for (const [name, value] of Object.entries({ x: -reach, y: -reach, width: 9 * cell + 2 * reach, height: 9 * cell + 2 * reach, fill: '#ffffff01' })) art.setAttribute(name, String(value))
      document.getElementById('overlay').appendChild(art)
      Framework.app.puzzle.trigger('progressloaded')
    }, [size, ART])
    const ends = () => p.evaluate(() => {
      const [top, left] = [...document.querySelectorAll('#adjustable-grid-labels rect')].map((rect) => /** @type {SVGGraphicsElement} */ (rect).getBBox())
      // The art's box is read through the screen matrix, which leaves a small fraction of a unit.
      return [top.x + top.width, left.y + left.height].map((end) => Math.round(end * 1000) / 1000)
    })
    const wantedEnds = [9 * size + ART, 9 * size + ART]
    assert.deepEqual(await settle(ends, wantedEnds), wantedEnds)
    const wanted = [await pageColor(p)]
    const { outside, inside } = await readUntil(() => colorsAtEdge(p, ART), (found) => found.outside.join(' ') === wanted[0])
    assert.deepEqual(outside, wanted)
    assert.deepEqual(inside.sort(), ['228,225,216', '255,255,255'], 'only the bands and the light round the art')
    assert.deepEqual(opened.errors, [])
  })

  it('a page that turns dark, light and dark again draws the light area, takes it away and draws it again', async () => {
    const opened = await openWith(browser(), [FILES[0]], { seed: plantLight({}), mode: 'after-start' })
    context = opened.context
    const { p } = opened
    await p.locator(LABELS).first().waitFor({ state: 'attached' })
    const shown = () => p.evaluate(() => [document.querySelectorAll('#adjustable-grid-labels-frame').length, Framework.app.svgRenderer.getElem().classList.contains('adjustable-grid-labels-framed')])
    const turnDark = () => p.evaluate(() => {
      const style = document.createElement('style')
      style.id = 'planted-dark-page'
      style.textContent = 'body { --dark-page-color: #000000 }'
      document.head.append(style)
    })
    assert.deepEqual(await shown(), [0, false])
    await turnDark()
    assert.deepEqual(await settle(shown, [1, true]), [1, true])
    await p.evaluate(() => document.getElementById('planted-dark-page').remove())
    assert.deepEqual(await settle(shown, [0, false]), [0, false])
    await turnDark()
    assert.deepEqual(await settle(shown, [1, true]), [1, true])
  })
})

describe('Adjustable Grid Labels\' dialog under Dark Page', { concurrency: false }, () => {
  let context
  afterEach(async () => { await context?.close() })

  it('has the Frame under Dark Page row, and the unset highlight\'s swatch shows white at 15% over Dark Page\'s page color, or the band tint with a Light frame', async () => {
    const opened = await openWith(browser(), FILES, { seed: plantEarlierInstall, mode: 'after-start' })
    context = opened.context
    const { p } = opened
    await p.locator(LABELS).first().waitFor({ state: 'attached' })
    await openScriptDialog(p, 'Adjustable Grid Labels', DIALOG)
    const swatch = p.locator(`${DIALOG} [data-setting="highlightColor"]`)
    assert.equal(await p.locator(`${DIALOG} [data-setting="frame"]`).isVisible(), true)
    // 15% white over Dark Page's default page color, black.
    assert.equal(await swatch.inputValue(), '#262626')
    await p.locator(`${DIALOG} [data-setting="frame"]`).selectOption('light')
    assert.equal(await swatch.inputValue(), '#d3d1ca')
    await closeDialogWith(p, 'Cancel', DIALOG)
    assert.deepEqual(opened.errors, [])
  })
})

describe('Adjustable Grid Labels\' bands on a normal page', { concurrency: false }, () => {
  let context
  afterEach(async () => { await context?.close() })

  it('join at the corners: with all four sides on, the bands span the grid and the corners between them', async () => {
    const opened = await openWith(browser(), [FILES[0]], { seed: plantEarlierInstall, mode: 'after-start' })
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
    const opened = await openWith(browser(), [FILES[0]], { seed: plantEarlierInstall, mode: 'after-start' })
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

  const pixelAt = async (p, [x, y]) => {
    const { width, data } = decode(await p.screenshot())
    const i = (Math.floor(y) * width + Math.floor(x)) * 4
    return [...data.subarray(i, i + 3)]
  }
  const BAND_LIGHT_RGB = [0xe4, 0xe1, 0xd8]

  it('the board\'s box is fitted to the grid and its bands, at the size Chromium draws it, not to the runs past them', async () => {
    // The default look, 2 sides, has the runs: Firefox counted a run's wide stroke and drew the puzzle at half size.
    const opened = await openWith(browser(), [FILES[0]], { mode: 'after-start' })
    context = opened.context
    await opened.p.locator(LABELS).first().waitFor({ state: 'attached' })
    const view = () => opened.p.evaluate(() => Framework.app.svgRenderer.getElem().getAttribute('viewBox'))
    assert.equal(await settle(view, '-48 -48 640 640'), '-48 -48 640 640')
    assert.deepEqual(opened.errors, [])
  })

  it('with 2 sides the top band runs to the box\'s right edge and the left band to its bottom edge, and the box stays where SudokuPad fitted it', async () => {
    const opened = await openWith(browser(), [FILES[0]], { seed: plantEarlierInstall, mode: 'after-start' })
    context = opened.context
    const { p } = opened
    await p.locator(LABELS).first().waitFor({ state: 'attached' })
    await openMenu(p)
    await p.locator(`${MENU} [data-sides="2"]`).click()
    await settle(() => p.locator('#adjustable-grid-labels rect').count(), 2)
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
    assert.deepEqual(await pixelAt(p, [edges.box.right - 2, edges.top.y]), BAND_LIGHT_RGB, 'the top band at the box\'s right edge')
    assert.deepEqual(await pixelAt(p, [edges.left.x, edges.box.bottom - 2]), BAND_LIGHT_RGB, 'the left band at the box\'s bottom edge')
    assert.deepEqual(opened.errors, [])
  })

  it('with 2 sides and art drawn outside the grid, the bands still run to the box\'s right and bottom edges past it', async () => {
    const opened = await openWith(browser(), [FILES[0]], { seed: plantEarlierInstall, mode: 'after-start' })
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
