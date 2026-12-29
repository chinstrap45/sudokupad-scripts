/* global PuzzleTools */
import { describe, it, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { LARGE_PUZZLE_TOOLS_DIALOG, UI_TWEAKS_DIALOG } from '../scripts.mjs'
import { closeDialogWith, dialogButton, openScriptDialog, closeDialogsAFailedCaseOpens } from '../settings.mjs'
import { FRAME_PASSED_MS, withClockStopped } from '../clock.mjs'
import { addScripts, openWith, reloadWith, scriptSource, useBrowser } from '../session.mjs'
import { openPuzzleStarted, puzzleData, CLASSIC_GIVENS } from '../puzzles.mjs'
import { BOX, MAP, TOLERANCE_PX, assertBoxMatches, boxOnMap, gridRect, plant, rectOf, roomArea, windowArea } from './large-puzzle-tools-fixtures.mjs'
import { turnOnLargePuzzle } from '../large-puzzle.mjs'
import { enter, selectCell } from '../board.mjs'
import { decode } from '../pixels.mjs'
import { readUntil, settle, stable, SETTLE_MS } from '../settle.mjs'
import { CORNER as RULES_CORNER, RULES_PANE } from '../auto-rules-resizer/auto-rules-resizer-fixtures.mjs'

const { REDRAW_WAIT_MS } = createRequire(import.meta.url)('../../src/large-puzzle-tools/large-puzzle-tools.js')
/** @typedef {import('../session.mjs').Script} Script */
/** @typedef {import('./large-puzzle-tools-fixtures.mjs').Side} Side */
const SCRIPT_FILE = 'large-puzzle-tools.user.js'
const DIALOG = LARGE_PUZZLE_TOOLS_DIALOG
const HALO_LAYER = '#ui-tweaks-halo-layer'
const HALO_SLIDER = `${UI_TWEAKS_DIALOG} input[data-option="markHalo"]`
// SudokuPad draws the recorded puzzle at 0.64 of its own size in a window this small, so it is scaled down to fit and can be zoomed.
const SCALED_DOWN = { width: 700, height: 500 }
// Zoom is capped at 2 less the board's own scale and floored at 1: this many notches reach either end.
const NOTCHES = 8

const browser = useBrowser()

// Longer than the wait before a redraw, for a check that none comes.
const PAST_THE_WAIT_MS = REDRAW_WAIT_MS + 300
// The minimap starts on, so a saved setting is none.
const DEFAULTS = /** @type {Record<string, string>} */ ({})
async function open ({ viewport = SCALED_DOWN, saved = DEFAULTS, largePuzzle = true, scripts = /** @type {Script[]} */ ([SCRIPT_FILE]) } = {}) {
  const opened = await openWith(browser(), scripts, { contextOptions: { viewport }, seed: plant(saved) })
  if (largePuzzle) await turnOnLargePuzzle(opened.p)
  return opened
}

const boardMiddle = async (p) => {
  const box = await p.locator('#board').boundingBox()
  return [box.x + box.width / 2, box.y + box.height / 2]
}
async function wheel (p, deltaY) {
  await p.mouse.move(...await boardMiddle(p))
  for (let i = 0; i < NOTCHES; i++) await p.mouse.wheel(0, deltaY)
}
const zoomLevel = (p) => p.evaluate(() => Framework.features.largepuzzle.zoomLevel)
const zoomIn = async (p) => {
  await wheel(p, -100)
  assert.ok(await settle(async () => (await zoomLevel(p)) > 1, true), 'the wheel zooms in')
}
const mapShown = (p) => p.locator(MAP).isVisible()
// The map's canvas as pixels: a screenshot of it would hold the frame drawn over the map as well.
const mapPixels = async (p) => decode(Buffer.from((await p.locator(`${MAP} canvas`).evaluate((canvas) => /** @type {HTMLCanvasElement} */ (canvas).toDataURL('image/png'))).split(',')[1], 'base64'))

describe('the map while the board is zoomed', { concurrency: false }, () => {
  let context, p, errors
  before(async () => { ;({ context, p, errors } = await open()) })
  after(async () => { await context.close() })
  closeDialogsAFailedCaseOpens(() => p)

  it('is absent at zoom 1, appears on zooming in and goes on zooming back out', async () => {
    assert.equal(await mapShown(p), false)
    await zoomIn(p)
    assert.equal(await settle(() => mapShown(p), true), true, 'the map shows when zoomed in')
    await wheel(p, 100)
    assert.ok(await settle(async () => (await zoomLevel(p)) === 1, true))
    assert.equal(await settle(() => mapShown(p), false), false, 'the map goes at zoom 1')
    assert.deepEqual(errors, [])
  })

  it('has a box round the part of the board clear of the controls, after a zoom, a right-drag pan and a resize', async () => {
    await zoomIn(p)
    assert.equal(await settle(() => mapShown(p), true), true)
    await assertBoxMatches(p, 'after the zoom')
    const [x, y] = await boardMiddle(p)
    await p.mouse.move(x, y)
    await p.mouse.down({ button: 'right' })
    await p.mouse.move(x + 60, y + 30, { steps: 8 })
    await p.mouse.up({ button: 'right' })
    await assertBoxMatches(p, 'after a right-drag')
    await p.setViewportSize({ width: 800, height: 560 })
    await assertBoxMatches(p, 'after a resize')
  })
})

// The picture as pixels, not `toDataURL()` text: Firefox encodes the same canvas to different text from one load to the next.
const picture = async (p) => {
  const { width, height, data } = await mapPixels(p)
  return `${width}x${height} ${data.toString('base64')}`
}
const lastEmptyCell = (p) => p.evaluate(() => Framework.app.puzzle.cells.filter((c) => !c.given && !c.propGet('normal')).map((c) => [c.row, c.col]).pop())
// The first picture waits for the board to be still, so a case that needs one waits as long as it takes. A canvas nothing is drawn on is transparent.
const pictureDrawn = (p) => settle(async () => (await mapPixels(p)).data[3], 255, SETTLE_MS, Infinity)
const canvasShown = (p) => p.locator(`${MAP} canvas`).isVisible()
// A given is black and an entered digit blue.
const inkOver = async (p, [row, col]) => {
  const { width, height, data } = await mapPixels(p)
  const [w, h] = [width / 9, height / 9]
  let ink = 0
  for (let y = Math.floor(row * h) + 2; y < Math.floor((row + 1) * h) - 2; y++) {
    for (let x = Math.floor(col * w) + 2; x < Math.floor((col + 1) * w) - 2; x++) if (data[(y * width + x) * 4] < 150) ink++
  }
  return ink
}
// With `held` every draw waits for `finishDraws`.
const countDraws = (p, { held = false } = {}) => p.evaluate((held) => {
  const holder = /** @type {any} */ (window)
  // SudokuPad's own, so a later count replaces an earlier one and its hold.
  const stock = holder.__stockToSvg ??= PuzzleTools.puzzleToSvg
  const seen = { calls: 0, now: 0, most: 0, ended: 0, gap: 0 }
  holder.__draws = seen
  const finished = held ? new Promise((resolve) => { holder.__finishDraws = resolve }) : null
  PuzzleTools.puzzleToSvg = async (...args) => {
    seen.calls++
    seen.now++
    seen.gap = performance.now() - seen.ended
    seen.most = Math.max(seen.most, seen.now)
    try {
      const text = await stock(...args)
      await finished
      return text
    } finally {
      seen.now--
      seen.ended = performance.now()
    }
  }
}, held)
const finishDraws = (p) => p.evaluate(() => /** @type {any} */ (window).__finishDraws())
// Digits entered from inside the page, `GAP_MS` apart, so a slow test machine does not stretch the run past the wait before a redraw.
const GAP_MS = 30
const enterRun = (p, cells) => p.evaluate(async ([places, gap]) => {
  const { app } = Framework
  for (const [i, [row, col]] of places.entries()) {
    app.deselect()
    app.select(app.grid.getCell(row, col))
    app.act({ type: 'value', arg: String(i + 1) })
    await new Promise((resolve) => setTimeout(resolve, gap))
  }
  return /** @type {any} */ (window).__draws.calls
}, /** @type {const} */ ([cells, GAP_MS]))
const draws = (p) => p.evaluate(() => {
  const holder = /** @type {any} */ (window)
  return { ...holder.__draws }
})

describe('pressing the map', { concurrency: false }, () => {
  let context, p
  before(async () => {
    ;({ context, p } = await open())
    await zoomIn(p)
    await p.locator(MAP).waitFor()
  })
  after(async () => { await context.close() })

  async function pressAt (shareX, shareY, { drag = [] } = {}) {
    const map = await rectOf(p, MAP)
    /** @returns {[number, number]} */
    const at = (x, y) => [map.left + 1 + x * (map.width - 2), map.top + 1 + y * (map.height - 2)]
    await p.mouse.move(...at(shareX, shareY))
    await p.mouse.down()
    for (const [x, y] of drag) await p.mouse.move(...at(x, y), { steps: 4 })
    await p.mouse.up()
  }
  async function assertCentredOn (shareX, shareY) {
    const centred = await settle(async () => {
      const [grid, area] = [await gridRect(p), await roomArea(p)]
      const at = [grid.left + shareX * (grid.right - grid.left), grid.top + shareY * (grid.bottom - grid.top)]
      return Math.abs(at[0] - (area.left + area.right) / 2) <= TOLERANCE_PX && Math.abs(at[1] - (area.top + area.bottom) / 2) <= TOLERANCE_PX
    }, true)
    assert.equal(centred, true, `the board is centred on ${shareX}, ${shareY}`)
  }

  it('a press centres the board on that spot, a drag moves it on, and no cell is selected and no pen line drawn', async () => {
    await p.evaluate(() => Framework.setSetting('toolpen', true))
    await p.click('#control-pen')
    await p.evaluate(() => Framework.app.deselect())
    const before = await p.evaluate(() => Framework.app.puzzle.cells.map((cell) => cell.pen.length).join())
    await pressAt(0.25, 0.75)
    await assertCentredOn(0.25, 0.75)
    await pressAt(0.9, 0.1, { drag: [[0.8, 0.2], [0.5, 0.5]] })
    await assertCentredOn(0.5, 0.5)
    assert.deepEqual(await p.evaluate(() => Framework.app.puzzle.selectedCells.length), 0)
    assert.equal(await p.evaluate(() => Framework.app.puzzle.cells.map((cell) => cell.pen.length).join()), before)
    await p.click('#control-normal')
  })

  it('a press near a corner or a side leaves no empty space past the board there, but the map\'s own corner', async () => {
    const room = await roomArea(p)
    const map = await rectOf(p, MAP)
    // The default corner is bottom left: only the board's bottom left corner may go past the room, by what the map covers there.
    const past = { left: map.right - room.left, bottom: room.bottom - map.top }
    const edges = async () => {
      const grid = await gridRect(p)
      return { left: grid.left - room.left, top: grid.top - room.top, right: room.right - grid.right, bottom: room.bottom - grid.bottom }
    }
    const cases = [
      [0, 0, { left: 0, top: 0 }], [0.5, 0, { top: 0 }], [1, 0, { right: 0, top: 0 }],
      [0, 0.5, { left: 0 }], [1, 0.5, { right: 0 }],
      [0, 1, { left: past.left, bottom: past.bottom }], [0.5, 1, { bottom: 0 }], [1, 1, { right: 0, bottom: 0 }]
    ]
    for (const [x, y, want] of cases) {
      await pressAt(x, y)
      assert.ok(await settle(async () => {
        const got = await edges()
        return Object.entries(want).every(([side, value]) => Math.abs(got[side] - value) <= TOLERANCE_PX)
      }, true), `a press at ${x}, ${y} stops the board at ${JSON.stringify(want)}, got ${JSON.stringify(await edges())}`)
    }
  })

  it('a drag past the map\'s edge stops the board at the same place', async () => {
    const room = await roomArea(p)
    await pressAt(0.5, 0.5, { drag: [[1.6, 0.5], [1.6, -0.6]] })
    assert.ok(await settle(async () => {
      const grid = await gridRect(p)
      return Math.abs(grid.right - room.right) <= TOLERANCE_PX && Math.abs(grid.top - room.top) <= TOLERANCE_PX
    }, true), 'the board\'s top right is at the room\'s')
  })

  it('a press leaves a selected cell selected, and the right button and the wheel do nothing', async () => {
    await selectCell(p, 4, 4)
    const state = () => p.evaluate(() => ({ selected: Framework.app.puzzle.selectedCells.map((c) => `${c.row},${c.col}`), zoom: Framework.features.largepuzzle.zoomLevel, pan: [...Framework.features.largepuzzle.panPos] }))
    await pressAt(0.7, 0.3)
    const { selected } = await state()
    assert.deepEqual(selected, ['4,4'])
    const settled = await state()
    const map = await rectOf(p, MAP)
    await p.mouse.move(map.left + map.width / 2, map.top + map.height / 2)
    await p.mouse.down({ button: 'right' })
    await p.mouse.move(map.left + map.width / 2 + 10, map.top + map.height / 2 + 5, { steps: 3 })
    await p.mouse.up({ button: 'right' })
    await p.mouse.wheel(0, 100)
    const kept = await p.locator(MAP).evaluate((map) => !map.dispatchEvent(new window.WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 100 })))
    assert.equal(kept, true, 'the wheel over the map is stopped')
    await p.waitForTimeout(150) // nothing is to happen
    assert.deepEqual(await state(), settled)
  })
})

