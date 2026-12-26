/* global Framework, PuzzleTools, requestAnimationFrame, Node, Image, MutationObserver */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { addScripts, GM_PREFIX, installAtIdle, openWith, useBrowser } from '../session.mjs'
import { answerTagManager, loadInPlace, puzzleData, puzzleIdFor } from '../puzzles.mjs'
import { startPuzzle, readyForPicture } from '../page.mjs'
import { LARGE_PUZZLE_TOOLS_DIALOG, UI_TWEAKS_DIALOG } from '../scripts.mjs'
import { closeDialogWith, openScriptDialog } from '../settings.mjs'
import { decode, canvasPixels } from '../pixels.mjs'
import { settle, stable } from '../settle.mjs'

const SCRIPT_FILE = 'large-puzzle-tools.user.js'
const SPEED_FIXES_KEY = 'LargePuzzleTools_speedFixes'
const TILES = '#large-puzzle-tools-tiles'
const TILE_MARK = `${TILES} .large-puzzle-tools-mark`
const MINIMAP = '#large-puzzle-tools-minimap canvas'
const browser = useBrowser()

// Made-up puzzles only: a 24x24 grid (two tiles each way) in 4x6 boxes, plain and with fog.
const SIDE = 24
const GIVENS = [[0, 0, 1], [3, 5, 2], [10, 12, 3], [15, 15, 4], [23, 23, 5], [20, 2, 6]]
const PUZZLES = {
  plain: () => puzzleData({ id: 'mark-tiles-plain', rows: SIDE, cols: SIDE, boxRows: 4, boxCols: 6, givens: GIVENS, metadata: { title: 'mark tiles plain' } }),
  fog: () => puzzleData({ id: 'mark-tiles-fog', rows: SIDE, cols: SIDE, boxRows: 4, boxCols: 6, givens: GIVENS, foglight: [[10, 12], [10, 13], [15, 15]], metadata: { title: 'mark tiles fog' } }),
  other: () => puzzleData({ id: 'mark-tiles-other', rows: 18, cols: 30, boxRows: 3, boxCols: 6, givens: [[0, 0, 1], [17, 29, 2]], metadata: { title: 'mark tiles other' } }),
  small: () => puzzleData({ id: 'mark-tiles-small', givens: [[0, 0, 1]], metadata: { title: 'mark tiles small' } })
}

const plant = (saved) => (p) => p.addInitScript((entries) => {
  if (window.location.hostname !== 'sudokupad.app') return
  for (const [key, value] of Object.entries(entries)) window.localStorage.setItem('svencodes_' + key, value)
}, saved)

// The script is added after the puzzle starts, or, with `atLoad`, installed before the page loads as a userscript manager runs it. `scripts` are added with it.
/** @param {any} data @param {{ on?: boolean, absent?: boolean, atLoad?: boolean, expectedSkips?: RegExp[], scripts?: string[], saved?: Record<string, string>, viewport?: { width: number, height: number } }} [options] */
async function open (data, { on = true, absent = false, atLoad = false, scripts = [], saved = {}, viewport, expectedSkips } = {}) {
  const opened = await openWith(browser(), [], { expectedSkips, seed: plant({ ...(on ? {} : { [SPEED_FIXES_KEY]: 'false' }), ...saved }), contextOptions: viewport ? { viewport } : {} })
  const { p } = opened
  await answerTagManager(p)
  const files = [...(absent ? [] : [SCRIPT_FILE]), ...scripts]
  const id = await puzzleIdFor(p, data)
  if (atLoad) await installAtIdle(p, files)
  await p.goto(`https://sudokupad.app/${id}`, { waitUntil: 'load' })
  await startPuzzle(p)
  if (!atLoad) await addScripts(p, files)
  await p.evaluate(() => Framework.setSetting('checkpencilmarks', true))
  return opened
}

// Seeded random play as one page script: corner and center marks, digits, clears, undo and redo, on the cells a solver can enter in.
const play = (p, { seed, steps, marks = 0.8 }) => p.evaluate(({ seed, steps, marks }) => {
  let state = seed
  const random = (n) => { state = (state * 1103515245 + 12345) % 2147483648; return Math.floor(state / 65536) % n }
  const { app } = Framework
  const empty = app.puzzle.cells.filter((c) => !c.given)
  for (let i = 0; i < steps; i++) {
    const roll = random(100)
    if (roll < 4) app.act({ type: 'undo' })
    else if (roll < 6) app.act({ type: 'redo' })
    else {
      app.deselect(); app.select(empty[random(empty.length)])
      if (roll < 8) app.act({ type: 'clear', arg: 'normal' })
      else if (roll < 8 + (1 - marks) * 100) app.act({ type: 'value', arg: String(1 + random(9)) })
      else app.act({ type: random(2) === 0 ? 'pencilmarks' : 'candidates', arg: String(1 + random(9)) })
    }
  }
  app.deselect()
}, { seed, steps, marks })

const givenMarks = (p) => p.evaluate(() => {
  const { cells } = Framework.app.puzzle
  for (const [i, cell] of [cells[30], cells[200], cells[400]].entries()) {
    cell.givenCornermarks = ['1', '2']
    cell.givenCentremarks = ['3', '4']
    cell.toggleProp('corner', cell.givenCornermarks)
    cell.toggleProp('centre', cell.givenCentremarks)
    cell.renderContent()
    if (i === 1) Framework.app.act({ type: 'pencilmarks', arg: '9' })
  }
})

