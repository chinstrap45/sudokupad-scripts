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
import { PRESS_CLAIM_ATTRIBUTE } from '../../lib/press-claim.js'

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
// The texts the halo has read since the count was last started. A plain variable of the page: written on an element, the count would itself be a change the halo looks at.
const countReads = (p) => p.evaluate(() => { window.__textReads = 0 })
const reads = (p) => p.evaluate(() => window.__textReads)
const strokeWidth = (p) => p.evaluate((layer) => window.getComputedStyle(document.querySelector(`${layer} .ui-tweaks-halo text`)).strokeWidth, LAYER)

// The page of a started puzzle with Halo size 8, the scripts put in after the start; `seed` runs before anything of the page.
async function openHaloBoard (puzzle, scripts, seed = async (_page) => {}) {
  const opened = await openWith(browser(), [], {
    seed: async (page) => {
      await page.addInitScript((key) => { if (window.location.hostname === 'sudokupad.app') window.localStorage.setItem(key, '8') }, UI_TWEAKS_HALO_KEY)
      await seed(page)
    }
  })
  const { p } = opened
  await answerTagManager(p)
  await p.goto(`https://sudokupad.app/${await puzzleIdFor(p, puzzle)}`, { waitUntil: 'load' })
  await startPuzzle(p)
  await addScripts(p, scripts)
  return opened
}