describe('the picture follows the board', { concurrency: false }, () => {
  let context, p
  before(async () => {
    ;({ context, p } = await open())
    await zoomIn(p)
    await p.locator(MAP).waitFor()
    await pictureDrawn(p)
  })
  after(async () => { await context.close() })

  it('a run of quick entries is on the picture with no further input, drawn once', async () => {
    await countDraws(p)
    const cells = /** @type {[number, number][]} */ ([[0, 2], [1, 1], [2, 0], [3, 3], [4, 4]])
    const inks = () => Promise.all(cells.map((cell) => inkOver(p, cell)))
    const empty = await inks()
    assert.equal(await enterRun(p, cells), 0, 'nothing is drawn during the run')
    await readUntil(inks, (now) => now.every((ink, i) => ink > empty[i] + 10)) // every entry is on the picture
    await p.waitForTimeout(PAST_THE_WAIT_MS) // nothing is to be drawn further
    assert.equal((await draws(p)).calls, 1, 'one redraw for the run, and the picture\'s own work starts none')
  })

  it('on a board that takes long to draw, entries made while a redraw runs lead to one further redraw, at once, and the last one shows', async () => {
    await countDraws(p, { held: true })
    const cells = await p.evaluate(() => Framework.app.puzzle.cells.filter((c) => !c.given && !c.propGet('normal') && c.row > 4 && c.col < 8 && c.row < 8).slice(0, 4).map((c) => [c.row, c.col]))
    assert.equal(cells.length, 4, 'four empty cells')
    const inks = () => Promise.all(cells.map((cell) => inkOver(p, cell)))
    const empty = await inks()
    await enterRun(p, cells.slice(0, 1))
    await readUntil(() => draws(p), ({ now }) => now === 1) // the first entry's redraw runs
    await enterRun(p, cells.slice(1))
    await p.waitForTimeout(PAST_THE_WAIT_MS) // the wait after the last entry runs out during the first redraw
    await finishDraws(p)
    await readUntil(inks, (now) => now.every((ink, i) => ink > empty[i] + 10)) // every entry is on the picture
    const { calls, most, gap } = await draws(p)
    assert.equal(most, 1, 'one redraw at a time')
    assert.equal(calls, 2, 'the entries made during a redraw share one')
    assert.ok(gap < REDRAW_WAIT_MS, `the wait ran out during the first redraw, so the second follows at once: ${gap} ms`)
  })

  it('a selection alone draws nothing', async () => {
    await countDraws(p)
    await selectCell(p, 6, 6)
    await p.waitForTimeout(PAST_THE_WAIT_MS) // nothing is to be drawn
    assert.equal((await draws(p)).calls, 0)
  })

  it('a map that opens after changes made while it was hidden shows the current board', async () => {
    // A cell with no given and no entry, which the cases before this one have not filled: a given's own ink would pass the check with no entry made.
    const [row, col] = await lastEmptyCell(p)
    const empty = await inkOver(p, [row, col])
    assert.equal(empty < 10, true, `the picture has no ink over the empty cell: ${empty}`)
    await wheel(p, 100)
    assert.equal(await settle(() => mapShown(p), false), false)
    await enter(p, row, col, '9')
    await zoomIn(p)
    await pictureDrawn(p)
    const ink = await settle(async () => (await inkOver(p, [row, col])) > empty + 20, true)
    assert.equal(ink, true, 'the digit entered while hidden is on the picture')
  })

  // A map that comes back over a board nothing changed on shows the picture it had, drawn anew by nobody (#2288).
  it('a map that opens again over an unchanged board draws no new picture, and one over a changed board does', async () => {
    await zoomIn(p)
    await pictureDrawn(p)
    await wheel(p, 100)
    assert.equal(await settle(() => mapShown(p), false), false)
    await p.waitForTimeout(PAST_THE_WAIT_MS) // nothing is to be drawn
    await countDraws(p)
    await zoomIn(p)
    assert.equal(await settle(() => mapShown(p), true), true)
    await p.waitForTimeout(PAST_THE_WAIT_MS) // nothing is to be drawn
    assert.equal((await draws(p)).calls, 0, 'the picture it had is shown again')
    assert.equal(await pictureDrawn(p), 255, 'and it is on the canvas')
    await wheel(p, 100)
    assert.equal(await settle(() => mapShown(p), false), false)
    const [row, col] = await lastEmptyCell(p)
    await enter(p, row, col, '8')
    await zoomIn(p)
    assert.equal(await settle(async () => (await draws(p)).calls, 1, SETTLE_MS, Infinity), 1, 'a change made while it was hidden draws once on its return')
  })
})

