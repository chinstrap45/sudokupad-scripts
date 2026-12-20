/* global Framework */
// #1285.
import { afterEach, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { openPage } from '../page.mjs'
import { installAll, loadInPlace, openPuzzleId, puzzleData, puzzleIdFor } from '../puzzles.mjs'
import { closeDialogWith, openScriptDialog } from '../settings.mjs'
import { useBrowser } from '../session.mjs'
import { settle } from '../settle.mjs'
import { closeClean, DIALOG, LABELS, PLAIN, plantEarlierInstall } from './adjustable-grid-labels-fixtures.mjs'

const NAME = 'Adjustable Grid Labels'
const browser = useBrowser()

const placed = (p) => p.locator(LABELS).evaluateAll((texts) => texts.map((t) => [t.textContent, Math.round(Number(t.getAttribute('x')) * 1e6) / 1e6, Math.round(Number(t.getAttribute('y')) * 1e6) / 1e6]))
// Each band's x and y, in the order the script drew them: top, bottom, left, right.
const bands = (p) => p.locator('#adjustable-grid-labels rect').evaluateAll((rects) => rects.map((r) => [Number(r.getAttribute('x')), Number(r.getAttribute('y'))]))
const clipped = (p) => p.evaluate((selector) => {
  const box = Framework.app.svgRenderer.getElem().getBoundingClientRect()
  return [...document.querySelectorAll(selector)].filter((t) => { const r = t.getBoundingClientRect(); return !(r.width > 0 && r.left >= box.left && r.right <= box.right && r.top >= box.top && r.bottom <= box.bottom) }).length
}, LABELS)
// Draws a rect past the grid on the top (32 units), the right (20) and the left (3), none at the bottom, in SudokuPad's overlay layer unless `layer` names another, then redraws as a puzzle load does.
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
    // The labels are drawn top, bottom, left, right (sides in that order), 9 each.
    const move = (side) => shifted.slice(side * 9, side * 9 + 9).map(([, x, y], i) => [Math.round((x - before[side * 9 + i][1]) * 1e6) / 1e6, Math.round((y - before[side * 9 + i][2]) * 1e6) / 1e6])
    assert.deepEqual(move(0), Array(9).fill([0, -30.5]), 'the top labels moved up by the art\'s reach, less the 1.5 the border already held them out')
    assert.deepEqual(move(1), Array(9).fill([0, 30.5]), 'the bottom labels moved down as far as the top ones, though the art stops short of them')
    assert.deepEqual(move(2), Array(9).fill([-18.5, 0]), 'the left labels moved out by the right side\'s reach, the larger of the pair')
    assert.deepEqual(move(3), Array(9).fill([18.5, 0]), 'the right labels moved out by the art\'s reach')
    const bandsAfter = await bands(p)
    // Rounded as the labels' moves are: Firefox measures the art's reach a few parts in 10^14 off.
    assert.deepEqual(bandsAfter.map(([x, y], i) => [Math.round((x - bandsBefore[i][0]) * 1e6) / 1e6, Math.round((y - bandsBefore[i][1]) * 1e6) / 1e6]), [[-18.5, -30.5], [-18.5, 30.5], [-18.5, -30.5], [18.5, -30.5]], 'each band moved with its side\'s labels, and the top and bottom start, and the left and right start, where the neighbouring band does')
  })

  it('with nothing drawn past the grid the labels sit in their band against the grid: the top row\'s baselines are within the band, about 51 units', async () => {
    await open()
    const all = await placed(p)
    assert.equal(all.length, 36)
    const top = all.slice(0, 9)
    assert.ok(top.every(([, , y]) => y < 0 && y > -51), JSON.stringify(top))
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
