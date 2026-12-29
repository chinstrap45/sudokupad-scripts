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
const { saveTable } = require('../lib/settings-table.js')
const { lackingInternals, createGuard } = require('../lib/sudokupad.js')
const script = require('../src/large-puzzle-tools/large-puzzle-tools.js')
const { wheelPixels, zoomFactor, zoomSteps, TILE_CELLS, needsTiles, tileOf, tileKey, tileRect, kindOf, skipsCheck, isPerAction, createQuickChecks, MINIMAP_CORNERS, MINIMAP_SIZES, cellLinesShow, gridFrame, snapToGrid, cellsOf, filledCells, croppedFrame, reachPastGrid, scanMargins, frameOfPixels, mapSize, cornerStyle, screenToMap, mapToScreen, boxOf, roomOf, coveredBy, panToCentre, DEFAULT_OPTIONS, readOptions, copiedSettings, pastedOptions } = script
const { wrapChecks } = require('../src/large-puzzle-tools/quick-checks.js')

const FILE = 'large-puzzle-tools.user.js'
const tick = () => new Promise((resolve) => setTimeout(resolve, 20))

// A SudokuPad that keeps its data and settings in plain objects and has the Large Puzzle feature's methods; its moves and transforms are counted.
function sudokupad ({ data = {}, settings = {}, refuseSetting = false } = {}) {
  const calls = { setSetting: [], saved: 0, moves: 0, transforms: 0, added: [], checks: 0 }
  const feature = { zoomLevel: 1, panPos: [0, 0], hasPanned: false, handleMousemove () { calls.moves++ }, handleZoomInOut () {}, updateTransform () { calls.transforms++ }, rawUpdateTransform () {} }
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
      settingsInitialized: true,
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
      app: { handleInputdown () {}, handleSpecialInput () {}, cellRendering: true, disableRendering () {}, svgRenderer: { getElem: () => ({ querySelector: () => null }) }, puzzle: { rows: 9, cols: 9, cells: [], replayPlaying: false, execUndo () {}, on () {}, isCompleted () {}, hasSolution () {}, getMinMaxRC () {} } }
    }
  }
}

const checkerStandIn = () => ({ check () {}, checkPencilmarks () {}, checkCellConflicts () {}, getPuzzleInfo () {}, GetCellGroups () {} })