describe('with Adjustable Grid Labels marking a selection with its highlight and the corner name', { concurrency: false }, () => {
  let context, p
  before(async () => {
    const opened = await openWith(browser(), ['adjustable-grid-labels.user.js', SCRIPT_FILE], { contextOptions: { viewport: SCALED_DOWN }, seed: plant({ AdjustableGridLabels_nameSelected: 'true' }) })
    ;({ context, p } = opened)
    await p.evaluate(() => Framework.setSetting('largepuzzle', true))
    await p.waitForFunction(() => Framework.features.largepuzzle.featureEnabled)
    await zoomIn(p)
    await p.locator(MAP).waitFor()
    await pictureDrawn(p)
  })
  after(async () => { await context.close() })

  it('a selection draws nothing', async () => {
    await selectCell(p, 1, 1)
    await countDraws(p)
    await selectCell(p, 6, 6)
    assert.equal(await p.locator('#adjustable-grid-labels .adjustable-grid-labels-band').count() > 0, true, 'the labels show a highlight')
    assert.equal(await p.locator('#adjustable-grid-labels-numbers .adjustable-grid-labels-name').count(), 1)
    await p.waitForTimeout(PAST_THE_WAIT_MS) // nothing is to be drawn
    assert.equal((await draws(p)).calls, 0)
  })

  it('another change in the labels\' group still draws', async () => {
    await countDraws(p)
    await p.evaluate(() => {
      // An element put in the group beside the highlight: a change there that is no selection mark.
      document.getElementById('adjustable-grid-labels').append(document.createElementNS('http://www.w3.org/2000/svg', 'rect'))
    })
    await readUntil(() => draws(p), ({ calls }) => calls > 0)
  })
})

describe('with a digit halo set', { concurrency: false }, () => {
  let context, p
  before(async () => {
    ;({ context, p } = await open({ saved: { UiTweaks_markHalo: '4' }, scripts: ['ui-tweaks.user.js', SCRIPT_FILE] }))
    await zoomIn(p)
    await p.locator(MAP).waitFor()
    await pictureDrawn(p)
    await p.locator(HALO_LAYER).waitFor({ state: 'attached' })
  })
  after(async () => { await context.close() })
  closeDialogsAFailedCaseOpens(() => p)

  it('an idle page draws no new pictures: the halo and the map do not redraw each other', async () => {
    await countDraws(p)
    const drawnInASecond = async () => {
      const before = (await draws(p)).calls
      await p.waitForTimeout(1000) // nobody touches the page
      return (await draws(p)).calls - before
    }
    // The opening redraws may still be running in the first of them.
    assert.equal(await settle(drawnInASecond, 0), 0)
  })

  it('a change to the halo setting still draws the map again', async () => {
    await countDraws(p)
    await useUiTweaksDialog(p, () => p.locator(HALO_SLIDER).fill('8'))
    await readUntil(() => draws(p), ({ calls }) => calls > 0)
  })

  it('the slider dragged to Off draws it before Save, and Cancel draws it again', async () => {
    await countDraws(p)
    await openScriptDialog(p, 'UI Tweaks', UI_TWEAKS_DIALOG)
    await p.locator(HALO_SLIDER).fill('0')
    await p.locator(HALO_LAYER).waitFor({ state: 'detached' })
    await readUntil(() => draws(p), ({ calls }) => calls > 0) // after Off
    await countDraws(p)
    await closeDialogWith(p, 'Cancel', UI_TWEAKS_DIALOG)
    await p.locator(HALO_LAYER).waitFor({ state: 'attached' })
    await readUntil(() => draws(p), ({ calls }) => calls > 0) // after Cancel
  })
})

// The wait of the case that tells a picture that waited from one that did not.
const LONG_WAIT_MS = 3000
const pan = (p) => p.evaluate(() => { const lp = Framework.features.largepuzzle; lp.panPos = [lp.panPos[0] + 20, lp.panPos[1] + 10]; lp.updateTransform() })

describe('the first picture', { concurrency: false }, () => {
  // The first picture of a very large board costs the page 0.3 s: it must not land inside a zoom or a pan.
  it('is not drawn during a zoom or a pan, but once the board is still', async () => {
    const { context, p } = await open({ largePuzzle: true })
    try {
      await countDraws(p)
      await withClockStopped(p, async (pass) => {
        await zoomIn(p)
        await pass(REDRAW_WAIT_MS / 2)
        assert.equal(await mapShown(p), true, 'the zoom opens the map')
        assert.equal((await draws(p)).calls, 0, 'no picture is asked for during the zoom')
        await pan(p)
        await pass(REDRAW_WAIT_MS) // the wait from the zoom has run out; the pan's own has not
        assert.equal((await draws(p)).calls, 0, 'a pan puts the picture off again')
        await pass(FRAME_PASSED_MS)
        assert.equal((await draws(p)).calls, 1, 'the picture is asked for once the wait after the pan is over')
      })
      assert.equal(await pictureDrawn(p), 255, 'the picture comes')
      assert.equal((await draws(p)).calls, 1, 'one picture')
    } finally {
      await context.close()
    }
  })

  it('of a map that opens again waits too, and a zoom out during the first draw leaves it waiting', async () => {
    const { context, p } = await open({ largePuzzle: true })
    try {
      await countDraws(p, { held: true })
      await zoomIn(p)
      await readUntil(() => draws(p), ({ now }) => now === 1) // the first picture is being drawn
      await wheel(p, 100)
      assert.equal(await settle(() => mapShown(p), false), false)
      await finishDraws(p)
      await p.waitForTimeout(PAST_THE_WAIT_MS)
      await countDraws(p)
      await withClockStopped(p, async (pass) => {
        const [x, y] = await boardMiddle(p)
        await p.mouse.move(x, y)
        await p.mouse.wheel(0, -100) // one notch opens the map
        assert.equal(await settle(async () => (await zoomLevel(p)) > 1, true), true, 'the wheel zooms in')
        await pass(REDRAW_WAIT_MS / 2)
        assert.equal(await mapShown(p), true, 'the map opens again')
        await pan(p)
        await pass(REDRAW_WAIT_MS) // past the notch's wait, inside the pan's
        assert.equal((await draws(p)).calls, 0, 'the picture of the map opened again waits')
        await pass(FRAME_PASSED_MS)
        assert.equal((await draws(p)).calls, 1, 'and comes once the wait after the pan is over')
      })
    } finally {
      await context.close()
    }
  })

  it('is asked for once when a pan comes while it is drawn', async () => {
    const { context, p } = await open({ largePuzzle: true })
    try {
      await countDraws(p, { held: true })
      await zoomIn(p)
      await readUntil(() => draws(p), ({ now }) => now === 1)
      await pan(p)
      await p.waitForTimeout(PAST_THE_WAIT_MS)
      await finishDraws(p)
      await p.waitForTimeout(PAST_THE_WAIT_MS)
      assert.equal((await draws(p)).calls, 1, 'a pan during the picture asks for no second one')
    } finally {
      await context.close()
    }
  })

  it('is followed at once by a picture when the map changes size, not after the wait', async () => {
    const waits = `REDRAW_WAIT_MS = ${REDRAW_WAIT_MS};`
    const built = scriptSource(SCRIPT_FILE)
    assert.ok(built.includes(waits), 'the constant is in the built script')
    // A wait long enough to tell a picture that waited from one that did not, and short enough for the first picture to come.
    const { context, p } = await open({ scripts: [{ code: built.replace(waits, `REDRAW_WAIT_MS = ${LONG_WAIT_MS};`) }] })
    try {
      await zoomIn(p)
      assert.equal(await pictureDrawn(p), 255, 'the picture of a map that opens')
      const { width } = await rectOf(p, MAP)
      const resized = Date.now()
      await p.setViewportSize({ width: 600, height: 230 })
      assert.equal(await settle(async () => (await rectOf(p, MAP)).width < width, true), true, 'the map is smaller in a small window')
      assert.equal(await pictureDrawn(p), 255, 'the picture of a map whose size changes')
      assert.ok(Date.now() - resized < LONG_WAIT_MS - 500, `drawn before the wait ran out: ${Date.now() - resized} ms`)
    } finally {
      await context.close()
    }
  })
})

