/* global Framework, Element, TreeWalker, requestAnimationFrame */
// What UI Tweaks' halo redoes when nothing about it changed, as counts, never times (#2145; docs/research/large-puzzle-speed.md § The second halo audit): a Save that leaves the halo on or off
// as it was keeps every copy, and a look over the page after a class on <body> reads one text of each kind and not each text.
import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { DARK_PAGE_STYLE, UI_TWEAKS_DIALOG, UI_TWEAKS_HALO_KEY } from '../scripts.mjs'
import { closeDialogWith, closeDialogsAFailedCaseOpens, openScriptDialog } from '../settings.mjs'
import { addScripts, openWith, useBrowser } from '../session.mjs'
import { answerTagManager, puzzleData, puzzleIdFor } from '../puzzles.mjs'
import { startPuzzle } from '../page.mjs'
import { settle } from '../settle.mjs'

const browser = useBrowser()
const DIALOG = UI_TWEAKS_DIALOG
const LAYER = '#ui-tweaks-halo-layer'
const SIDE = 12
const TEXTS = SIDE * SIDE

// A digit in every cell, so that the texts are many and of a few kinds.
const BOARD = puzzleData({ id: 'ui-tweaks-halo-work', rows: SIDE, cols: SIDE, boxRows: 3, boxCols: 4, metadata: { title: 'halo work' } })

const afterFrames = (p) => p.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
const copies = (p) => p.evaluate((layer) => document.querySelectorAll(`${layer} text`).length, LAYER)
// The copies that are not the ones marked before the step.
const unmarked = (p) => p.evaluate((layer) => document.querySelectorAll(`${layer} text:not([data-kept])`).length, LAYER)
const mark = (p) => p.evaluate((layer) => { for (const copy of document.querySelectorAll(`${layer} text`)) copy.setAttribute('data-kept', '') }, LAYER)
const boardPicture = async (p) => { await afterFrames(p); return p.locator('#svgrenderer').screenshot() }
const strokeWidth = (p) => p.evaluate((layer) => window.getComputedStyle(document.querySelector(`${layer} .ui-tweaks-halo text`)).strokeWidth, LAYER)