/** @returns {Promise<string[]>} the script's warnings */
async function run (page, { board = true, controls = true, act = () => {} } = {}) {
  const stand = pageStandIn()
  // The script finds #board there when it starts, so a page without one is the odd case; a real observer refuses no node.
  if (board) Object.assign(stand.document, { querySelector: (/** @type {string} */ selector) => selector === '#controls' && !controls ? null : stand.document.body })
  stand.window.MutationObserver = class { observe (target) { if (!target) throw new TypeError('no node to observe') } }
  stand.window.ResizeObserver = class { observe (target) { if (!target) throw new TypeError('no element to observe') } }
  return /** @type {Promise<string[]>} */ (withScript(scriptFromSrc(FILE), { ...stand, Framework: page.Framework, Checker: checkerStandIn(), PuzzleTools: { puzzleToSvg () {}, injectSvgStyles () {}, seenCageCells () {} }, SvgRenderer: { CellSize: 64, prototype: { renderText () {}, renderPart () {} } } }, async ({ warnings }) => {
    await tick()
    act()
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
  assert.deepEqual(DEFAULT_OPTIONS, { speedFixes: true, wheelMoves: false, minimap: true, minimapCorner: 'bottom-left', minimapSize: 200 })
  assert.deepEqual([MINIMAP_SIZES[0], MINIMAP_SIZES.at(-1)], [120, 400])
  assert.deepEqual(MINIMAP_CORNERS, ['bottom-left', 'bottom-right', 'top-left', 'top-right'])
})

test('readOptions: nothing saved reads as the defaults, a saved value wins, and a corner or size the dialog does not offer reads as the default', () => {
  assert.deepEqual(readOptions(fakeStore()), DEFAULT_OPTIONS)
  assert.deepEqual(readOptions(fakeStore({ LargePuzzleTools_minimap: false, LargePuzzleTools_minimapCorner: 'top-right', LargePuzzleTools_minimapSize: 400 })), { speedFixes: true, wheelMoves: false, minimap: false, minimapCorner: 'top-right', minimapSize: 400 })
  assert.equal(readOptions(fakeStore({ LargePuzzleTools_wheelMoves: true })).wheelMoves, true)
  assert.deepEqual(readOptions(fakeStore({ LargePuzzleTools_minimap: 'yes', LargePuzzleTools_minimapCorner: 'middle', LargePuzzleTools_minimapSize: 205 })), DEFAULT_OPTIONS)
})

test('saving keeps each option under its own key and leaves none for one at its default, so the default can change for everyone who never chose', () => {
  const store = fakeStore({ LargePuzzleTools_minimap: false })
  saveTable(store, script.OPTION_ROWS, { speedFixes: true, wheelMoves: false, minimap: true, minimapCorner: 'top-left', minimapSize: 200 })
  assert.deepEqual(store.data, { LargePuzzleTools_minimapCorner: 'top-left' })
})

test('Copy settings holds the five options, defaults included, and leaves the turned-on marker out; Paste takes a listed value only', () => {
  const store = fakeStore({ [script.TURNED_ON_KEY]: true, LargePuzzleTools_minimapSize: 300 })
  assert.deepEqual(JSON.parse(copiedSettings(store)), { LargePuzzleTools_speedFixes: true, LargePuzzleTools_wheelMoves: false, LargePuzzleTools_minimap: true, LargePuzzleTools_minimapCorner: 'bottom-left', LargePuzzleTools_minimapSize: 300 })
  const pasted = pastedSettings(JSON.stringify({ LargePuzzleTools_minimap: false, LargePuzzleTools_minimapCorner: 'middle', LargePuzzleTools_minimapSize: 150, Other_key: 1 }), script.READERS)
  assert.deepEqual(pasted, { values: { LargePuzzleTools_minimap: false, LargePuzzleTools_minimapSize: 150 }, skipped: 1 })
  assert.deepEqual(pastedOptions({ ...DEFAULT_OPTIONS, minimapCorner: 'top-left' }, { LargePuzzleTools_minimapSize: 150 }), { speedFixes: true, wheelMoves: false, minimap: true, minimapCorner: 'top-left', minimapSize: 150 })
})

test('the minimap watches #board with no wait: it starts at once, and with no #board it is skipped and the rest goes on', async () => {
  const started = await run(sudokupad())
  assert.equal(started.some((warning) => warning.includes('minimap')), false, started.join('\n'))
  const page = sudokupad()
  const warnings = await run(page, { board: false })
  assert.ok(warnings.some((warning) => warning.startsWith('large-puzzle-tools: minimap skipped')), warnings.join('\n'))
  assert.equal(page.calls.added.length, 1)
})

test('a page with no controls column keeps its minimap', async () => {
  const warnings = await run(sudokupad(), { controls: false })
  assert.deepEqual(warnings.filter((warning) => warning.includes('minimap')), [])
})

test('a SudokuPad without one of the minimap\'s internals turns off only the features that need it', () => {
  const roots = () => ({ Framework: sudokupad().Framework, PuzzleTools: { puzzleToSvg () {}, injectSvgStyles () {}, seenCageCells () {} }, SvgRenderer: { CellSize: 64, prototype: { renderText () {}, renderPart () {} } }, Checker: checkerStandIn() })
  assert.deepEqual(lackingInternals(script.FEATURES, roots()), new Map())
  /** @type {Array<[string, (r: any) => void, string[]]>} */
  const removals = [
    ['Framework.features.largepuzzle.updateTransform', (r) => { delete r.Framework.features.largepuzzle.updateTransform }, ['boardLock', 'minimap', 'boardWheel']],
    ['Framework.features.largepuzzle.rawUpdateTransform', (r) => { delete r.Framework.features.largepuzzle.rawUpdateTransform }, ['minimap', 'boardWheel']],
    ['Framework.features.largepuzzle.handleZoomInOut', (r) => { delete r.Framework.features.largepuzzle.handleZoomInOut }, ['boardLock', 'boardWheel']],
    ['Framework.getSetting', (r) => { delete r.Framework.getSetting }, ['firstRun', 'quickChecks', 'minimap']],
    ['Framework.app.svgRenderer.getElem', (r) => { delete r.Framework.app.svgRenderer.getElem }, ['markTiles', 'minimap', 'boardWheel']],
    ['Framework.app.puzzle.rows', (r) => { delete r.Framework.app.puzzle.rows }, ['markTiles', 'boardWheel']],
    ['Framework.app.puzzle.cols', (r) => { delete r.Framework.app.puzzle.cols }, ['markTiles', 'boardWheel']],
    ['Framework.app.puzzle.cells', (r) => { delete r.Framework.app.puzzle.cells }, ['minimap']],
    ['PuzzleTools.puzzleToSvg', (r) => { delete r.PuzzleTools.puzzleToSvg }, ['minimap']],
    ['SvgRenderer.CellSize', (r) => { delete r.SvgRenderer.CellSize }, ['markTiles', 'minimap', 'boardWheel']],
    ['SvgRenderer.prototype.renderText', (r) => { delete r.SvgRenderer.prototype.renderText }, ['quickText']],
    ['SvgRenderer.prototype.renderPart', (r) => { delete r.SvgRenderer.prototype.renderPart }, ['quickText']],
    ['Framework.features.largepuzzle.handleMousemove', (r) => { delete r.Framework.features.largepuzzle.handleMousemove }, ['boardLock', 'quickDrag']],
    ['Framework.app.handleInputdown', (r) => { delete r.Framework.app.handleInputdown }, ['quickDrag']],
    ['Framework.app.handleSpecialInput', (r) => { delete r.Framework.app.handleSpecialInput }, ['quickDrag']],
    ['Framework.features.conflictchecker.checkConflicts', (r) => { delete r.Framework.features.conflictchecker.checkConflicts }, ['fastReopen']],
    ['Framework.app.puzzle.execUndo', (r) => { delete r.Framework.app.puzzle.execUndo }, ['fastReopen']],
    ['PuzzleTools.injectSvgStyles', (r) => { delete r.PuzzleTools.injectSvgStyles }, ['markTiles']],
    ['Framework.removeData', (r) => { delete r.Framework.removeData }, ['saved']],
    ['Checker.check', (r) => { delete r.Checker.check }, ['quickChecks']],
    ['Checker.GetCellGroups', (r) => { delete r.Checker.GetCellGroups }, ['quickChecks']],
    ['PuzzleTools.seenCageCells', (r) => { delete r.PuzzleTools.seenCageCells }, ['quickChecks']],
    ['Framework.app.puzzle.isCompleted', (r) => { delete r.Framework.app.puzzle.isCompleted }, ['quickChecks']]
  ]
  for (const [internal, remove, features] of removals) {
    const missing = roots()
    remove(missing)
    assert.deepEqual(lackingInternals(script.FEATURES, missing), new Map([[internal, features]]), internal)
  }
  assert.equal(script.FEATURES.minimap.late, true)
  assert.equal(script.FEATURES.fastReopen.late, true)
  assert.equal(script.FEATURES.quickChecks.late, true)
  assert.equal(script.FEATURES.quickText.late, true)
  assert.equal(script.FEATURES.quickDrag.late, true)
  assert.equal(script.FEATURES.markTiles.late, true)
  assert.equal(script.FEATURES.boardWheel.late, true)
})

// A page whose board pans at the next right-button move, after a press unless `app` leaves the press's members out.
async function pan ({ app = {}, keepsPan = true } = {}) {
  const page = sudokupad()
  const { feature, Framework } = page
  feature.zoomLevel = 2
  feature.handleMousemove = () => { page.calls.moves++; feature.hasPanned = keepsPan ? true : undefined }
  Object.assign(Framework.app, app)
  const warnings = await run(page, { act: () => feature.handleMousemove() })
  assert.equal(page.calls.moves, 1, 'the board pans')
  return { app: Framework.app, skips: warnings.filter((warning) => warning.startsWith('large-puzzle-tools: quick drag skipped')).length }
}
const PRESS = { specialInputPos: { x: 1, y: 1 }, longInputTimoutId: 1, waitingForDoubleInput: true }

test('a pan ends the wait for a double press, and one before SudokuPad\'s first press leaves the quick drag on', async () => {
  const pressed = await pan({ app: PRESS })
  assert.equal(pressed.skips, 0)
  assert.equal(pressed.app.waitingForDoubleInput, false)
  assert.equal((await pan()).skips, 0)
})

test('a SudokuPad without one of the members of a press, or of a pan, turns the quick drag off at the first pan', async () => {
  for (const member of Object.keys(PRESS)) assert.equal((await pan({ app: { ...PRESS, [member]: undefined } })).skips, 1, member)
  assert.equal((await pan({ app: PRESS, keepsPan: false })).skips, 1, 'hasPanned')
})

test('a board that fits in one tile gets no tiles, and a bigger one does', () => {
  assert.equal(TILE_CELLS, 14)
  for (const [rows, cols, tiles] of /** @type {Array<[number, number, boolean]>} */ ([[9, 9, false], [14, 14, false], [15, 9, true], [9, 15, true], [24, 24, true]])) assert.equal(needsTiles({ rows, cols }), tiles, `${rows}x${cols}`)
})

test('a mark belongs to the tile of the cell its text is in: 14 cells of 64 units a tile, the middle of a cell and the corner marks\' baseline inside it', () => {
  const side = TILE_CELLS * 64
  assert.deepEqual(tileOf(32, 32, 64), { row: 0, col: 0 })
  assert.deepEqual(tileOf(32, 35.8, 64), { row: 0, col: 0 })
  assert.deepEqual(tileOf(side - 32, side - 28.2, 64), { row: 0, col: 0 }, 'the last cell of the first tile')
  assert.deepEqual(tileOf(side + 32, 32, 64), { row: 0, col: 1 }, 'the first cell of the next tile across')
  assert.deepEqual(tileOf(32, side + 35.8, 64), { row: 1, col: 0 }, 'and down')
  assert.deepEqual(tileOf(-32, -28, 64), { row: -1, col: -1 }, 'a cell past the top left')
  assert.deepEqual(tileOf(96, 96, 32), { row: 0, col: 0 }, 'a smaller cell')
  assert.equal(tileKey({ row: 2, col: 3 }), '2,3')
  const large = { rows: 48, cols: 48 }
  assert.deepEqual(tileRect({ row: 1, col: 2 }, 64, large), { x: 2 * side, y: side, width: side, height: side })
  assert.deepEqual(tileRect({ row: 1, col: 0 }, 64, { rows: TILE_CELLS + 10, cols: TILE_CELLS - 4 }), { x: 0, y: side, width: 64 * (TILE_CELLS - 4), height: 64 * 10 }, 'the last tiles end with the grid')
})

test('a mark\'s kind is its tag, class, count and value: what the page\'s rules style it by', () => {
  const attrs = (map) => /** @type {any} */ ({ tagName: 'text', getAttribute: (name) => map[name] ?? null })
  assert.equal(kindOf(attrs({ class: 'cell-pencilmark pm-1 conflict', 'data-val': '3' })), 'text|cell-pencilmark pm-1 conflict||3')
  assert.notEqual(kindOf(attrs({ class: 'cell-candidate', 'data-count': '6' })), kindOf(attrs({ class: 'cell-candidate', 'data-count': '7' })))
  assert.equal(kindOf(attrs({ class: 'cell-candidate', 'data-count': '6', x: '10' })), kindOf(attrs({ class: 'cell-candidate', 'data-count': '6', x: '90' })), 'its place is no part of its style')
  // A digit is styled by the count of the mark it sits in (#2108).
  const digit = (count) => /** @type {any} */ ({ tagName: 'tspan', getAttribute: (name) => (name === 'data-val' ? '1' : null), parentElement: attrs({ class: 'cell-candidate', 'data-count': count }) })
  assert.notEqual(kindOf(digit('1')), kindOf(digit('9')))
  assert.equal(kindOf(digit('2')), kindOf(digit('2')))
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
  assertDialogListenersGuarded(scriptFromSrc(FILE), script.FEATURES, { count: 5, warning: /^large-puzzle-tools: settings skipped because SudokuPad changed: Error: the listener read event\./ })
})

const GRID = { rows: 9, cols: 9, cell: 64 }
const GEOMETRY = { svgRect: { left: 100, top: 50, right: 1252, bottom: 1202 }, viewBox: { x: 0, y: 0, width: 576, height: 576 }, frame: gridFrame(GRID), size: { width: 200, height: 200 } }

const ROOM = { left: 0, top: 40, right: 700, bottom: 500 }
const NO_PAST = { left: 0, top: 0, right: 0, bottom: 0 }

test('screenToMap and mapToScreen are each other\'s inverse, and the grid\'s corners are the map\'s', () => {
  assert.deepEqual(screenToMap(GEOMETRY, 100, 50), [0, 0])
  assert.deepEqual(screenToMap(GEOMETRY, 1252, 1202), [200, 200])
  assert.deepEqual(mapToScreen(GEOMETRY, 100, 50), [100 + 1152 / 2, 50 + 1152 / 4])
  const [mx, my] = screenToMap(GEOMETRY, 400, 700)
  const [sx, sy] = mapToScreen(GEOMETRY, mx, my)
  assert.deepEqual([Math.round(sx), Math.round(sy)], [400, 700])
})

test('the box is the part of the board in the area, cut to the map', () => {
  assert.deepEqual(boxOf(GEOMETRY, { left: 0, top: 0, right: 676, bottom: 626 }), { left: 0, top: 0, width: 100, height: 100 })
  assert.deepEqual(boxOf(GEOMETRY, { left: 388, top: 338, right: 5000, bottom: 5000 }), { left: 50, top: 50, width: 150, height: 150 })
  assert.deepEqual(boxOf(GEOMETRY, { left: 5000, top: 5000, right: 6000, bottom: 6000 }), { left: 200, top: 200, width: 0, height: 0 })
})

test('the box has no size at all where the area holds none of the board, or has no room of its own', () => {
  const sizeOf = (area) => { const { width, height } = boxOf(GEOMETRY, area); return { width, height } }
  const none = { width: 0, height: 0 }
  assert.deepEqual(sizeOf({ left: 0, top: 100, right: 90, bottom: 700 }), none, 'the board is right of the area, though not above or below it')
  assert.deepEqual(sizeOf({ left: 200, top: 0, right: 600, bottom: 40 }), none, 'the board is below the area')
  assert.deepEqual(sizeOf({ left: 500, top: 100, right: 300, bottom: 700 }), none, 'a column over the whole window leaves an area that ends before it starts')
})

test('a box over a frame past the grid counts the frame\'s units', () => {
  const frame = { x: -64, y: 0, width: 640, height: 576 }
  const geometry = { ...GEOMETRY, frame, size: { width: 200, height: 180 } }
  assert.deepEqual(screenToMap(geometry, 100, 50), [20, 0])
})

test('panToCentre gives the pan that puts the pressed spot at the centre of the window', () => {
  const area = { left: 0, top: 40, right: 700, bottom: 500 }
  const pan = panToCentre(GEOMETRY, area, [10, -5], 100, 100, NO_PAST, GEOMETRY.frame)
  assert.deepEqual(pan, [10 + 676 - 350, -5 + 626 - 270])
})

const limited = (mx, my, past = NO_PAST) => panToCentre(GEOMETRY, ROOM, [0, 0], mx, my, past, GEOMETRY.frame)

test('panToCentre with a limit stops the board at the room\'s edge at each corner and side of the map', () => {
  // The board is 1152 px wide and tall with its corner at (100, 50), the room 700 by 460; the pan is the board's move on the screen, read the other way round.
  assert.deepEqual(limited(0, 0), [100, 10], 'top left')
  assert.deepEqual(limited(200, 0), [552, 10], 'top right')
  assert.deepEqual(limited(0, 200), [100, 702], 'bottom left')
  assert.deepEqual(limited(200, 200), [552, 702], 'bottom right')
  assert.deepEqual(limited(100, 0), [326, 10], 'the middle of the top')
  assert.deepEqual(limited(0, 100), [100, 356], 'the middle of the left')
  assert.deepEqual(limited(200, 100), [552, 356], 'the middle of the right')
  assert.deepEqual(limited(100, 200), [326, 702], 'the middle of the bottom')
})

test('panToCentre with a limit keeps what is drawn past the grid at the edge: the board is the map\'s frame', () => {
  const frame = { x: -64, y: 0, width: 640, height: 576 }
  const geometry = { ...GEOMETRY, frame, size: { width: 200, height: 180 } }
  // The frame's left edge, the clues', is at -28 on the screen, so a press at it brings it to the room's left (0); the grid's own edge (100) would have stopped 100 short.
  assert.equal(panToCentre(geometry, ROOM, [0, 0], 0, 90, NO_PAST, geometry.frame)[0], -28)
  assert.equal(panToCentre(GEOMETRY, ROOM, [0, 0], 0, 90, NO_PAST, GEOMETRY.frame)[0], 100)
})

test('panToCentre with a limit centres a board smaller than the room on that axis and does not move it for a press', () => {
  const geometry = { ...GEOMETRY, svgRect: { left: 100, top: 50, right: 400, bottom: 1202 } }
  const [pan] = panToCentre(geometry, ROOM, [0, 0], 0, 100, NO_PAST, geometry.frame)
  assert.equal(pan, 100 + 150 - 350)
  assert.equal(panToCentre(geometry, ROOM, [0, 0], 200, 100, NO_PAST, geometry.frame)[0], pan)
})

test('panToCentre lets the board go past the room only for a spot the map would cover', () => {
  const bottomRight = { left: 0, top: 0, right: 120, bottom: 90 }
  const topLeft = { left: 120, top: 90, right: 0, bottom: 0 }
  assert.deepEqual(limited(200, 200, bottomRight), [552 + 120, 702 + 90], 'the corner under the map is brought out from under it')
  assert.deepEqual(limited(200, 100, bottomRight), [552, 356], 'a press at the side away from the corner leaves no strip')
  assert.deepEqual(limited(100, 200, bottomRight), [326, 702], 'nor one at the bottom')
  assert.deepEqual(limited(0, 0, topLeft), [100 - 120, 10 - 90], 'the top left, with the map there')
  assert.deepEqual(limited(0, 100, topLeft), [100, 356], 'the left side, away from the map')
  assert.deepEqual(limited(100, 0, topLeft), [326, 10], 'the top side, away from the map')
  // The spot 20.5 px of the map in is 118.08 px from the room's left, under a map edge at 120 by less than one px of the map.
  assert.deepEqual(limited(20.5, 0, topLeft), [100, 10], 'a spot the map only grazes is not covered')
})

test('panToCentre brings the corner out from under a map that reaches past the middle of the room', () => {
  assert.deepEqual(limited(0, 0, { left: 409, top: 300, right: 0, bottom: 0 }), [100 - 409, 10 - 300])
  assert.deepEqual(limited(200, 200, { left: 0, top: 0, right: 409, bottom: 300 }), [552 + 409, 702 + 300])
  // One px of the map is 5.76 px here: 4 of them in from the corner still shows the corner whole, and 10 puts the spot 4 past the map's edge.
  assert.deepEqual(limited(4, 4, { left: 409, top: 300, right: 0, bottom: 0 }), [100 - 409, 10 - 300])
  assert.deepEqual(limited(10, 10, { left: 409, top: 300, right: 0, bottom: 0 }).map(Math.round), [Math.round(100 - 409 + 6 * 5.76), Math.round(10 - 300 + 6 * 5.76)])
})

test('panToCentre brings the corner of a board smaller than the room out from under the map, and only for a press there', () => {
  // The board is 600 px wide in a room of 700, so it is centred with its left edge at 50, which a map 209 px into the room covers.
  const geometry = { ...GEOMETRY, svgRect: { left: 50, top: 50, right: 650, bottom: 1202 } }
  const past = { left: 209, top: 0, right: 0, bottom: 200 }
  assert.deepEqual(panToCentre(geometry, ROOM, [0, 0], 0, 200, past, geometry.frame), [50 - 209, 702 + 200])
  assert.equal(panToCentre(geometry, ROOM, [0, 0], 200, 200, past, geometry.frame)[0], 0)
  assert.equal(panToCentre(geometry, ROOM, [0, 0], 0, 0, past, geometry.frame)[0], 0)
})

test('panToCentre stops at the edges it is given, past the map\'s frame, where more is drawn than the map shows', () => {
  // 32 units past the frame at the left and the top are 64 px here.
  const edges = { x: -32, y: -32, width: 608, height: 608 }
  assert.deepEqual(panToCentre(GEOMETRY, ROOM, [0, 0], 0, 0, NO_PAST, edges), [100 - 64, 10 - 64])
  assert.deepEqual(panToCentre(GEOMETRY, ROOM, [0, 0], 200, 200, NO_PAST, edges), [552, 702])
})

test('roomOf leaves out the controls column at the right, below or at the left, whichever leaves the board more room', () => {
  assert.deepEqual(roomOf(ROOM, null), ROOM)
  assert.deepEqual(roomOf(ROOM, { left: 422, top: 157, right: 592, bottom: 466 }), { ...ROOM, right: 422 })
  assert.deepEqual(roomOf(ROOM, { left: 20, top: 380, right: 600, bottom: 500 }), { ...ROOM, bottom: 380 })
  // SudokuPad's own places for it: beside the board and left of the window's middle at 1920x940, below the board at 960x1040.
  const wide = { left: 0, top: 40, right: 1920, bottom: 940 }
  assert.deepEqual(roomOf(wide, { left: 938, top: 245, right: 1306, bottom: 914 }), { ...wide, right: 938 })
  const tall = { left: 0, top: 40, right: 960, bottom: 1040 }
  assert.deepEqual(roomOf(tall, { left: 248, top: 710, right: 714, bottom: 1038 }), { ...tall, bottom: 710 })
  assert.deepEqual(roomOf(wide, { left: 32, top: 246, right: 400, bottom: 914 }), { ...wide, left: 400 }, "SudokuPad's Layout with the controls at the left")
  assert.deepEqual(roomOf(ROOM, { left: 0, top: 0, right: 0, bottom: 0 }), ROOM, 'a column that is not shown takes no room')
})

test('coveredBy is how far the map reaches into the room from the side it sits at, and nothing for a map beside the room', () => {
  const room = { left: 0, top: 40, right: 422, bottom: 500 }
  assert.deepEqual(coveredBy(room, { left: 8, top: 48, right: 208, bottom: 248 }), { left: 208, right: 0, top: 208, bottom: 0 })
  assert.deepEqual(coveredBy(room, { left: 492, top: 292, right: 692, bottom: 492 }), NO_PAST, 'over the controls at the right')
  assert.deepEqual(coveredBy({ ...ROOM, bottom: 280 }, { left: 8, top: 292, right: 208, bottom: 492 }), NO_PAST, 'over the controls below')
})

test('mapSize makes the longer side the length asked for, and shrinks to a room too small', () => {
  assert.deepEqual(mapSize({ x: 0, y: 0, width: 576, height: 576 }, 200, { width: 1000, height: 1000 }), { width: 200, height: 200 })
  assert.deepEqual(mapSize({ x: 0, y: 0, width: 640, height: 320 }, 200, { width: 1000, height: 1000 }), { width: 200, height: 100 })
  assert.deepEqual(mapSize({ x: 0, y: 0, width: 576, height: 576 }, 400, { width: 300, height: 150 }), { width: 150, height: 150 })
})

test('cellLinesShow is true from 4 px a cell on the map', () => {
  const frame = { x: 0, y: 0, width: 50 * 64, height: 40 * 64 }
  assert.equal(cellLinesShow(frame, { width: 200, height: 160 }, 64), true)
  assert.equal(cellLinesShow(frame, { width: 199, height: 159 }, 64), false)
})

test('cornerStyle puts the top corners below the top bar', () => {
  assert.deepEqual(cornerStyle('bottom-left', 40), { left: '8px', bottom: '8px' })
  assert.deepEqual(cornerStyle('bottom-right', 40), { right: '8px', bottom: '8px' })
  assert.deepEqual(cornerStyle('top-left', 40), { left: '8px', top: '48px' })
  assert.deepEqual(cornerStyle('top-right', 40), { right: '8px', top: '48px' })
})

test('reachPastGrid is null for a board inside the grid and counts whole cells past it, up to fifty', () => {
  assert.equal(reachPastGrid({ x: 0, y: 0, width: 576, height: 576 }, GRID), null)
  assert.deepEqual(reachPastGrid({ x: -32, y: 0, width: 608, height: 700 }, GRID), [1, 0, 0, 2])
  assert.deepEqual(reachPastGrid({ x: -1000, y: 0, width: 1576, height: 576 }, GRID), [16, 0, 0, 0])
  assert.deepEqual(reachPastGrid({ x: -64000, y: 0, width: 64576, height: 64576 }, GRID), [50, 0, 0, 50], 'something that shows nothing, a thousand cells out')
})

test('scanMargins looks one cell past what is drawn at each side, and never at fewer than three', () => {
  assert.deepEqual(scanMargins([0, 2, 3, 15]), [3, 3, 4, 16])
})

test('frameOfPixels turns the pixels of a scan back into board units', () => {
  assert.deepEqual(frameOfPixels([8, 16, 48, 40], { x: -192, y: -192, width: 960, height: 960 }, 0.125), { x: -128, y: -64, width: 320, height: 192 })
})

test('reachPastGrid takes a drawing less than a tenth of a cell past the grid for the grid\'s own edge, and a bigger one for a reach of a cell', () => {
  assert.equal(reachPastGrid({ x: -6, y: 0, width: 582, height: 576 }, GRID), null, 'under a tenth of 64')
  assert.deepEqual(reachPastGrid({ x: -7, y: 0, width: 583, height: 576 }, GRID), [1, 0, 0, 0], 'over it')
})

test('snapToGrid puts a side within an eighth of a cell of the grid, one pixel of the scan, on the grid, and leaves one further out', () => {
  assert.deepEqual(snapToGrid({ x: -8, y: -8, width: 592, height: 592 }, GRID), gridFrame(GRID), 'the outline\'s stroke fills one pixel')
  assert.deepEqual(snapToGrid({ x: -16, y: 0, width: 608, height: 576 }, GRID), { x: -16, y: 0, width: 608, height: 576 })
  assert.deepEqual(snapToGrid({ x: -3, y: -3, width: 582, height: 582 }, GRID), gridFrame(GRID))
  assert.deepEqual(snapToGrid({ x: -64, y: -3, width: 646, height: 582 }, GRID), { x: -64, y: 0, width: 640, height: 576 })
})

test('cellsOf gives the whole cells a drawing reaches into, and an eighth of a cell over a line is not into the next', () => {
  assert.deepEqual(cellsOf({ x: 70, y: 130, width: 10, height: 200 }, 64), { left: 1, top: 2, right: 2, bottom: 6 })
  assert.deepEqual(cellsOf({ x: 56, y: 120, width: 144, height: 80 }, 64), { left: 1, top: 2, right: 3, bottom: 3 }, 'a box of 2 cells by 1, its stroke filling 8 units on each side')
  assert.deepEqual(cellsOf({ x: 55, y: 119, width: 146, height: 82 }, 64), { left: 0, top: 1, right: 4, bottom: 4 }, 'over an eighth')
  assert.deepEqual(cellsOf({ x: -64, y: 96, width: 192, height: 0 }, 64), { left: -1, top: 1, right: 2, bottom: 2 }, 'a level line through the middle of row 2')
})

test('filledCells is the smallest part of the grid that holds every area, and null for a grid with nothing in it', () => {
  assert.equal(filledCells(GRID, []), null)
  assert.deepEqual(filledCells(GRID, [{ left: 2, top: 1, right: 4, bottom: 3 }, { left: 3, top: 5, right: 7, bottom: 6 }]), { left: 2, top: 1, right: 7, bottom: 6 }, 'the empty rows between the two stay')
  assert.deepEqual(filledCells(GRID, [{ left: 4, top: 4, right: 5, bottom: 5 }, { left: -2, top: 6, right: -1, bottom: 7 }]), { left: 0, top: 4, right: 5, bottom: 7 }, 'a clue left of the grid holds its row and the first column')
  assert.equal(filledCells(GRID, [{ left: -2, top: 6, right: -1, bottom: 7 }]), null, 'a clue outside the grid alone')
})

test('croppedFrame leaves out the rows and columns outside the filled part', () => {
  const grid = gridFrame(GRID)
  assert.deepEqual(croppedFrame(grid, GRID, { left: 0, top: 0, right: 7, bottom: 6 }), { x: 0, y: 0, width: 448, height: 384 })
  assert.deepEqual(croppedFrame(grid, GRID, { left: 2, top: 1, right: 9, bottom: 9 }), { x: 128, y: 64, width: 448, height: 512 })
  assert.deepEqual(croppedFrame(grid, GRID, null), grid, 'nothing on the board keeps the whole grid')
})

test('croppedFrame keeps the empty rows and columns before a drawing past the grid', () => {
  const past = { x: -64, y: 0, width: 640, height: 704 }
  assert.deepEqual(croppedFrame(past, GRID, { left: 3, top: 2, right: 5, bottom: 6 }), { x: -64, y: 128, width: 384, height: 576 })
  assert.deepEqual(croppedFrame({ x: 0, y: -128, width: 640, height: 704 }, GRID, { left: 3, top: 2, right: 5, bottom: 6 }), { x: 192, y: -128, width: 448, height: 512 }, 'one above and one at the right')
})

// A board of 6x6 cells in 2x3 boxes with SudokuPad's per-cell checks, and a `check` that works every cell's seen cells out each time, as SudokuPad's does.
/** @param {{ seed: number, fog?: boolean, solution?: string }} options */
function board ({ seed, fog = false, solution = undefined }) {
  let state = seed
  const random = (n) => { state = (state * 1103515245 + 12345) % 2147483648; return state % n }
  const cells = []
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 6; c++) {
      const props = {}
      if (random(3) === 0) props.normal = String(1 + random(3))
      if (random(3) === 0) props.corner = [String(1 + random(3))]
      if (random(3) === 0) props.centre = [String(1 + random(3)), String(1 + random(3))]
      cells.push({
        row: r,
        col: c,
        hideclue: fog && random(5) === 0,
        getVal () { return props.normal },
        propVisible () { return true },
        propGet (name) { return props[name] ?? (name === 'corner' || name === 'centre' ? [] : undefined) },
        toRC () { return `r${r + 1}c${c + 1}` }
      })
    }
  }
  const same = (a, b) => a.row === b.row || a.col === b.col || (Math.floor(a.row / 2) === Math.floor(b.row / 2) && Math.floor(a.col / 3) === Math.floor(b.col / 3))
  const groups = () => cells.filter((cell) => !cell.hideclue).length && [cells.filter((cell) => !cell.hideclue)]
  const knight = (a, b) => (Math.abs(a.row - b.row) === 1 && Math.abs(a.col - b.col) === 2) || (Math.abs(a.row - b.row) === 2 && Math.abs(a.col - b.col) === 1)
  const seenCageCells = (cell, info, ignoreFog = true) => cells.filter((other) => other !== cell && (same(cell, other) || (info.antiknight && knight(cell, other))))
  const counts = { info: 0, seen: 0 }
  const checker = {
    PuzzleInfo_currentPuzzle: undefined,
    PuzzleInfo_currentPuzzleInfo: undefined,
    getPuzzleInfo () {
      counts.info++
      if (checker.PuzzleInfo_currentPuzzle !== puzzle.currentPuzzle) {
        checker.PuzzleInfo_currentPuzzle = puzzle.currentPuzzle
        checker.PuzzleInfo_currentPuzzleInfo = { antiknight: true }
      }
      checker.PuzzleInfo_currentPuzzleInfo.cages = groups()
      return checker.PuzzleInfo_currentPuzzleInfo
    },
    GetCellGroups: () => groups(),
    checkPencilmarks (errors, cell, seen) {
      for (const prop of ['centre', 'corner']) {
        for (const other of seen) if (cell.propGet(prop).includes(other.getVal())) errors.push({ type: 'pencilmark-conflict', prop, cells: [cell], other: other.toRC() })
      }
    },
    checkCellConflicts (errors, cell, seen) {
      if (cell.getVal() === undefined) return
      for (const other of seen) if (other !== cell && other.getVal() === cell.getVal()) errors.push({ type: 'cell-conflict', cells: [other], by: cell.toRC() })
    },
    check (target, features = []) {
      const errors = []
      const info = checker.getPuzzleInfo()
      if (setting.value === 'simple') delete info.antiknight
      for (let i = 0; i < target.cells.length; i++) {
        const seen = seenCageCells(target.cells[i], info)
        if (features.includes('pencilmarks')) checker.checkPencilmarks(errors, target.cells[i], seen)
        if (features.includes('cellconflicts')) checker.checkCellConflicts(errors, target.cells[i], seen)
        if (features.includes('solution') && target.currentPuzzle.solution) {
          const found = target.cells[i].getVal() || '.'
          const expected = target.currentPuzzle.solution[i]
          if (expected !== '?' && found !== expected) errors.push({ type: 'incorrect', cells: [target.cells[i]] })
        }
      }
      return errors
    }
  }
  const puzzle = { cells, currentPuzzle: { cages: [], solution }, getMinMaxRC: () => [[0, 0], [5, 5]], hasSolution: () => solution !== undefined }
  const app = { puzzle }
  const countedSeen = (cell, info, ignoreFog) => { counts.seen++; return seenCageCells(cell, info, ignoreFog) }
  const setting = { value: 'on' }
  const quick = createQuickChecks({ checker: () => checker, seenCageCells: () => countedSeen, app: () => app, setting: () => setting.value })
  return { cells, checker, puzzle, quick, counts, setting }
}