// Waits for a board to be quiet and takes a picture of it.
async function board (p) {
  // A wheel or a resize moves the board a little later (SudokuPad throttles them).
  await stable(async () => [await p.locator('#board').getAttribute('style'), await p.locator('#board').boundingBox()])
  await readyForPicture(p)
  await p.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  return decode(p, await p.locator('#board').screenshot({ animations: 'disabled', caret: 'hide' }))
}

// The pixels that differ by more than `step` in any channel.
// With `byLight` the brightness of a pixel is compared, not each channel: Dark Page gives the board an opaque background, which lets the browser smooth the text beside the tiles
// with colored fringes (LCD text) and the tiles' text, over nothing opaque of their own, in grey. Only that smoothing differs.
const differing = (a, b, step = 16, byLight = false) => {
  if (a.width !== b.width || a.height !== b.height) return Infinity
  let count = 0
  const light = (d, i) => 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]
  for (let i = 0; i < a.data.length; i += 4) {
    if (byLight) {
      if (Math.abs(light(a.data, i) - light(b.data, i)) > step) count++
      continue
    }
    if (Math.abs(a.data[i] - b.data[i]) > step || Math.abs(a.data[i + 1] - b.data[i + 1]) > step || Math.abs(a.data[i + 2] - b.data[i + 2]) > step) count++
  }
  return count
}

const tilesUp = async (p) => assert.equal(await settle(() => p.evaluate((selector) => document.querySelectorAll(selector).length > 0, TILES), true), true, 'the tiles come up')
// The tiles hold the marks and SudokuPad's own are off: nothing of the board's marks is drawn twice, and none is missing.
async function tilesDraw (p, label) {
  const counts = await p.evaluate((selector) => ({
    own: document.querySelectorAll('#cell-pencilmarks > *, #cell-candidates > *').length,
    off: document.querySelectorAll('#svgrenderer [data-large-puzzle-tools-tiled]').length,
    shown: [...document.querySelectorAll('#cell-pencilmarks > *, #cell-candidates > *')].filter((m) => m.getClientRects().length > 0).length,
    copies: document.querySelectorAll(selector).length
  }), TILE_MARK)
  assert.deepEqual({ off: counts.off, shown: counts.shown, copies: counts.copies }, { off: counts.own, shown: 0, copies: counts.own }, `${label}: every mark of SudokuPad is off and has its copy`)
}
const wheel = async (p, deltaY, notches = 8) => {
  const box = await p.locator('#board').boundingBox()
  await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  for (let i = 0; i < notches; i++) await p.mouse.wheel(0, deltaY)
  await zoomHeld(p)
}
// SudokuPad throttles the wheel, and Firefox takes the notches in batches: the zoom is read until it has held for a second.
const zoomHeld = async (p) => {
  let last = null
  let since = Date.now()
  while (Date.now() - since < 1000) {
    await p.waitForTimeout(100)
    const now = await p.evaluate(() => JSON.stringify([Framework.features.largepuzzle.zoomLevel, Framework.features.largepuzzle.panPos]))
    if (now !== last) { last = now; since = Date.now() }
  }
}
const zoomLevel = (p) => p.evaluate(() => Framework.features.largepuzzle.zoomLevel)

// The same steps on two pages, one with Speed fixes on and one off, and a picture of each at each step.
// `against` is the other page: 'off' has Speed fixes off, 'absent' has no Large Puzzle Tools.
/** @param {string} name @param {any[]} steps @param {{ scripts?: string[], saved?: Record<string, string>, viewport?: { width: number, height: number }, against?: string, tiled?: boolean, atLoad?: boolean, step?: number, byLight?: boolean }} [options] */
async function pictures (name, steps, { scripts = [], saved = {}, viewport, against = 'off', tiled = true, atLoad = false, step, byLight } = {}) {
  const out = {}
  for (const on of [true, false]) {
    const { context, p, errors } = await open(PUZZLES[name](), { on: on || against === 'absent', absent: !on && against === 'absent', atLoad, scripts, saved, viewport })
    try {
      await p.evaluate(() => Framework.setSetting('largepuzzle', true))
      await p.waitForFunction(() => Framework.features.largepuzzle.featureEnabled)
      if (on && tiled) await tilesUp(p)
      const taken = []
      for (const [label, step] of steps) {
        await step(p)
        if (on && tiled && label !== 'start') await tilesDraw(p, label)
        if (on && !tiled) assert.equal(await p.locator(TILE_MARK).count(), 0, `${label}: no tiles`)
        const picture = await board(p)
        taken.push([label, picture, await p.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight])])
        if (DUMP) await p.locator('#board').screenshot({ path: `${DUMP}/${name}-${scripts.length}-${on ? 'on' : 'off'}-${label.replace(/\W+/g, '-')}.png` })
      }
      assert.deepEqual(errors, [])
      out[on ? 'on' : 'off'] = taken
    } finally {
      await context.close()
    }
  }
  // Tiles that reach past the board would make the page scroll.
  assert.deepEqual(out.on.map(([label, , page]) => [label, page]), out.off.map(([label, , page]) => [label, page]), 'the page is as large with Speed fixes on as off, after each step')
  return out.on.map(([label, picture], i) => ({ label, count: differing(picture, out.off[i][1], step, byLight) }))
}

