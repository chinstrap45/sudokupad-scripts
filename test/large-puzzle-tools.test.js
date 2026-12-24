'use strict'
require('./fake-page-storage.js')
const test = require('node:test')
const assert = require('node:assert/strict')
const { pageStandIn } = require('./page-stand-in.js')
const { withScript } = require('./unit-start.js')
const { scriptFromSrc } = require('./script-from-src.js')
const { fakeStore } = require('./fake-store.js')
const { assertDialogListenersGuarded } = require('./broken-sudokupad.js')
const { pastedSettings } = require('../lib/settings-dialog.js')
const { lackingInternals } = require('../lib/sudokupad.js')
const script = require('../src/large-puzzle-tools/large-puzzle-tools.js')
const { skipsCheck, MINIMAP_CORNERS, MINIMAP_SIZES, gridFrame, snapToGrid, reachPastGrid, frameOfPixels, mapSize, cornerStyle, screenToMap, mapToScreen, boxOf, panToCentre, REDRAW_WAIT_MS, DEFAULT_OPTIONS, readOptions, saveOptions, copiedSettings, pastedOptions, sizeText } = script

const FILE = 'large-puzzle-tools.user.js'
const tick = () => new Promise((resolve) => setTimeout(resolve, 20))

// A SudokuPad that keeps its data and settings in plain objects and has the Large Puzzle feature's three methods, each counting its calls.
function sudokupad ({ data = {}, settings = {}, refuseSetting = false } = {}) {
  const calls = { setSetting: [], saved: 0, moves: 0, transforms: 0, added: [], checks: 0 }
  const feature = { zoomLevel: 1, panPos: [0, 0], handleMousemove () { calls.moves++ }, handleZoomInOut () {}, updateTransform () { calls.transforms++ } }
  // SudokuPad's Conflict Checker feature, whose `checkConflicts` runs the full check, and the app's two states the replay sets.
  const conflictchecker = { checkConflicts () { calls.checks++ } }
  return {
    calls,
    feature,
    conflictchecker,
    data,
    settings,
    Framework: {
      getApp: () => Promise.resolve({}),
      getData: (key) => (key in data ? data[key] : null),
      setData: (key, value) => { data[key] = value },
      removeData: (key) => { delete data[key] },
      getSetting: (key) => settings[key],
      setSetting: (key, value) => {
        calls.setSetting.push([key, value])
        if (refuseSetting) throw new Error('refused')
        settings[key] = value
      },
      saveSettings: () => { calls.saved++ },
      addSetting: (setting) => calls.added.push(setting.name),
      showDialog () {},
      closeDialog () {},
      features: { largepuzzle: feature, conflictchecker },
      app: { cellRendering: true, svgRenderer: { getElem () {} }, puzzle: { cells: [], replayPlaying: false } }
    }
  }
}

/** @returns {Promise<string[]>} the script's warnings */
async function run (page, { board = true } = {}) {
  const stand = pageStandIn()
  // The script finds #board there when it starts, so a page without one is the odd case; a real observer refuses no node.
  if (board) stand.document.querySelector = () => stand.document.body
  stand.window.MutationObserver = class { observe (target) { if (!target) throw new TypeError('no node to observe') } }
  return /** @type {Promise<string[]>} */ (withScript(scriptFromSrc(FILE), { ...stand, Framework: page.Framework, PuzzleTools: { puzzleToSvg () {} }, SvgRenderer: { CellSize: 64 } }, async ({ warnings }) => {
    await tick()
    return warnings
  }))
}

test('the first run turns Test Large Puzzle UI on and saves the marker', async () => {
  const page = sudokupad()
  await run(page)
  assert.deepEqual(page.calls.setSetting, [[script.LARGE_PUZZLE, true]])
  assert.equal(page.settings[script.LARGE_PUZZLE], true)
  assert.equal(page.data[script.TURNED_ON_KEY], true)
  assert.equal(page.calls.saved, 1, 'the setting is saved at once, not 500 ms later')
})

test('a later run never turns the setting on again, so one the solver turned off stays off', async () => {
  const page = sudokupad({ data: { [script.TURNED_ON_KEY]: true }, settings: { [script.LARGE_PUZZLE]: false } })
  await run(page)
  assert.deepEqual(page.calls.setSetting, [])
  assert.equal(page.settings[script.LARGE_PUZZLE], false)
})