const PER_ACTION = ['pencilmarks', 'cellconflicts']

test('the per-action check gives the errors of SudokuPad\'s own, in its order, on 40 random boards, with the fog and the setting changing', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const { checker, puzzle, quick, setting } = board({ seed, fog: seed % 2 === 0 })
    for (const features of [PER_ACTION, ['pencilmarks'], ['cellconflicts']]) {
      assert.deepEqual(quick.check(puzzle, features), checker.check(puzzle, features), `seed ${seed} ${features}`)
    }
    puzzle.cells[seed % 36].hideclue = !puzzle.cells[seed % 36].hideclue
    assert.deepEqual(quick.check(puzzle, PER_ACTION), checker.check(puzzle, PER_ACTION), `seed ${seed} after the fog changed`)
    puzzle.cells[seed % 36].propGet = () => []
    setting.value = 'simple'
    assert.deepEqual(quick.check(puzzle, PER_ACTION), checker.check(puzzle, PER_ACTION), `seed ${seed} after the setting changed`)
  }
})

test('the lists are made once for a board and again when the puzzle, its cells, the fog, the setting or SudokuPad\'s puzzle info change', () => {
  const { checker, puzzle, quick, counts, setting } = board({ seed: 7 })
  quick.check(puzzle, PER_ACTION)
  const first = counts.seen
  assert.equal(first, 36)
  for (let i = 0; i < 5; i++) quick.check(puzzle, PER_ACTION)
  assert.equal(counts.seen, first, 'a check after a digit or mark makes none')
  puzzle.cells[3].hideclue = true
  quick.check(puzzle, PER_ACTION)
  assert.equal(counts.seen, first * 2, 'the fog changed')
  setting.value = 'simple'
  quick.check(puzzle, PER_ACTION)
  assert.equal(counts.seen, first * 3, 'the setting changed')
  puzzle.currentPuzzle = { cages: [], solution: undefined }
  quick.check(puzzle, PER_ACTION)
  assert.equal(counts.seen, first * 4, 'another puzzle')
  checker.PuzzleInfo_currentPuzzleInfo = { antiknight: true }
  quick.check(puzzle, PER_ACTION)
  assert.equal(counts.seen, first * 5, 'the puzzle info was made again')
  delete checker.PuzzleInfo_currentPuzzleInfo
  delete checker.PuzzleInfo_currentPuzzle
  quick.check(puzzle, PER_ACTION)
  assert.equal(counts.seen, first * 6, 'the puzzle info was dropped')
  puzzle.cells = puzzle.cells.map((cell) => ({ ...cell }))
  quick.check(puzzle, PER_ACTION)
  assert.equal(counts.seen, first * 7, 'new cells')
})

