/* global Framework */
// A made-up puzzle whose rules change with the selected cell's grid (`metadata.grids`): the pane and the controls column stay where they were put (#2322).
import { afterEach, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { addScripts, installAtIdle, openWith, useBrowser } from '../session.mjs'
import { openPuzzleStarted, puzzleData } from '../puzzles.mjs'
import { startPuzzle, saveSettings } from '../page.mjs'
import { settle, stable } from '../settle.mjs'
import { turnOnLargePuzzle, wheel } from '../large-puzzle.mjs'
import { closeDialogWith, dialogButton, openScriptDialog } from '../settings.mjs'
import { clickFont, CORNER, dragCorner, FONT_BAR, hoverPane, MAX_HEIGHT_INPUT } from './auto-rules-resizer-fixtures.mjs'

const SCRIPT_FILE = 'auto-rules-resizer.user.js'
const WINDOW = { width: 1920, height: 1080 }
const SMALL_WINDOW = { width: 1366, height: 768 }
const LAPTOP = { width: 1200, height: 900 }
// 70% of SudokuPad's 17.6 px, to a tenth as `text` reads it.
const MIN_FONT_PX = 12.3
const browser = useBrowser()

const LINE = 'digits along a made-up line sum to the total written in its first cell and may repeat when the other rules allow it'
const ruleLines = (/** @type {number} */ count) => Array.from({ length: count }, (_, i) => `Rule ${i + 1}: ${LINE}.`).join('\n')
// The rules shown before any cell is selected, and with the short section, leave SudokuPad's own pane under its height cap, so SudokuPad scales the column another way for them.
const COMMON_RULES = ruleLines(3)
const SECTIONS = { short: 'Nothing more.', middle: ruleLines(9), long: ruleLines(24) }
/** @typedef {keyof typeof SECTIONS} Section */
/** @type {Section[]} */
const BANDS = ['short', 'middle', 'long']
const SIDE = 9
// SudokuPad zooms in on a board only while it draws it under its full size.
const LARGE_SIDE = 18
const puzzleOf = (/** @type {number} */ side) => puzzleData({
  id: `rules-by-grid-${side}`,
  rows: side,
  cols: side,
  metadata: {
    title: 'Rules by grid',
    author: 'nobody',
    rules: COMMON_RULES,
    grids: BANDS.map((title, i) => ({ title, author: 'nobody', rules: SECTIONS[title], top: i * side / 3, left: 0, width: side, height: side / 3 }))
  }
})

/** @typedef {import('../session.mjs').Page} Page */

/** @param {Page} p */
const layout = (p) => p.evaluate(() => {
  const box = (/** @type {string} */ selector) => {
    const r = document.querySelector(selector).getBoundingClientRect()
    return { left: Math.round(r.left), top: Math.round(r.top), width: Math.round(r.width), height: Math.round(r.height) }
  }
  return { pane: box('.puzzle-rules'), column: box('#controls') }
})
/** @param {Page} p */
const text = (p) => p.evaluate(() => {
  const rules = /** @type {HTMLElement} */ (document.querySelector('.puzzle-rules'))
  return { font: Math.round(parseFloat(window.getComputedStyle(rules).fontSize) * 10) / 10, scrolls: rules.scrollHeight > rules.clientHeight }
})
const shownSection = (/** @type {Page} */ p) => p.evaluate(() => document.querySelector('.puzzle-rules .gridrulessection .title')?.textContent)

// A press on a cell of the band that shows on the screen, left of the controls: a zoomed board runs under them.
/** @param {Page} p @param {Section} section */
async function select (p, section) {
  const at = await p.evaluate((band) => {
    const { left, top, width } = document.querySelector('#svgrenderer #cell-grids').getBoundingClientRect()
    const { cols } = Framework.app.puzzle
    const cell = width / cols
    const end = document.querySelector('#controls').getBoundingClientRect().left - cell
    const shown = Array.from({ length: cols }, (_, col) => left + (col + 0.5) * cell).filter((x) => x > cell && x < end)
    return { x: shown[Math.floor(shown.length / 2)], y: top + (Math.floor((band + 0.5) * cols / 3) + 0.5) * cell }
  }, BANDS.indexOf(section))
  await p.mouse.click(at.x, at.y)
  await p.waitForFunction((title) => document.querySelector('.puzzle-rules .gridrulessection .title')?.textContent === title, section)
  return stable(() => layout(p))
}

// As SudokuPad's support link and emoji pictures do, with no layout.
/** @param {Page} p */
const addText = (p) => p.evaluate((text) => document.querySelector('.puzzle-rules').insertAdjacentText('beforeend', text), ruleLines(6))
/** @param {Parameters<typeof dragCorner>} drag */
async function draggedBy (...drag) {
  await dragCorner(...drag)
  return stable(() => layout(drag[0]))
}
/** @param {Page} p @param {number} step @param {number} presses */
const pressFont = async (p, step, presses) => { for (let i = 0; i < presses; i++) await clickFont(p, step) }
/** @param {Page} p */
async function reload (p) {
  await saveSettings(p)
  await p.reload({ waitUntil: 'load' })
  await startPuzzle(p)
  return stable(() => layout(p))
}

/** @type {import('playwright').BrowserContext} */
let context
/** @type {Page} */
let p
/** @type {string[]} */
let errors
const open = async (viewport = WINDOW, side = SIDE) => {
  ;({ context, p, errors } = await openWith(browser(), [], { contextOptions: { viewport } }))
  await installAtIdle(p, [SCRIPT_FILE])
  await openPuzzleStarted(p, puzzleOf(side))
  await p.locator(FONT_BAR).waitFor({ state: 'attached' })
}
const closeClean = async () => {
  await context.close()
  assert.deepEqual(errors, [])
}

/** @type {Section[]} */
const EACH = ['short', 'middle', 'long', 'short']
const assertHeld = async (/** @type {Awaited<ReturnType<typeof layout>>} */ held, /** @type {Section[]} */ sections = EACH) => {
  for (const section of sections) assert.deepEqual(await select(p, section), held, `the ${section} rules, shown as ${await shownSection(p)}`)
}

describe('rules that change with the selected cell', { concurrency: false }, () => {
  afterEach(() => closeClean())
  beforeEach(() => open())

  it('leave the pane and the controls column where they were when the puzzle opened, and the text fits the pane or scrolls', async () => {
    await assertHeld(await stable(() => layout(p)))
    await select(p, 'long')
    const long = await text(p)
    assert.equal(long.scrolls ? long.font === MIN_FONT_PX : long.font > MIN_FONT_PX, true, `the long rules at ${long.font} px, scrolling: ${long.scrolls}`)
    await select(p, 'short')
    const short = await text(p)
    assert.equal(!short.scrolls && short.font > long.font, true, `the short rules at ${short.font} px, scrolling: ${short.scrolls}`)
  })

  for (const { corner, dx, dy, grown } of /** @type {const} */ ([{ corner: 'dl', dx: -90, dy: -40, grown: [90, -40] }, { corner: 'ur', dx: 40, dy: -40, grown: [40, 40] }])) {
    it(`leave a pane dragged by its ${corner} corner as it was, also when the drag was made on the long rules, and after a reload`, async () => {
      const opened = await select(p, 'long')
      const dragged = await draggedBy(p, corner, dx, dy)
      assert.deepEqual([dragged.pane.width - opened.pane.width, dragged.pane.height - opened.pane.height], [...grown])
      await assertHeld(dragged)
      assert.deepEqual(await reload(p), dragged, 'after a reload')
      await addText(p)
      assert.deepEqual(await stable(() => layout(p)), dragged, 'with longer rules than the pane was fitted to, before any press')
      await assertHeld(dragged)
      await select(p, 'long')
      assert.deepEqual(await reload(p), dragged, 'after a reload with a cell of the long rules selected')
    })
  }

  it('leave the pane where it was with the text size changed by the A buttons, which leave it there too', async () => {
    const opened = await select(p, 'middle')
    const { font } = await text(p)
    await pressFont(p, 1, 3)
    assert.equal((await text(p)).font, font + 3)
    await assertHeld(opened)
    await pressFont(p, -1, 5)
    await assertHeld(opened)
  })
})

describe('while the puzzle opens and after', { concurrency: false }, () => {
  afterEach(() => closeClean())
  beforeEach(() => open())

  it('rules SudokuPad adds before the first press fit the pane again, and ones added after it do not', async () => {
    const opened = await stable(() => layout(p))
    await addText(p)
    const grown = await stable(() => layout(p))
    assert.equal(grown.pane.height > opened.pane.height, true, `${opened.pane.height} -> ${grown.pane.height} px`)
    await select(p, 'short')
    await addText(p)
    assert.deepEqual(await stable(() => layout(p)), grown)
  })

  it('a script that starts after SudokuPad added rules with no layout holds the pane it fitted', async () => {
    await context.close()
    ;({ context, p, errors } = await openWith(browser(), [], { contextOptions: { viewport: WINDOW } }))
    await openPuzzleStarted(p, puzzleOf(SIDE))
    await addText(p)
    await addScripts(p, [SCRIPT_FILE])
    await p.locator(FONT_BAR).waitFor({ state: 'attached' })
    await assertHeld(await stable(() => layout(p)))
  })

  it('a tool that is picked leaves the pane where it was when other rules come in', async () => {
    const opened = await stable(() => layout(p))
    await p.evaluate(() => Framework.setSetting('toolpen', true))
    await p.locator('#control-pen').waitFor({ state: 'visible' })
    const withPen = await stable(() => layout(p))
    for (const tool of ['pen', 'colour', 'normal']) {
      await p.click(`#control-${tool}`)
      await stable(() => layout(p))
      await p.click('#control-normal')
      await assertHeld(withPen, ['long', 'short'])
    }
    assert.equal(opened.pane.left, withPen.pane.left)
  })
})

describe('what still fits the pane again to the rules shown', { concurrency: false }, () => {
  afterEach(() => closeClean())
  beforeEach(() => open())

  it('a double-click on a corner and Reset puzzle size', async () => {
    const opened = await stable(() => layout(p))
    await select(p, 'long')
    await draggedBy(p, 'dl', -90, -40)
    await hoverPane(p)
    await p.locator(CORNER('dl')).dblclick()
    const fitted = await stable(() => layout(p))
    assert.equal(fitted.pane.height > opened.pane.height, true, `the long rules take ${fitted.pane.height} px, the opening ones ${opened.pane.height}`)
    await assertHeld(fitted)
    await openScriptDialog(p, 'Auto Rules Resizer', MAX_HEIGHT_INPUT)
    await dialogButton(p, 'Reset puzzle size').click()
    await closeDialogWith(p, 'Cancel', MAX_HEIGHT_INPUT)
    const reset = await stable(() => layout(p))
    assert.equal(reset.pane.height < fitted.pane.height, true, `reset on the short rules: ${fitted.pane.height} -> ${reset.pane.height} px`)
    await assertHeld(reset)
  })

  it('a Save of other limits, and not one of the same limits', async () => {
    const opened = await select(p, 'long')
    await openScriptDialog(p, 'Auto Rules Resizer', MAX_HEIGHT_INPUT)
    await dialogButton(p, 'Restore defaults').click()
    await closeDialogWith(p, 'Save', MAX_HEIGHT_INPUT)
    assert.deepEqual(await stable(() => layout(p)), opened)
    await openScriptDialog(p, 'Auto Rules Resizer', MAX_HEIGHT_INPUT)
    await p.locator(MAX_HEIGHT_INPUT).fill('150')
    await closeDialogWith(p, 'Save', MAX_HEIGHT_INPUT)
    const saved = await stable(() => layout(p))
    assert.equal(await p.evaluate(() => /** @type {HTMLElement} */ (document.querySelector('.puzzle-rules')).offsetHeight), 150)
    await assertHeld(saved)
  })

  it('a Save of the limits puts a dragged pane\'s drag on a new fit, where it comes back after a reload', async () => {
    await select(p, 'long')
    const dragged = await draggedBy(p, 'dl', -90, -40)
    await openScriptDialog(p, 'Auto Rules Resizer', MAX_HEIGHT_INPUT)
    await p.locator(MAX_HEIGHT_INPUT).fill('1000')
    await closeDialogWith(p, 'Save', MAX_HEIGHT_INPUT)
    const saved = await stable(() => layout(p))
    assert.notDeepEqual(saved, dragged)
    assert.deepEqual(await reload(p), saved)
  })

  it('a row of buttons gained, which gives the layout a window resize gives', async () => {
    const opened = await select(p, 'long')
    await p.evaluate(() => { const row = /** @type {HTMLElement} */ (document.querySelector('.controls-app')); row.style.paddingBottom = '60px' })
    const grown = await settle(() => layout(p), null)
    assert.notDeepEqual(grown, opened)
    await p.setViewportSize({ ...WINDOW, height: WINDOW.height - 1 })
    await stable(() => layout(p))
    await p.setViewportSize(WINDOW)
    assert.deepEqual(await stable(() => layout(p)), grown)
  })

  it('a resized window, where a dragged pane comes back at the same place after a reload', async () => {
    await select(p, 'long')
    const dragged = await draggedBy(p, 'dl', -90, -40)
    await p.setViewportSize(SMALL_WINDOW)
    const smaller = await stable(() => layout(p))
    assert.notDeepEqual(smaller, dragged)
    assert.equal(smaller.column.top + smaller.column.height <= SMALL_WINDOW.height, true, 'the column ends inside the smaller window')
    await assertHeld(smaller)
    assert.deepEqual(await reload(p), smaller, 'after a reload')
  })
})

describe('on a board zoomed in with Test Large Puzzle UI', { concurrency: false }, () => {
  afterEach(() => closeClean())
  beforeEach(async () => {
    await open(LAPTOP, LARGE_SIDE)
    await turnOnLargePuzzle(p)
  })
  const boardWidth = () => p.evaluate(() => document.getElementById('board').getBoundingClientRect().width)
  // One step, so every grid still has a cell on the screen.
  const zoomIn = async () => {
    const before = await boardWidth()
    await wheel(p, -120, 1)
    assert.equal(await boardWidth() > before * 1.05, true, 'the board is zoomed in')
  }

  it('selecting a cell of each grid leaves the pane and the column where they were, not dragged and after a drag', async () => {
    const opened = await stable(() => layout(p))
    await zoomIn()
    assert.deepEqual(await stable(() => layout(p)), opened, 'the zoom moves nothing')
    await assertHeld(opened)
    await assertHeld(await draggedBy(p, 'dl', 60, 0))
  })

  it('a corner drag moves the corner by what the pointer moved, and zooming back out changes nothing', async () => {
    const opened = await stable(() => layout(p))
    await zoomIn()
    const dragged = await draggedBy(p, 'dl', 60, -20)
    assert.deepEqual([dragged.pane.left - opened.pane.left, dragged.pane.height - opened.pane.height], [60, -20])
    await wheel(p, 120, 8)
    assert.deepEqual(await stable(() => layout(p)), dragged, 'zoomed back out')
    await assertHeld(dragged)
  })

  it('a window resize gives the pane that the same resize gives at zoom 1', async () => {
    const resized = async () => {
      await p.setViewportSize(SMALL_WINDOW)
      return stable(() => layout(p))
    }
    const atZoomOne = await resized()
    await p.setViewportSize(LAPTOP)
    await stable(() => layout(p))
    await zoomIn()
    assert.deepEqual(await resized(), atZoomOne)
  })
})