const OPTION = `${DIALOG} input[data-option="minimap"]`
const CORNER = `${DIALOG} select[data-option="minimapCorner"]`
const SIZE = `${DIALOG} input[data-option="minimapSize"]`
const NOTE = `${DIALOG} [data-large-puzzle-note]`
const largePuzzleOn = (p) => p.evaluate(() => Boolean(Framework.getSetting('largepuzzle')))
const saved = (p, key) => p.evaluate((k) => Framework.getData(k), key)
async function useDialog (p, change, button = 'Save') {
  await openScriptDialog(p, 'Large Puzzle Tools', DIALOG)
  await change()
  await closeDialogWith(p, button, DIALOG)
}
async function useUiTweaksDialog (p, change) {
  await openScriptDialog(p, 'UI Tweaks', UI_TWEAKS_DIALOG)
  await change()
  await closeDialogWith(p, 'Save', UI_TWEAKS_DIALOG)
}

describe('the switch and Test Large Puzzle UI', { concurrency: false }, () => {
  let context, p
  before(async () => { ;({ context, p } = await open({ largePuzzle: false })) })
  after(async () => { await context.close() })
  closeDialogsAFailedCaseOpens(() => p)

  it('a first load has the minimap on with nothing saved, and the first run has turned Test Large Puzzle UI on', async () => {
    await p.waitForFunction(() => Framework.getData('LargePuzzleTools_turnedOn') === true)
    assert.equal(await largePuzzleOn(p), true)
    assert.equal(await saved(p, 'LargePuzzleTools_minimap'), null)
    await p.waitForFunction(() => Framework.features.largepuzzle.featureEnabled)
    await zoomIn(p)
    assert.equal(await settle(() => mapShown(p), true), true, 'the map shows on a first run once zoomed in')
    await wheel(p, 100)
  })

  it('Cancel changes nothing', async () => {
    await useDialog(p, () => p.locator(OPTION).setChecked(false), 'Cancel')
    assert.equal(await saved(p, 'LargePuzzleTools_minimap'), null)
  })

  it('saving the switch on or off leaves Test Large Puzzle UI as it was', async () => {
    await p.evaluate(() => Framework.setSetting('largepuzzle', false))
    await useDialog(p, () => p.locator(OPTION).setChecked(false))
    assert.equal(await saved(p, 'LargePuzzleTools_minimap'), false)
    assert.equal(await largePuzzleOn(p), false)
    await useDialog(p, () => p.locator(OPTION).setChecked(true))
    assert.equal(await saved(p, 'LargePuzzleTools_minimap'), null, 'on is the default, so no key')
    assert.equal(await largePuzzleOn(p), false)
    await p.evaluate(() => Framework.setSetting('largepuzzle', true))
    await p.waitForFunction(() => Framework.features.largepuzzle.featureEnabled)
  })

  it('Corner and Minimap size are hidden and out of reach while the minimap is unticked, and come back with it', async () => {
    const rowsShown = async () => [await p.locator(CORNER).isVisible(), await p.locator(SIZE).isVisible()]
    await openScriptDialog(p, 'Large Puzzle Tools', DIALOG)
    assert.deepEqual(await rowsShown(), [true, true], 'on')
    const { height } = await rectOf(p, DIALOG)
    await p.locator(OPTION).setChecked(false)
    assert.deepEqual(await rowsShown(), [false, false], 'unticked')
    assert.equal((await rectOf(p, DIALOG)).height, height, 'the rows keep their places, so nothing moves')
    await dialogButton(p, 'Save').click()
    await p.locator(DIALOG).waitFor({ state: 'detached' })
    await openScriptDialog(p, 'Large Puzzle Tools', DIALOG)
    assert.deepEqual(await rowsShown(), [false, false], 'opened with the minimap off')
    await dialogButton(p, 'Restore defaults').click()
    assert.deepEqual(await rowsShown(), [true, true], 'Restore defaults ticks it')
    await closeDialogWith(p, 'Save', DIALOG)
  })

  it('switching the minimap off hides the map and on shows it again', async () => {
    await zoomIn(p)
    assert.equal(await settle(() => mapShown(p), true), true)
    await useDialog(p, () => p.locator(OPTION).setChecked(false))
    assert.equal(await settle(() => mapShown(p), false), false)
    await useDialog(p, () => p.locator(OPTION).setChecked(true))
    assert.equal(await settle(() => mapShown(p), true), true)
  })

  it('switching Test Large Puzzle UI off hides the map, leaves the switch on, and the dialog says so', async () => {
    await p.evaluate(() => Framework.setSetting('largepuzzle', false))
    assert.equal(await settle(() => mapShown(p), false), false)
    await p.waitForTimeout(300) // the script is not to switch it back on
    assert.equal(await largePuzzleOn(p), false)
    assert.equal(await saved(p, 'LargePuzzleTools_minimap'), null)
    await openScriptDialog(p, 'Large Puzzle Tools', DIALOG)
    assert.match(await p.locator(NOTE).textContent(), /Test Large Puzzle UI is off/)
    await closeDialogWith(p, 'Cancel', DIALOG)
  })
})

describe('the switch, switched off', { concurrency: false }, () => {
  let context, p
  before(async () => {
    ;({ context, p } = await open())
    await p.waitForFunction(() => Framework.features.largepuzzle.featureEnabled)
  })
  after(async () => { await context.close() })
  closeDialogsAFailedCaseOpens(() => p)

  it('after it is switched off, a reload keeps it off; the number beside the size slider follows it before the Save', async () => {
    await useDialog(p, async () => {
      await p.locator(SIZE).fill('300')
      assert.equal(await p.locator(`${DIALOG} output[data-readout="minimapSize"]`).textContent(), '300 px')
      await p.locator(OPTION).setChecked(false)
    })
    await reloadWith(p, [SCRIPT_FILE])
    await p.waitForFunction(() => Framework.features.largepuzzle.featureEnabled)
    assert.equal(await saved(p, 'LargePuzzleTools_minimap'), false)
    await zoomIn(p)
    await p.waitForTimeout(300) // nothing is to show
    assert.equal(await mapShown(p), false)
  })
})

describe('where the map sits', { concurrency: false }, () => {
  let context, p
  before(async () => {
    ;({ context, p } = await open())
    await zoomIn(p)
    await p.locator(MAP).waitFor()
  })
  after(async () => { await context.close() })
  closeDialogsAFailedCaseOpens(() => p)

  const insideWindow = async () => {
    const [map, area] = [await rectOf(p, MAP), await windowArea(p)]
    return map.left >= area.left && map.right <= area.right && map.top >= area.top && map.bottom <= area.bottom
  }
  const fromTopBar = async () => (await rectOf(p, MAP)).top >= (await windowArea(p)).top

  // A big map in a top corner covers SudokuPad's settings button, so the board is zoomed out, which takes the map away, while the dialog is used.
  async function choose (corner, size) {
    await wheel(p, 100)
    await settle(async () => (await zoomLevel(p)) === 1, true)
    await useDialog(p, async () => {
      await p.locator(CORNER).selectOption(corner)
      await p.locator(SIZE).fill(String(size))
    })
    await zoomIn(p)
    await p.locator(MAP).waitFor()
  }

  for (const [corner, size] of /** @type {[string, number][]} */ ([['bottom-left', 400], ['bottom-right', 120], ['top-left', 120], ['top-right', 400]])) {
    it(`${corner} at ${size} px is inside the window, below the top bar`, async () => {
      await choose(corner, size)
      const longer = await settle(async () => Math.max((await rectOf(p, MAP)).width, (await rectOf(p, MAP)).height), size + 2)
      assert.equal(longer, size + 2, 'the longer side, with its border')
      assert.equal(await insideWindow(), true, JSON.stringify(await rectOf(p, MAP)))
      assert.equal(await fromTopBar(), true)
      const { left, top, right, bottom } = await rectOf(p, MAP)
      const area = await windowArea(p)
      const [nearLeft, nearTop] = [left - area.left < area.right - right, top - area.top < area.bottom - bottom]
      assert.deepEqual([nearLeft, nearTop], [corner.endsWith('left'), corner.startsWith('top')], `${corner}: ${left},${top},${right},${bottom}`)
    })
  }

  it('a window too small for the map shrinks it to fit', async () => {
    await p.setViewportSize({ width: 400, height: 300 })
    assert.equal(await settle(async () => await insideWindow() && await fromTopBar(), true), true, JSON.stringify(await rectOf(p, MAP)))
  })
})