const DUMP = process.env.MARK_TILES_DUMP
const STEPS = [
  ['marks', (p) => play(p, { seed: 7, steps: 700 })],
  ['digits and conflicts', (p) => play(p, { seed: 11, steps: 300, marks: 0.3 })],
  ['given marks', givenMarks],
  ['saved progress reopened', (p) => p.evaluate(async () => { const { puzzle } = Framework.app; const progress = puzzle.getProgress(); puzzle.resetPuzzle(); await puzzle.loadProgress(progress) })],
  ['undo', (p) => p.evaluate(() => { for (let i = 0; i < 40; i++) Framework.app.act({ type: 'undo' }) })],
  ['redo', (p) => p.evaluate(() => { for (let i = 0; i < 25; i++) Framework.app.act({ type: 'redo' }) })],
  ['zoom in', (p) => wheel(p, -100)],
  ['pan', (p) => p.evaluate(() => { const lp = Framework.features.largepuzzle; lp.panPos = [lp.panPos[0] + 120, lp.panPos[1] - 80]; lp.updateTransform() })],
  ['zoom out', (p) => wheel(p, 100, 12)],
  ['window resize', (p) => p.setViewportSize({ width: 1000, height: 760 })]
]

// With the script installed at the page load, the saved progress is reopened as a solver does it: the page is loaded again.
const RELOAD = ['saved progress reopened by a reload', async (p) => {
  await p.evaluate(() => { Framework.saveSettings(); Framework.app.puzzle.saveProgress(true) })
  await p.reload({ waitUntil: 'load' })
  await startPuzzle(p)
  await p.waitForFunction(() => Framework.features.largepuzzle.featureEnabled)
}]
const LOAD_STEPS = STEPS.map((step) => step[0] === 'saved progress reopened' ? RELOAD : step)

// Pictures at full zoom match; zoomed out only the edges' shading may differ, by a few pixels.
const SAME_PIXELS = 40

for (const [name, atLoad] of /** @type {[string, boolean][]} */ ([['plain', false], ['fog', false], ['plain', true], ['fog', true]])) {
  describe(`the ${name} large board with Speed fixes on and off${atLoad ? ', the script installed at the page load' : ''}`, { concurrency: false }, () => {
    it('looks the same through marks, digits, conflicts, given marks, undo, redo, zoom, pan and a resize', async () => {
      const results = await pictures(name, atLoad ? LOAD_STEPS : STEPS, { atLoad })
      for (const { label, count } of results) assert.ok(count <= SAME_PIXELS, `${name} after ${label}: ${count} pixels differ (Infinity: the pictures are two sizes)`)
    })
  })
}

// UI Tweaks' larger marks and a heavier stroke, and Dark Page's color, change what the page's rules give a mark.
describe('the large board with UI Tweaks\' larger marks and Dark Page', { concurrency: false }, () => {
  for (const atLoad of [false, true]) {
    it(`looks the same with Speed fixes on and off${atLoad ? ', the scripts installed at the page load' : ''}`, async () => {
      const saved = { UiTweaks_centerMarkSize: '145', UiTweaks_cornerMarkSize: '140', UiTweaks_markWeight: '50', DarkPage_color: '#336699' }
      const results = await pictures('plain', (atLoad ? LOAD_STEPS : STEPS).slice(0, 5), { atLoad, scripts: ['ui-tweaks.user.js', 'dark-page.user.js'], saved, step: 48, byLight: true })
      for (const { label, count } of results) assert.ok(count <= SAME_PIXELS, `after ${label}: ${count} pixels differ`)
    })
  }

  it('looks the same when a page style changes under the tiles', async () => {
    const results = await pictures('plain', [
      ['marks', (p) => play(p, { seed: 21, steps: 400 })],
      ['a larger mark size', (p) => p.evaluate(() => { const style = document.createElement('style'); style.id = 'probe-marks'; style.textContent = '.cell-candidate { font-size: 1.5rem !important; } .cell-pencilmark { font-size: 1.4rem !important; }'; document.head.append(style) })],
      ['that style gone', (p) => p.evaluate(() => document.getElementById('probe-marks').remove())],
      ['a setting that sizes marks', (p) => p.evaluate(() => Framework.setSetting('largedigits', true))]
    ])
    for (const { label, count } of results) assert.ok(count <= SAME_PIXELS, `after ${label}: ${count} pixels differ`)
  })
})

