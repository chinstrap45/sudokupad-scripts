/* global Framework, requestAnimationFrame */
// What the files `large-puzzle-tools-mark-tiles*.live.mjs` share (#2120): the made-up puzzles, `open`, `pictures` and their helpers. Not a check itself, so `live/**/*.live.mjs` skips it.
import assert from 'node:assert/strict'
import { addScripts, installAtIdle, openWith, useBrowser } from '../session.mjs'
import { answerTagManager, puzzleData, puzzleIdFor } from '../puzzles.mjs'
import { startPuzzle, readyForPicture } from '../page.mjs'
import { decode } from '../pixels.mjs'
import { settle, stable } from '../settle.mjs'
import { UI_TWEAKS_DIALOG } from '../scripts.mjs'
import { closeDialogWith, openScriptDialog } from '../settings.mjs'

export const SCRIPT_FILE = 'large-puzzle-tools.user.js'
export const SPEED_FIXES_KEY = 'LargePuzzleTools_speedFixes'
export const TILES = '#large-puzzle-tools-tiles'
export const TILE_MARK = `${TILES} .large-puzzle-tools-mark`
export const MINIMAP = '#large-puzzle-tools-minimap canvas'
export const browser = useBrowser()

// Made-up puzzles only: a 24x24 grid (two tiles each way) in 4x6 boxes, plain and with fog.
export const SIDE = 24
export const GIVENS = [[0, 0, 1], [3, 5, 2], [10, 12, 3], [15, 15, 4], [23, 23, 5], [20, 2, 6]]
export const PUZZLES = {
  plain: () => puzzleData({ id: 'mark-tiles-plain', rows: SIDE, cols: SIDE, boxRows: 4, boxCols: 6, givens: GIVENS, metadata: { title: 'mark tiles plain' } }),
  fog: () => puzzleData({ id: 'mark-tiles-fog', rows: SIDE, cols: SIDE, boxRows: 4, boxCols: 6, givens: GIVENS, foglight: [[10, 12], [10, 13], [15, 15]], metadata: { title: 'mark tiles fog' } }),
  other: () => puzzleData({ id: 'mark-tiles-other', rows: 18, cols: 30, boxRows: 3, boxCols: 6, givens: [[0, 0, 1], [17, 29, 2]], metadata: { title: 'mark tiles other' } }),
  small: () => puzzleData({ id: 'mark-tiles-small', givens: [[0, 0, 1]], metadata: { title: 'mark tiles small' } })
}

export const plant = (saved) => (p) => p.addInitScript((entries) => {
  if (window.location.hostname !== 'sudokupad.app') return
  for (const [key, value] of Object.entries(entries)) window.localStorage.setItem('svencodes_' + key, value)
}, saved)

// The script is added after the puzzle starts, or, with `atLoad`, installed before the page loads as a userscript manager runs it. `scripts` are added with it.
/** @param {any} data @param {{ on?: boolean, absent?: boolean, atLoad?: boolean, expectedSkips?: RegExp[], scripts?: string[], saved?: Record<string, string>, viewport?: { width: number, height: number } }} [options] */
export async function open (data, { on = true, absent = false, atLoad = false, scripts = [], saved = {}, viewport, expectedSkips } = {}) {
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
export const play = (p, { seed, steps, marks = 0.8 }) => p.evaluate(({ seed, steps, marks }) => {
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

export const givenMarks = (p) => p.evaluate(() => {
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
export async function board (p) {
  // A wheel or a resize moves the board a little later (SudokuPad throttles them).
  await stable(async () => [await p.locator('#board').getAttribute('style'), await p.locator('#board').boundingBox()])
  await readyForPicture(p)
  await p.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  return decode(p, await p.locator('#board').screenshot({ animations: 'disabled', caret: 'hide' }))
}

// The pixels that differ by more than `step` in any channel.
// With `byLight` the brightness of a pixel is compared, not each channel: Dark Page gives the board an opaque background, which lets the browser smooth the text beside the tiles
// with colored fringes (LCD text) and the tiles' text, over nothing opaque of their own, in grey. Only that smoothing differs.
export const differing = (a, b, step = 16, byLight = false) => {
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

export const tilesUp = async (p) => assert.equal(await settle(() => p.evaluate((selector) => document.querySelectorAll(selector).length > 0, TILES), true), true, 'the tiles come up')
// The tiles hold the marks and SudokuPad's own are off: nothing of the board's marks is drawn twice, and none is missing.
export async function tilesDraw (p, label) {
  const counts = await p.evaluate((selector) => ({
    own: document.querySelectorAll('#cell-pencilmarks > *, #cell-candidates > *').length,
    off: document.querySelectorAll('#svgrenderer [data-large-puzzle-tools-tiled]').length,
    shown: [...document.querySelectorAll('#cell-pencilmarks > *, #cell-candidates > *')].filter((m) => m.getClientRects().length > 0).length,
    copies: document.querySelectorAll(selector).length
  }), TILE_MARK)
  assert.deepEqual({ off: counts.off, shown: counts.shown, copies: counts.copies }, { off: counts.own, shown: 0, copies: counts.own }, `${label}: every mark of SudokuPad is off and has its copy`)
}
export const wheel = async (p, deltaY, notches = 8) => {
  const box = await p.locator('#board').boundingBox()
  await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  for (let i = 0; i < notches; i++) await p.mouse.wheel(0, deltaY)
  await zoomHeld(p)
}
// SudokuPad throttles the wheel, and Firefox takes the notches in batches: the zoom is read until it has held for a second.
export const zoomHeld = async (p) => {
  let last = null
  let since = Date.now()
  while (Date.now() - since < 1000) {
    await p.waitForTimeout(100)
    const now = await p.evaluate(() => JSON.stringify([Framework.features.largepuzzle.zoomLevel, Framework.features.largepuzzle.panPos]))
    if (now !== last) { last = now; since = Date.now() }
  }
}
export const zoomLevel = (p) => p.evaluate(() => Framework.features.largepuzzle.zoomLevel)

// The same steps on two pages, one with Speed fixes on and one off, and a picture of each at each step.
// `against` is the other page: 'off' has Speed fixes off, 'absent' has no Large Puzzle Tools.
/** @param {string} name @param {any[]} steps @param {{ scripts?: string[], saved?: Record<string, string>, viewport?: { width: number, height: number }, against?: string, tiled?: boolean, atLoad?: boolean, step?: number, byLight?: boolean }} [options] */
export async function pictures (name, steps, { scripts = [], saved = {}, viewport, against = 'off', tiled = true, atLoad = false, step, byLight } = {}) {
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

export const DUMP = process.env.MARK_TILES_DUMP
export const STEPS = [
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
export const RELOAD = ['saved progress reopened by a reload', async (p) => {
  await p.evaluate(() => { Framework.saveSettings(); Framework.app.puzzle.saveProgress(true) })
  await p.reload({ waitUntil: 'load' })
  await startPuzzle(p)
  await p.waitForFunction(() => Framework.features.largepuzzle.featureEnabled)
}]
export const LOAD_STEPS = STEPS.map((step) => step[0] === 'saved progress reopened' ? RELOAD : step)

// Pictures at full zoom match; zoomed out only the edges' shading may differ, by a few pixels.
export const SAME_PIXELS = 40

// UI Tweaks' halo is drawn in the tiles, under the marks (#2003): the page looks as it does with UI Tweaks alone (Speed fixes off), at each halo size and strength limit.
export const UI_TWEAKS_HALO = `${UI_TWEAKS_DIALOG} input[data-option="markHalo"]`
export const HALO_STEPS = [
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
