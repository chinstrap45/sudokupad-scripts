/* global Framework */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { addScripts, openWith, useBrowser } from '../session.mjs'
import { openPuzzleStarted, puzzleData } from '../puzzles.mjs'
import { cellCentre } from '../board.mjs'
import { withClockStopped } from '../clock.mjs'
import { wheel } from '../large-puzzle.mjs'
import { settle } from '../settle.mjs'
import { plant } from './large-puzzle-tools-fixtures.mjs'

const SCRIPT_FILE = 'large-puzzle-tools.user.js'
const browser = useBrowser()

// Made up: a 24x24 with a circle in every other cell, so a press and hold on one selects them all.
const SIDE = 24
const CIRCLES = Array.from({ length: SIDE * SIDE }, (_, i) => [Math.floor(i / SIDE), i % SIDE]).filter(([r, c]) => (r + c) % 2 === 0)
const PUZZLE = puzzleData({
  id: 'quick-drag',
  rows: SIDE,
  cols: SIDE,
  boxRows: 4,
  boxCols: 6,
  overlays: CIRCLES.map(([r, c]) => ({ center: [r + 0.5, c + 0.5], width: 0.7, height: 0.7, rounded: true, borderColor: '#555555', backgroundColor: '#ffffff' })),
  metadata: { title: 'quick drag' }
})
// A cell with a circle, near the middle, so it is on screen zoomed in.
const PRESSED = [12, 12]
const PRESSED_KEY = PRESSED.join()
// Past SudokuPad's 500 ms for a press and hold, and well inside its 500 ms for a double press.
const HELD_MS = 600
const SOON_MS = 50

/** @param {boolean} on whether Speed fixes is on: off, SudokuPad does its own work */
async function open (on) {
  const opened = await openWith(browser(), [], { seed: plant(on ? {} : { LargePuzzleTools_speedFixes: 'false' }) })
  const { p } = opened
  await openPuzzleStarted(p, PUZZLE)
  await p.evaluate(() => {
    const w = /** @type {any} */ (window)
    const { puzzle } = Framework.app
    const stock = puzzle.smartSelectCell
    w.smartSelects = 0
    puzzle.smartSelectCell = function (...args) { w.smartSelects++; return stock.apply(this, args) }
    w.stockMove = Framework.features.largepuzzle.handleMousemove
  })
  await addScripts(p, [SCRIPT_FILE])
  await p.waitForFunction(() => Framework.features.largepuzzle.featureEnabled && Framework.features.largepuzzle.handleMousemove !== /** @type {any} */ (window).stockMove)
  await wheel(p, -100, 3)
  assert.ok(await settle(() => p.evaluate(() => Framework.features.largepuzzle.zoomLevel > 1), true), 'the wheel zooms in')
  return opened
}

/** @typedef {{ p: import('playwright').Page, pass: (ms: number) => Promise<void>, x: number, y: number, cell: number }} Hand */

/** @type {(hand: Hand, options: { ms: number, button?: 'left' | 'right' }) => Promise<void>} */
const drag = async ({ p, pass, x, y, cell }, { ms, button = 'right' }) => {
  await p.mouse.move(x, y)
  await p.mouse.down({ button })
  // Two cells along: a pan leaves another circle under the place that was pressed.
  await p.mouse.move(x + 2 * cell, y, { steps: 8 })
  await pass(ms)
  await p.mouse.up({ button })
  await pass(SOON_MS)
}
/** @type {(hand: Hand, options: { ms: number, button?: 'left' | 'right' }) => Promise<void>} */
const press = async ({ p, pass, x, y }, { ms, button = 'left' }) => {
  await p.mouse.move(x, y)
  await p.mouse.down({ button })
  // A hand shakes: too little to pan the board.
  await p.mouse.move(x + 2, y)
  await pass(ms)
  await p.mouse.up({ button })
  await pass(SOON_MS)
}