describe('when no picture can be drawn', { concurrency: false }, () => {
  let context, p, errors
  before(async () => {
    ;({ context, p, errors } = await open())
    await zoomIn(p)
    await pictureDrawn(p)
  })
  after(async () => { await context.close() })

  it('a picture that fails to draw leaves the outline, the box and the press working', async () => {
    await p.evaluate(() => { PuzzleTools.puzzleToSvg = async () => { throw new Error('the board cannot be drawn') } })
    await enter(p, 0, 2, '4')
    assert.equal(await settle(() => canvasShown(p), false), false, 'the picture is gone')
    assert.equal(await p.locator(MAP).isVisible(), true, 'the outline stays')
    await assertBoxMatches(p, 'with no picture')
    const map = await rectOf(p, MAP)
    await p.mouse.click(map.left + map.width * 0.5, map.top + map.height * 0.6)
    const area = await roomArea(p)
    // A press lands on a whole map pixel, which is as many board pixels as the grid is wide over the map's width (Firefox rounds the press, so it is off by up to one, and the rects add a fraction).
    const mapPixel = (await gridRect(p).then((grid) => grid.right - grid.left)) / await p.locator(`${MAP} canvas`).evaluate((canvas) => /** @type {HTMLCanvasElement} */ (canvas).width)
    const centred = await settle(async () => {
      const grid = await gridRect(p)
      return Math.abs(grid.left + 0.5 * (grid.right - grid.left) - (area.left + area.right) / 2) <= Math.ceil(mapPixel)
    }, true)
    assert.equal(centred, true, 'a press still centres the board')
    assert.equal(await p.locator('[data-script="large-puzzle-tools"]').count(), 0, 'no feature is turned off')
    assert.deepEqual(errors, [])
  })
})

describe('when the minimap fails', { concurrency: false }, () => {
  it('its map goes from the page', async () => {
    const { context, p } = await openWith(browser(), [SCRIPT_FILE], { contextOptions: { viewport: SCALED_DOWN }, seed: plant(DEFAULTS), expectedSkips: [/minimap skipped/, /mark tiles skipped/] })
    try {
      await p.waitForFunction(() => Framework.features.largepuzzle.featureEnabled)
      await zoomIn(p)
      assert.equal(await settle(() => mapShown(p), true), true)
      await p.evaluate(() => { Framework.app.svgRenderer.getElem = () => { throw new Error('probe: no board') } })
      await p.evaluate(() => { const lp = Framework.features.largepuzzle; lp.panPos = [lp.panPos[0] + 20, lp.panPos[1]]; lp.updateTransform() })
      assert.equal(await settle(() => p.locator(MAP).count(), 0), 0, 'no map that nothing moves is left')
    } finally {
      await context.close()
    }
  })
})

const fogged = (id, hiddenGiven, total) => puzzleData({ id, givens: [[0, 0, hiddenGiven], [4, 4, 3]], foglight: [[4, 4], [4, 5]], cages: [{ cells: [[2, 2], [2, 3]], value: total }] })
async function openPuzzle (data) {
  const opened = await openWith(browser(), [], { contextOptions: { viewport: SCALED_DOWN }, seed: plant(DEFAULTS) })
  const { p } = opened
  await openPuzzleStarted(p, data)
  await addScripts(p, [SCRIPT_FILE])
  await turnOnLargePuzzle(p)
  await zoomIn(p)
  return opened
}

describe('a puzzle with fog', { concurrency: false }, () => {
  it('two puzzles alike but for what the fog hides give the same map', async () => {
    const pictures = []
    for (const data of [fogged('minimap-fog-a', 5, '15'), fogged('minimap-fog-b', 7, '21')]) {
      const { context, p } = await openPuzzle(data)
      try {
        assert.equal(await settle(() => canvasShown(p), true), true, 'the picture is drawn once the fog is in place')
        pictures.push(await settle(() => picture(p), undefined, 1500))
      } finally {
        await context.close()
      }
    }
    assert.equal(pictures[0], pictures[1], 'the two maps differ')
  })

  it('shows the outline while the fog is not in place, and the picture again when it is', async () => {
    const { context, p } = await openPuzzle(fogged('minimap-fog-c', 5, '15'))
    try {
      assert.equal(await settle(() => canvasShown(p), true), true)
      await p.evaluate(() => document.querySelector('#svgrenderer #cages').removeAttribute('mask'))
      assert.equal(await settle(() => canvasShown(p), false), false, 'the outline replaces the picture')
      assert.equal(await p.locator(MAP).isVisible(), true)
      await assertBoxMatches(p, 'on the outline')
      await p.evaluate(() => document.querySelector('#svgrenderer #cages').setAttribute('mask', 'url(#fog-mask-fog)'))
      assert.equal(await settle(() => canvasShown(p), true), true, 'the picture is back')
    } finally {
      await context.close()
    }
  })
})

describe('a fog that starts to lift while the picture is made', { concurrency: false }, () => {
  it('draws no picture', async () => {
    const { context, p } = await openPuzzle(fogged('minimap-fog-d', 5, '15'))
    try {
      assert.equal(await settle(() => canvasShown(p), true), true)
      await p.evaluate(() => {
        const holder = /** @type {any} */ (window)
        holder.__mapDraws = 0
        // A picture already being made when this starts is drawn with the fog in place, and does not count.
        let lifting = false
        const stockDraw = window.CanvasRenderingContext2D.prototype.drawImage
        window.CanvasRenderingContext2D.prototype.drawImage = function (...args) {
          if (lifting && this.canvas.closest('#large-puzzle-tools-minimap')) holder.__mapDraws++
          return stockDraw.apply(this, args)
        }
        const stock = PuzzleTools.puzzleToSvg
        PuzzleTools.puzzleToSvg = async (...args) => {
          lifting = true
          const text = await stock(...args)
          document.querySelector('#svgrenderer #cages').removeAttribute('mask')
          return text
        }
      })
      await enter(p, 0, 2, '4')
      assert.equal(await settle(() => canvasShown(p), false), false, 'the outline shows')
      await p.waitForTimeout(PAST_THE_WAIT_MS) // nothing is to be drawn
      assert.equal(await p.evaluate(() => /** @type {any} */ (window).__mapDraws), 0)
    } finally {
      await context.close()
    }
  })
})

describe('a mark drawn outside the grid after the map is up', { concurrency: false }, () => {
  it('is on the map, and a second one further out the same cell is not cut off', async () => {
    const { context, p } = await openPuzzle(puzzleData({ id: 'minimap-outside-later', givens: CLASSIC_GIVENS }))
    try {
      assert.equal(await settle(() => canvasShown(p), true), true)
      const red = async () => {
        const { data } = await mapPixels(p)
        let count = 0
        for (let i = 0; i < data.length; i += 4) if (data[i] > 200 && data[i + 1] < 80 && data[i + 2] < 80) count++
        return count
      }
      const draw = (x) => p.evaluate((left) => {
        const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect')
        for (const [name, value] of Object.entries({ x: left, y: 100, width: 12, height: 160, fill: '#ff0000' })) rect.setAttribute(name, String(value))
        document.querySelector('#svgrenderer #cell-pen').append(rect)
      }, x)
      assert.equal(await red(), 0)
      await draw(-20)
      const first = await readUntil(red, (count) => count > 15)
      await draw(-58)
      await readUntil(red, (count) => count > first + 15) // the second mark, in the same whole cell
    } finally {
      await context.close()
    }
  })
})

describe('a pen line outside the grid', { concurrency: false }, () => {
  it('is on the map, and the board is not scanned for its edge again at a digit', async () => {
    const data = puzzleData({ id: 'minimap-outside', givens: CLASSIC_GIVENS, lines: [{ wayPoints: [[-1, 0], [-1, 9]], color: '#ff0000', thickness: 8 }] })
    const { context, p } = await openPuzzle(data)
    try {
      assert.equal(await settle(() => canvasShown(p), true), true)
      const red = async () => {
        const { data } = await mapPixels(p)
        let count = 0
        for (let i = 0; i < data.length; i += 4) if (data[i] > 200 && data[i + 1] < 80 && data[i + 2] < 80) count++
        return count
      }
      assert.equal(await settle(async () => (await red()) > 20, true), true, 'red pixels are on the picture')
      // `scanBoard` is the script's one reader of drawn pixels: a scan of a very large board at each redraw would make every action slow.
      await p.evaluate(() => {
        const holder = /** @type {any} */ (window)
        holder.__scans = 0
        const stock = window.CanvasRenderingContext2D.prototype.getImageData
        window.CanvasRenderingContext2D.prototype.getImageData = function (...args) { holder.__scans++; return stock.apply(this, args) }
      })
      await countDraws(p)
      await enter(p, 0, 2, '4')
      await readUntil(() => draws(p), ({ calls, now }) => calls === 1 && now === 0)
      await p.waitForTimeout(PAST_THE_WAIT_MS) // no scan is to come
      assert.equal(await p.evaluate(() => /** @type {any} */ (window).__scans), 0, 'a digit inside the grid draws the map again without a new scan for the board\'s edge')
    } finally {
      await context.close()
    }
  })
})