test('the per-action check and the finished test go over only the cells inside the range SudokuPad\'s check goes over', () => {
  const { checker, puzzle, quick } = board({ seed: 5, solution: '1'.repeat(36) })
  puzzle.getMinMaxRC = () => [[1, 2], [3, 4]]
  const inRange = [1, 2, 3].flatMap((row) => [2, 3, 4].map((col) => `${row},${col}`)).sort()
  for (const name of ['checkPencilmarks', 'checkCellConflicts']) {
    const visited = []
    checker[name] = (_errors, cell) => { visited.push(`${cell.row},${cell.col}`) }
    quick.check(puzzle, PER_ACTION)
    assert.deepEqual(visited.sort(), inRange, name)
  }
  puzzle.cells.forEach((cell) => { cell.getVal = () => '1' })
  puzzle.cells[0].getVal = () => '2'
  assert.equal(quick.completed(puzzle), true, 'a wrong digit outside the range is not looked at')
  puzzle.cells[2 * 6 + 3].getVal = () => '2'
  assert.equal(quick.completed(puzzle), false, 'one inside is')
})

test('a check that asks for anything past the two conflict features, or for a puzzle that is not the app\'s, is left to SudokuPad', () => {
  const { puzzle, quick } = board({ seed: 3 })
  assert.equal(quick.check(puzzle, ['cells', 'cages', 'solution', 'pencilmarks', 'cellconflicts']), undefined)
  assert.equal(quick.check(puzzle, ['solution']), undefined)
  assert.equal(quick.check(puzzle, []), undefined)
  assert.equal(quick.check(puzzle, undefined), undefined)
  assert.equal(quick.check({ ...puzzle }, PER_ACTION), undefined)
  assert.equal(quick.check(undefined, PER_ACTION), undefined)
  assert.equal(isPerAction(PER_ACTION), true)
})