// Makes the gesture with nothing selected and the clock held, and reads what it selected, how often SudokuPad looked for cells like the pressed one, and whether the board moved.
/** @param {import('playwright').Page} p @param {(hand: Hand) => Promise<void>} gesture */
async function after (p, gesture) {
  return withClockStopped(p, async (pass) => {
    const pan = () => p.evaluate(() => Framework.features.largepuzzle.panPos.join())
    await p.evaluate(() => { Framework.app.deselect(); /** @type {any} */ (window).smartSelects = 0 })
    const [x, y, cell] = await cellCentre(p, ...PRESSED)
    const from = await pan()
    await gesture({ p, pass, x, y, cell })
    const got = await p.evaluate(() => ({
      smartSelects: /** @type {any} */ (window).smartSelects,
      selected: Framework.app.puzzle.selectedCells.map((/** @type {SudokuCell} */ { row, col }) => `${row},${col}`).sort()
    }))
    return { ...got, panned: await pan() !== from }
  })
}

/** @param {boolean} on @param {(p: import('playwright').Page) => Promise<void>} check */
async function onPage (on, check) {
  const { context, p, errors } = await open(on)
  try {
    await check(p)
    assert.deepEqual(errors, [])
  } finally { await context.close() }
}

const longDrag = (/** @type {Hand} */ hand) => drag(hand, { ms: HELD_MS })
const shortDrag = (/** @type {Hand} */ hand) => drag(hand, { ms: 0 })
const PANNED_ONLY = { smartSelects: 0, selected: [PRESSED_KEY], panned: true }

describe('Large Puzzle Tools: quick drag', { concurrency: true }, () => {
  it('a right-drag that pans is no press and hold: it selects what a short one does', async () => {
    await onPage(false, async (p) => {
      assert.deepEqual(await after(p, shortDrag), PANNED_ONLY, 'SudokuPad after a short drag')
      const long = await after(p, longDrag)
      assert.equal(long.smartSelects, 1, 'SudokuPad takes a long drag for a press and hold')
      assert.equal(long.selected.length, CIRCLES.length, 'and selects every cell like the one now there')
    })
    await onPage(true, async (p) => {
      assert.deepEqual(await after(p, shortDrag), PANNED_ONLY, 'a short drag')
      assert.deepEqual(await after(p, longDrag), PANNED_ONLY, 'a long drag')
    })
  })

  it('a right-drag that pans is not the first press of a double press', async () => {
    const dragThenPress = async (/** @type {Hand} */ hand) => {
      await shortDrag(hand)
      await press(hand, { ms: SOON_MS })
    }
    await onPage(false, async (p) => assert.equal((await after(p, dragThenPress)).smartSelects, 1, 'SudokuPad takes the two for a double press'))
    await onPage(true, async (p) => {
      const got = await after(p, dragThenPress)
      assert.equal(got.smartSelects, 0)
      assert.equal(got.selected.length, 1, 'the press selects its cell')
    })
  })

  it('a press held still, a double click and a left drag stay as SudokuPad has them', async () => {
    /** @type {Array<[string, (hand: Hand) => Promise<void>, number]>} */
    const gestures = [
      ['a right press held', (hand) => press(hand, { ms: HELD_MS, button: 'right' }), 1],
      ['a left press held', (hand) => press(hand, { ms: HELD_MS }), 1],
      ['a double click', async (hand) => { await press(hand, { ms: SOON_MS }); await press(hand, { ms: SOON_MS }) }, 1],
      ['a double right click', async (hand) => { await press(hand, { ms: SOON_MS, button: 'right' }); await press(hand, { ms: SOON_MS, button: 'right' }) }, 1],
      ['a left drag', (hand) => drag(hand, { ms: HELD_MS, button: 'left' }), 0]
    ]
    /** @type {Record<string, any>[]} */
    const [stock, fast] = [{}, {}]
    for (const [on, got] of /** @type {Array<[boolean, Record<string, any>]>} */ ([[false, stock], [true, fast]])) {
      await onPage(on, async (p) => { for (const [name, gesture] of gestures) got[name] = await after(p, gesture) })
    }
    for (const [name, , smartSelects] of gestures) {
      assert.equal(stock[name].smartSelects, smartSelects, name)
      assert.equal(stock[name].selected.length > 1, true, `${name} selects more than one cell`)
    }
    assert.deepEqual(fast, stock)
  })
})