describe('UI Tweaks\' halo on a board of many texts', { concurrency: false }, () => {
  let context, p, errors
  before(async () => {
    ;({ context, p, errors } = await openWith(browser(), [], {
      seed: (page) => page.addInitScript((key) => { if (window.location.hostname === 'sudokupad.app') window.localStorage.setItem(key, '8') }, UI_TWEAKS_HALO_KEY)
    }))
    await answerTagManager(p)
    await p.goto(`https://sudokupad.app/${await puzzleIdFor(p, BOARD)}`, { waitUntil: 'load' })
    await startPuzzle(p)
    await addScripts(p, ['ui-tweaks.user.js', 'dark-page.user.js'])
    await p.evaluate(() => Framework.setSetting('outlinesondigits', true))
    await p.evaluate((side) => {
      const { app } = Framework
      for (let d = 1; d <= side; d++) {
        app.deselect()
        app.select(app.puzzle.cells.filter((cell) => 1 + (cell.row * 5 + cell.col) % side === d))
        app.act({ type: 'value', arg: String(d % 10) })
      }
      app.deselect()
    }, SIDE)
    assert.equal(await settle(() => copies(p), TEXTS), TEXTS, 'every digit has its copy')
  })
  after(async () => { await context.close() })
  closeDialogsAFailedCaseOpens(() => p)

  const saveWith = async (change) => {
    await openScriptDialog(p, 'UI Tweaks', DIALOG)
    await change()
    await closeDialogWith(p, 'Save', DIALOG)
    await afterFrames(p)
  }

  it('keeps every copy through a Save of another option and of the halo\'s strength', async () => {
    await mark(p)
    const picture = await boardPicture(p)
    await saveWith(() => p.locator(`${DIALOG} input[data-option="wrapButtons"]`).setChecked(true))
    assert.equal(await copies(p), TEXTS)
    assert.equal(await unmarked(p), 0, 'a Save of another option made no copy again')
    assert.ok(picture.equals(await boardPicture(p)), 'and the board looks as before')
    await saveWith(() => p.locator(`${DIALOG} input[data-option="haloStrength"]`).fill('40'))
    assert.equal(await unmarked(p), 0, 'a Save of the strength made no copy again')
    assert.equal(await p.evaluate((layer) => window.getComputedStyle(document.querySelector(`${layer} .ui-tweaks-halo`)).opacity, LAYER), '0.4', 'and the strength shows')
  })

  it('shows a new size at once, and the halo going off and on', async () => {
    const was = await strokeWidth(p)
    await saveWith(() => p.locator(`${DIALOG} input[data-option="markHalo"]`).fill('4'))
    assert.notEqual(await strokeWidth(p), was)
    assert.equal(await copies(p), TEXTS)
    await saveWith(() => p.locator(`${DIALOG} input[data-option="markHalo"]`).fill('0'))
    assert.equal(await copies(p), 0)
    await saveWith(() => p.locator(`${DIALOG} input[data-option="markHalo"]`).fill('6'))
    assert.equal(await settle(() => copies(p), TEXTS), TEXTS)
  })

  it('looks the same after Dark Page\'s style is switched off and on', async () => {
    const picture = await boardPicture(p)
    for (const media of ['not all', '']) {
      await p.evaluate(([selector, value]) => { document.querySelector(selector).media = value }, [DARK_PAGE_STYLE, media])
      await afterFrames(p)
    }
    assert.ok(picture.equals(await boardPicture(p)), 'the board looks as before')
  })

  it('reads one text of each kind after a class on <body>, not each text', async (t) => {
    await p.evaluate(() => {
      const stock = Element.prototype.getClientRects
      const root = document.documentElement
      root.dataset.textReads = '0'
      Element.prototype.getClientRects = function () {
        if (this.localName === 'text') root.dataset.textReads = String(Number(root.dataset.textReads) + 1)
        return stock.call(this)
      }
    })
    await p.evaluate(() => document.body.classList.add('halo-work-probe'))
    await afterFrames(p)
    const reads = Number(await p.evaluate(() => document.documentElement.dataset.textReads))
    t.diagnostic(`${reads} texts read for ${TEXTS}`)
    assert.ok(reads <= TEXTS / 4, `${reads} texts read for ${TEXTS} texts of a few kinds`)
    assert.equal(await copies(p), TEXTS)
    assert.deepEqual(errors, [])
  })

  // SudokuPad's conflict check takes `conflict` off every text and puts it back, three times for a digit with Auto Color Cells on. An attribute that ends where it began is no change, so no text is read for it (#2135).
  it('reads no text when a check takes the class conflict off every text and puts it back', async (t) => {
    const group = '#svgrenderer #cell-values'
    await p.evaluate((selector) => { for (const text of document.querySelectorAll(`${selector} text`)) text.classList.add('conflict') }, group)
    await afterFrames(p)
    const reads = await p.evaluate(async (selector) => {
      const stock = Element.prototype.getClientRects
      let read = 0
      Element.prototype.getClientRects = function () { if (this.localName === 'text') read++; return stock.call(this) }
      const texts = [...document.querySelectorAll(`${selector} text`)]
      for (let check = 0; check < 3; check++) {
        for (const text of texts) text.classList.remove('conflict')
        for (const text of texts) text.classList.add('conflict')
      }
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      Element.prototype.getClientRects = stock
      for (const text of texts) text.classList.remove('conflict')
      return read
    }, group)
    t.diagnostic(`${reads} texts read for ${TEXTS}`)
    assert.ok(reads <= 10, `${reads} texts read for ${TEXTS} texts that ended as they began`)
    assert.equal(await copies(p), TEXTS)
  })

  // Each new copy goes before the copy of the next text after it, found by a walk; made last to first, the walk of each stops at once (#2065, #2118). Made first to last it passes every later new text: about N²/2 steps.
  it('makes many new texts\' copies with a walk of a few steps each', async (t) => {
    const NEW = 100
    const steps = await p.evaluate(async (count) => {
      const stock = TreeWalker.prototype.nextNode
      let walked = 0
      TreeWalker.prototype.nextNode = function () { walked++; return stock.call(this) }
      const group = document.querySelector('#svgrenderer #cell-values')
      const model = group.querySelector('text')
      for (let i = 0; i < count; i++) group.append(model.cloneNode(true))
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      TreeWalker.prototype.nextNode = stock
      return walked
    }, NEW)
    t.diagnostic(`${steps} steps for ${NEW} new texts`)
    assert.equal(await copies(p), TEXTS + NEW)
    assert.ok(steps <= 4 * NEW, `${steps} steps of a walk for ${NEW} new texts`)
  })
})