// UI Tweaks' halo is drawn in the tiles, under the marks (#2003): the page looks as it does with UI Tweaks alone (Speed fixes off), at each halo size and strength limit.
const UI_TWEAKS_HALO = `${UI_TWEAKS_DIALOG} input[data-option="markHalo"]`
const HALO_STEPS = [
  ...STEPS.slice(0, 6),
  // Firefox places a zoomed board at a fraction of a pixel and its two pictures are one pixel apart in size (the pictures look alike); the zoom is Chromium's here.
  ...(process.env.LIVE_BROWSER === 'firefox' ? [] : [['zoom in', STEPS[6][1]]]),
  ['a changed halo setting', async (p) => {
    await openScriptDialog(p, 'UI Tweaks', UI_TWEAKS_DIALOG)
    try {
      await p.locator(UI_TWEAKS_HALO).fill('5')
    } finally {
      await closeDialogWith(p, 'Save', UI_TWEAKS_DIALOG)
    }
    await p.waitForTimeout(300)
  }]
]
describe('the large board with UI Tweaks\' halo on', { concurrency: false }, () => {
  // The pictures differ in the smoothing of the marks' edges (the tiles' text is grey, the board's has colored fringes), so a pixel counts at 96 of 255 in brightness: a missing halo at
  // full strength or 70% is far past it. The strength limits (20 and 100) are read off the tiles' halo opacity below.
  for (const [size, strength] of [[1, 100], [3, 70], [10, 100]]) {
    it(`looks as it does with UI Tweaks alone, at halo size ${size} and strength ${strength}, with tiles and the halo in them`, async () => {
      const results = await pictures('plain', HALO_STEPS, { scripts: ['ui-tweaks.user.js'], saved: { UiTweaks_markHalo: String(size), UiTweaks_haloStrength: String(strength) }, step: 96, byLight: true })
      for (const { label, count } of results) assert.ok(count <= SAME_PIXELS, `after ${label}: ${count} pixels differ`)
    })
  }

  it('looks as it does with UI Tweaks alone when both scripts are installed at the page load', async () => {
    const results = await pictures('plain', LOAD_STEPS.slice(0, 6), { atLoad: true, scripts: ['ui-tweaks.user.js'], saved: { UiTweaks_markHalo: '4', UiTweaks_haloStrength: '100' }, step: 96, byLight: true })
    for (const { label, count } of results) assert.ok(count <= SAME_PIXELS, `after ${label}: ${count} pixels differ`)
  })

  for (const strength of [20, 100]) {
    it(`gives the halo in the tiles the opacity of strength ${strength}`, async () => {
      const { context, p } = await open(PUZZLES.plain(), { scripts: ['ui-tweaks.user.js'], saved: { UiTweaks_markHalo: '10', UiTweaks_haloStrength: String(strength) } })
      try {
        await tilesUp(p)
        await play(p, { seed: 7, steps: 100 })
        const opacity = () => p.evaluate(() => Number(window.getComputedStyle(document.querySelector('#large-puzzle-tools-tiles [data-halo-layer]')).opacity))
        assert.equal(await settle(opacity, strength / 100), strength / 100)
      } finally {
        await context.close()
      }
    })
  }

  it('draws the halo of a mark in its tile and leaves none of it in the board', async () => {
    const { context, p } = await open(PUZZLES.plain(), { scripts: ['ui-tweaks.user.js'], saved: { UiTweaks_markHalo: '4' } })
    try {
      await tilesUp(p)
      await play(p, { seed: 7, steps: 400 })
      const counts = () => p.evaluate((selector) => ({
        marks: document.querySelectorAll(selector).length,
        haloCopies: document.querySelectorAll('#large-puzzle-tools-tiles .large-puzzle-tools-mark-halo').length,
        inBoard: document.querySelectorAll('#ui-tweaks-halo-layer .cell-candidates text, #ui-tweaks-halo-layer .cell-pencilmarks text').length,
        layer: document.querySelectorAll('#ui-tweaks-halo-layer').length
      }), TILE_MARK)
      assert.equal(await settle(async () => { const c = await counts(); return c.marks > 50 && c.haloCopies === c.marks && c.inBoard === 0 }, true), true, JSON.stringify(await counts()))
      // Halo off: no halo copies in the tiles; on again: they are back.
      for (const { value, halo } of [{ value: '0', halo: false }, { value: '4', halo: true }]) {
        await openScriptDialog(p, 'UI Tweaks', UI_TWEAKS_DIALOG)
        await p.locator(UI_TWEAKS_HALO).fill(value)
        await closeDialogWith(p, 'Save', UI_TWEAKS_DIALOG)
        assert.equal(await settle(async () => { const c = await counts(); return halo ? c.haloCopies === c.marks && c.marks > 50 : c.haloCopies === 0 && c.marks > 50 }, true), true, `halo ${value}: ${JSON.stringify(await counts())}`)
      }
      // Speed fixes off: SudokuPad's marks are back with the halo's own copies in the board, and the halo layer is where it was.
      await openScriptDialog(p, 'Large Puzzle Tools', LARGE_PUZZLE_TOOLS_DIALOG)
      await p.locator(`${LARGE_PUZZLE_TOOLS_DIALOG} input[data-option="speedFixes"]`).uncheck()
      await closeDialogWith(p, 'Save', LARGE_PUZZLE_TOOLS_DIALOG)
      assert.equal(await settle(() => p.locator(TILES).count(), 0), 0, 'the tiles are gone')
      assert.equal(await settle(async () => { const c = await counts(); return c.inBoard > 50 && c.haloCopies === 0 }, true), true, JSON.stringify(await counts()))
    } finally {
      await context.close()
    }
  })
})

