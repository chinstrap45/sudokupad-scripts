/* global Framework, PuzzleTools */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { addScripts, openWith, useBrowser } from '../session.mjs'
import { answerTagManager, puzzleData, puzzleIdFor } from '../puzzles.mjs'
import { startPuzzle } from '../page.mjs'
import { settle, stable } from '../settle.mjs'

const browser = useBrowser()
const COPIES = '#ui-tweaks-halo-layer .ui-tweaks-halo text'
const BOARD = puzzleData({
  id: 'ui-tweaks-snow',
  givens: [[4, 4, 5]],
  cages: [{ cells: [[0, 0], [0, 1]], value: '12' }],
  metadata: { title: 'snow' }
})
// The mask is drawn 120 ms after a change to the board, so a loop draws many in this time.
const QUIET_MS = 2000

async function openBoard () {
  const seed = (p) => p.addInitScript(() => {
    if (window.location.hostname === 'sudokupad.app') window.localStorage.setItem('svencodes_UiTweaks_markHalo', '8')
  })
  const opened = await openWith(browser(), [], { seed })
  const { p } = opened
  await answerTagManager(p)
  await p.goto(`https://sudokupad.app/${await puzzleIdFor(p, BOARD)}`, { waitUntil: 'load' })
  await startPuzzle(p)
  await addScripts(p, ['ui-tweaks.user.js'])
  await p.waitForSelector(COPIES, { state: 'attached' })
  return opened
}

// Starts SudokuPad's snow whatever the month, with its falling flakes (a file the recording lacks) stubbed, and counts the masks it draws of the board.
const startSnow = (p) => p.evaluate(async () => {
  const page = /** @type {any} */ (window)
  page.SnowFX = class { start () {} stop () {} refresh () {} releaseSnowAt () {} }
  const snow = /** @type {any} */ (Object.values(Framework.features).find((feature) => /** @type {any} */ (feature).renderSnowMask))
  const stock = snow.renderSnowMask
  page.__snowMasks = 0
  snow.renderSnowMask = function (...args) { page.__snowMasks++; return stock.apply(this, args) }
  await snow.startSnow()
})
const masks = (p) => p.evaluate(() => /** @type {any} */ (window).__snowMasks)
const copies = (p) => p.locator(COPIES).allTextContents()

describe('Halo size with SudokuPad\'s snow on', { concurrency: false }, () => {
  it('one entry makes the snow draw its mask once and then no more, and the entry has its halo', async () => {
    const { context, p, errors } = await openBoard()
    await startSnow(p)
    // Not `stable`, which throws on the loop before the count below is read.
    await p.waitForTimeout(QUIET_MS)
    const before = await masks(p)
    assert.ok(before > 0, 'the snow draws a mask when it starts')
    await p.evaluate(() => {
      const { app } = Framework
      app.select(app.grid.getCell(2, 3))
      app.act({ type: 'value', arg: '7' })
      app.deselect()
    })
    await settle(async () => (await masks(p)) > before, true)
    // "Nothing more happened in this time".
    await p.waitForTimeout(QUIET_MS)
    assert.equal(await masks(p) - before, 1)
    assert.deepEqual((await copies(p)).sort(), ['12', '5', '7'])
    assert.deepEqual(errors, [])
    await context.close()
  })

  it('a picture of the board leaves the copies the same nodes, and a style or root style that stays makes them again', async () => {
    const { context, p, errors } = await openBoard()
    const kept = async (change) => {
      await p.evaluate((selector) => document.querySelectorAll(selector).forEach((copy) => copy.setAttribute('data-kept', '')), COPIES)
      await change()
      // A frame later the halo's observers have run.
      await p.evaluate(() => new Promise((resolve) => window.requestAnimationFrame(() => resolve(undefined))))
      return p.locator(`${COPIES}[data-kept]`).count()
    }
    const size = () => p.locator(COPIES).first().evaluate((copy) => window.getComputedStyle(copy).fontSize)
    const all = (await stable(() => copies(p))).length
    assert.equal(all, 2)
    assert.equal(await kept(() => p.evaluate(async () => { await PuzzleTools.puzzleToSvg({ width: 100, height: 100 }) })), all)
    assert.equal(await kept(() => p.evaluate(() => { document.querySelector('#svgrenderer').setAttribute('style', 'letter-spacing: 1px') })), 0)
    assert.equal(await kept(() => p.evaluate(() => {
      const style = document.createElement('style')
      style.id = 'stays'
      style.textContent = '#svgrenderer text { font-size: 40px !important; }'
      document.querySelector('#svgrenderer defs').prepend(style)
    })), 0)
    assert.equal(await size(), '40px')
    assert.equal(await kept(() => p.evaluate(() => document.querySelector('#stays').remove())), 0)
    assert.notEqual(await size(), '40px')
    assert.deepEqual(errors, [])
    await context.close()
  })
})