// Presses the map at its own corner `[x, y]` (0 or 1 each).
async function pressCorner (p, [x, y]) {
  const map = await rectOf(p, MAP)
  await p.mouse.move(map.left + 1 + x * (map.width - 2), map.top + 1 + y * (map.height - 2))
  await p.mouse.down()
  await p.mouse.up()
}
// The centre of the grid's corner cell is in the window, outside the map and outside the controls column.
const cornerCellClear = async (p, [x, y]) => {
  const [area, map, controls] = [await windowArea(p), await rectOf(p, MAP), await rectOf(p, '#controls')]
  const [cx, cy] = await p.evaluate(([right, bottom]) => {
    const { puzzle, grid } = Framework.app
    const cell = grid.getCell(bottom ? puzzle.rows - 1 : 0, right ? puzzle.cols - 1 : 0).elem.getBoundingClientRect()
    return [(cell.left + cell.right) / 2, (cell.top + cell.bottom) / 2]
  }, [x, y])
  const inside = (rect) => cx >= rect.left && cx <= rect.right && cy >= rect.top && cy <= rect.bottom
  return inside(area) && !inside(map) && !inside(controls)
}
const CORNERS = /** @type {[number, number][]} */ ([[0, 0], [1, 0], [0, 1], [1, 1]])

// Every corner cell can be brought into view, clear of the map, with the map alone, wherever the map sits (no feature relies on a right-button drag).
for (const corner of ['bottom-left', 'bottom-right', 'top-left', 'top-right']) {
  describe(`a map at the ${corner} corner`, { concurrency: false }, () => {
    let context, p
    before(async () => {
      ;({ context, p } = await open({ saved: { LargePuzzleTools_minimapCorner: corner } }))
      await zoomIn(p)
      await p.locator(MAP).waitFor()
    })
    after(async () => { await context.close() })

    it('shows each corner cell of the grid clear of the map and the controls', async () => {
      for (const corner of CORNERS) {
        await pressCorner(p, corner)
        assert.equal(await settle(() => cornerCellClear(p, corner), true), true, `the cell at ${corner} is in view and clear of the map`)
      }
    })
  })
}

const LARGE = { rows: 30, cols: 30, boxRows: 5, boxCols: 5, givens: /** @type {[number, number, number][]} */ ([[0, 0, 1]]) }
// `x` is a spot over the board that the controls column does not cover.
async function zoomToMap (p, notches = 3, x = 300) {
  await p.mouse.move(x, 330)
  for (let i = 0; i < notches; i++) await p.mouse.wheel(0, -100)
  await p.locator(MAP).waitFor()
}
async function openLarge (p, id, extra = {}) {
  await openPuzzleStarted(p, puzzleData({ id, ...LARGE, ...extra }))
  await turnOnLargePuzzle(p)
}
// SudokuPad's controls column is beside the board but left of the window's middle in the first window, and below the board, with the map over it, in the second.
for (const [place, viewport, side] of /** @type {[string, { width: number, height: number }, Side][]} */ ([
  ['beside the board, left of the window\'s middle', { width: 1366, height: 650 }, 'right'],
  ['below the board', { width: 960, height: 1040 }, 'bottom']
])) {
  it(`with the controls ${place}, a press at a corner of the map puts the board's corner at the controls' edge or the window's`, async () => {
    const { context, p } = await openWith(browser(), [SCRIPT_FILE], { mode: 'document-idle', contextOptions: { viewport }, seed: plant(DEFAULTS) })
    try {
      await openLarge(p, 'minimap-large')
      await zoomToMap(p)
      const room = await roomArea(p, side)
      // With the controls beside the board the map covers its bottom left corner, which goes past the window's.
      const stops = side === 'right' ? CORNERS.filter(([x, y]) => x || !y) : CORNERS
      for (const [x, y] of stops) {
        await pressCorner(p, [x, y])
        const off = async () => {
          const grid = await gridRect(p)
          return [x ? grid.right - room.right : grid.left - room.left, y ? grid.bottom - room.bottom : grid.top - room.top]
        }
        assert.ok(await settle(async () => (await off()).every((px) => Math.abs(px) <= TOLERANCE_PX), true), `the corner at ${x}, ${y} is off by ${await off()}`)
      }
    } finally {
      await context.close()
    }
  })
}

const BESIDE_LEFT_CONTROLS = 550
// SudokuPad's experimental Layout, as its dialog's "Controls to left" switch sets it.
const controlsToLeft = (p) => p.evaluate(() => {
  const { layout } = Framework.features
  layout.opts.left = true
  layout.attachElem()
  Framework.app.resize()
})
for (const [place, viewport, side] of /** @type {[string, { width: number, height: number }, Side][]} */ ([
  ['at the right', { width: 1200, height: 900 }, 'right'],
  ['below the board', { width: 960, height: 1040 }, 'bottom'],
  ['at the left', { width: 1200, height: 900 }, 'left']
])) {
  it(`with the controls ${place}, the box ends where they begin, and a press centers the box on its spot`, async () => {
    const { context, p, errors } = await openWith(browser(), [SCRIPT_FILE], { mode: 'document-idle', contextOptions: { viewport }, seed: plant(DEFAULTS) })
    try {
      await openLarge(p, `minimap-box-${side}`)
      if (side === 'left') await controlsToLeft(p)
      await zoomToMap(p, 6, side === 'left' ? BESIDE_LEFT_CONTROLS : undefined)
      await assertBoxMatches(p, 'after the zoom', undefined, side)
      const map = await rectOf(p, MAP)
      const [x, y] = [Math.round(map.width * 0.55), Math.round(map.height * 0.45)]
      await p.mouse.click(map.left + 1 + x, map.top + 1 + y)
      await assertBoxMatches(p, 'after the press', undefined, side)
      const box = await boxOnMap(p)
      const middle = [box.left + box.width / 2, box.top + box.height / 2]
      assert.ok(Math.abs(middle[0] - x) <= TOLERANCE_PX && Math.abs(middle[1] - y) <= TOLERANCE_PX, `the box's middle is at ${middle}, and the press at ${x},${y}`)
      assert.deepEqual(errors, [])
    } finally {
      await context.close()
    }
  })
}

it('a corner drag of the rules pane moves the box with the controls while it lasts, with no new picture', async () => {
  const { context, p, errors } = await openWith(browser(), ['auto-rules-resizer.user.js', SCRIPT_FILE], { mode: 'document-idle', contextOptions: { viewport: { width: 1200, height: 900 } }, seed: plant(DEFAULTS) })
  try {
    await openLarge(p, 'minimap-rules-drag', { metadata: { title: 'Made up', rules: 'Normal sudoku rules apply. '.repeat(12) } })
    await zoomToMap(p)
    await pictureDrawn(p)
    await assertBoxMatches(p, 'before the drag')
    await countDraws(p)
    const [before, controls] = [await boxOnMap(p), await rectOf(p, '#controls')]
    await p.locator(RULES_PANE).hover()
    const corner = p.locator(RULES_CORNER('dl'))
    await corner.waitFor({ state: 'visible' })
    const { x, y } = await corner.boundingBox()
    await p.mouse.move(x + 8, y + 8)
    await p.mouse.down()
    await p.mouse.move(x - 52, y + 8, { steps: 8 })
    // Auto Rules Resizer keeps the pane clear of the zoomed board, so the drag puts the column further right.
    assert.ok(await settle(async () => (await rectOf(p, '#controls')).left > controls.left + 50, true), 'the drag moves the column')
    await assertBoxMatches(p, 'during the drag')
    const during = await boxOnMap(p)
    assert.ok(during.width > before.width + 10, `the box is wider: ${during.width} from ${before.width}`)
    await p.mouse.up()
    await assertBoxMatches(p, 'after the drag')
    await p.waitForTimeout(PAST_THE_WAIT_MS) // nothing is to be drawn
    assert.equal((await draws(p)).calls, 0, 'no new picture')
    assert.deepEqual(errors, [])
  } finally {
    await context.close()
  }
})