describe('the pictures of a large board with UI Tweaks\' halo on', { concurrency: false }, () => {
  it('hold the marks\' halo with the tiles as without them, in SudokuPad\'s Screenshot and in Puzzle History', async () => {
    const taken = {}
    for (const [name, on, halo] of /** @type {[string, boolean, string][]} */ ([['tiles', true, '5'], ['no tiles', false, '5'], ['no halo', false, '0']])) {
      const { context, p, errors } = await open(PUZZLES.plain(), { on, scripts: ['ui-tweaks.user.js', 'puzzle-history.user.js'], saved: { UiTweaks_markHalo: halo, UiTweaks_haloStrength: '100' } })
      try {
        if (on) await tilesUp(p)
        // Marks over colored cells, where a halo shows.
        await p.evaluate(() => {
          const { app } = Framework
          for (const cell of app.puzzle.cells.filter((c) => c.row >= 6 && c.row < 18 && c.col >= 6 && c.col < 18 && !c.given)) {
            app.deselect(); app.select(cell)
            app.act({ type: 'colour', arg: '3' })
            for (const mark of ['2', '3', '6']) app.act({ type: cell.col % 2 ? 'pencilmarks' : 'candidates', arg: mark })
          }
          app.deselect()
        })
        const copies = () => p.evaluate(() => document.querySelectorAll('.large-puzzle-tools-mark-halo, #ui-tweaks-halo-layer .cell-candidates text, #ui-tweaks-halo-layer .cell-pencilmarks text').length > 0)
        assert.equal(await settle(copies, halo !== '0'), halo !== '0')
        // Puzzle History draws as the page is left.
        await p.evaluate(() => {
          Framework.app.puzzle.saveProgress(true)
          for (const hidden of [true, false]) {
            Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden })
            document.dispatchEvent(new Event('visibilitychange'))
          }
        })
        const saved = () => p.evaluate((key) => JSON.parse(window.localStorage.getItem(key) ?? 'null')?.data.url, `${GM_PREFIX}picture_mark-tiles-plain`)
        assert.equal(await settle(async () => typeof await saved(), 'string'), 'string', 'Puzzle History drew its picture')
        // The dialog, not `PuzzleTools.puzzleToSvg`: SudokuPad's Screenshot holds that function from its load, so a wrap of it would not reach the dialog.
        await p.evaluate(() => Framework.features.screenshot.handleOpenDialog())
        await p.waitForFunction(() => /** @type {HTMLImageElement | null} */ (document.querySelector('#screenshot_preview'))?.naturalWidth > 0)
        const screenshot = await p.evaluate(() => /** @type {HTMLImageElement} */ (document.querySelector('#screenshot_preview')).src)
        const pixels = (url) => decode(p, Buffer.from(url.split(',')[1], 'base64'))
        taken[name] = { screenshot: await pixels(screenshot), history: await pixels(await saved()) }
        assert.equal(await p.locator('#svgrenderer .large-puzzle-tools-mark-halo').count(), 0, 'the board keeps none of it')
        assert.deepEqual(errors, [])
      } finally {
        await context.close()
      }
    }
    for (const picture of ['screenshot', 'history']) {
      assert.ok(differing(taken['no tiles'][picture], taken['no halo'][picture]) > SAME_PIXELS, `${picture}: a halo shows in it`)
      assert.equal(differing(taken.tiles[picture], taken['no tiles'][picture]), 0, `${picture}: pixels that differ from the picture without tiles`)
    }
  })
})

describe('two pictures started at once with UI Tweaks\' halo on', { concurrency: false }, () => {
  it('each hold the halo of every mark once', async () => {
    const { context, p, errors } = await open(PUZZLES.plain(), { scripts: ['ui-tweaks.user.js'], saved: { UiTweaks_markHalo: '4' } })
    try {
      await tilesUp(p)
      await play(p, { seed: 7, steps: 60 })
      const copies = () => p.evaluate(() => document.querySelectorAll('#large-puzzle-tools-tiles .large-puzzle-tools-mark-halo').length)
      assert.equal(await settle(async () => (await copies()) === await p.locator(TILE_MARK).count(), true), true)
      const halos = await p.evaluate(async () => {
        const dims = { width: 200, height: 200 }
        const pictures = await Promise.all([PuzzleTools.puzzleToSvg(dims), PuzzleTools.puzzleToSvg(dims)])
        return pictures.map((text) => text.split('large-puzzle-tools-mark-halo').length - 1)
      })
      const marks = await p.locator(TILE_MARK).count()
      assert.ok(marks > 10)
      assert.deepEqual(halos, [marks, marks])
      assert.equal(await p.locator('#svgrenderer .large-puzzle-tools-mark-halo').count(), 0, 'the board keeps none of it')
      assert.deepEqual(errors, [])
    } finally {
      await context.close()
    }
  })
})

describe('the large board with UI Tweaks\' halo and the minimap', { concurrency: false }, () => {
  it('shows the marks\' halo on the minimap as it does without the tiles, and an idle page draws no new pictures', async () => {
    const maps = {}
    for (const on of [true, false]) {
      const { context, p, errors } = await open(PUZZLES.plain(), { on, scripts: ['ui-tweaks.user.js'], saved: { UiTweaks_markHalo: '10', UiTweaks_haloStrength: '100' } })
      try {
        await p.evaluate(() => Framework.setSetting('largepuzzle', true))
        await p.waitForFunction(() => Framework.features.largepuzzle.featureEnabled)
        if (on) await tilesUp(p)
        await play(p, { seed: 9, steps: 300 })
        await wheel(p, -100)
        assert.ok(await settle(async () => (await zoomLevel(p)) > 1, true))
        await settle(() => p.locator(MINIMAP).isVisible(), true)
        await p.waitForTimeout(800)
        maps[on ? 'on' : 'off'] = await canvasPixels(p, MINIMAP)
        if (on) {
          // The picture the map draws holds the halo's copies of the marks: what the page serializes for it is read.
          await p.evaluate(() => {
            const holder = /** @type {any} */ (window)
            const stock = holder.XMLSerializer.prototype.serializeToString
            holder.__haloInPicture = 0
            holder.XMLSerializer.prototype.serializeToString = function (...args) {
              const text = stock.apply(this, args)
              if (text.includes('large-puzzle-tools-mark-halo')) holder.__haloInPicture++
              return text
            }
          })
          await play(p, { seed: 13, steps: 5 })
          assert.equal(await settle(() => p.evaluate(() => /** @type {any} */ (window).__haloInPicture > 0), true), true, "the map's picture holds the marks' halo")
          await p.waitForTimeout(800)
          await p.evaluate(() => {
            const stock = PuzzleTools.puzzleToSvg
            window.__draws = 0
            PuzzleTools.puzzleToSvg = (...args) => { window.__draws++; return stock(...args) }
          })
          await p.waitForTimeout(1500)
          assert.equal(await p.evaluate(() => window.__draws), 0, 'an idle page draws no new pictures')
          assert.equal(await p.locator('#ui-tweaks-halo-layer .cell-candidates text, #ui-tweaks-halo-layer .cell-pencilmarks text').count(), 0, 'no mark of the halo is in the board')
        }
        assert.deepEqual(errors, [])
      } finally {
        await context.close()
      }
    }
    const count = differing(maps.on, maps.off, 96, true)
    assert.ok(count <= SAME_PIXELS, `${count} pixels of the minimap differ`)
  })
})