describe('UI Tweaks\' halo on a board of many texts', { concurrency: false }, () => {
  let context, p, errors
  before(async () => {
    ;({ context, p, errors } = await openHaloBoard(BOARD, ['ui-tweaks.user.js', 'dark-page.user.js']))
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
    await p.evaluate(() => {
      const stock = Element.prototype.getClientRects
      Element.prototype.getClientRects = function () { if (this.localName === 'text') window.__textReads++; return stock.call(this) }
    })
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
    await countReads(p)
    await p.evaluate(() => document.body.classList.add('halo-work-probe'))
    await afterFrames(p)
    const read = await reads(p)
    t.diagnostic(`${read} texts read for ${TEXTS}`)
    assert.ok(read > 0 && read <= TEXTS / 4, `${read} texts read for ${TEXTS} texts of a few kinds`)
    assert.equal(await copies(p), TEXTS)
    assert.deepEqual(errors, [])
  })

  // A dialog holds the press claim on <html> for a moment after a press closes it, and no rule reads it (#2183).
  it('reads no text when a press claim comes and goes on <html>', async () => {
    await countReads(p)
    for (const on of [true, false]) {
      await p.evaluate(([name, claimed]) => { document.documentElement.toggleAttribute(name, claimed) }, [PRESS_CLAIM_ATTRIBUTE, on])
      await afterFrames(p)
    }
    assert.equal(await reads(p), 0)
    assert.equal(await copies(p), TEXTS)
  })

  // Auto Rules Resizer toggles its classes on <body> at each `mouseover`, and no rule of the halo reads them: a style read for one made Chrome lay the whole board out (#2288).
  it('reads no style when Auto Rules Resizer\'s classes come and go on <body>, and still reads one for another class', async () => {
    await p.evaluate(() => {
      /** @type {any} */ (window).__styleReads = 0
      const holder = /** @type {any} */ (window)
      holder.__stockStyle = window.getComputedStyle
      const stock = window.getComputedStyle
      window.getComputedStyle = function (...args) { /** @type {any} */ (window).__styleReads++; return stock.apply(this, args) }
    })
    for (const on of [true, false]) {
      await p.evaluate((claimed) => { document.body.classList.toggle('rules-resizer-hovered', claimed); document.body.classList.toggle('rules-resizer-shown', claimed) }, on)
      await afterFrames(p)
    }
    assert.equal(await p.evaluate(() => /** @type {any} */ (window).__styleReads), 0, 'no style read for a hover')
    await p.evaluate(() => document.body.classList.add('halo-work-probe-2'))
    await afterFrames(p)
    assert.ok(await p.evaluate(() => /** @type {any} */ (window).__styleReads) > 0, 'a class that may restyle a text is still read')
    await p.evaluate(() => { document.body.classList.remove('halo-work-probe-2'); window.getComputedStyle = /** @type {any} */ (window).__stockStyle })
    assert.equal(await copies(p), TEXTS)
  })

  // SudokuPad writes the board's `viewBox` at each `resize`, changed or not, and no text's style comes from it (#2367).
  it('reads no text when SudokuPad fits the board again, nor when the fit moves the edges', async () => {
    await countReads(p)
    const wrote = await p.evaluate(async () => {
      const board = document.querySelector('#svgrenderer')
      const seen = new window.MutationObserver(() => {})
      seen.observe(board, { attributes: true, attributeFilter: ['viewBox'] })
      Framework.app.resize()
      return seen.takeRecords().length
    })
    assert.ok(wrote > 0, 'SudokuPad wrote the viewBox')
    await afterFrames(p)
    assert.equal(await reads(p), 0, 'no text read for a fit that changed nothing')
    for (const by of [-16, 16]) {
      await p.evaluate((move) => {
        const board = document.querySelector('#svgrenderer')
        const [x, y, width, height] = board.getAttribute('viewBox').split(' ').map(Number)
        board.setAttribute('viewBox', [x + move, y + move, width - 2 * move, height - 2 * move].join(' '))
      }, by)
      await afterFrames(p)
    }
    assert.equal(await reads(p), 0, 'no text read for moved edges')
    assert.equal(await copies(p), TEXTS)
  })

  // SudokuPad's conflict check takes `conflict` off every text and puts it back, once for each check. An attribute that ends where it began is no change, so no text is read for it (#2135).
  it('reads no text when a check takes the class conflict off every text and puts it back', async (t) => {
    const group = '#svgrenderer #cell-values'
    await p.evaluate((selector) => { for (const text of document.querySelectorAll(`${selector} text`)) text.classList.add('conflict') }, group)
    await afterFrames(p)
    await countReads(p)
    await p.evaluate((selector) => {
      const texts = [...document.querySelectorAll(`${selector} text`)]
      for (let check = 0; check < 3; check++) {
        for (const text of texts) text.classList.remove('conflict')
        for (const text of texts) text.classList.add('conflict')
      }
    }, group)
    await afterFrames(p)
    const read = await reads(p)
    await p.evaluate((selector) => { for (const text of document.querySelectorAll(`${selector} text`)) text.classList.remove('conflict') }, group)
    t.diagnostic(`${read} texts read for ${TEXTS}`)
    assert.equal(read, 0, `${read} texts read for ${TEXTS} texts that ended as they began`)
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

// SudokuPad's conflict check takes the class `conflict` off every mark that has it and puts it back, and each write is a record the halo's observer has to read (#2151). The copies do not have the
// class, so a digit costs the two records of each mark, and none for the copies.
describe('UI Tweaks\' halo on a board of many conflicting marks', { concurrency: false }, () => {
  // The records of the digit itself: its text, its color of the board's error cells, and the selection.
  const OTHER_RECORDS = 100
  it('reads the two records of each conflicting mark for one digit, and copies nothing but the digit', async (t) => {
    const { context, p, errors } = await openHaloBoard({ ...BOARD, id: 'ui-tweaks-halo-conflicts' }, ['ui-tweaks.user.js'], async (page) => {
      // The records given to the one observer that watches the board with old values, the halo's.
      await page.addInitScript(() => {
        const Stock = window.MutationObserver
        window.__records = 0
        window.MutationObserver = class extends Stock {
          watchesBoard = false
          constructor (changed) { super((records, observer) => { /** @type {any} */ (observer).count(records); changed(records, observer) }) }
          count (records) { if (this.watchesBoard) window.__records += records.length; return records }
          observe (target, options) { this.watchesBoard ||= Boolean(options.attributeOldValue) && target instanceof Element && target.id === 'svgrenderer'; super.observe(target, options) }
          takeRecords () { return this.count(super.takeRecords()) }
        }
      })
    })
    try {
      const marks = await p.evaluate(() => {
        Framework.setSetting('checkpencilmarks', true)
        const { app } = Framework
        const act = (cells, type, arg) => { app.deselect(); app.select(cells); app.act({ type, arg }); app.deselect() }
        const { cells } = app.puzzle
        for (const digit of ['1', '2', '3', '4']) {
          act(cells.filter((cell) => cell.row > 0), 'pencilmarks', digit)
          act(cells.filter((cell) => cell.row === 0 && cell.col === Number(digit)), 'value', digit)
          act(cells.filter((cell) => cell.row === 6 && cell.col === 4 + Number(digit)), 'value', digit)
          act(cells.filter((cell) => cell.row === 9 && cell.col === 8 + Number(digit) - 1), 'value', digit)
        }
        return document.querySelectorAll('#cell-pencilmarks .conflict').length
      })
      assert.ok(marks > 100, `${marks} conflicting marks`)
      assert.ok(await settle(async () => (await copies(p)) >= marks, true), 'the marks have copies')
      await afterFrames(p)
      await mark(p)
      await p.evaluate(() => { const { app } = Framework; app.deselect(); app.select(app.grid.getCell(0, 11)) })
      await afterFrames(p)
      const read = await p.evaluate(async () => {
        window.__records = 0
        Framework.app.act({ type: 'value', arg: '9' })
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
        return window.__records
      })
      t.diagnostic(`${read} records read for ${marks} conflicting marks`)
      assert.equal(await p.locator('#cell-pencilmarks .conflict').count(), marks, 'the digit changed no conflict')
      assert.equal(await unmarked(p), 1, 'the digit alone is copied')
      assert.ok(read >= 2 * marks, `${read} records read for ${marks} marks: SudokuPad's writes are counted`)
      assert.ok(read <= 2 * marks + OTHER_RECORDS, `${read} records read for ${marks} conflicting marks`)
      assert.deepEqual(errors, [])
    } finally {
      await context.close()
    }
  })
})