describe('with the controls at the left', { concurrency: false }, () => {
  let context, p, errors
  before(async () => {
    ;({ context, p, errors } = await openWith(browser(), [SCRIPT_FILE], { mode: 'document-idle', contextOptions: { viewport: { width: 1200, height: 900 } }, seed: plant(DEFAULTS) }))
    await openLarge(p, 'minimap-left')
    await controlsToLeft(p)
    await zoomToMap(p, 3, BESIDE_LEFT_CONTROLS)
    await pictureDrawn(p)
  })
  after(async () => { await context.close() })

  it('a longer row of buttons moves the box with no zoom, pan or resize', async () => {
    await assertBoxMatches(p, 'before', undefined, 'left')
    const { right } = await rectOf(p, '#controls')
    await countDraws(p)
    await p.evaluate(() => {
      const wide = document.createElement('div')
      wide.id = 'wide-row'
      wide.style.width = `${/** @type {HTMLElement} */ (document.querySelector('#controls')).offsetWidth + 80}px`
      wide.style.height = '1px'
      document.querySelector('#controls').append(wide)
    })
    assert.ok((await rectOf(p, '#controls')).right > right + 50, 'the column is wider')
    await assertBoxMatches(p, 'with the longer row', undefined, 'left')
    await p.evaluate(() => document.querySelector('#wide-row').remove())
    await assertBoxMatches(p, 'without it', undefined, 'left')
    await p.waitForTimeout(PAST_THE_WAIT_MS) // nothing is to be drawn
    assert.equal((await draws(p)).calls, 0, 'no new picture')
  })

  it('a column that moves and keeps its size moves the box', async () => {
    const { right } = await rectOf(p, '#controls')
    const move = (translate) => p.locator('#controls').evaluate((/** @type {HTMLElement} */ column, to) => { column.style.translate = to }, translate)
    await move('60px')
    assert.equal(Math.round((await rectOf(p, '#controls')).right - right), 60)
    await assertBoxMatches(p, 'moved', undefined, 'left')
    await move('')
    await assertBoxMatches(p, 'moved back', undefined, 'left')
  })

  it('the box is worked out once for a change to the column, and never on an idle page', async () => {
    // Each time the box is worked out, the column's place is read.
    const reads = await p.locator('#controls').evaluate(async (/** @type {HTMLElement} */ column, wait) => {
      const pause = () => new Promise((resolve) => setTimeout(resolve, wait)) // nothing is to happen
      let count = 0
      column.getBoundingClientRect = function () { count++; return window.Element.prototype.getBoundingClientRect.call(this) }
      await pause()
      const idle = count
      column.style.translate = '1px'
      await pause()
      const moved = count - idle
      delete column.getBoundingClientRect
      column.style.translate = ''
      return { idle, moved }
    }, PAST_THE_WAIT_MS)
    assert.deepEqual(reads, { idle: 0, moved: 1 })
  })

  it('the box is hidden while no part of the board is clear of the controls, and comes back with it', async () => {
    const panBy = (dx) => p.evaluate((by) => {
      const lp = Framework.features.largepuzzle
      lp.panPos = [lp.panPos[0] + by, lp.panPos[1]]
      lp.updateTransform()
    }, dx)
    const [board, controls] = [await gridRect(p), await rectOf(p, '#controls')]
    const behind = board.right - controls.right + 30
    await panBy(behind)
    assert.equal(await settle(() => p.locator(BOX).isVisible(), false), false, 'the board shows only behind the column')
    await assertBoxMatches(p, 'behind the column', undefined, 'left')
    assert.equal(await mapShown(p), true, 'the map stays')
    await panBy(-behind)
    await assertBoxMatches(p, 'back in view', undefined, 'left')
    assert.equal(await p.locator(BOX).isVisible(), true)
    assert.deepEqual(errors, [])
  })
})

// Every text of `selector` is right of the room's left edge and below its top.
async function textsInRoom (p, selector) {
  const area = await windowArea(p)
  const [left, top] = await p.evaluate((wanted) => {
    const rects = [...document.querySelectorAll(wanted)].filter((text) => text.textContent.trim()).map((text) => text.getBoundingClientRect())
    return [Math.min(...rects.map((rect) => rect.left)), Math.min(...rects.map((rect) => rect.top))]
  }, selector)
  return Number.isFinite(left) && left >= area.left && top >= area.top
}

it('a press at the map\'s corner keeps Adjustable Grid Labels\' row and column labels in view', async () => {
  const { context, p } = await openWith(browser(), ['adjustable-grid-labels.user.js', SCRIPT_FILE], { mode: 'document-idle', contextOptions: { viewport: { width: 1200, height: 900 } }, seed: plant(DEFAULTS) })
  try {
    await openLarge(p, 'minimap-labels')
    await zoomToMap(p)
    await pictureDrawn(p)
    await pressCorner(p, [0, 0])
    assert.equal(await settle(() => textsInRoom(p, '#adjustable-grid-labels-numbers text'), true), true)
  } finally {
    await context.close()
  }
})

it('a press before the map\'s first picture keeps the clues outside the grid in view, and one after it leaves no room for a mark that shows nothing', async () => {
  const { context, p } = await openWith(browser(), [SCRIPT_FILE], { mode: 'document-idle', contextOptions: { viewport: { width: 1200, height: 900 } }, seed: plant(DEFAULTS) })
  try {
    const mark = { width: 1, height: 1, text: 'K', fontSize: 24, color: '#000000' }
    await openLarge(p, 'minimap-clues', { overlays: [{ ...mark, center: [-0.5, 0.5] }, { ...mark, center: [0.5, -0.5] }, { ...mark, center: [-7.5, -7.5], color: '#00000000' }] })
    // The first picture waits for the test.
    await p.evaluate(() => {
      const stock = PuzzleTools.puzzleToSvg
      const go = new Promise((resolve) => { /** @type {any} */ (window).__drawNow = resolve })
      PuzzleTools.puzzleToSvg = async (...args) => { await go; return stock(...args) }
    })
    await zoomToMap(p)
    await pressCorner(p, [0, 0])
    assert.equal(await settle(() => textsInRoom(p, '#overlay text'), true), true, 'the clues, before the picture')
    await p.evaluate(() => /** @type {any} */ (window).__drawNow())
    await pictureDrawn(p)
    await pressCorner(p, [0, 0])
    const cellPx = await p.evaluate(() => Framework.app.grid.getCell(0, 0).elem.getBoundingClientRect().width)
    assert.ok(await settle(async () => {
      const [grid, area] = [await gridRect(p), await windowArea(p)]
      return grid.left - area.left <= cellPx + TOLERANCE_PX && grid.top - area.top <= cellPx + TOLERANCE_PX && grid.left > area.left
    }, true), 'one cell of clues at most, after the picture')
  } finally {
    await context.close()
  }
})

it('a press before the board shows the last zoom puts it where a press after it does', async () => {
  const { context, p } = await openWith(browser(), [SCRIPT_FILE], { mode: 'document-idle', contextOptions: { viewport: { width: 1200, height: 900 } }, seed: plant(DEFAULTS) })
  try {
    await openLarge(p, 'minimap-late-zoom')
    await zoomToMap(p, 1)
    await pictureDrawn(p)
    // SudokuPad draws a zoom up to a frame or two after the wheel: here once the press is over, so the test does not have to hit that moment.
    await p.evaluate(() => {
      const lp = Framework.features.largepuzzle
      const stock = lp.updateTransform
      lp.updateTransform = () => {}
      Object.assign(window, { __drawZoom: () => { lp.updateTransform = stock; lp.updateTransform() } })
    })
    const zoom = await zoomLevel(p)
    await p.mouse.wheel(0, -100)
    assert.equal(await settle(async () => (await zoomLevel(p)) > zoom, true), true, 'the wheel zooms in')
    await pressCorner(p, [0, 0])
    await p.evaluate(() => /** @type {any} */ (window).__drawZoom())
    const corner = async () => { const { left, top } = await gridRect(p); return [left, top] }
    const early = await stable(corner)
    await pressCorner(p, [0, 0])
    const late = await stable(corner)
    assert.ok(early.every((px, i) => Math.abs(px - late[i]) <= TOLERANCE_PX), `the board's corner at ${early}, and at ${late} after a second press`)
  } finally {
    await context.close()
  }
})