test('a turn-on SudokuPad refuses leaves no marker, so the next run tries again, and the script goes on', async () => {
  const page = sudokupad({ refuseSetting: true })
  const warnings = await run(page)
  assert.equal(script.TURNED_ON_KEY in page.data, false)
  assert.ok(warnings.some((warning) => warning.startsWith('large-puzzle-tools: large puzzle setting skipped')), warnings.join('\n'))
  assert.deepEqual(page.calls.added.length, 1, 'the settings entry is still added')
})

test('the board lock stops a drag move at zoom 1 and lets it through zoomed in', async () => {
  const page = sudokupad()
  await run(page)
  page.feature.handleMousemove()
  assert.equal(page.calls.moves, 0)
  page.feature.zoomLevel = 2
  page.feature.handleMousemove()
  assert.equal(page.calls.moves, 1)
})

test('a SudokuPad without the feature turns the board lock off and the rest goes on', async () => {
  const page = sudokupad()
  delete page.Framework.features.largepuzzle.handleMousemove
  // With no getApp the late feature has nothing to wait for.
  delete page.Framework.getApp
  const warnings = await run(page)
  assert.ok(warnings.some((warning) => warning.startsWith('large-puzzle-tools: board lock skipped')), warnings.join('\n'))
  assert.equal(page.settings[script.LARGE_PUZZLE], true)
  assert.equal(page.calls.added.length, 1)
})

test('only a missing marker turns the setting on', () => {
  assert.equal(script.turnsOnNow(null), true)
  assert.equal(script.turnsOnNow(undefined), true)
  assert.equal(script.turnsOnNow(true), false)
})

test('the dialog says when Test Large Puzzle UI is off', () => {
  assert.match(script.largePuzzleNote(false), /Test Large Puzzle UI is off/)
  assert.doesNotMatch(script.largePuzzleNote(true), /off/)
})

test('the minimap is on by default, in the bottom left corner at 200 px, and its size runs from 120 to 400', () => {
  assert.deepEqual(DEFAULT_OPTIONS, { speedFixes: true, minimap: true, minimapCorner: 'bottom-left', minimapSize: 200 })
  assert.deepEqual([MINIMAP_SIZES[0], MINIMAP_SIZES.at(-1)], [120, 400])
  assert.deepEqual(MINIMAP_CORNERS, ['bottom-left', 'bottom-right', 'top-left', 'top-right'])
})

test('the redraw wait is one named constant, 0 ms', () => {
  assert.equal(REDRAW_WAIT_MS, 0)
})

test('readOptions: nothing saved reads as the defaults, a saved value wins, and a corner or size the dialog does not offer reads as the default', () => {
  assert.deepEqual(readOptions(fakeStore()), DEFAULT_OPTIONS)
  assert.deepEqual(readOptions(fakeStore({ LargePuzzleTools_minimap: false, LargePuzzleTools_minimapCorner: 'top-right', LargePuzzleTools_minimapSize: 400 })), { speedFixes: true, minimap: false, minimapCorner: 'top-right', minimapSize: 400 })
  assert.deepEqual(readOptions(fakeStore({ LargePuzzleTools_minimap: 'yes', LargePuzzleTools_minimapCorner: 'middle', LargePuzzleTools_minimapSize: 205 })), DEFAULT_OPTIONS)
})

test('saveOptions keeps each option under its own key and leaves none for one at its default, so the default can change for everyone who never chose', () => {
  const store = fakeStore({ LargePuzzleTools_minimap: false })
  saveOptions(store, { speedFixes: true, minimap: true, minimapCorner: 'top-left', minimapSize: 200 })
  assert.deepEqual(store.data, { LargePuzzleTools_minimapCorner: 'top-left' })
})