describe('the tiles', { concurrency: false }, () => {
  it('copy only the marks a change touched, and a 9x9 gets none', async () => {
    const { context, p } = await open(PUZZLES.plain())
    try {
      await tilesUp(p)
      await play(p, { seed: 3, steps: 400 })
      const total = await p.locator(TILE_MARK).count()
      assert.ok(total > 100, `marks are copied: ${total}`)
      // What SudokuPad's marks say (class, count, text), the copies not yet seen, and the marks whose say changed between two reads.
      const says = () => p.evaluate(() => [...document.querySelectorAll('#cell-pencilmarks > *, #cell-candidates > *')].map((m) => `${m.getAttribute('x')},${m.getAttribute('y')}|${m.getAttribute('class')}|${m.getAttribute('data-count')}|${m.innerHTML}`))
      const tag = () => p.evaluate((selector) => document.querySelectorAll(selector).forEach((m) => m.setAttribute('data-seen', '')), TILE_MARK)
      const fresh = () => p.evaluate((selector) => document.querySelectorAll(selector + ':not([data-seen])').length, TILE_MARK)
      const touched = async (act) => {
        await tag()
        const before = new Set(await says())
        await p.evaluate(act)
        await settle(() => p.evaluate((selector) => document.querySelectorAll(selector + ':not([data-seen])').length > 0, TILE_MARK), true, 2000)
        await p.waitForTimeout(200)
        const changed = (await says()).filter((say) => !before.has(say)).length
        return { changed, copied: await fresh() }
      }
      const selected = await touched(() => { const { app } = Framework; app.deselect(); app.select(app.puzzle.cells[300]) })
      assert.deepEqual(selected, { changed: 0, copied: 0 }, 'a selection copies nothing')
      for (const [name, act] of [['a mark', () => Framework.app.act({ type: 'pencilmarks', arg: '8' })], ['a center mark', () => Framework.app.act({ type: 'candidates', arg: '6' })], ['an undo', () => Framework.app.act({ type: 'undo' })], ['a digit', () => Framework.app.act({ type: 'value', arg: '4' })]]) {
        const { changed, copied } = await touched(act)
        assert.ok(copied <= changed + 1, `${name} copies the marks it changed (${changed}), no others: ${copied}`)
        assert.ok(copied < total / 4, `${name} copies a few of the ${total} marks: ${copied}`)
      }
      // A picture takes the board's view box off and puts it back, which places the tiles again.
      const written = await p.evaluate(async (selector) => {
        const records = []
        const watch = new window.MutationObserver((list) => records.push(...list))
        for (const tile of document.querySelectorAll(selector)) watch.observe(tile, { attributes: true, attributeFilter: ['viewBox'] })
        await PuzzleTools.puzzleToSvg({ width: 200, height: 200 })
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
        return records.length
      }, `${TILES} > svg`)
      assert.equal(written, 0, 'a picture writes no view box of a tile, which would paint every tile again')
    } finally {
      await context.close()
    }
    const small = await open(PUZZLES.small())
    try {
      await play(small.p, { seed: 3, steps: 60 })
      assert.equal(await small.p.locator(TILES).count(), 0, 'a 9x9 has no tiles')
      assert.equal(await small.p.locator('#svgrenderer [data-large-puzzle-tools-tiled]').count(), 0, 'and no mark of SudokuPad is switched off')
    } finally {
      await small.context.close()
    }
  })

  it('follow a puzzle of another size loaded in the page, and go for a 9x9', async () => {
    const load = (name) => async (p) => { await loadInPlace(p, `mark-tiles-${name}`, { source: await puzzleIdFor(p, PUZZLES[name]()) }) }
    const results = await pictures('plain', [
      ['marks', (p) => play(p, { seed: 7, steps: 300 })],
      ['another size', async (p) => { await load('other')(p); await play(p, { seed: 5, steps: 300 }) }],
      ['the first size', async (p) => { await load('plain')(p); await play(p, { seed: 3, steps: 300 }) }]
    ])
    for (const { label, count } of results) assert.ok(count <= SAME_PIXELS, `after ${label}: ${count} pixels differ`)
    const { context, p } = await open(PUZZLES.plain())
    try {
      await tilesUp(p)
      await load('small')(p)
      assert.equal(await settle(() => p.locator(TILES).count(), 0), 0, 'the tiles are gone')
      await play(p, { seed: 3, steps: 60 })
      assert.equal(await p.locator('#svgrenderer [data-large-puzzle-tools-tiled]').count(), 0, 'and no mark of SudokuPad is switched off')
    } finally {
      await context.close()
    }
  })

  it('go when Speed fixes goes off, and bring SudokuPad\'s own marks back', async () => {
    const { context, p } = await open(PUZZLES.plain())
    try {
      await tilesUp(p)
      await play(p, { seed: 5, steps: 200 })
      const shown = () => p.evaluate(() => [...document.querySelectorAll('#cell-pencilmarks text, #cell-candidates text')].filter((t) => t.getClientRects().length > 0).length)
      assert.equal(await shown(), 0, "SudokuPad's marks are off while the tiles draw them")
      await openScriptDialog(p, 'Large Puzzle Tools', LARGE_PUZZLE_TOOLS_DIALOG)
      await p.locator(`${LARGE_PUZZLE_TOOLS_DIALOG} input[data-option="speedFixes"]`).uncheck()
      await closeDialogWith(p, 'Save', LARGE_PUZZLE_TOOLS_DIALOG)
      assert.equal(await settle(() => p.locator(TILES).count(), 0), 0, 'the tiles are gone')
      assert.ok(await shown() > 0, "SudokuPad's marks are back")
    } finally {
      await context.close()
    }
  })

  it('bring SudokuPad\'s own marks back when copying fails', async () => {
    const { context, p } = await open(PUZZLES.plain(), { expectedSkips: [/mark tiles skipped/] })
    try {
      await tilesUp(p)
      await play(p, { seed: 5, steps: 120 })
      await p.evaluate(() => { Node.prototype.cloneNode = () => { throw new Error('probe: no copy') } })
      await p.evaluate(() => { const { app } = Framework; app.deselect(); app.select(app.puzzle.cells[100]); app.act({ type: 'pencilmarks', arg: '7' }) })
      assert.equal(await settle(() => p.locator(TILES).count(), 0), 0, 'the tiles are gone')
      const shown = await p.evaluate(() => [...document.querySelectorAll('#cell-pencilmarks > *, #cell-candidates > *')].filter((t) => t.getClientRects().length === 0).length)
      assert.equal(shown, 0, "every mark of SudokuPad's is drawn again")
    } finally {
      await context.close()
    }
  })

  it('leave a screenshot, the minimap and a picture of the board with every mark', async () => {
    const counts = {}
    for (const on of [true, false]) {
      const { context, p } = await open(PUZZLES.plain(), { on })
      try {
        await p.evaluate(() => Framework.setSetting('largepuzzle', true))
        await p.waitForFunction(() => Framework.features.largepuzzle.featureEnabled)
        if (on) await tilesUp(p)
        await play(p, { seed: 9, steps: 500 })
        await wheel(p, -100)
        assert.ok(await settle(async () => (await zoomLevel(p)) > 1, true))
        await readyForPicture(p)
        const text = await p.evaluate(() => PuzzleTools.puzzleToSvg({ width: 600, height: 600, background: '#fff', showselection: false }))
        const rendered = await p.evaluate(async (svg) => {
          const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
          const image = new Image()
          await new Promise((resolve, reject) => { image.onload = resolve; image.onerror = reject; image.src = url })
          const canvas = Object.assign(document.createElement('canvas'), { width: 600, height: 600 })
          const ctx = canvas.getContext('2d')
          ctx.fillStyle = '#fff'
          ctx.fillRect(0, 0, 600, 600)
          ctx.drawImage(image, 0, 0, 600, 600)
          URL.revokeObjectURL(url)
          return canvas.toDataURL('image/png')
        }, text)
        const shot = await decode(p, Buffer.from(rendered.split(',')[1], 'base64'))
        // The minimap draws once the board has settled.
        await settle(() => p.locator(MINIMAP).isVisible(), true)
        await p.waitForTimeout(500)
        const map = await canvasPixels(p, MINIMAP)
        counts[on ? 'on' : 'off'] = { shot, map }
      } finally {
        await context.close()
      }
    }
    assert.ok(differing(counts.on.shot, counts.off.shot) <= SAME_PIXELS, 'the picture of the board holds every mark')
    assert.ok(differing(counts.on.map, counts.off.map) <= SAME_PIXELS, 'the minimap holds every mark')
  })
})