describe('a drag that ends on the map, or whose end the map never hears', { concurrency: false }, () => {
  let context, p
  before(async () => {
    ;({ context, p } = await open())
    await zoomIn(p)
    await p.locator(MAP).waitFor()
  })
  after(async () => { await context.close() })

  const selectedCount = () => p.evaluate(() => Framework.app.puzzle.selectedCells.length)
  const pan = () => p.evaluate(() => [...Framework.features.largepuzzle.panPos])
  const mapMiddle = async () => {
    const map = await rectOf(p, MAP)
    return [(map.left + map.right) / 2, (map.top + map.bottom) / 2]
  }

  it('a drag over the board let go on the map ends there: moving on with no button held selects no more cells', async () => {
    const [x, y] = await boardMiddle(p)
    await p.mouse.move(x, y)
    await p.mouse.down()
    await p.mouse.move(...await mapMiddle(), { steps: 8 })
    await p.mouse.up()
    const held = await selectedCount()
    assert.ok(held > 1, `the drag selected cells: ${held}`)
    await p.mouse.move(x, y, { steps: 8 })
    await p.mouse.move(x, y - 120, { steps: 8 })
    assert.equal(await selectedCount(), held)
  })

  it('the release of a press that began on the map does not reach the page', async () => {
    await p.evaluate(() => {
      const holder = /** @type {any} */ (window)
      holder.__ups = 0
      document.addEventListener('mouseup', () => { holder.__ups++ })
    })
    const ups = () => p.evaluate(() => /** @type {any} */ (window).__ups)
    await p.mouse.move(...await mapMiddle())
    await p.mouse.down()
    await p.mouse.up()
    assert.equal(await ups(), 0, 'pressed and let go on the map')
    await p.mouse.move(300, 150) // over the board, clear of the map and the controls
    await p.mouse.down()
    await p.mouse.move(...await mapMiddle(), { steps: 4 })
    await p.mouse.up()
    assert.equal(await ups(), 1, 'let go on the map after a press on the board')
  })

  const ends = {
    'the window losing focus': () => p.evaluate(() => window.dispatchEvent(new window.Event('blur'))),
    // A button let go outside the window: the next the page hears is a move with none held.
    'a move with no button held': () => p.evaluate(() => { document.body.dispatchEvent(new window.PointerEvent('pointermove', { bubbles: true, clientX: 5, clientY: 5, buttons: 0 })) }),
    Escape: () => p.keyboard.press('Escape')
  }
  for (const [name, end] of Object.entries(ends)) {
    it(`a drag on the map is over at ${name}, and the view and the selection stay as they are`, async () => {
      await selectCell(p, 4, 4)
      const [x, y] = await mapMiddle()
      await p.mouse.move(x, y)
      await p.mouse.down()
      await p.mouse.move(x + 10, y - 10, { steps: 2 })
      const dragged = await pan()
      await end()
      assert.deepEqual(await pan(), dragged, 'the end moves nothing')
      await p.mouse.move(x - 30, y + 30, { steps: 4 })
      assert.deepEqual(await pan(), dragged, 'the drag goes on')
      assert.equal(await selectedCount(), 1, 'the selection stays')
      await p.mouse.up()
      await p.mouse.move(x, y)
      await p.mouse.down()
      await p.mouse.move(x + 20, y, { steps: 2 })
      assert.notDeepEqual(await pan(), dragged, 'the next press drags again')
      await p.mouse.up()
    })
  }
})

// SudokuPad draws an overlay's background half see-through.
const RED = [255, 127, 127]
const BLUE = [127, 127, 255]
/** The pixels of the map near `color`. */
const inked = async (p, color) => {
  const { data } = await mapPixels(p)
  let count = 0
  for (let i = 0; i < data.length; i += 4) if (color.every((want, c) => Math.abs(data[i + c] - want) < 60)) count++
  return count
}
const square = (row, col, backgroundColor) => ({ center: [row + 0.5, col + 0.5], width: 1, height: 1, backgroundColor })

describe('a drawing far outside the grid', { concurrency: false }, () => {
  for (const out of [4, 6, 15]) {
    it(`wholly ${out} cells out is on the map, and a press on the map's corner there brings it into the room`, async () => {
      const { context, p } = await openPuzzle(puzzleData({ id: `minimap-far-${out}`, givens: CLASSIC_GIVENS, overlays: [square(4, 9 + out, '#ff0000'), square(-1 - out, 4, '#0000ff')] }))
      try {
        await pictureDrawn(p)
        assert.ok(await inked(p, RED) > 0, 'the one at the right')
        assert.ok(await inked(p, BLUE) > 0, 'the one at the top')
        await pressCorner(p, [1, 0])
        const drawn = () => p.evaluate(() => {
          const rects = [...document.querySelectorAll('#svgrenderer #overlay > *')].map((element) => element.getBoundingClientRect())
          return { right: Math.max(...rects.map((rect) => rect.right)), top: Math.min(...rects.map((rect) => rect.top)) }
        })
        const room = await roomArea(p)
        assert.ok(await settle(async () => {
          const [{ right, top }, grid] = [await drawn(), await gridRect(p)]
          // A board no taller than the room is centred in it.
          const spare = Math.max(0, room.bottom - room.top - (grid.bottom - top)) / 2
          return Math.abs(right - room.right) <= TOLERANCE_PX && Math.abs(top - room.top - spare) <= TOLERANCE_PX
        }, true), `the drawings end at the room's edges ${JSON.stringify(room)}, got ${JSON.stringify(await drawn())}`)
      } finally {
        await context.close()
      }
    })
  }

  it('can make SudokuPad\'s page scroll, and the box and the next press follow the scroll', async () => {
    const { context, p } = await openPuzzle(puzzleData({ id: 'minimap-far-scroll', givens: CLASSIC_GIVENS, overlays: [square(4, 24, '#ff0000'), square(-16, 4, '#0000ff')] }))
    try {
      await pictureDrawn(p)
      // The zoom's own wheel may or may not have scrolled it.
      const scrollTo = (y) => p.evaluate((y) => { window.scrollTo(0, y); return window.scrollY }, y)
      const boxTop = async () => (await boxOnMap(p)).top
      const topmost = async () => { await scrollTo(0); return boxTop() }
      const atTop = await stable(topmost)
      assert.ok(await settle(async () => (await scrollTo(1000)) > 40, true), `the page scrolls: ${await scrollTo(1000)}`)
      assert.equal(await settle(async () => await boxTop() !== atTop, true), true, 'the box moves')
      assert.equal(await settle(topmost, atTop), atTop, 'the box moves back')
      await pressCorner(p, [1, 0])
      const top = () => p.evaluate(() => Math.min(...[...document.querySelectorAll('#svgrenderer #overlay > *')].map((element) => element.getBoundingClientRect().top)))
      const room = await roomArea(p)
      assert.ok(await settle(async () => Math.abs(await top() - room.top) <= TOLERANCE_PX, true), `the top drawing is at ${room.top}, got ${await top()}`)
    } finally {
      await context.close()
    }
  })

  it('that shows nothing leaves the map as it was, and beside one that shows, the map ends at that one', async () => {
    const shapes = { none: [], unseen: [square(4, 24, '#00000000')], seen: [square(4, 13, '#ff0000')], both: [square(4, 13, '#ff0000'), square(4, 24, '#00000000')] }
    /** @type {Record<string, number[]>} */
    const sizes = {}
    /** @type {Record<string, string>} */
    const pictures = {}
    for (const [name, overlays] of Object.entries(shapes)) {
      const { context, p } = await openPuzzle(puzzleData({ id: `minimap-unseen-${name}`, givens: CLASSIC_GIVENS, overlays }))
      try {
        await pictureDrawn(p)
        const { width, height } = await rectOf(p, MAP)
        sizes[name] = [width, height]
        pictures[name] = await picture(p)
      } finally {
        await context.close()
      }
    }
    assert.deepEqual(sizes.unseen, sizes.none)
    assert.deepEqual(sizes.both, sizes.seen)
    assert.equal(pictures.unseen === pictures.none, true, 'no strip at its edges either')
    assert.equal(pictures.both === pictures.seen, true, 'the picture beside one that shows')
    assert.ok(sizes.seen[0] / sizes.seen[1] > 1.4, `14 cells by 9: ${sizes.seen}`)
  })

  // SudokuPad's fog covers cells only: it leaves a drawing outside the grid in view, so the map shows it too. The mask planted here hides one, as a fog that reached that far would.
  it('on a fog puzzle is on the map as it is on the board, and one the fog\'s mask hides leaves the map, its size and its edges as with none', async () => {
    const maps = /** @type {Record<string, { size: number[], picture: string, red: number }>} */ ({})
    for (const [name, overlays, hidden] of /** @type {[string, any[], boolean][]} */ ([['none', [], false], ['shown', [square(4, 14, '#ff0000')], false], ['hidden', [square(4, 14, '#ff0000')], true]])) {
      const { context, p } = await openWith(browser(), [], { contextOptions: { viewport: SCALED_DOWN }, seed: plant(DEFAULTS) })
      try {
        await openPuzzleStarted(p, { ...fogged(`minimap-fog-far-${name}`, 5, '15'), overlays })
        await p.waitForFunction(() => document.querySelector('#fog-mask-fog'))
        if (hidden) {
          await p.evaluate(() => {
            const cover = document.createElementNS('http://www.w3.org/2000/svg', 'rect')
            for (const [key, value] of Object.entries({ x: 576, y: 0, width: 2000, height: 576, fill: '#000' })) cover.setAttribute(key, String(value))
            document.querySelector('#fog-mask-fog').append(cover)
          })
        }
        await addScripts(p, [SCRIPT_FILE])
        await turnOnLargePuzzle(p)
        await zoomIn(p)
        await pictureDrawn(p)
        const { width, height } = await rectOf(p, MAP)
        maps[name] = { size: [width, height], picture: await picture(p), red: await inked(p, RED) }
      } finally {
        await context.close()
      }
    }
    assert.ok(maps.shown.red > 0, 'the one in view is on the map')
    assert.deepEqual(maps.hidden.size, maps.none.size, 'the size')
    assert.equal(maps.hidden.picture === maps.none.picture, true, 'the picture')
  })
})