test('Copy settings holds the four options, defaults included, and leaves the turned-on marker out; Paste takes a listed value only', () => {
  const store = fakeStore({ [script.TURNED_ON_KEY]: true, LargePuzzleTools_minimapSize: 300 })
  assert.deepEqual(JSON.parse(copiedSettings(store)), { LargePuzzleTools_speedFixes: true, LargePuzzleTools_minimap: true, LargePuzzleTools_minimapCorner: 'bottom-left', LargePuzzleTools_minimapSize: 300 })
  const pasted = pastedSettings(JSON.stringify({ LargePuzzleTools_minimap: false, LargePuzzleTools_minimapCorner: 'middle', LargePuzzleTools_minimapSize: 150, Other_key: 1 }), script.READERS)
  assert.deepEqual(pasted, { values: { LargePuzzleTools_minimap: false, LargePuzzleTools_minimapSize: 150 }, skipped: 1 })
  assert.deepEqual(pastedOptions({ ...DEFAULT_OPTIONS, minimapCorner: 'top-left' }, { LargePuzzleTools_minimapSize: 150 }), { speedFixes: true, minimap: true, minimapCorner: 'top-left', minimapSize: 150 })
})

test('sizeText reads the size in px', () => {
  assert.equal(sizeText(200), '200 px')
})

test('the minimap watches #board with no wait: it starts at once, and with no #board it is skipped and the rest goes on', async () => {
  const started = await run(sudokupad())
  assert.equal(started.some((warning) => warning.includes('minimap')), false, started.join('\n'))
  const page = sudokupad()
  const warnings = await run(page, { board: false })
  assert.ok(warnings.some((warning) => warning.startsWith('large-puzzle-tools: minimap skipped')), warnings.join('\n'))
  assert.equal(page.calls.added.length, 1)
})

test('a SudokuPad without one of the minimap\'s internals turns off the minimap alone', () => {
  const roots = () => ({ Framework: sudokupad().Framework, PuzzleTools: { puzzleToSvg () {} }, SvgRenderer: { CellSize: 64 } })
  assert.deepEqual(lackingInternals(script.FEATURES, roots()), new Map())
  /** @type {Array<[string, (r: any) => void, string[]]>} */
  const removals = [
    ['Framework.features.largepuzzle.updateTransform', (r) => { delete r.Framework.features.largepuzzle.updateTransform }, ['boardLock', 'minimap']],
    ['Framework.getSetting', (r) => { delete r.Framework.getSetting }, ['firstRun', 'minimap']],
    ['Framework.app.svgRenderer.getElem', (r) => { delete r.Framework.app.svgRenderer.getElem }, ['minimap']],
    ['Framework.app.puzzle.cells', (r) => { delete r.Framework.app.puzzle.cells }, ['minimap']],
    ['PuzzleTools.puzzleToSvg', (r) => { delete r.PuzzleTools.puzzleToSvg }, ['minimap']],
    ['SvgRenderer.CellSize', (r) => { delete r.SvgRenderer.CellSize }, ['minimap']],
    ['Framework.features.conflictchecker.checkConflicts', (r) => { delete r.Framework.features.conflictchecker.checkConflicts }, ['fastReopen']],
    ['Framework.removeData', (r) => { delete r.Framework.removeData }, ['saved']]
  ]
  for (const [internal, remove, features] of removals) {
    const missing = roots()
    remove(missing)
    assert.deepEqual(lackingInternals(script.FEATURES, missing), new Map([[internal, features]]), internal)
  }
  assert.equal(script.FEATURES.minimap.late, true)
  assert.equal(script.FEATURES.fastReopen.late, true)
})

test('skipsCheck is true only while a replay plays with the rendering off, so a replay at a visible speed checks as SudokuPad does', () => {
  assert.equal(skipsCheck({ replayPlaying: true, cellRendering: false }), true)
  assert.equal(skipsCheck({ replayPlaying: true, cellRendering: true }), false, 'a visible replay')
  assert.equal(skipsCheck({ replayPlaying: false, cellRendering: false }), false, 'rendering off with no replay')
  assert.equal(skipsCheck({ replayPlaying: true, cellRendering: undefined }), false, 'a SudokuPad that renamed the flag')
})