// Marks entered one cell at a time: [cell index among the empty cells, digits as a center mark]. The cells near the given 1 of the corner make a conflict.
const sizeMarks = (p, entries) => p.evaluate((entries) => {
  const { app } = Framework
  const empty = app.puzzle.cells.filter((c) => !c.given)
  for (const [at, digits] of entries) {
    app.deselect(); app.select(empty[at])
    for (const digit of digits) app.act({ type: 'candidates', arg: digit })
  }
  app.deselect()
}, entries)

// Each part of each copy in the tiles, with the size SudokuPad's own mark of the same group and place gives the same part: the board's marks are off, but their computed size is not.
const sizesInTiles = (p) => p.evaluate(() => {
  const out = []
  for (const copy of document.querySelectorAll('#large-puzzle-tools-tiles [data-group] > *')) {
    const id = /** @type {Element} */ (copy.parentNode).getAttribute('data-group')
    const own = [...document.querySelectorAll(`#svgrenderer #${id} > *`)].find((m) => m.getAttribute('x') === copy.getAttribute('x') && m.getAttribute('y') === copy.getAttribute('y'))
    const parts = (mark) => [mark, ...mark.querySelectorAll('*')]
    parts(copy).forEach((part, i) => out.push({ id, text: copy.textContent, i, tile: part.style.fontSize, board: window.getComputedStyle(parts(own)[i]).fontSize }))
  }
  return out
})