test('the finished test compares the digits with the solution and answers as SudokuPad\'s does: empty, part filled, finished, one wrong, one missing', () => {
  const solution = '123123'.repeat(6)
  const { cells, checker, puzzle, quick } = board({ seed: 5, solution })
  const stock = () => checker.check(puzzle, ['solution']).length === 0
  const fill = (digit) => cells.forEach((cell, i) => { const v = digit(i); cell.getVal = () => v })
  const cases = {
    empty: () => undefined,
    partFilled: (i) => (i % 2 ? solution[i] : undefined),
    finished: (i) => solution[i],
    oneWrong: (i) => (i === 35 ? '9' : solution[i]),
    oneMissing: (i) => (i === 17 ? undefined : solution[i])
  }
  for (const [name, digit] of Object.entries(cases)) {
    fill(digit)
    assert.equal(quick.completed(puzzle), stock(), name)
  }
  fill(cases.finished)
  assert.equal(quick.completed(puzzle), true)
  fill(cases.oneMissing)
  assert.equal(quick.completed(puzzle), false)
  puzzle.currentPuzzle.solution = '1?3'.repeat(12)
  fill((i) => (i % 3 === 1 ? undefined : '1?3'[i % 3]))
  assert.equal(quick.completed(puzzle), stock(), 'a "?" is not compared')
  puzzle.currentPuzzle.solution = ''
  assert.equal(quick.completed(puzzle), stock(), 'an empty solution compares nothing')
  assert.equal(board({ seed: 5 }).quick.completed(board({ seed: 5 }).puzzle), undefined, 'a puzzle with no solution keeps SudokuPad\'s own')
})