test('Speed fixes: the conflict check is skipped while a replay plays with the rendering off, and runs otherwise', async () => {
  const page = sudokupad()
  await run(page)
  const { puzzle } = page.Framework.app
  page.conflictchecker.checkConflicts()
  assert.equal(page.calls.checks, 1, 'no replay: SudokuPad checks')
  puzzle.replayPlaying = true
  page.conflictchecker.checkConflicts()
  assert.equal(page.calls.checks, 2, 'a replay at a visible speed: SudokuPad checks')
  page.Framework.app.cellRendering = false
  for (let i = 0; i < 100; i++) page.conflictchecker.checkConflicts()
  assert.equal(page.calls.checks, 2, 'a replay with the rendering off: no check')
  puzzle.replayPlaying = false
  page.Framework.app.cellRendering = true
  page.conflictchecker.checkConflicts()
  assert.equal(page.calls.checks, 3, 'the final check, as SudokuPad\'s own on progressloaded')
})

test('Speed fixes switched off: SudokuPad checks as it does by itself, and the switch is read at each call', async () => {
  const page = sudokupad({ data: { LargePuzzleTools_speedFixes: false } })
  await run(page)
  page.Framework.app.puzzle.replayPlaying = true
  page.Framework.app.cellRendering = false
  page.conflictchecker.checkConflicts()
  assert.equal(page.calls.checks, 1)
})

test('a SudokuPad without the Conflict Checker turns off fast reopening alone, and the rest goes on', async () => {
  const page = sudokupad()
  delete page.Framework.features.conflictchecker
  delete page.Framework.getApp
  const warnings = await run(page)
  assert.ok(warnings.some((warning) => warning.startsWith('large-puzzle-tools: fast reopening skipped')), warnings.join('\n'))
  assert.equal(page.settings[script.LARGE_PUZZLE], true)
  assert.equal(page.calls.added.length, 1)
})

test('a failure inside the fix leaves the check to SudokuPad and turns fast reopening off', async () => {
  const page = sudokupad()
  await run(page)
  Object.defineProperty(page.Framework.app, 'puzzle', { get () { throw new Error('puzzle gone') } })
  const warnings = []
  const warn = console.warn
  console.warn = (...args) => warnings.push(args.join(' '))
  try {
    page.conflictchecker.checkConflicts()
    page.conflictchecker.checkConflicts()
  } finally {
    console.warn = warn
  }
  assert.equal(page.calls.checks, 2, 'SudokuPad checks both times')
  assert.equal(warnings.filter((warning) => warning.includes('fast reopening skipped')).length, 1)
})

test('a settings dialog listener whose own code throws turns only the settings off, logs it, closes the dialog, and the throw stays in the script', () => {
  assertDialogListenersGuarded(scriptFromSrc(FILE), script.FEATURES, { count: 4, warning: /^large-puzzle-tools: settings skipped because SudokuPad changed: Error: the listener read event\./ })
})

test('the minimap reads UI Tweaks\' own ids, which UI Tweaks still writes', async () => {
  const { HALO_LAYER_ID, UI_TWEAKS_STYLE_IDS } = await import('../src/large-puzzle-tools/names.js')
  const { HALO_LAYER_ID: layer } = await import('../src/ui-tweaks/board-css.js')
  const { STYLE_ID, HALO_STYLE_ID } = await import('../src/ui-tweaks/names.js')
  assert.equal(HALO_LAYER_ID, layer)
  assert.deepEqual(UI_TWEAKS_STYLE_IDS, [STYLE_ID, HALO_STYLE_ID])
})

const GRID = { rows: 9, cols: 9, cell: 64 }
const GEOMETRY = { svgRect: { left: 100, top: 50, right: 1252, bottom: 1202 }, viewBox: { x: 0, y: 0, width: 576, height: 576 }, frame: gridFrame(GRID), size: { width: 200, height: 200 } }

test('screenToMap and mapToScreen are each other\'s inverse, and the grid\'s corners are the map\'s', () => {
  assert.deepEqual(screenToMap(GEOMETRY, 100, 50), [0, 0])
  assert.deepEqual(screenToMap(GEOMETRY, 1252, 1202), [200, 200])
  assert.deepEqual(mapToScreen(GEOMETRY, 100, 50), [100 + 1152 / 2, 50 + 1152 / 4])
  const [mx, my] = screenToMap(GEOMETRY, 400, 700)
  const [sx, sy] = mapToScreen(GEOMETRY, mx, my)
  assert.deepEqual([Math.round(sx), Math.round(sy)], [400, 700])
})