describe('the marks in the tiles of a large board', { concurrency: false }, () => {
  // The same marks, in both orders of entry: a size is read once per kind, from the first mark of the kind, so the order is what a wrong kind shows in.
  const LONG = '123456789'
  const sizesDiffering = async (p) => (await sizesInTiles(p)).filter((s) => s.tile !== s.board)
  for (const [name, entries] of /** @type {[string, [number, string][]][]} */ ([
    ['a one-digit mark first', [[3, '1'], [10, LONG], [60, '12'], [90, '12']]],
    ['a nine-digit mark first', [[10, LONG], [3, '1'], [60, '12'], [90, '12']]]
  ])) {
    it(`give each digit its size on SudokuPad's board, with ${name}, a conflict and given marks`, async () => {
      const { context, p } = await open(PUZZLES.plain())
      try {
        await tilesUp(p)
        await sizeMarks(p, entries)
        const before = (await sizesInTiles(p)).length
        assert.ok(await p.evaluate(() => document.querySelector('#svgrenderer #cell-candidates tspan.conflict') !== null), 'a digit in conflict is among them')
        await givenMarks(p)
        assert.equal(await settle(async () => (await sizesInTiles(p)).length > before, true), true, 'the given marks are among them')
        assert.equal(await settle(async () => (await sizesDiffering(p)).length, 0), 0, JSON.stringify((await sizesDiffering(p)).slice(0, 5)))
      } finally {
        await context.close()
      }
    })
  }

  it('read a style once per kind, not once per mark', async () => {
    const { context, p } = await open(PUZZLES.plain())
    try {
      await tilesUp(p)
      const reads = () => p.evaluate(() => /** @type {any} */ (window).__styleReads ?? 0)
      await p.evaluate(() => {
        const w = /** @type {any} */ (window)
        const stock = w.getComputedStyle
        w.__styleReads = 0
        w.getComputedStyle = (...args) => { w.__styleReads++; return stock.apply(window, args) }
      })
      await sizeMarks(p, [[3, '78']])
      await settle(() => p.locator(TILE_MARK).count(), 1)
      const one = await stable(reads)
      await sizeMarks(p, Array.from({ length: 40 }, (_, i) => [100 + i, '78']))
      await settle(() => p.locator(TILE_MARK).count(), 41)
      assert.equal(await stable(reads) - one, 0, 'forty more marks of the kind read nothing')
    } finally {
      await context.close()
    }
  })

  // The copies made: each mark's copy added to a tile.
  const countCopies = (p) => p.evaluate(() => {
    const w = /** @type {any} */ (window)
    w.__copies = 0
    new MutationObserver((records) => { for (const r of records) for (const n of r.addedNodes) if (n.nodeType === 1 && /** @type {Element} */ (n).classList.contains('large-puzzle-tools-mark')) w.__copies++ }).observe(/** @type {Element} */ (document.getElementById('large-puzzle-tools-tiles')), { subtree: true, childList: true })
  })
  const copies = (p) => p.evaluate(() => /** @type {any} */ (window).__copies)
  // A style change on the page: the page's own observer reads the body's class, which is what the pointer crossing the rules changes.
  const crossRules = (p) => p.evaluate(() => document.body.classList.toggle('probe-crossing'))
  // The digit of cell `at` as its value, which takes the cell's marks away.
  const digitIn = (p, at) => p.evaluate((at) => { const { app } = Framework; app.deselect(); app.select(app.puzzle.cells.filter((c) => !c.given)[at]); app.act({ type: 'value', arg: '5' }); app.deselect() }, at)
  // Nothing is expected, so the wait is the time a copy would take to show (pageStyleChanged runs on a timer of 0 ms).
  const QUIET_MS = 400
  const noCopiesAfterCrossing = async (p, label) => {
    const before = await stable(() => copies(p))
    await crossRules(p)
    await p.waitForTimeout(QUIET_MS)
    assert.equal(await copies(p) - before, 0, label)
  }
  const ENTRIES = [[3, '1'], [10, '12'], [60, '12'], [90, '12']]
  const withMarks = async (p, entries) => {
    await tilesUp(p)
    await sizeMarks(p, entries)
    await settle(() => p.locator(TILE_MARK).count(), entries.length)
    await countCopies(p)
  }

  it('make no copy at a style change after a digit used up the last mark of a kind', async () => {
    const { context, p } = await open(PUZZLES.plain())
    try {
      await withMarks(p, ENTRIES)
      await noCopiesAfterCrossing(p, 'every sample on the board: nothing copied')
      await digitIn(p, 3)
      await settle(() => p.locator(TILE_MARK).count(), 3)
      await noCopiesAfterCrossing(p, 'the sample is gone and no style changed: no copy')
      await noCopiesAfterCrossing(p, 'and again')
    } finally {
      await context.close()
    }
  })

  it('make no copy at a style change after a mark grew into another kind', async () => {
    const { context, p } = await open(PUZZLES.plain())
    try {
      await withMarks(p, ENTRIES)
      // SudokuPad keeps the element of a mark whose digits change, so the sample of the one-digit kind is now a longer mark.
      await sizeMarks(p, [[3, '23456']])
      await noCopiesAfterCrossing(p, 'a sample of another kind stands for no kind: no copy')
      await noCopiesAfterCrossing(p, 'and again')
    } finally {
      await context.close()
    }
  })

  it('still check a kind with another mark on the board when its sample is gone, and redraw every tile for a real style change', async () => {
    const { context, p } = await open(PUZZLES.plain())
    try {
      // The first mark of each kind is the sample: cell 3's.
      await withMarks(p, [[3, '78'], [10, '78'], [60, '78']])
      await digitIn(p, 3)
      await settle(() => p.locator(TILE_MARK).count(), 2)
      await noCopiesAfterCrossing(p, 'the sample is gone and no style changed: no copy')
      await p.evaluate(() => { const style = document.createElement('style'); style.id = 'probe-size'; style.textContent = '.cell-candidate { font-size: 1.5rem !important; }'; document.head.append(style) })
      const before = await copies(p)
      assert.equal(await settle(async () => await copies(p) - before, 2), 2, 'a real style change copies each of the two marks again')
      const sizes = await p.evaluate(() => ({ root: Number.parseFloat(window.getComputedStyle(document.documentElement).fontSize), tile: /** @type {SVGElement} */ (document.querySelector('#large-puzzle-tools-tiles .large-puzzle-tools-mark')).style.fontSize }))
      assert.equal(sizes.tile, `${sizes.root * 1.5}px`)
    } finally {
      await context.close()
    }
  })
})
