/* global Framework */
import { afterEach, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { gridPoint, restart } from '../board.mjs'
import { openPage } from '../page.mjs'
import { installAll, loadInPlace, openPuzzleId, puzzleData, puzzleIdFor } from '../puzzles.mjs'
import { closeDialogWith, openScriptDialog } from '../settings.mjs'
import { useBrowser } from '../session.mjs'
import { settle } from '../settle.mjs'
import { BUTTON, closeClean, DIALOG, LABELS, MENU, openMenu, PLAIN, plantEarlierInstall } from './adjustable-grid-labels-fixtures.mjs'

const NAME = 'Adjustable Grid Labels'
const browser = useBrowser()

const placed = (p) => p.locator(LABELS).evaluateAll((texts) => texts.map((t) => [t.textContent, Math.round(Number(t.getAttribute('x')) * 1e6) / 1e6, Math.round(Number(t.getAttribute('y')) * 1e6) / 1e6]))
const bands = (p) => p.locator('#adjustable-grid-labels rect').evaluateAll((rects) => rects.map((r) => [Number(r.getAttribute('x')), Number(r.getAttribute('y'))]))
const clipped = (p) => p.evaluate((selector) => {
  const box = Framework.app.svgRenderer.getElem().getBoundingClientRect()
  return [...document.querySelectorAll(selector)].filter((t) => { const r = t.getBoundingClientRect(); return !(r.width > 0 && r.left >= box.left && r.right <= box.right && r.top >= box.top && r.bottom <= box.bottom) }).length
}, LABELS)
const plant = (p, layer = 'overlay') => p.evaluate((layerId) => {
  const size = Framework.app.svgRenderer.constructor.CellSize
  const overlay = document.getElementById(layerId)
  const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect')
  rect.setAttribute('id', 'planted-art')
  rect.setAttribute('x', -3)
  rect.setAttribute('y', -32)
  rect.setAttribute('width', 9 * size + 3 + 20)
  rect.setAttribute('height', 9 * size + 32 - 10)
  overlay.appendChild(rect)
  Framework.app.puzzle.trigger('progressloaded')
}, layer)

describe('Adjustable Grid Labels outside what the puzzle draws', { concurrency: false }, () => {
  let context, p, errors

  beforeEach(async () => { ;({ context, p, errors } = await openPage(browser(), { seed: async (page) => { await plantEarlierInstall(page); await installAll(page) } })) })
  afterEach(() => closeClean({ context, errors }))

  const open = async () => openPuzzleId(p, await puzzleIdFor(p, PLAIN))

  it('a side with art past the grid moves out whole by that much, and its opposite side by as much', async () => {
    await open()
    const before = await settle(() => placed(p), await placed(p))
    const bandsBefore = await bands(p)
    assert.equal(before.length, 36)
    await plant(p)
    const shifted = await settle(() => placed(p), before)
    const move = (side) => shifted.slice(side * 9, side * 9 + 9).map(([, x, y], i) => [Math.round((x - before[side * 9 + i][1]) * 1e6) / 1e6, Math.round((y - before[side * 9 + i][2]) * 1e6) / 1e6])
    assert.deepEqual(move(0), Array(9).fill([0, -30.5]), 'the top labels moved up by the art\'s reach, less the 1.5 the border already held them out')
    assert.deepEqual(move(1), Array(9).fill([0, 30.5]), 'the bottom labels moved down as far as the top ones, though the art stops short of them')
    assert.deepEqual(move(2), Array(9).fill([-18.5, 0]), 'the left labels moved out by the right side\'s reach, the larger of the pair')
    assert.deepEqual(move(3), Array(9).fill([18.5, 0]), 'the right labels moved out by the art\'s reach')
    const bandsAfter = await bands(p)
    // Rounded: Firefox measures the art's reach a few parts in 10^14 off.
    assert.deepEqual(bandsAfter.map(([x, y], i) => [Math.round((x - bandsBefore[i][0]) * 1e6) / 1e6, Math.round((y - bandsBefore[i][1]) * 1e6) / 1e6]), [[-18.5, -30.5], [-18.5, 30.5], [-18.5, -30.5], [18.5, -30.5]], 'each band moved with its side\'s labels, and the top and bottom start, and the left and right start, where the neighbouring band does')
  })

  it('no band covers the outer half of the puzzle\'s outer border (#1783)', async () => {
    await open()
    const { half, edges } = await p.evaluate(() => {
      const size = Framework.app.svgRenderer.constructor.CellSize
      const { rows, cols } = Framework.app.puzzle
      const widths = [...document.querySelectorAll('#cell-grids [stroke-width]')].map((e) => Number.parseFloat(e.getAttribute('stroke-width')))
      const [top, bottom, left, right] = [...document.querySelectorAll('#adjustable-grid-labels > rect')].map((r) => ['x', 'y', 'width', 'height'].map((name) => Number(r.getAttribute(name))))
      return { half: Math.max(...widths) / 2, edges: { top: -(top[1] + top[3]), bottom: bottom[1] - rows * size, left: -(left[0] + left[2]), right: right[0] - cols * size } }
    })
    assert.ok(half > 0, 'the grid layer draws a border')
    for (const side of ['top', 'bottom', 'left', 'right']) assert.ok(edges[side] >= half, `the ${side} band starts ${edges[side]} past the grid, clear of the border's ${half}`)
  })

  // #2078: a given's text box is its line height, not its ink. This font size is what a font with a tall line box does at UI Tweaks' 110%: the digit sits whole
  // inside its cell and the box of a given in the top or bottom row passes the grid's edge.
  const TALL_BOX = '#cell-givens text, #ui-tweaks-halo-layer .cell-givens text { font-size: 62px !important; }'
  const EDGE_GIVENS = puzzleData({ id: 'labels-reach-edge-givens', givens: [[0, 4, 5], [8, 4, 5], [4, 0, 5], [4, 8, 5]], metadata: { title: 'labels reach edge givens' } })
  const passesGrid = (selector) => p.evaluate((texts) => {
    const size = Framework.app.svgRenderer.constructor.CellSize
    const to = Framework.app.svgRenderer.getElem().getScreenCTM().inverse()
    return [...document.querySelectorAll(texts)].some((t) => { const r = t.getBoundingClientRect(); const top = new window.DOMPoint(r.left, r.top).matrixTransform(to).y; const bottom = new window.DOMPoint(r.left, r.bottom).matrixTransform(to).y; return top < 0 || bottom > 9 * size })
  }, selector)
  const bandsAndLabels = async () => ({ placed: await placed(p), bands: await bands(p) })

  it('a given whose text box passes the grid\'s edge, its ink inside its cell, moves nothing (#2078)', async () => {
    await openPuzzleId(p, await puzzleIdFor(p, EDGE_GIVENS))
    const flush = await settle(bandsAndLabels, await bandsAndLabels())
    await p.addStyleTag({ content: TALL_BOX })
    assert.equal(await passesGrid('#cell-givens text'), true, 'a given\'s box passes the grid\'s edge')
    await p.evaluate(() => Framework.app.puzzle.trigger('progressloaded'))
    assert.deepEqual(await settle(bandsAndLabels, flush), flush, 'the bands stay flush on the grid')
  })

  const plantClue = (p) => p.evaluate(() => {
    const text = document.createElementNS('http://www.w3.org/2000/svg', 'text')
    text.setAttribute('x', 288)
    text.setAttribute('y', -40)
    text.setAttribute('text-anchor', 'middle')
    text.textContent = '12'
    document.getElementById('cell-givens').appendChild(text)
    Framework.app.puzzle.trigger('progressloaded')
  })

  it('an outside clue past the grid in the givens layer still moves the labels out (#2078)', async () => {
    await open()
    const before = await settle(() => placed(p), await placed(p))
    await plantClue(p)
    const after = await settle(() => placed(p), before)
    assert.ok(after[0][2] < before[0][2], 'the top labels moved out')
  })

  // #2170: SudokuPad's `#underlay` holds a transparent rect larger than the grid on a puzzle that is not square.
  // `above` is how many cells the rect reaches above the grid.
  const plantRect = (p, fill, above) => p.evaluate(([paint, cells]) => {
    const size = Framework.app.svgRenderer.constructor.CellSize
    const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect')
    for (const [name, value] of Object.entries({ x: 0, y: -cells * size, width: 9 * size, height: (9 + cells) * size, fill: paint, stroke: 'none' })) rect.setAttribute(name, value)
    document.getElementById('underlay').appendChild(rect)
    Framework.app.puzzle.trigger('progressloaded')
  }, [fill, above])

  it('a transparent shape larger than the grid moves nothing, and a visible one beside it still does (#2170)', async () => {
    await open()
    const before = await settle(() => placed(p), await placed(p))
    await plantRect(p, '#FFFFFF00', 3)
    assert.deepEqual(await settle(() => placed(p), before), before, 'the labels stay against the grid')
    await plantRect(p, '#000000', 0.5)
    const after = await settle(() => placed(p), before)
    assert.ok(after[0][2] < before[0][2], 'the top labels moved out for the visible shape')
  })

  const openWith = async (id, art) => openPuzzleId(p, await puzzleIdFor(p, puzzleData({ id, metadata: { title: id }, ...art })))
  const placedAlone = async () => { await open(); return settle(() => placed(p), await placed(p)) }

  it('a transparent arrow and a transparent text past the grid move nothing (#2170)', async () => {
    const alone = await placedAlone()
    await openWith('labels-reach-unseen', {
      arrows: [{ color: '#00000000', thickness: 4, headLength: 0.3, wayPoints: [[-1.5, 2.5], [-1.5, 6.5]] }],
      overlays: [{ center: [4.5, -1.5], width: 1, height: 1, text: 'x', color: '#00000000', fontSize: 24 }]
    })
    await p.waitForFunction(() => document.querySelector('#arrows path') && document.querySelector('#overlay text'))
    assert.deepEqual(await settle(() => placed(p), alone), alone)
  })

  it('labels drawn while SudokuPad\'s Hide Colours is on stay outside the colored cells past the grid (#2170)', async () => {
    const alone = await placedAlone()
    const cell = { width: 1, height: 1, backgroundColor: '#ff8080' }
    await openWith('labels-reach-hide-colours', { underlays: [{ ...cell, center: [-0.5, 4.5] }, { ...cell, center: [4.5, -0.5] }] })
    const outside = await settle(() => placed(p), await placed(p))
    assert.ok(outside[0][2] <= alone[0][2] - await p.evaluate(() => Framework.app.svgRenderer.constructor.CellSize) + 2, 'the labels start a cell further out than with no art')
    await p.evaluate(() => Framework.setSetting('hidecolours', true))
    await p.waitForFunction(() => [...document.querySelectorAll('#underlay rect')].some((rect) => window.getComputedStyle(rect).fillOpacity === '0'))
    await p.evaluate(() => Framework.app.puzzle.trigger('progressloaded'))
    assert.deepEqual(await settle(() => placed(p), outside), outside)
  })

  // #2230: a stroke is drawn half outside its shape's box.
  const outerEdge = (selector) => p.evaluate((shape) => Math.min(...[...document.querySelectorAll(shape)].map((element) => /** @type {SVGGraphicsElement} */ (element).getBBox().y - Number(element.closest('[stroke-width]').getAttribute('stroke-width')) / 2)), selector)
  for (const [name, art, selector] of /** @type {[string, Record<string, unknown>, string][]} */ ([
    ['a circle with a thick border outside the grid', { underlays: [{ center: [-1, 4.5], width: 1, height: 1, rounded: true, borderColor: '#000000', borderSize: 10, backgroundColor: '#ffffff' }] }, '#underlay rect[rx]'],
    ['a thick line on the grid\'s own edge', { lines: [{ wayPoints: [[0, 1.5], [0, 6.5]], color: '#dd0000', thickness: 12 }] }, '#arrows path[stroke-width="12"]'],
    // SudokuPad writes an arrow's width on the group around it. The arrow points off the edge, so its head is inside the grid.
    ['a thick arrow\'s shaft on the grid\'s own edge', { arrows: [{ wayPoints: [[0, 1.5], [0, 6.5], [2.5, 6.5]], color: '#dd0000', thickness: 12, headLength: 0.3 }] }, '#arrows g[stroke-width="12"] path']
  ])) {
    it(`${name} is whole: the top band starts where its stroke ends`, async () => {
      await openWith('labels-reach-stroke', art)
      const want = await outerEdge(selector)
      assert.equal(await settle(topBandFoot, want), want)
    })
  }

  // #2230: SudokuPad fetches a background picture and adds it after the labels are drawn, as big as the board is with no labels.
  const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M/wHwAEBgIApD5fRAAAAABJRU5ErkJggg==', 'base64')
  for (const target of ['background', 'underlay']) {
    it(`the labels stand outside a picture in the ${target} layer from the opening, move in when SudokuPad hides it, and stand where they did when it shows it again`, async () => {
      let served
      const asked = new Promise((resolve) => { served = resolve })
      await p.route(/made-up\.test/, async (route) => {
        // Held until the labels are drawn, as a slow picture is.
        await asked
        await route.fulfill({ status: 200, contentType: 'image/png', headers: { 'access-control-allow-origin': '*' }, body: PNG })
      })
      await openWith('labels-reach-picture', { metadata: { title: 'labels reach picture', bgimage: 'https://made-up.test/a.png', ...(target === 'underlay' && { bgimagetarget: target }) } })
      const flush = await settle(topBandFoot, -1.5)
      assert.equal(flush, -1.5, 'no picture yet: against the border')
      served()
      const picture = p.locator(`#${target} image`)
      await picture.waitFor({ state: 'attached' })
      const top = Number(await picture.getAttribute('y'))
      assert.ok(top < flush, `the picture has a margin: ${top}`)
      assert.equal(await settle(topBandFoot, top), top, 'the band ends where the picture starts')
      assert.equal(await settle(() => clipped(p), 0), 0, 'the board was fitted again')
      await p.evaluate(() => Framework.setSetting('hidebgimage', true))
      await picture.waitFor({ state: 'detached' })
      assert.equal(await settle(topBandFoot, flush), flush, 'back against the border')
      await p.evaluate(() => Framework.setSetting('hidebgimage', false))
      await picture.waitFor({ state: 'attached' })
      assert.equal(await settle(topBandFoot, top), top, 'shown again: where the opening put them')
      assert.equal(Number(await picture.getAttribute('y')), top, 'the picture is as big as it was')
    })
  }

  it('a picture hidden from the opening, or on a puzzle loaded in the tab, comes back no bigger than the board without labels', async () => {
    await p.route(/made-up\.test/, (route) => route.fulfill({ status: 200, contentType: 'image/png', headers: { 'access-control-allow-origin': '*' }, body: PNG }))
    const withPicture = (id) => puzzleData({ id, metadata: { title: id, bgimage: `https://made-up.test/${id}.png` } })
    await p.addInitScript(() => window.localStorage.setItem('svencodes_settings', JSON.stringify({ ...JSON.parse(window.localStorage.getItem('svencodes_settings')), hidebgimage: true })))
    await openPuzzleId(p, await puzzleIdFor(p, withPicture('labels-reach-hidden')))
    assert.equal(await settle(topBandFoot, -1.5), -1.5, 'hidden: against the border')
    const picture = p.locator('#background image')
    await p.evaluate(() => Framework.setSetting('hidebgimage', false))
    await picture.waitFor({ state: 'attached' })
    assert.equal(await settle(topBandFoot, -16), -16, 'shown for the first time')
    // SudokuPad's own `loadBgImage` fetches a picture, then adds it even when Hide Background Image was switched on during the fetch. So each puzzle's own picture, a new element, is waited for before it is hidden.
    const loadWithPicture = async (puzzle) => {
      const last = await picture.elementHandle()
      await loadInPlace(p, puzzle.id, { source: await puzzleIdFor(p, puzzle) })
      await p.waitForFunction((gone) => { const image = document.querySelector('#background image'); return image !== null && image !== gone }, last)
    }
    // Loaded in the tab, the first with art far out: its board without labels is bigger, and the second's is not.
    const far = { ...withPicture('labels-reach-far'), underlays: [{ center: [-1.5, 4.5], width: 1, height: 1, backgroundColor: '#ff8080' }] }
    for (const { puzzle, foot } of [{ puzzle: far, foot: -144 }, { puzzle: withPicture('labels-reach-near'), foot: -16 }]) {
      await loadWithPicture(puzzle)
      await p.evaluate(() => Framework.setSetting('hidebgimage', true))
      await picture.waitFor({ state: 'detached' })
      await p.evaluate(() => Framework.setSetting('hidebgimage', false))
      await picture.waitFor({ state: 'attached' })
      assert.equal(await settle(topBandFoot, foot), foot, `after a load of ${puzzle.id} in the tab`)
    }
    // With the labels off the picture is SudokuPad's own, sized to the puzzle that is open.
    await p.locator(BUTTON).click()
    await p.locator('#adjustable-grid-labels').waitFor({ state: 'detached' })
    await loadWithPicture({ ...far, id: 'labels-reach-far-off' })
    await p.evaluate(() => Framework.setSetting('hidebgimage', true))
    await picture.waitFor({ state: 'detached' })
    await p.evaluate(() => Framework.setSetting('hidebgimage', false))
    await picture.waitFor({ state: 'attached' })
    assert.equal(Number(await picture.getAttribute('y')), -144, 'the labels off: the picture reaches over the art')
  })

  // #2104: UI Tweaks' halo keeps copies of the digits in a layer of its own. The settings are saved before the load, and UI Tweaks is installed first, so its
  // copies are there when the labels are first drawn. The tall box is in place as the page loads, so the copies are made from it.
  const haloOn = async () => {
    await closeClean({ context, errors })
    ;({ context, p, errors } = await openPage(browser(), {
      seed: async (page) => {
        await plantEarlierInstall(page)
        await page.addInitScript((css) => {
          for (const [key, data] of [['UiTweaks_markHalo', 4], ['UiTweaks_digitSize', 110]]) window.localStorage.setItem('svencodes_' + key, JSON.stringify(data))
          document.addEventListener('DOMContentLoaded', () => document.head.appendChild(Object.assign(document.createElement('style'), { textContent: css })))
        }, TALL_BOX)
        await installAll(page, undefined, { first: 'ui-tweaks.user.js' })
      }
    }))
  }
  const copyPassesGrid = () => passesGrid('#ui-tweaks-halo-layer .cell-givens text')
  // Rounded: a box read through the screen matrix is a trillionth of a unit off.
  const topBandFoot = () => p.locator('#adjustable-grid-labels rect').first().evaluate((r) => Math.round((Number(r.getAttribute('y')) + Number(r.getAttribute('height'))) * 1e6) / 1e6)
  // The bands of a grid with nothing past it start at the outer border's edge, as on PLAIN with no halo.
  const flushFoot = async () => { await open(); return settle(topBandFoot, await topBandFoot()) }

  for (const { when, act } of [{ when: 'on load', act: async () => {} }, { when: 'after a Restart', act: () => restart(p) }]) {
    it(`with UI Tweaks' halo on, the copies of givens whose boxes pass the grid move nothing ${when} (#2104)`, async () => {
      const flush = await flushFoot()
      await haloOn()
      await openPuzzleId(p, await puzzleIdFor(p, EDGE_GIVENS))
      assert.equal(await settle(copyPassesGrid, true), true, 'a copy\'s box passes the grid\'s edge')
      await act()
      assert.equal(await settle(copyPassesGrid, true), true, 'the copies are still there')
      assert.equal(await settle(topBandFoot, flush), flush, 'the top band stays flush on the grid')
    })
  }

  it('with UI Tweaks\' halo on, an outside clue past the grid still moves the labels out (#2104)', async () => {
    await haloOn()
    await open()
    const before = await settle(() => placed(p), await placed(p))
    await plantClue(p)
    const after = await settle(() => placed(p), before)
    assert.ok(after[0][2] < before[0][2], 'the top labels moved out')
    const copied = () => p.evaluate(() => [...document.querySelectorAll('#ui-tweaks-halo-layer text')].some((t) => t.textContent === '12'))
    assert.equal(await settle(copied, true), true, 'the halo holds a copy of the clue')
  })

  it('a mark in the solver\'s own pen layer past the grid moves nothing', async () => {
    await open()
    const before = await placed(p)
    await plant(p, 'cell-pen')
    assert.deepEqual(await settle(() => placed(p), before), before)
  })

  it('a puzzle that draws a line past the grid is labelled outside it from its load', async () => {
    const art = puzzleData({ id: 'labels-reach-line', givens: [[0, 0, 1]], metadata: { title: 'labels reach line' }, lines: [{ wayPoints: [[-0.5, 0.5], [-0.5, 8.5]], color: '#cc0000', thickness: 12 }] })
    await open()
    const plain = await placed(p)
    await loadInPlace(p, 'labels-reach-line', { source: await puzzleIdFor(p, art) })
    const drawn = await settle(async () => (await placed(p))[0][2] < plain[0][2] ? 'out' : 'in', 'out')
    assert.equal(drawn, 'out', 'the top labels are further out than on a plain grid')
  })

  it('a puzzle load that clears the art puts every label back where it was', async () => {
    await open()
    const before = await placed(p)
    await plant(p)
    assert.notDeepEqual(await settle(() => placed(p), before), before, 'the planted art moved labels')
    await loadInPlace(p, 'labels-reach-plain', { source: await puzzleIdFor(p, PLAIN) })
    assert.deepEqual(await settle(() => placed(p), before), before)
  })

  it('a number wider than its band is not clipped: the board is fitted to the numbers too (#2230)', async () => {
    await openPuzzleId(p, await puzzleIdFor(p, puzzleData({ id: 'labels-reach-tall', rows: 120, cols: 9, metadata: { title: 'labels reach tall' } })))
    await openMenu(p)
    await p.locator(`${MENU} [data-act="pick"]`).click()
    await p.mouse.click(...await gridPoint(p, [115.5, 3.5]))
    const longest = () => p.locator(LABELS).evaluateAll((texts) => Math.max(...texts.map((t) => t.textContent.length)))
    assert.equal(await settle(longest, 4), 4, 'the first rows read -114 and on')
    await openMenu(p)
    await p.locator(`${MENU} [data-setting="size"]`).evaluate((/** @type {HTMLInputElement} */ slider) => {
      slider.value = slider.max
      for (const type of ['input', 'change']) slider.dispatchEvent(new window.Event(type, { bubbles: true }))
    })
    const pastTheBox = () => p.evaluate((selector) => {
      const { x } = Framework.app.svgRenderer.getElem().viewBox.baseVal
      const lefts = [...document.querySelectorAll(selector)].map((t) => /** @type {SVGTextElement} */ (t).getBBox().x)
      const band = Math.min(...[...document.querySelectorAll('#adjustable-grid-labels > rect')].map((r) => Number(r.getAttribute('x'))))
      return { wide: Math.min(...lefts) < band, past: lefts.filter((left) => left < x).length }
    }, LABELS)
    assert.deepEqual(await settle(pastTheBox, { wide: true, past: 0 }), { wide: true, past: 0 })
  })

  for (const size of ['20', '100', '120']) {
    it(`no label is clipped with the art past the grid at ${size}%`, async () => {
      await open()
      await openScriptDialog(p, NAME, DIALOG)
      await p.locator(`${DIALOG} [data-setting="size"]`).fill(size)
      await closeDialogWith(p, 'Save', DIALOG)
      await plant(p)
      await p.evaluate(() => window.dispatchEvent(new window.Event('resize')))
      assert.equal(await settle(() => p.locator(LABELS).count(), 36), 36, 'every label is drawn')
      assert.equal(await settle(() => clipped(p), 0), 0, 'no label reaches outside the board\'s box')
    })
  }
})
