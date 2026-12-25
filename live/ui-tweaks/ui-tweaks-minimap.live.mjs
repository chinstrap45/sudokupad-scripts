/* global PuzzleTools */
import { describe, it, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { UI_TWEAKS_DIALOG } from '../scripts.mjs'
import { closeDialogWith, openScriptDialog, closeDialogsAFailedCaseOpens } from '../settings.mjs'
import { addScripts, openWith, reloadWith, scriptSource, useBrowser } from '../session.mjs'
import { answerTagManager, puzzleData, puzzleIdFor, CLASSIC_GIVENS } from '../puzzles.mjs'
import { startPuzzle } from '../page.mjs'
import { enter, selectCell } from '../board.mjs'
import { decode } from '../pixels.mjs'
import { settle } from '../settle.mjs'

const SCRIPT_FILE = 'ui-tweaks.user.js'
const DIALOG = UI_TWEAKS_DIALOG
const MAP = '#ui-tweaks-minimap'
const HALO_LAYER = '#ui-tweaks-halo-layer'
const HALO_SLIDER = `${DIALOG} input[data-option="markHalo"]`
const BOX = `${MAP} .ui-tweaks-minimap-box`
// SudokuPad draws the recorded puzzle at 0.64 of its own size in a window this small, so it is scaled down to fit and can be zoomed.
const SCALED_DOWN = { width: 700, height: 500 }
// Zoom is capped at 2 less the board's own scale and floored at 1: this many notches reach either end.
const NOTCHES = 8
const TOLERANCE_PX = 2

const browser = useBrowser()

const SAVED_ON = /** @type {Record<string, string>} */ ({ UiTweaks_minimap: 'true', UiTweaks_minimapAsked: 'true' })
const plant = (saved) => (p) => p.addInitScript((entries) => {
  if (window.location.hostname !== 'sudokupad.app') return
  for (const [key, value] of Object.entries(entries)) window.localStorage.setItem('svencodes_' + key, value)
}, saved)

async function open ({ viewport = SCALED_DOWN, saved = SAVED_ON, largePuzzle = true } = {}) {
  const opened = await openWith(browser(), [SCRIPT_FILE], { contextOptions: { viewport }, seed: plant(saved) })
  if (largePuzzle) {
    await opened.p.evaluate(() => Framework.setSetting('largepuzzle', true))
    await opened.p.waitForFunction(() => Framework.features.largepuzzle.featureEnabled)
  }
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
const mapPixels = async (p) => decode(p, Buffer.from((await p.locator(`${MAP} canvas`).evaluate((canvas) => /** @type {HTMLCanvasElement} */ (canvas).toDataURL('image/png'))).split(',')[1], 'base64'))

const gridRect = (p) => p.evaluate(() => {
  const { puzzle, grid } = Framework.app
  const first = grid.getCell(0, 0).elem.getBoundingClientRect()
  const last = grid.getCell(puzzle.rows - 1, puzzle.cols - 1).elem.getBoundingClientRect()
  return { left: first.left, top: first.top, right: last.right, bottom: last.bottom }
})
const windowArea = (p) => p.evaluate(() => ({ left: 0, top: document.querySelector('.topbar').getBoundingClientRect().bottom, right: window.innerWidth, bottom: window.innerHeight }))
const rectOf = (p, selector) => p.locator(selector).evaluate((element) => {
  const { left, top, right, bottom, width, height } = element.getBoundingClientRect()
  return { left, top, right, bottom, width, height }
})

async function expectedBox (p) {
  const [grid, area, map] = [await gridRect(p), await windowArea(p), await rectOf(p, MAP)]
  const inner = { width: map.width - 2, height: map.height - 2 }
  const share = (value, low, high) => Math.min(1, Math.max(0, (value - low) / (high - low)))
  const left = share(area.left, grid.left, grid.right) * inner.width
  const right = share(area.right, grid.left, grid.right) * inner.width
  const top = share(area.top, grid.top, grid.bottom) * inner.height
  const bottom = share(area.bottom, grid.top, grid.bottom) * inner.height
  return { left, top, width: right - left, height: bottom - top }
}
const boxOnMap = (p) => p.locator(BOX).evaluate((element) => ({ left: element.offsetLeft, top: element.offsetTop, width: element.offsetWidth, height: element.offsetHeight }))
async function assertBoxMatches (p, why) {
  const matches = await settle(async () => {
    const [want, got] = [await expectedBox(p), await boxOnMap(p)]
    return Object.keys(want).every((key) => Math.abs(want[key] - got[key]) <= TOLERANCE_PX)
  }, true)
  assert.ok(matches, `${why}: want ${JSON.stringify(await expectedBox(p))}, got ${JSON.stringify(await boxOnMap(p))}`)
}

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

  it('has a box round the part of the board in the window, after a zoom, a right-drag pan and a resize', async () => {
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
const countDraws = (p, slowMs = 0) => p.evaluate((delay) => {
  const stock = PuzzleTools.puzzleToSvg
  const seen = { calls: 0, now: 0, most: 0 }
  const holder = /** @type {any} */ (window)
  holder.__draws = seen
  PuzzleTools.puzzleToSvg = async (...args) => {
    seen.calls++
    seen.now++
    seen.most = Math.max(seen.most, seen.now)
    try {
      const text = await stock(...args)
      await new Promise((resolve) => setTimeout(resolve, delay))
      return text
    } finally { seen.now-- }
  }
}, slowMs)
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
      const [grid, area] = [await gridRect(p), await windowArea(p)]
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

  it('a corner cell can be centred', async () => {
    await pressAt(0.02, 0.02)
    await assertCentredOn(0.02, 0.02)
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
    await settle(() => canvasShown(p), true)
  })
  after(async () => { await context.close() })

  it('a digit entered while zoomed in is on the picture with no further input, and a run of quick entries shows the last one with no two redraws at once', async () => {
    await countDraws(p)
    const cells = /** @type {[number, number][]} */ ([[0, 2], [1, 1], [2, 0], [3, 3], [4, 4]])
    const empty = await Promise.all(cells.map((cell) => inkOver(p, cell)))
    for (const [i, [row, col]] of cells.entries()) await enter(p, row, col, String(i + 1))
    const inks = () => Promise.all(cells.map((cell) => inkOver(p, cell)))
    const shown = await settle(async () => (await inks()).every((ink, i) => ink > empty[i] + 10), true)
    assert.equal(shown, true, `every entry is on the picture: ${empty} then ${await inks()}`)
    await p.waitForTimeout(300) // nothing is to be drawn further
    const { calls, most } = await draws(p)
    assert.ok(calls >= 1, 'the board was drawn again')
    assert.equal(most, 1, 'one redraw at a time')
    await p.waitForTimeout(300) // nothing is to be drawn further
    assert.equal((await draws(p)).calls, calls, 'the picture\'s own work starts no redraw')
  })

  it('on a board that takes long to draw, entries made while a redraw runs lead to one further redraw and the last one shows', async () => {
    await countDraws(p, 150)
    const cells = await p.evaluate(() => Framework.app.puzzle.cells.filter((c) => !c.given && !c.propGet('normal') && c.row > 4 && c.col < 8 && c.row < 8).slice(0, 4).map((c) => [c.row, c.col]))
    assert.equal(cells.length, 4, 'four empty cells')
    const empty = await Promise.all(cells.map((cell) => inkOver(p, cell)))
    for (const [i, [row, col]] of cells.entries()) {
      await enter(p, row, col, String(i + 1))
      await p.waitForTimeout(40) // entries come faster than a redraw ends
    }
    const inks = () => Promise.all(cells.map((cell) => inkOver(p, cell)))
    assert.equal(await settle(async () => (await inks()).every((ink, i) => ink > empty[i] + 10), true), true, 'every entry is on the picture')
    const { calls, most } = await draws(p)
    assert.equal(most, 1, 'one redraw at a time')
    assert.ok(calls >= 2 && calls < cells.length, `the entries made during a redraw share one: ${calls} redraws`)
  })

  it('a selection alone draws nothing', async () => {
    await countDraws(p)
    await selectCell(p, 6, 6)
    await p.waitForTimeout(300) // nothing is to be drawn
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
    await settle(() => canvasShown(p), true)
    const ink = await settle(async () => (await inkOver(p, [row, col])) > empty + 20, true)
    assert.equal(ink, true, 'the digit entered while hidden is on the picture')
  })
})

for (const [title, saved] of /** @type {[string, Record<string, string>][]} */ ([['its highlight', {}], ['its highlight and the corner name', { AdjustableGridLabels_nameSelected: 'true' }]])) {
  describe(`with Adjustable Grid Labels marking a selection with ${title}`, { concurrency: false }, () => {
    let context, p
    before(async () => {
      const opened = await openWith(browser(), ['adjustable-grid-labels.user.js', SCRIPT_FILE], { contextOptions: { viewport: SCALED_DOWN }, seed: plant({ ...SAVED_ON, ...saved }) })
      ;({ context, p } = opened)
      await p.evaluate(() => Framework.setSetting('largepuzzle', true))
      await p.waitForFunction(() => Framework.features.largepuzzle.featureEnabled)
      await zoomIn(p)
      await p.locator(MAP).waitFor()
      await settle(() => canvasShown(p), true)
    })
    after(async () => { await context.close() })

    it('a selection draws nothing', async () => {
      await selectCell(p, 1, 1)
      await countDraws(p)
      await selectCell(p, 6, 6)
      assert.equal(await p.locator('#adjustable-grid-labels .adjustable-grid-labels-band').count() > 0, true, 'the labels show a highlight')
      assert.equal(await p.locator('#adjustable-grid-labels .adjustable-grid-labels-name').count(), 'AdjustableGridLabels_nameSelected' in saved ? 1 : 0)
      await p.waitForTimeout(300) // nothing is to be drawn
      assert.equal((await draws(p)).calls, 0)
    })

    it('another change in the labels\' group still draws', async () => {
      await countDraws(p)
      await p.evaluate(() => {
        // An element put in the group beside the highlight: a change there that is no selection mark.
        document.getElementById('adjustable-grid-labels').append(document.createElementNS('http://www.w3.org/2000/svg', 'rect'))
      })
      assert.equal(await settle(async () => (await draws(p)).calls > 0, true), true)
    })
  })
}

describe('with a digit halo set', { concurrency: false }, () => {
  let context, p
  before(async () => {
    ;({ context, p } = await open({ saved: { ...SAVED_ON, UiTweaks_markHalo: '4' } }))
    await zoomIn(p)
    await p.locator(MAP).waitFor()
    await settle(() => canvasShown(p), true)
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
    await useDialog(p, () => p.locator(HALO_SLIDER).fill('8'))
    assert.equal(await settle(async () => (await draws(p)).calls > 0, true), true)
  })

  it('the slider dragged to Off draws it before Save, and Cancel draws it again', async () => {
    await countDraws(p)
    await openScriptDialog(p, 'UI Tweaks', DIALOG)
    await p.locator(HALO_SLIDER).fill('0')
    await p.locator(HALO_LAYER).waitFor({ state: 'detached' })
    assert.equal(await settle(async () => (await draws(p)).calls > 0, true), true, 'after Off')
    await countDraws(p)
    await closeDialogWith(p, 'Cancel', DIALOG)
    await p.locator(HALO_LAYER).waitFor({ state: 'attached' })
    assert.equal(await settle(async () => (await draws(p)).calls > 0, true), true, 'after Cancel')
  })

  it('a digit entered still draws it', async () => {
    const [row, col] = await lastEmptyCell(p)
    const empty = await inkOver(p, [row, col])
    await enter(p, row, col, '9')
    assert.equal(await settle(async () => (await inkOver(p, [row, col])) > empty + 20, true), true)
  })
})

describe('a wait of 500 ms', { concurrency: false }, () => {
  it('redraws once for a run of quick entries', async () => {
    const slow = scriptSource(SCRIPT_FILE).replace('REDRAW_WAIT_MS = 0;', 'REDRAW_WAIT_MS = 500;')
    assert.ok(slow !== scriptSource(SCRIPT_FILE), 'the constant is in the built script')
    const opened = await openWith(browser(), [{ code: slow }], { contextOptions: { viewport: SCALED_DOWN }, seed: plant(SAVED_ON) })
    const { context, p } = opened
    try {
      await p.evaluate(() => Framework.setSetting('largepuzzle', true))
      await p.waitForFunction(() => Framework.features.largepuzzle.featureEnabled)
      await zoomIn(p)
      assert.equal(await settle(async () => (await inkOver(p, [0, 0])) > 0, true), true, 'the opening redraw is on the picture')
      await countDraws(p)
      for (const [i, [row, col]] of [[0, 2], [1, 1], [2, 0], [3, 3]].entries()) await enter(p, row, col, String(i + 1))
      await p.waitForTimeout(250) // nothing is to be drawn yet
      assert.equal((await draws(p)).calls, 0, 'nothing is drawn before the wait is out')
      assert.equal(await settle(async () => (await draws(p)).calls, 1), 1, 'one redraw for the run')
      await p.waitForTimeout(800) // nothing is to be drawn further
      assert.equal((await draws(p)).calls, 1)
    } finally {
      await context.close()
    }
  })
})

const OPTION = `${DIALOG} input[data-option="minimap"]`
const CORNER = `${DIALOG} select[data-option="minimapCorner"]`
const SIZE = `${DIALOG} input[data-option="minimapSize"]`
const NOTE = `${DIALOG} [data-minimap-note]`
const largePuzzleOn = (p) => p.evaluate(() => Boolean(Framework.getSetting('largepuzzle')))
const saved = (p, key) => p.evaluate((k) => Framework.getData(k), key)
async function useDialog (p, change, button = 'Save') {
  await openScriptDialog(p, 'UI Tweaks', DIALOG)
  await change()
  await closeDialogWith(p, button, DIALOG)
}

describe('the option and Test Large Puzzle UI', { concurrency: false }, () => {
  let context, p
  before(async () => { ;({ context, p } = await open({ saved: {}, largePuzzle: false })) })
  after(async () => { await context.close() })
  closeDialogsAFailedCaseOpens(() => p)

  it('a first load with Test Large Puzzle UI off leaves the minimap off and marks the choice made', async () => {
    assert.equal(await largePuzzleOn(p), false)
    assert.equal(await saved(p, 'UiTweaks_minimap'), null)
    assert.equal(await saved(p, 'UiTweaks_minimapAsked'), true)
  })

  it('switching that setting on later leaves the minimap off', async () => {
    await p.evaluate(() => Framework.setSetting('largepuzzle', true))
    await p.waitForFunction(() => Framework.features.largepuzzle.featureEnabled)
    await zoomIn(p)
    await p.waitForTimeout(300) // nothing is to show
    assert.equal(await mapShown(p), false)
    await p.evaluate(() => Framework.setSetting('largepuzzle', false))
    await wheel(p, 100)
  })

  it('Cancel changes nothing', async () => {
    await useDialog(p, () => p.locator(OPTION).setChecked(true), 'Cancel')
    assert.equal(await largePuzzleOn(p), false)
    assert.equal(await saved(p, 'UiTweaks_minimap'), null)
  })

  it('Save with the option on switches on Test Large Puzzle UI', async () => {
    await useDialog(p, () => p.locator(OPTION).setChecked(true))
    assert.equal(await largePuzzleOn(p), true)
    assert.equal(await saved(p, 'UiTweaks_minimap'), true)
    await p.waitForFunction(() => Framework.features.largepuzzle.featureEnabled)
    await zoomIn(p)
    assert.equal(await settle(() => mapShown(p), true), true)
  })

  it('switching the option off leaves Test Large Puzzle UI on', async () => {
    await useDialog(p, () => p.locator(OPTION).setChecked(false))
    assert.equal(await largePuzzleOn(p), true)
    assert.equal(await settle(() => mapShown(p), false), false)
  })

  it('switching Test Large Puzzle UI off hides the map, leaves the option on, and the dialog says so', async () => {
    await useDialog(p, () => p.locator(OPTION).setChecked(true))
    assert.equal(await settle(() => mapShown(p), true), true)
    await p.evaluate(() => Framework.setSetting('largepuzzle', false))
    assert.equal(await settle(() => mapShown(p), false), false)
    await p.waitForTimeout(300) // the script is not to switch it back on
    assert.equal(await largePuzzleOn(p), false)
    assert.equal(await saved(p, 'UiTweaks_minimap'), true)
    await openScriptDialog(p, 'UI Tweaks', DIALOG)
    assert.match(await p.locator(NOTE).textContent(), /Test Large Puzzle UI is off/)
    await closeDialogWith(p, 'Cancel', DIALOG)
  })
})

const plantLargePuzzle = (p) => p.addInitScript(() => {
  if (window.location.hostname !== 'sudokupad.app') return
  let settings = {}
  try { settings = JSON.parse(window.localStorage.getItem('svencodes_settings')) || {} } catch { /* an unreadable blob is replaced */ }
  window.localStorage.setItem('svencodes_settings', JSON.stringify({ ...settings, largepuzzle: true }))
})

describe('a first load with Test Large Puzzle UI on', { concurrency: false }, () => {
  let context, p
  before(async () => {
    ;({ context, p } = await openWith(browser(), [SCRIPT_FILE], { contextOptions: { viewport: SCALED_DOWN }, seed: plantLargePuzzle }))
    await p.waitForFunction(() => Framework.features.largepuzzle.featureEnabled)
  })
  after(async () => { await context.close() })
  closeDialogsAFailedCaseOpens(() => p)

  it('starts with the minimap on', async () => {
    assert.equal(await saved(p, 'UiTweaks_minimap'), true)
    await zoomIn(p)
    assert.equal(await settle(() => mapShown(p), true), true)
  })

  it('after it is switched off, a reload keeps it off', async () => {
    await useDialog(p, () => p.locator(OPTION).setChecked(false))
    await reloadWith(p, [SCRIPT_FILE])
    await p.waitForFunction(() => Framework.features.largepuzzle.featureEnabled)
    assert.equal(await saved(p, 'UiTweaks_minimap'), null)
    await zoomIn(p)
    await p.waitForTimeout(300) // nothing is to show
    assert.equal(await mapShown(p), false)
  })
})

describe('with Right-drag pans only when zoomed in off', { concurrency: false }, () => {
  it('the map shows and its box follows a right-drag pan at any zoom', async () => {
    const { context, p } = await open({ saved: { ...SAVED_ON, UiTweaks_rightDrag: 'false' } })
    try {
      await zoomIn(p)
      assert.equal(await settle(() => mapShown(p), true), true)
      const [x, y] = await boardMiddle(p)
      await p.mouse.move(x, y)
      await p.mouse.down({ button: 'right' })
      await p.mouse.move(x - 50, y - 40, { steps: 8 })
      await p.mouse.up({ button: 'right' })
      await assertBoxMatches(p, 'after a right-drag with the limit off')
    } finally {
      await context.close()
    }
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

  for (const corner of ['bottom-left', 'bottom-right', 'top-left', 'top-right']) {
    for (const size of [120, 400]) {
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
    await settle(() => canvasShown(p), true)
  })
  after(async () => { await context.close() })

  it('a picture that fails to draw leaves the outline, the box and the press working', async () => {
    await p.evaluate(() => { PuzzleTools.puzzleToSvg = async () => { throw new Error('the board cannot be drawn') } })
    await enter(p, 0, 2, '4')
    assert.equal(await settle(() => canvasShown(p), false), false, 'the picture is gone')
    assert.equal(await p.locator(MAP).isVisible(), true, 'the outline stays')
    await assertBoxMatches(p, 'with no picture')
    const map = await rectOf(p, MAP)
    await p.mouse.click(map.left + map.width * 0.3, map.top + map.height * 0.6)
    const area = await windowArea(p)
    // A press lands on a whole map pixel, which is as many board pixels as the grid is wide over the map's width (Firefox rounds the press, so it is off by up to one, and the rects add a fraction).
    const mapPixel = (await gridRect(p).then((grid) => grid.right - grid.left)) / await p.locator(`${MAP} canvas`).evaluate((canvas) => /** @type {HTMLCanvasElement} */ (canvas).width)
    const centred = await settle(async () => {
      const grid = await gridRect(p)
      return Math.abs(grid.left + 0.3 * (grid.right - grid.left) - (area.right) / 2) <= Math.ceil(mapPixel)
    }, true)
    assert.equal(centred, true, 'a press still centres the board')
    assert.equal(await p.locator('[data-script="ui-tweaks"]').count(), 0, 'no feature is turned off')
    assert.deepEqual(errors, [])
  })
})

const fogged = (id, hiddenGiven, total) => puzzleData({ id, givens: [[0, 0, hiddenGiven], [4, 4, 3]], foglight: [[4, 4], [4, 5]], cages: [{ cells: [[2, 2], [2, 3]], value: total }] })
async function openPuzzle (data) {
  const opened = await openWith(browser(), [], { contextOptions: { viewport: SCALED_DOWN }, seed: plant(SAVED_ON) })
  const { p } = opened
  await answerTagManager(p)
  await p.goto(`https://sudokupad.app/${await puzzleIdFor(p, data)}`, { waitUntil: 'load' })
  await startPuzzle(p)
  await addScripts(p, [SCRIPT_FILE])
  await p.evaluate(() => Framework.setSetting('largepuzzle', true))
  await p.waitForFunction(() => Framework.features.largepuzzle.featureEnabled)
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
        const stockDraw = window.CanvasRenderingContext2D.prototype.drawImage
        window.CanvasRenderingContext2D.prototype.drawImage = function (...args) {
          if (this.canvas.closest('#ui-tweaks-minimap')) holder.__mapDraws++
          return stockDraw.apply(this, args)
        }
        const stock = PuzzleTools.puzzleToSvg
        PuzzleTools.puzzleToSvg = async (...args) => {
          const text = await stock(...args)
          document.querySelector('#svgrenderer #cages').removeAttribute('mask')
          return text
        }
      })
      await enter(p, 0, 2, '4')
      assert.equal(await settle(() => canvasShown(p), false), false, 'the outline shows')
      await p.waitForTimeout(300) // nothing is to be drawn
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
      const first = await settle(async () => ((await red()) > 15 ? await red() : 0), 0, 3000)
      assert.ok(first > 15, `the first mark is on the map: ${first} red pixels`)
      await draw(-58)
      const second = await settle(async () => ((await red()) > first + 15 ? await red() : 0), 0, 3000)
      assert.ok(second > first + 15, `the second mark, in the same whole cell, is on the map too: ${first} then ${second} red pixels`)
    } finally {
      await context.close()
    }
  })
})

describe('a pen line outside the grid', { concurrency: false }, () => {
  it('is on the map', async () => {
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
    } finally {
      await context.close()
    }
  })
})