test('the quick checks are wrapped, answer in place of SudokuPad\'s while Speed fixes is on, and leave SudokuPad\'s own to run when it is off or when they fail', async () => {
  const { checker, puzzle, quick } = board({ seed: 9, solution: '1'.repeat(36) })
  const calls = { stock: 0 }
  const stockCheck = checker.check
  checker.check = function (...args) { calls.stock++; return stockCheck.apply(this, args) }
  const stockDone = () => { calls.stock++; return 'stock' }
  puzzle.isCompleted = stockDone
  const warnings = []
  const warn = console.warn
  console.warn = (...args) => warnings.push(args.join(' '))
  try {
    const guard = createGuard({ script: 'large-puzzle-tools', name: 'Large Puzzle Tools', version: '0', features: { quickChecks: { label: 'quick checks', needs: {} } } })
    let on = true
    wrapChecks(guard.features.quickChecks, checker, puzzle, quick, () => on)
    checker.check(puzzle, PER_ACTION)
    puzzle.isCompleted()
    assert.equal(calls.stock, 0, 'on: neither runs')
    checker.check(puzzle, ['cells', 'solution'])
    assert.equal(calls.stock, 1, 'a full check is SudokuPad\'s')
    on = false
    assert.equal(puzzle.isCompleted(), 'stock')
    checker.check(puzzle, PER_ACTION)
    assert.equal(calls.stock, 3, 'off: both run')
    on = true
    puzzle.cells = undefined
    assert.equal(puzzle.isCompleted(), 'stock', 'cells gone: not covered')
    puzzle.cells = []
    puzzle.getMinMaxRC = () => { throw new Error('boom') }
    assert.equal(puzzle.isCompleted(), 'stock', 'a failure leaves it to SudokuPad')
  } finally {
    console.warn = warn
  }
  assert.equal(warnings.filter((warning) => warning.includes('quick checks skipped')).length, 1, warnings.join('\n'))
})

test('wheelPixels counts a line as 16 px and a page as the window\'s height', () => {
  assert.equal(wheelPixels(30, 0, 700), 30)
  assert.equal(wheelPixels(3, 1, 700), 48)
  assert.equal(wheelPixels(-1, 2, 700), -700)
})

test('zoomFactor: a turn one way is undone by the same turn the other way, and many small events add up to the one big one', () => {
  assert.ok(Math.abs(zoomFactor(40) * zoomFactor(-40) - 1) < 1e-12)
  const small = Array.from({ length: 20 }, () => zoomFactor(-5)).reduce((a, b) => a * b, 1)
  assert.ok(Math.abs(small - zoomFactor(-100)) < 1e-12)
  assert.ok(zoomFactor(-100) > 1 && zoomFactor(100) < 1, 'a pinch out (deltaY below 0) zooms in')
})

test('zoomSteps is what SudokuPad\'s handleZoomInOut turns back into the factor: 1 + steps * zoomStep', () => {
  for (const [factor, zoomStep] of [[1.3, 0.3], [0.8, 0.21], [1.012, 0.3]]) assert.ok(Math.abs(1 + zoomSteps(factor, zoomStep) * zoomStep - factor) < 1e-12)
})