test('the box is the part of the board in the window, cut to the map', () => {
  assert.deepEqual(boxOf(GEOMETRY, { left: 0, top: 0, right: 676, bottom: 626 }), { left: 0, top: 0, width: 100, height: 100 })
  assert.deepEqual(boxOf(GEOMETRY, { left: 388, top: 338, right: 5000, bottom: 5000 }), { left: 50, top: 50, width: 150, height: 150 })
  assert.deepEqual(boxOf(GEOMETRY, { left: 5000, top: 5000, right: 6000, bottom: 6000 }), { left: 200, top: 200, width: 0, height: 0 })
})

test('a box over a frame past the grid counts the frame\'s units', () => {
  const frame = { x: -64, y: 0, width: 640, height: 576 }
  const geometry = { ...GEOMETRY, frame, size: { width: 200, height: 180 } }
  assert.deepEqual(screenToMap(geometry, 100, 50), [20, 0])
})

test('panToCentre gives the pan that puts the pressed spot at the centre of the window', () => {
  const area = { left: 0, top: 40, right: 700, bottom: 500 }
  const pan = panToCentre(GEOMETRY, area, [10, -5], 100, 100)
  assert.deepEqual(pan, [10 + 676 - 350, -5 + 626 - 270])
})

test('mapSize makes the longer side the length asked for, and shrinks to a room too small', () => {
  assert.deepEqual(mapSize({ x: 0, y: 0, width: 576, height: 576 }, 200, { width: 1000, height: 1000 }), { width: 200, height: 200 })
  assert.deepEqual(mapSize({ x: 0, y: 0, width: 640, height: 320 }, 200, { width: 1000, height: 1000 }), { width: 200, height: 100 })
  assert.deepEqual(mapSize({ x: 0, y: 0, width: 576, height: 576 }, 400, { width: 300, height: 150 }), { width: 150, height: 150 })
})

test('cornerStyle puts the top corners below the top bar', () => {
  assert.deepEqual(cornerStyle('bottom-left', 40), { left: '8px', bottom: '8px' })
  assert.deepEqual(cornerStyle('bottom-right', 40), { right: '8px', bottom: '8px' })
  assert.deepEqual(cornerStyle('top-left', 40), { left: '8px', top: '48px' })
  assert.deepEqual(cornerStyle('top-right', 40), { right: '8px', top: '48px' })
})

test('reachPastGrid is null for a board inside the grid and counts whole cells past it, up to three', () => {
  assert.equal(reachPastGrid({ x: 0, y: 0, width: 576, height: 576 }, GRID), null)
  assert.deepEqual(reachPastGrid({ x: -32, y: 0, width: 608, height: 700 }, GRID), [1, 0, 0, 2])
  assert.deepEqual(reachPastGrid({ x: -1000, y: 0, width: 1576, height: 576 }, GRID), [3, 0, 0, 0])
})

test('frameOfPixels turns the pixels of a scan back into board units', () => {
  assert.deepEqual(frameOfPixels([8, 16, 48, 40], { x: -192, y: -192, width: 960, height: 960 }, 0.125), { x: -128, y: -64, width: 320, height: 192 })
})

test('reachPastGrid takes a drawing less than a tenth of a cell past the grid for the grid\'s own edge, and a bigger one for a reach of a cell', () => {
  assert.equal(reachPastGrid({ x: -6, y: 0, width: 582, height: 576 }, GRID), null, 'under a tenth of 64')
  assert.deepEqual(reachPastGrid({ x: -7, y: 0, width: 583, height: 576 }, GRID), [1, 0, 0, 0], 'over it')
})

test('snapToGrid puts a side within a tenth of a cell of the grid on the grid, and leaves one further out', () => {
  assert.deepEqual(snapToGrid({ x: -3, y: -3, width: 582, height: 582 }, GRID), gridFrame(GRID))
  assert.deepEqual(snapToGrid({ x: -64, y: -3, width: 646, height: 582 }, GRID), { x: -64, y: 0, width: 640, height: 576 })
})
