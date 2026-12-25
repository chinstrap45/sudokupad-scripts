'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { assertDialogListenersGuarded } = require('./broken-sudokupad.js')
const { fakeStore } = require('./fake-store.js')
const { MINIMAP_SIZES, MINIMAP_ASKED_KEY, firstMinimapChoice, MINIMAP_CORNERS, gridFrame, snapToGrid, reachPastGrid, frameOfPixels, mapSize, cornerStyle, screenToMap, mapToScreen, boxOf, panToCentre, REDRAW_WAIT_MS, OPTIONS, SIZE_RANGES, MARK_HALO_SIZES, HALO_STRENGTHS, DIGIT_SIZES, MARK_SIZES, MARK_WEIGHTS, sizeText, SLOW_OPTIONS, SLOW_NOTE, CELL_WIDTH, CENTER_MARK_WIDTHS, LARGE_CENTER_MARK_WIDTHS, FIREFOX_CENTER_MARK_WIDTHS, FIREFOX_LARGE_CENTER_MARK_WIDTHS, centerMarkScale, DEFAULT_OPTIONS, readOptions, saveOptions, READERS, copiedSettings, buildCss, buildBoardCss, buildHaloCss, sampleBoardSvg, pastedOptions, withInertTab, ignoreKey, isHeldTabToStop, letterKeyHandlers, setLetterModeUnder, opensOnDigits, FEATURES, limitRightDrag, WHEEL_NOTCH, wheelDelta, accumulateWheel, steppedIndex, colorPageCss, paintablePalette, addColorPage, removeColorPage, addedPageCount, withoutAddedPages, samePalette } = require('../src/ui-tweaks/ui-tweaks.js')
const { pastedSettings } = require('../lib/settings-dialog.js')
const { lackingInternals } = require('../lib/sudokupad.js')
const { scriptFromSrc } = require('./script-from-src.js')

test('the defaults: Tab never switches to letters and Right-drag pans only when zoomed in are on, the other five are off', () => {
  assert.deepEqual(DEFAULT_OPTIONS, { tab: true, buttonOnly: false, hideSelect: false, wrapButtons: false, rightDrag: true, wheelMode: false, minimap: false, markHalo: 0, haloStrength: 70, digitSize: 100, centerMarkSize: 100, cornerMarkSize: 100, markWeight: 0, minimapCorner: 'bottom-left', minimapSize: 200 })
  assert.deepEqual(OPTIONS.map((o) => o.id), ['tab', 'buttonOnly', 'hideSelect', 'wrapButtons', 'rightDrag', 'wheelMode', 'minimap'])
})

test('the hints and the README name SudokuPad\'s setting by its own label, "Test Large Puzzle UI", and spell "center"', () => {
  const readme = fs.readFileSync(path.join(__dirname, '..', 'README.md'), 'utf8')
  const section = readme.slice(readme.indexOf('\n### UI Tweaks\n'), readme.indexOf('\n### Adjustable Grid Labels\n'))
  const text = [...OPTIONS.map((o) => o.hint), section].join('\n')
  assert.equal(text.match(/Large Puzzle UI/g).length, text.match(/Test Large Puzzle UI/g).length)
  assert.doesNotMatch(text, /centre/i)
})

test('readOptions: nothing saved reads as the defaults', () => {
  assert.deepEqual(readOptions(fakeStore()), DEFAULT_OPTIONS)
})

test('readOptions: each saved boolean wins over its default, the others keep theirs', () => {
  assert.deepEqual(readOptions(fakeStore({ UiTweaks_tab: false })), { ...DEFAULT_OPTIONS, tab: false })
  assert.deepEqual(readOptions(fakeStore({ UiTweaks_hideSelect: true })), { ...DEFAULT_OPTIONS, hideSelect: true })
  assert.deepEqual(readOptions(fakeStore({ UiTweaks_wrapButtons: true })), { ...DEFAULT_OPTIONS, wrapButtons: true })
  assert.deepEqual(readOptions(fakeStore({ UiTweaks_rightDrag: false })), { ...DEFAULT_OPTIONS, rightDrag: false })
  assert.deepEqual(readOptions(fakeStore({ UiTweaks_wheelMode: true })), { ...DEFAULT_OPTIONS, wheelMode: true })
})

test('readOptions: a saved value that is not a boolean reads as the default', () => {
  const store = fakeStore({ UiTweaks_tab: 'no', UiTweaks_hideSelect: 1, UiTweaks_wrapButtons: null, UiTweaks_wheelMode: 'on' })
  assert.deepEqual(readOptions(store), DEFAULT_OPTIONS)
})

test('saveOptions keeps every option under its own key, and readOptions reads them back', () => {
  const store = fakeStore()
  const chosen = { tab: false, buttonOnly: true, hideSelect: true, wrapButtons: true, rightDrag: false, wheelMode: true, markHalo: 6, haloStrength: 85, digitSize: 110, centerMarkSize: 130, cornerMarkSize: 120, markWeight: 75, minimap: true, minimapCorner: 'top-right', minimapSize: 300 }
  saveOptions(store, chosen)
  assert.deepEqual(store.data, { UiTweaks_tab: false, UiTweaks_buttonOnly: true, UiTweaks_hideSelect: true, UiTweaks_wrapButtons: true, UiTweaks_rightDrag: false, UiTweaks_wheelMode: true, UiTweaks_markHalo: 6, UiTweaks_haloStrength: 85, UiTweaks_digitSize: 110, UiTweaks_centerMarkSize: 130, UiTweaks_cornerMarkSize: 120, UiTweaks_markWeight: 75, UiTweaks_minimap: true, UiTweaks_minimapCorner: 'top-right', UiTweaks_minimapSize: 300 })
  assert.deepEqual(readOptions(store), chosen)
})

test('saveOptions leaves no key for an option at its default, and removes one saved earlier', () => {
  const store = fakeStore({ UiTweaks_tab: false, UiTweaks_hideSelect: true })
  saveOptions(store, { ...DEFAULT_OPTIONS, hideSelect: true })
  assert.deepEqual(store.data, { UiTweaks_hideSelect: true })
})

test('readOptions reads a key saved at its default without removing it', () => {
  const store = fakeStore({ UiTweaks_tab: true })
  assert.deepEqual(readOptions(store), DEFAULT_OPTIONS)
  assert.deepEqual(store.data, { UiTweaks_tab: true })
})

test('copiedSettings: the options in force, defaults included', () => {
  assert.deepEqual(JSON.parse(copiedSettings(fakeStore({ UiTweaks_hideSelect: true, Other_key: 1 }))), { UiTweaks_tab: true, UiTweaks_buttonOnly: false, UiTweaks_hideSelect: true, UiTweaks_wrapButtons: false, UiTweaks_rightDrag: true, UiTweaks_wheelMode: false, UiTweaks_markHalo: 0, UiTweaks_haloStrength: 70, UiTweaks_digitSize: 100, UiTweaks_centerMarkSize: 100, UiTweaks_cornerMarkSize: 100, UiTweaks_markWeight: 0, UiTweaks_minimap: false, UiTweaks_minimapCorner: 'bottom-left', UiTweaks_minimapSize: 200 })
})

test('a paste keeps booleans under this script\'s keys and skips the rest', () => {
  const pasted = pastedSettings(JSON.stringify({ UiTweaks_tab: false, UiTweaks_hideSelect: 'yes', Other_key: 1 }), READERS)
  assert.deepEqual(pasted, { values: { UiTweaks_tab: false }, skipped: 1 })
})

test('buildCss: the defaults add no rule', () => {
  assert.equal(buildCss(DEFAULT_OPTIONS), '')
})

test('buildCss: Hide the Select button hides only that button, in the bottom row', () => {
  assert.equal(buildCss({ ...DEFAULT_OPTIONS, hideSelect: true }), '.controls-aux [data-control="select"] { display: none !important; }')
})

test('buildCss: Wrap buttons caps the bottom row at five buttons', () => {
  assert.equal(buildCss({ ...DEFAULT_OPTIONS, wrapButtons: true }), '.controls-aux { max-width: 21.6rem !important; }')
})

test('buildCss: both rules together; Tab adds none', () => {
  const css = buildCss({ ...DEFAULT_OPTIONS, tab: false, hideSelect: true, wrapButtons: true })
  assert.equal(css.split('\n').length, 2)
  assert.match(css, /display: none/)
  assert.match(css, /max-width: 21\.6rem/)
})

test('pastedOptions changes only the pasted options, whatever else is ticked in the dialog', () => {
  const saved = { ...DEFAULT_OPTIONS, wheelMode: true, rightDrag: false }
  const given = { ...saved }
  assert.deepEqual(pastedOptions(saved, { UiTweaks_tab: false }), { ...saved, tab: false })
  assert.deepEqual(pastedOptions(saved, { UiTweaks_hideSelect: true, UiTweaks_wrapButtons: true }), { ...saved, hideSelect: true, wrapButtons: true })
  assert.deepEqual(pastedOptions(saved, {}), saved)
  assert.deepEqual(saved, given, 'the options given are left as they were')
})

const toggle = () => {}
const typeLetter = () => {}
const inert = () => {}
const catchAll = () => true
// The three entries tool-letter.js declares, in its order.
const letterHandlers = () => [
  { key: '/', handler: toggle },
  { key: 'Tab', handler: toggle },
  { key: catchAll, handler: typeLetter }
]

function pressed (options, key, { letterMode = false, field = false } = {}) {
  const seen = { toggled: false, prevented: false }
  const given = /** @type {import('../src/ui-tweaks/letter-keys.js').KeyEntry[]} */ ([{ key: '/', handler: () => { seen.toggled = true } }])
  given.push({ key: 'Tab', handler: given[0].handler }, { key: catchAll, handler: typeLetter })
  const entry = letterKeyHandlers(given, options).find((e) => e.key === key)
  entry.handler.call({ letterMode }, { preventDefault: () => { seen.prevented = true }, target: field ? { closest: () => ({}) } : null })
  return seen
}

test('letterKeyHandlers with only the button switching: "/" and Tab turn letters off but never on, and leave a field\'s key alone', () => {
  for (const tab of [true, false]) {
    const options = { tab, buttonOnly: true }
    assert.deepEqual(pressed(options, '/'), { toggled: false, prevented: true })
    assert.deepEqual(pressed(options, 'Tab'), { toggled: false, prevented: true })
    assert.deepEqual(pressed(options, '/', { letterMode: true }), { toggled: true, prevented: false })
    assert.deepEqual(pressed(options, '/', { letterMode: true, field: true }), { toggled: false, prevented: false })
    assert.deepEqual(pressed(options, '/', { field: true }), { toggled: false, prevented: false })
  }
  assert.deepEqual(pressed({ tab: false, buttonOnly: true }, 'Tab', { letterMode: true }), { toggled: true, prevented: false })
  assert.deepEqual(pressed({ tab: true, buttonOnly: true }, 'Tab', { letterMode: true }), { toggled: false, prevented: true })
})

test('letterKeyHandlers returns null when there is no Tab binding to the toggle, whatever is chosen', () => {
  for (const tab of [true, false]) {
    for (const buttonOnly of [true, false]) assert.equal(letterKeyHandlers([{ key: '/', handler: toggle }], { tab, buttonOnly }), null)
  }
})

function switched (options, tool, ...args) {
  const passed = []
  setLetterModeUnder(options, tool, (...given) => passed.push(given), ...args)
  return { passed, tool }
}

test('setLetterModeUnder records the mode a temporary switch replaces, and refuses the switch when only the button switches', () => {
  assert.deepEqual(switched({ tab: true }, { letterMode: false, tempSwitch: true }, true, true), { passed: [[true, true]], tool: { letterMode: false, tempSwitch: true, prevMode: false } })
  assert.deepEqual(switched({ buttonOnly: true }, { letterMode: false, tempSwitch: true }, true, true), { passed: [], tool: { letterMode: false, tempSwitch: false } })
})

test('setLetterModeUnder ends a temporary switch on a saved one, keeps it on an unswitch, and changes nothing with both options off', () => {
  assert.deepEqual(switched({ tab: true }, { letterMode: true, tempSwitch: true }, false), { passed: [[false, undefined]], tool: { letterMode: true, tempSwitch: false } })
  assert.deepEqual(switched({ tab: true }, { letterMode: true, tempSwitch: true }), { passed: [[undefined, undefined]], tool: { letterMode: true, tempSwitch: true } })
  assert.deepEqual(switched({ tab: false, buttonOnly: false }, { letterMode: false, tempSwitch: true }, true, true), { passed: [[true, true]], tool: { letterMode: false, tempSwitch: true } })
})

test('opensOnDigits: a saved "undefined" under either option, any saved letters when only the button switches', () => {
  assert.equal(opensOnDigits('undefined', { tab: true }), true)
  assert.equal(opensOnDigits(true, { tab: true }), false)
  assert.equal(opensOnDigits('undefined', { tab: false, buttonOnly: false }), false)
  assert.equal(opensOnDigits(true, { buttonOnly: true }), true)
  assert.equal(opensOnDigits('undefined', { buttonOnly: true }), true)
  assert.equal(opensOnDigits(null, { tab: true, buttonOnly: true }), false)
})

test('withInertTab gives the Tab entry the inert handler and keeps "/" and the entry that types letters', () => {
  assert.deepEqual(withInertTab(letterHandlers(), inert), [
    { key: '/', handler: toggle },
    { key: 'Tab', handler: inert },
    { key: catchAll, handler: typeLetter }
  ])
})

test('withInertTab leaves the list it was given as it was, so it can be put back', () => {
  const given = letterHandlers()
  withInertTab(given, inert)
  assert.deepEqual(given, letterHandlers())
})

test('withInertTab keeps a Tab entry bound to some other handler', () => {
  const other = () => {}
  const given = [{ key: '/', handler: toggle }, { key: 'Tab', handler: toggle }, { key: 'Tab', handler: other }]
  assert.deepEqual(withInertTab(given, inert), [{ key: '/', handler: toggle }, { key: 'Tab', handler: inert }, { key: 'Tab', handler: other }])
})

test('withInertTab changes every Tab entry bound to the toggle', () => {
  const given = [{ key: '/', handler: toggle }, { key: 'Tab', handler: toggle }, { key: 'Tab', handler: toggle }]
  assert.deepEqual(withInertTab(given, inert), [{ key: '/', handler: toggle }, { key: 'Tab', handler: inert }, { key: 'Tab', handler: inert }])
})

test('withInertTab returns null when no Tab entry is bound to the toggle', () => {
  assert.equal(withInertTab([{ key: '/', handler: toggle }, { key: catchAll, handler: typeLetter }], inert), null, 'no Tab entry')
  assert.equal(withInertTab([{ key: 'Tab', handler: toggle }], inert), null, 'no "/" entry to name the toggle')
  assert.equal(withInertTab([{ key: '/', handler: toggle }, { key: 'Tab', handler: typeLetter }], inert), null, 'Tab bound to something else')
})

test('withInertTab returns null for no list, an empty list, or something else', () => {
  for (const given of [undefined, null, [], {}, 'Tab']) assert.equal(withInertTab(given, inert), null, String(given))
})

test('ignoreKey stops the key\'s default and nothing else', () => {
  const calls = []
  const result = ignoreKey(/** @type {Event} */ (/** @type {unknown} */ ({ preventDefault: () => calls.push('preventDefault'), stopPropagation: () => calls.push('stopPropagation') })))
  assert.deepEqual(calls, ['preventDefault'])
  assert.equal(result, undefined, 'a truthy return would tell SudokuPad the key is handled')
})

test('isHeldTabToStop stops only a repeated Tab, while the letter tool is on and no dialog is open', () => {
  const play = { toolOn: true, dialogOpen: false }
  assert.equal(isHeldTabToStop({ key: 'Tab', repeat: true }, play), true, 'held Tab in play')
  assert.equal(isHeldTabToStop({ key: 'Tab', repeat: false }, play), false, 'first Tab is the swapped entry\'s')
  assert.equal(isHeldTabToStop({ key: '/', repeat: true }, play), false, 'another key')
  assert.equal(isHeldTabToStop({ key: 'Tab', repeat: true }, { ...play, dialogOpen: true }), false, 'dialog open')
  assert.equal(isHeldTabToStop({ key: 'Tab', repeat: true }, { ...play, toolOn: false }), false, 'letter tool off')
})

const completeSudokuPad = () => ({
  Framework: { getApp () {}, getSetting () {}, setSetting () {}, app: { tools: { colour: { setPalette () {}, savePalette () {} } }, svgRenderer: { getElem () {} }, puzzle: { cells: [] } }, features: { largepuzzle: { handleMousemove () {}, handleZoomInOut () {}, updateTransform () {} } }, addSetting () {}, showDialog () {}, closeDialog () {}, getData () {}, setData () {}, removeData () {} },
  ToolLetter: { tool: { keyHandlers: [], setLetterMode () {} } },
  PuzzleTools: { puzzleToSvg () {} },
  SvgRenderer: { CellSize: 64 }
})

test('a complete SudokuPad lacks nothing, and without one internal only the features that need it are lacking', () => {
  assert.deepEqual(lackingInternals(FEATURES, completeSudokuPad()), new Map())
  /** @type {Array<[string, (r: ReturnType<typeof completeSudokuPad>) => void, string[]]>} */
  const removals = [
    ...['addSetting', 'showDialog', 'closeDialog', 'removeData'].map(/** @returns {[string, (r: any) => void, string[]]} */ (name) => [`Framework.${name}`, (r) => { delete r.Framework[name] }, ['settings']]),
    ['Framework.setData', (r) => { delete r.Framework.setData }, ['welcomeBar', 'settings']],
    ['Framework.getData', (r) => { delete r.Framework.getData }, ['saved', 'welcomeBar']],
    ['ToolLetter.tool.keyHandlers', (r) => { delete r.ToolLetter.tool.keyHandlers }, ['letterKeys']],
    ['ToolLetter.tool.setLetterMode', (r) => { delete r.ToolLetter.tool.setLetterMode }, ['letterKeys']],
    ...['setPalette', 'savePalette'].map(/** @returns {[string, (r: any) => void, string[]]} */ (name) => [`Framework.app.tools.colour.${name}`, (r) => { delete r.Framework.app.tools.colour[name] }, ['colorPages']]),
    ['Framework.app.tools', (r) => { delete r.Framework.app.tools }, ['letterKeys', 'colorPages', 'wheel']],
    ...['handleMousemove', 'handleZoomInOut'].map(/** @returns {[string, (r: any) => void, string[]]} */ (name) => [`Framework.features.largepuzzle.${name}`, (r) => { delete r.Framework.features.largepuzzle[name] }, ['rightDrag']]),
    ['Framework.features.largepuzzle.updateTransform', (r) => { delete r.Framework.features.largepuzzle.updateTransform }, ['rightDrag', 'minimap']],
    ...['getSetting', 'setSetting'].map(/** @returns {[string, (r: any) => void, string[]]} */ (name) => [`Framework.${name}`, (r) => { delete r.Framework[name] }, ['minimap']]),
    ['Framework.app.svgRenderer.getElem', (r) => { delete r.Framework.app.svgRenderer.getElem }, ['minimap']],
    ['Framework.app.puzzle.cells', (r) => { delete r.Framework.app.puzzle.cells }, ['minimap']],
    ['PuzzleTools.puzzleToSvg', (r) => { delete r.PuzzleTools.puzzleToSvg }, ['minimap']],
    ['SvgRenderer.CellSize', (r) => { delete r.SvgRenderer.CellSize }, ['minimap']]
  ]
  for (const [internal, remove, features] of removals) {
    const roots = completeSudokuPad()
    remove(roots)
    assert.deepEqual(lackingInternals(FEATURES, roots), new Map([[internal, features]]), internal)
  }
  const roots = completeSudokuPad()
  delete roots.Framework.getApp
  assert.deepEqual(lackingInternals(FEATURES, roots), new Map([['Framework.getApp', ['letterKeys']]]))
})

test('the right drag limit and the minimap wait for SudokuPad\'s Large Puzzle feature, which loads as a separate file after getApp resolves', () => {
  assert.equal(FEATURES.rightDrag.late, true)
  assert.equal(FEATURES.minimap.late, true)
})

test('the header names the script and asks for no grant, so the settings entry is its one way in', () => {
  const source = fs.readFileSync(path.join(__dirname, '..', 'src', 'ui-tweaks', 'header.txt'), 'utf8')
  assert.match(source, /^\/\/ @name\s+SudokuPad UI Tweaks$/m)
  assert.match(source, /^\/\/ @grant\s+none$/m)
  assert.doesNotMatch(source, /GM_registerMenuCommand/)
})

test('the hints: the Select button is named as its tooltip names it, and Wrap buttons says Auto Color Cells or Adjustable Grid Labels makes it do nothing', () => {
  const byId = Object.fromEntries(OPTIONS.map((o) => [o.id, o]))
  assert.equal(byId.hideSelect.label, 'Hide the Select button')
  assert.doesNotMatch(byId.hideSelect.label + byId.hideSelect.hint, /Toggle Selection/)
  assert.match(byId.wrapButtons.hint, /no effect with Auto Color Cells or Adjustable Grid Labels installed/)
})

test('the size rows are sliders: halo size 0 to 10 by 1, halo strength 20 to 100 by 5, digit size 100 to 130 by 1, mark sizes 100 to 150 by 5, minimap size 120 to 400 by 10', () => {
  assert.deepEqual(SIZE_RANGES, {
    markHalo: { min: 0, max: 10, step: 1 },
    haloStrength: { min: 20, max: 100, step: 5 },
    digitSize: { min: 100, max: 130, step: 1 },
    centerMarkSize: { min: 100, max: 150, step: 5 },
    cornerMarkSize: { min: 100, max: 150, step: 5 },
    markWeight: { min: 0, max: 150, step: 5 },
    minimapSize: { min: 120, max: 400, step: 10 }
  })
})

test('Digit pad size is gone (#1730): a saved UiTweaks_digitPad is read by nothing, left in storage, and sizes no button', () => {
  const store = fakeStore({ UiTweaks_digitPad: 150 })
  assert.equal('digitPad' in readOptions(store), false)
  assert.equal('digitPad' in DEFAULT_OPTIONS, false)
  saveOptions(store, DEFAULT_OPTIONS)
  assert.equal(store.data.UiTweaks_digitPad, 150, 'a save neither writes nor removes it')
  assert.equal(buildCss({ ...DEFAULT_OPTIONS, digitPad: 150 }), '')
  assert.deepEqual(pastedSettings(JSON.stringify({ UiTweaks_digitPad: 150 }), READERS), { values: {}, skipped: 0 })
  assert.equal(JSON.parse(copiedSettings(store)).UiTweaks_digitPad, undefined)
})

// SudokuPad's Large Puzzle UI feature keeps its bound handlers as own properties.
function fakeLargePuzzle (zoomLevel, zoomsTo = zoomLevel) {
  const calls = []
  const feature = {
    zoomLevel,
    panPos: [30, -20],
    handleMousemove (event) { calls.push(['pan', event]) },
    handleZoomInOut (inOut) { feature.zoomLevel = zoomsTo; calls.push(['zoom', inOut]) },
    updateTransform () { calls.push(['transform', [...feature.panPos]]) }
  }
  return { feature, calls }
}

test('limitRightDrag: with the option on, a mousemove at zoom 1 never reaches the feature, so a right-drag does not pan', () => {
  const { feature, calls } = fakeLargePuzzle(1)
  limitRightDrag(feature, () => true)
  feature.handleMousemove({ buttons: 2 })
  assert.deepEqual(calls, [])
})

test('limitRightDrag: with the option on, a mousemove zoomed in reaches the feature, which pans', () => {
  const { feature, calls } = fakeLargePuzzle(1.4)
  const event = { buttons: 2 }
  limitRightDrag(feature, () => true)
  feature.handleMousemove(event)
  assert.deepEqual(calls, [['pan', event]])
})

test('limitRightDrag: with the option off, a mousemove at zoom 1 still reaches the feature, and the option is read at each move', () => {
  const { feature, calls } = fakeLargePuzzle(1)
  let on = false
  limitRightDrag(feature, () => on)
  feature.handleMousemove({})
  on = true
  feature.handleMousemove({})
  assert.deepEqual(calls.map(([name]) => name), ['pan'])
})

test('limitRightDrag: a zoom that ends at 1 puts the board back to the centre, after the feature has zoomed', () => {
  const { feature, calls } = fakeLargePuzzle(1.4, 1)
  limitRightDrag(feature, () => true)
  feature.handleZoomInOut(-1)
  assert.deepEqual(feature.panPos, [0, 0])
  assert.deepEqual(calls, [['zoom', -1], ['transform', [0, 0]]])
})

test('limitRightDrag: a zoom that stays above 1 leaves the pan, and with the option off a zoom to 1 leaves it too', () => {
  const zoomed = fakeLargePuzzle(1.4)
  limitRightDrag(zoomed.feature, () => true)
  zoomed.feature.handleZoomInOut(1)
  assert.deepEqual(zoomed.feature.panPos, [30, -20])
  assert.deepEqual(zoomed.calls, [['zoom', 1]])
  const off = fakeLargePuzzle(1.4, 1)
  limitRightDrag(off.feature, () => false)
  off.feature.handleZoomInOut(-1)
  assert.deepEqual(off.feature.panPos, [30, -20])
  assert.deepEqual(off.calls, [['zoom', -1]])
})

test('limitRightDrag returns a recentre that puts a board panned at zoom 1 back at the centre, only while the option is on', () => {
  const on = fakeLargePuzzle(1)
  limitRightDrag(on.feature, () => true)()
  assert.deepEqual(on.feature.panPos, [0, 0])
  assert.deepEqual(on.calls, [['transform', [0, 0]]])
  const off = fakeLargePuzzle(1)
  limitRightDrag(off.feature, () => false)()
  assert.deepEqual(off.feature.panPos, [30, -20])
  const zoomed = fakeLargePuzzle(1.4)
  limitRightDrag(zoomed.feature, () => true)()
  assert.deepEqual(zoomed.feature.panPos, [30, -20], 'a board zoomed in is left where it is')
})

test('limitRightDrag\'s recentre leaves a feature that was never turned on alone: it has no pan yet', () => {
  const { feature, calls } = fakeLargePuzzle(1)
  delete feature.panPos
  limitRightDrag(feature, () => true)()
  assert.deepEqual(calls, [])
})

test('the mouse wheel option is off at first, and its hint says Shift+wheel zooms', () => {
  const option = OPTIONS.find((o) => o.id === 'wheelMode')
  assert.equal(option.label, 'Mouse wheel changes mode')
  assert.equal(option.default, false)
  assert.match(option.hint, /Shift\+wheel/)
})

test('wheelDelta reads a notch as 100 in pixels, lines (3 to a notch) and pages, and a Shift+wheel from whichever delta is set, a sideways swipe without Shift as none', () => {
  assert.equal(WHEEL_NOTCH, 100)
  assert.equal(wheelDelta({ deltaY: 100, deltaX: 0, deltaMode: 0 }), 100)
  assert.equal(wheelDelta({ deltaY: -3, deltaX: 0, deltaMode: 1 }), -100)
  assert.equal(wheelDelta({ deltaY: 1, deltaX: 0, deltaMode: 2 }), 100)
  assert.equal(wheelDelta({ deltaY: 3, deltaX: 0, deltaMode: 2 }), 100, 'a page is one notch however many it reports')
  assert.equal(wheelDelta({ deltaY: -2, deltaX: 0, deltaMode: 2 }), -100)
  assert.equal(wheelDelta({ deltaY: 0, deltaX: 100, deltaMode: 0, shiftKey: true }), 100)
  assert.equal(wheelDelta({ deltaY: 0, deltaX: 100, deltaMode: 0, shiftKey: false }), 0, 'a sideways swipe is not a step')
  assert.equal(wheelDelta({ deltaY: 0, deltaX: 0, deltaMode: 0 }), 0)
})

test('accumulateWheel: one notch is one step, a trackpad stream steps once per 100 and keeps the remainder', () => {
  assert.deepEqual(accumulateWheel({ rest: 0, at: 0 }, 100, 0), { steps: 1, state: { rest: 0, at: 0 } })
  assert.deepEqual(accumulateWheel({ rest: 0, at: 0 }, -100, 0).steps, -1)
  let state = { rest: 0, at: 0 }
  const steps = []
  for (let i = 1; i <= 25; i++) {
    const result = accumulateWheel(state, 12, i * 10)
    steps.push(result.steps)
    state = result.state
  }
  assert.equal(steps.reduce((a, b) => a + b, 0), 3, '25 events of 12 is 300')
  assert.deepEqual(accumulateWheel({ rest: 0, at: 0 }, 40, 10).steps, 0)
})

test('accumulateWheel: a turn of direction or a pause drops what was left over', () => {
  assert.equal(accumulateWheel({ rest: 60, at: 0 }, -100, 10).steps, -1, 'a reversal starts from nothing, so a whole notch back steps')
  assert.equal(accumulateWheel({ rest: 60, at: 0 }, 60, 10).steps, 1, 'the same direction adds up')
  assert.equal(accumulateWheel({ rest: 60, at: 0 }, 60, 10000).steps, 0, 'a pause of seconds drops the 60')
  assert.equal(accumulateWheel({ rest: -60, at: 0 }, -60, 10).steps, -1, 'and the same holds going up')
})

test('steppedIndex steps through the buttons and wraps past either end', () => {
  assert.equal(steppedIndex(0, 5, 1), 1)
  assert.equal(steppedIndex(4, 5, 1), 0)
  assert.equal(steppedIndex(0, 5, -1), 4)
  assert.equal(steppedIndex(2, 5, 7), 4)
  assert.equal(steppedIndex(2, 5, -8), 4)
})

test('steppedIndex with the current tool on no button: down goes to the first, up to the last', () => {
  assert.equal(steppedIndex(-1, 5, 1), 0)
  assert.equal(steppedIndex(-1, 5, -1), 4)
})

test('a settings dialog listener whose own code throws turns only the settings off, logs it, closes the dialog, and the throw stays in the script', () => {
  assertDialogListenersGuarded(scriptFromSrc('ui-tweaks.user.js'), FEATURES, { count: 17, warning: /^ui-tweaks: settings skipped because SudokuPad changed: Error: the listener read event\./ })
})

test('Halo size: Off is the default, and each listed size reads back from UiTweaks_markHalo', () => {
  assert.deepEqual(MARK_HALO_SIZES, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
  assert.equal(readOptions(fakeStore()).markHalo, 0)
  for (const size of MARK_HALO_SIZES) assert.equal(readOptions(fakeStore({ UiTweaks_markHalo: size })).markHalo, size, String(size))
})

test('Halo size: a value outside the list reads as Off', () => {
  for (const bad of [11, 12, 14, -1, -2, 2.5, '4', null, NaN, true, {}, 'Off']) assert.equal(readOptions(fakeStore({ UiTweaks_markHalo: bad })).markHalo, 0, String(bad))
})

test('Halo size: saved under UiTweaks_markHalo, Off leaves no key, and a paste takes a listed size only', () => {
  const store = fakeStore()
  saveOptions(store, { ...DEFAULT_OPTIONS, markHalo: 8 })
  assert.deepEqual(store.data, { UiTweaks_markHalo: 8 })
  saveOptions(store, DEFAULT_OPTIONS)
  assert.deepEqual(store.data, {})
  assert.deepEqual(pastedSettings(JSON.stringify({ UiTweaks_markHalo: 8 }), READERS), { values: { UiTweaks_markHalo: 8 }, skipped: 0 })
  assert.deepEqual(pastedSettings(JSON.stringify({ UiTweaks_markHalo: 11 }), READERS), { values: {}, skipped: 1 })
  assert.equal(pastedOptions(DEFAULT_OPTIONS, { UiTweaks_markHalo: 4 }).markHalo, 4)
})

test('the halo\'s rule is a style of its own: buildHaloCss is the halo rule alone and buildBoardCss everything else, together buildCss', () => {
  const all = { ...DEFAULT_OPTIONS, markHalo: 4, hideSelect: true, digitSize: 120 }
  assert.ok(buildHaloCss(all).includes('stroke: none !important'))
  assert.ok(!buildBoardCss(all).includes('stroke: none'))
  assert.ok(buildBoardCss(all).includes('data-control="select"'))
  assert.ok(!buildHaloCss(all).includes('data-control'))
  assert.equal(buildHaloCss({ ...all, markHalo: 0 }), '')
  assert.equal(buildBoardCss({ ...all, markHalo: 0 }), buildCss({ ...all, markHalo: 0 }))
  const lines = (css) => css.split('\n').filter(Boolean).sort()
  assert.deepEqual(lines(`${buildHaloCss(all)}\n${buildBoardCss(all)}`), lines(buildCss(all)))
})

test('buildCss: Halo size Off adds no rule', () => {
  assert.equal(buildCss({ ...DEFAULT_OPTIONS, markHalo: 0 }), '')
})

const CELL_GROUPS = ['cell-givens', 'cell-values', 'cell-candidates', 'cell-pencilmarks']
const MIXED_GROUPS = ['cages', 'overlay', 'underlay']

const HALO_COLOR = 'rgb(from var(--puzzle-outlines) r g b / 1)'

test('buildCss: any Halo size strokes the halo layer\'s copies in the outline color, round, at the size, with SudokuPad\'s stroke off on the text it copies, a setter\'s own stroke kept in #cages, #overlay and #underlay', () => {
  for (const size of MARK_HALO_SIZES.filter(Boolean)) {
    const [stroke, copies, layer, ...rest] = buildCss({ ...DEFAULT_OPTIONS, markHalo: size }).split('\n')
    assert.deepEqual(rest, [])
    assert.match(stroke, / \{ stroke: none !important; \}$/)
    assert.equal(copies, `#ui-tweaks-halo-layer > .ui-tweaks-halo text, #ui-tweaks-halo-layer > .ui-tweaks-halo tspan { fill: ${HALO_COLOR} !important; fill-opacity: 1 !important; stroke: ${HALO_COLOR} !important; stroke-opacity: 1 !important; stroke-width: ${size}px !important; stroke-linejoin: round !important; stroke-linecap: round !important; paint-order: normal !important; }`)
    assert.equal(layer, '#ui-tweaks-halo-layer > .ui-tweaks-halo { opacity: 0.7; }')
    const targets = (rule) => rule.split(' {')[0].split(', ')
    const cell = CELL_GROUPS.map((id) => `#svgrenderer #${id} text`)
    const mixed = MIXED_GROUPS.map((id) => `#svgrenderer #${id} text`)
    assert.deepEqual(targets(stroke).sort(), [...cell, ...mixed.map((text) => `${text}:not([style*="stroke:"])`)].sort(), `stroke targets at ${size}`)
  }
})

test('buildCss: no halo rule uses a filter or reaches a cage line, an overlay shape or a script\'s own text group', () => {
  const css = buildCss({ ...DEFAULT_OPTIONS, markHalo: 4 })
  for (const group of MIXED_GROUPS) assert.doesNotMatch(css, new RegExp(`#${group}(,|\\s*\\{)`), `${group} filtered whole`)
  assert.doesNotMatch(css, /filter|rect|path|line\b|ui-tweaks-(?!halo)|text-anywhere|pen-tool/)
})

test('Halo strength: 70 is the default, each listed strength reads back, and anything else reads as 70', () => {
  assert.deepEqual(HALO_STRENGTHS, [20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100])
  assert.equal(readOptions(fakeStore()).haloStrength, 70)
  for (const strength of HALO_STRENGTHS) assert.equal(readOptions(fakeStore({ UiTweaks_haloStrength: strength })).haloStrength, strength, String(strength))
  for (const bad of [0, 15, 62, 101, '85', null, NaN, true, {}]) assert.equal(readOptions(fakeStore({ UiTweaks_haloStrength: bad })).haloStrength, 70, String(bad))
})

test('Halo strength: saved under UiTweaks_haloStrength, 70 leaves no key, and a paste takes a listed strength only', () => {
  const store = fakeStore()
  saveOptions(store, { ...DEFAULT_OPTIONS, haloStrength: 50 })
  assert.deepEqual(store.data, { UiTweaks_haloStrength: 50 })
  saveOptions(store, DEFAULT_OPTIONS)
  assert.deepEqual(store.data, {})
  assert.deepEqual(pastedSettings(JSON.stringify({ UiTweaks_haloStrength: 100 }), READERS), { values: { UiTweaks_haloStrength: 100 }, skipped: 0 })
  assert.deepEqual(pastedSettings(JSON.stringify({ UiTweaks_haloStrength: 62 }), READERS), { values: {}, skipped: 1 })
  assert.equal(pastedOptions(DEFAULT_OPTIONS, { UiTweaks_haloStrength: 85 }).haloStrength, 85)
})

test('buildCss: Halo strength is the opacity of the halo layer\'s group, never of each copy, and nothing else changes', () => {
  const at = (haloStrength) => buildCss({ ...DEFAULT_OPTIONS, markHalo: 4, haloStrength })
  const opacity = '#ui-tweaks-halo-layer > .ui-tweaks-halo { opacity: '
  for (const strength of HALO_STRENGTHS) assert.ok(at(strength).includes(`${opacity}${strength / 100}; }`), String(strength))
  assert.equal(at(50).replace('opacity: 0.5;', ''), at(100).replace('opacity: 1;', ''))
  assert.ok(buildCss({ ...DEFAULT_OPTIONS, markHalo: 4 }).includes(`${opacity}0.7; }`))
})

const SIZE_ROWS = [
  { name: 'digitSize', key: 'UiTweaks_digitSize', sizes: DIGIT_SIZES, unlisted: 131 },
  { name: 'centerMarkSize', key: 'UiTweaks_centerMarkSize', sizes: MARK_SIZES, unlisted: 152 },
  { name: 'cornerMarkSize', key: 'UiTweaks_cornerMarkSize', sizes: MARK_SIZES, unlisted: 152 }
]

test('Mark sizes: 100 to 150 percent in steps of 5', () => {
  assert.deepEqual(MARK_SIZES, [100, 105, 110, 115, 120, 125, 130, 135, 140, 145, 150])
})

test('Digit and mark sizes: 100 is the default, each listed size reads back, and a value outside the list reads as 100', () => {
  for (const { name, key, sizes, unlisted } of SIZE_ROWS) {
    assert.equal(readOptions(fakeStore())[name], 100, name)
    for (const size of sizes) assert.equal(readOptions(fakeStore({ [key]: size }))[name], size, `${name} ${size}`)
    for (const bad of [0, 99, unlisted, 151, 160, 1.5, '120', null, NaN, true, {}]) assert.equal(readOptions(fakeStore({ [key]: bad }))[name], 100, `${name} ${String(bad)}`)
  }
})

test('Digit and mark sizes: saved under their own keys, 100 leaves none, and a paste takes a listed size only', () => {
  for (const { name, key, sizes, unlisted } of SIZE_ROWS) {
    const store = fakeStore()
    saveOptions(store, { ...DEFAULT_OPTIONS, [name]: sizes[2] })
    assert.deepEqual(store.data, { [key]: sizes[2] })
    saveOptions(store, DEFAULT_OPTIONS)
    assert.deepEqual(store.data, {})
    assert.deepEqual(pastedSettings(JSON.stringify({ [key]: 110 }), READERS), { values: { [key]: 110 }, skipped: 0 })
    assert.deepEqual(pastedSettings(JSON.stringify({ [key]: unlisted }), READERS), { values: {}, skipped: 1 })
    assert.equal(pastedOptions(DEFAULT_OPTIONS, { [key]: 110 })[name], 110)
  }
})

test('buildCss: both mark sizes at 100 add nothing', () => {
  assert.equal(buildCss({ ...DEFAULT_OPTIONS, centerMarkSize: 100, cornerMarkSize: 100 }), '')
})

test('buildCss: a corner mark size scales SudokuPad\'s 1.1rem, and 1.3rem under Large digits, and touches no center mark', () => {
  const css = buildCss({ ...DEFAULT_OPTIONS, cornerMarkSize: 130 })
  assert.match(css, /\.cell-pencilmark \{ font-size: calc\(1\.1rem \* 1\.3\) !important; \}/)
  assert.match(css, /\.setting-largedigits \.cell-pencilmark \{ font-size: calc\(1\.3rem \* 1\.3\) !important; \}/)
  assert.doesNotMatch(css, /cell-candidate/)
})

test('buildCss: a center mark size scales 1.2rem (1.3rem under Large digits) and each data-count percent, capped for every count', () => {
  const css = buildCss({ ...DEFAULT_OPTIONS, centerMarkSize: 130 })
  assert.match(css, /\.cell-candidate \{ font-size: calc\(1\.2rem \* 1\.3\) !important; \}/)
  assert.match(css, /\.setting-largedigits \.cell-candidate \{ font-size: calc\(1\.3rem \* 1\.3\) !important; \}/)
  for (const [count, percent] of [[6, 97], [7, 90], [8, 80], [9, 70], [10, 65]]) {
    assert.match(css, new RegExp(`\\.cell-candidate\\[data-count="${count}"\\] \\{ font-size: calc\\(${percent}% \\* ${centerMarkScale(130, count)}\\) !important; \\}`), String(count))
  }
  assert.match(css, /\.setting-largedigits \.cell-candidate\[data-count="9"\] \{ font-size: calc\(65% \* /)
  const rules = css.split('\n')
  for (const count of [1, 2, 3, 4, 5]) {
    for (const rule of [
      `.cell-candidate[data-count="${count}"] { font-size: calc(1.2rem * ${centerMarkScale(130, count)}) !important; }`,
      `.setting-largedigits .cell-candidate[data-count="${count}"] { font-size: calc(1.3rem * ${centerMarkScale(130, count, true)}) !important; }`
    ]) assert.ok(rules.includes(rule), `missing rule: ${rule}`)
  }
  assert.doesNotMatch(css, /cell-pencilmark/)
})

test('centerMarkScale: a mark that fits at the step takes it in full', () => {
  for (const size of MARK_SIZES) for (const count of [1, 2]) assert.equal(centerMarkScale(size, count), size / 100, `${size} ${count}`)
})

test('centerMarkScale: every count from 1 to 10, in Chrome and Firefox, with and without Large digits, stays within the cell, never above the step, and 100 is never capped', () => {
  for (const [firefox, large, widths] of /** @type {[boolean, boolean, typeof CENTER_MARK_WIDTHS][]} */ ([[false, false, CENTER_MARK_WIDTHS], [false, true, LARGE_CENTER_MARK_WIDTHS], [true, false, FIREFOX_CENTER_MARK_WIDTHS], [true, true, FIREFOX_LARGE_CENTER_MARK_WIDTHS]])) {
    for (let count = 1; count <= 10; count++) {
      for (const size of MARK_SIZES) {
        const scale = centerMarkScale(size, count, large, firefox)
        assert.ok(scale <= size / 100, `${count} digits at ${size}% (large ${large}, Firefox ${firefox}): scale ${scale} is above the step`)
        assert.ok(widths[count] * scale <= CELL_WIDTH, `${count} digits at ${size}% (large ${large}, Firefox ${firefox}): ${widths[count] * scale} px is past the ${CELL_WIDTH} px cell`)
      }
      assert.equal(centerMarkScale(100, count, large, firefox), 1)
      const top = centerMarkScale(150, count, large, firefox)
      assert.ok(top === 1.5 || widths[count] * (top + 0.01) > CELL_WIDTH, `${count} digits (large ${large}, Firefox ${firefox}): ${top} is not the largest scale that fits`)
    }
  }
})

test('centerMarkScale: the largest scale Chromium\'s widths allow each count at 150%, without and with Large digits', () => {
  const caps = (large) => [6, 7, 8, 9, 10].map((count) => centerMarkScale(150, count, large, false))
  assert.deepEqual(caps(false), [1.18, 1.12, 1.11, 1.12, 1.06])
  assert.deepEqual(caps(true), [1.18, 1.12, 1.11, 1.18, 1.06])
})

test('centerMarkScale: the largest scale Firefox\'s measured widths allow each count at 150%, without and with Large digits', () => {
  const caps = (large) => [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((count) => centerMarkScale(150, count, large, true))
  assert.deepEqual(caps(false), [1.5, 1.5, 1.5, 1.48, 1.18, 1.22, 1.12, 1.11, 1.12, 1.09])
  assert.deepEqual(caps(true), [1.5, 1.5, 1.5, 1.36, 1.09, 1.22, 1.12, 1.11, 1.21, 1.09])
})

test('buildCss: a center mark is capped by the widths of the browser it runs in, 6 digits lower in Chrome than in Firefox', () => {
  const six = (css) => css.split('\n').find((rule) => rule.startsWith('.cell-candidate[data-count="6"] '))
  const held = globalThis.CSS
  try {
    assert.match(six(buildCss({ ...DEFAULT_OPTIONS, centerMarkSize: 130 })), /calc\(97% \* 1\.18\)/)
    globalThis.CSS = /** @type {any} */ ({ supports: (/** @type {string} */ property) => property === '-moz-appearance' })
    assert.match(six(buildCss({ ...DEFAULT_OPTIONS, centerMarkSize: 130 })), /calc\(97% \* 1\.22\)/)
  } finally {
    globalThis.CSS = held
  }
})

test('the * list names options of the Board text section, and matches the timing note\'s table', () => {
  const names = { 'Halo size': 'markHalo', 'Digit size': 'digitSize', 'Center mark size': 'centerMarkSize', 'Corner mark size': 'cornerMarkSize' }
  assert.equal(SLOW_NOTE, '* can slow a very large puzzle.')
  for (const option of SLOW_OPTIONS) assert.ok(Object.values(names).includes(option), `${option} is a Board text option`)
  const note = fs.readFileSync(path.join(__dirname, '..', 'docs', 'research', 'ui-tweaks', 'slow-board-text-choices.md'), 'utf8')
  const rows = [...note.matchAll(/^\| (Halo size|Digit size|Center mark size|Corner mark size) (\d+)(?: px at \d+%|%) \| (-?\d+) \|$/gm)]
  // The table keeps the choices timed when they were pulldown steps; each is still a step of its slider, and the steps between them are not timed.
  const ranges = { markHalo: MARK_HALO_SIZES, digitSize: DIGIT_SIZES, centerMarkSize: MARK_SIZES, cornerMarkSize: MARK_SIZES }
  // Five halo sizes at two strengths, four digit sizes and three each of the two mark sizes.
  assert.equal(rows.length, 5 * 2 + 4 + 3 * 2)
  for (const [, label, size] of rows) assert.ok(ranges[names[label]].includes(Number(size)), `${label} ${size} is a step of its slider`)
  const over = new Set(rows.filter(([, , , ms]) => Number(ms) > 100).map(([, label]) => names[label]))
  assert.deepEqual([...SLOW_OPTIONS].sort(), [...over].sort())
})

test('sampleBoardSvg: five cells, each with a cell color (the given\'s included) at the cell-color opacity, one text of each kind', () => {
  const svg = sampleBoardSvg(DEFAULT_OPTIONS)
  assert.equal((svg.match(/<rect [^>]*fill-opacity="var\(--cell-color-opacity/g) || []).length, 5)
  for (const key of ['4', '8', '9', 'r', '3']) assert.match(svg, new RegExp(`var\\(--cell-color-${key},`))
  for (const cls of ['sample-given', 'sample-value', 'sample-label']) assert.equal((svg.match(new RegExp(`class="${cls}"`, 'g')) || []).length, 1, cls)
  assert.deepEqual(svg.match(/<text [^>]*data-count="\d+"/g).map((t) => t.match(/data-count="\d+"/)[0]), ['data-count="9"', 'data-count="4"'])
  assert.deepEqual(svg.match(/class="sample-pencilmark[^"]*"[^>]*data-val="\d"/g).map((t) => [t.match(/class="([^"]*)"/)[1], t.match(/data-val="(\d)"/)[1]]),
    [0, 1, 2].map((i) => [`sample-pencilmark cell-pencilmark pm-${i}`, String(i + 1)]))
})

test('sampleBoardSvg: under Compact marks the 9-digit center mark is the range SudokuPad writes, 1-9, and the 4-digit one stays', () => {
  const marks = (svg) => [...svg.matchAll(/<text class="sample-candidate"[^>]*data-count="(\d+)">([^<]*)</g)].map((m) => [m[1], m[2]])
  assert.deepEqual(marks(sampleBoardSvg(DEFAULT_OPTIONS)), [['9', '123456789'], ['4', '4567']])
  assert.deepEqual(marks(sampleBoardSvg(DEFAULT_OPTIONS, { compactMarks: true })), [['3', '1-9'], ['4', '4567']])
})

test('sampleBoardSvg: the cage is SudokuPad\'s own killer path, inset 0.08 of a cell, from the top left', () => {
  const svg = sampleBoardSvg(DEFAULT_OPTIONS)
  assert.match(svg, /<path class="sample-cage" d="M261\.12 5\.12 H314\.88 V58\.88 H261\.12 Z" [^>]*stroke-width="1\.5" stroke-dasharray="5 3"/)
})

test('sampleBoardSvg: Halo size Off has no halo and keeps the stroke; a size has the stroke rules of buildCss\'s values, scoped to the sample, and no filter', () => {
  const off = sampleBoardSvg(DEFAULT_OPTIONS)
  assert.doesNotMatch(off, /<filter|ui-tweaks-halo/)
  assert.doesNotMatch(off, /stroke: none/)
  const on = sampleBoardSvg({ ...DEFAULT_OPTIONS, markHalo: 6, haloStrength: 85 })
  assert.doesNotMatch(on, /filter/)
  assert.match(on, /#ui-tweaks-sample text \{ stroke: none !important; \}/)
  assert.ok(on.includes(`#ui-tweaks-sample .ui-tweaks-halo text, #ui-tweaks-sample .ui-tweaks-halo tspan { fill: ${HALO_COLOR} !important; fill-opacity: 1 !important; stroke: ${HALO_COLOR} !important; stroke-opacity: 1 !important; stroke-width: 6px !important; stroke-linejoin: round !important; stroke-linecap: round !important; paint-order: normal !important; }`), on)
  assert.ok(on.includes('#ui-tweaks-sample .ui-tweaks-halo { opacity: 0.85; }'), on)
  const [before, layer, texts] = on.match(/^(.*)<g class="ui-tweaks-halo">(.*?)<\/g>(.*)<\/svg>$/s).slice(1)
  assert.equal(layer, texts)
  assert.doesNotMatch(before, /<text/)
  assert.match(before, /sample-cage.*sample-label-box/s)
})

test('sampleBoardSvg: the mark sizes are the rules buildCss gives the board, on the sample\'s own classes and scope', () => {
  const css = (options) => sampleBoardSvg({ ...DEFAULT_OPTIONS, ...options })
  const board = buildCss({ ...DEFAULT_OPTIONS, centerMarkSize: 130, cornerMarkSize: 120 })
  const sample = css({ centerMarkSize: 130, cornerMarkSize: 120 })
  for (const line of board.split('\n')) {
    const scoped = line.replace(/\.cell-candidate/, '#ui-tweaks-sample .sample-candidate').replace(/\.cell-pencilmark/, '#ui-tweaks-sample .sample-pencilmark')
    assert.ok(sample.includes(scoped), scoped)
  }
  // 1.2rem and 1.1rem are SudokuPad's own mark sizes.
  assert.match(css({}), /#ui-tweaks-sample \.sample-candidate \{ font-size: calc\(1\.2rem \* 1\) !important; \}/)
  assert.match(css({}), /#ui-tweaks-sample \.sample-pencilmark \{ font-size: calc\(1\.1rem \* 1\) !important; \}/)
})

test('Digit size scales givens and entered digits, on the board and in the sample', () => {
  assert.deepEqual(DIGIT_SIZES, Array.from({ length: 31 }, (_, i) => 100 + i))
  assert.equal(buildCss({ ...DEFAULT_OPTIONS, digitSize: 100 }), '')
  assert.equal(buildCss({ ...DEFAULT_OPTIONS, digitSize: 120 }), 'body:not([class*="puzzlefont-"]) .cell-given, body:not([class*="puzzlefont-"]) .cell-value { font-size: calc(3rem * 1.2) !important; }')
  assert.match(sampleBoardSvg({ ...DEFAULT_OPTIONS, digitSize: 115 }), /#ui-tweaks-sample \.sample-given, #ui-tweaks-sample \.sample-value \{ font-size: calc\(3rem \* 1\.15\) !important; \}/)
  assert.match(sampleBoardSvg(DEFAULT_OPTIONS), /\{ font-size: calc\(3rem \* 1\) !important; \}/)
})

// SudokuPad's own palette: keys 0-9 and a-t on three pages of ten, slot 0 of each transparent.
const stockPalette = () => {
  const keys = [...'0123456789abcdefghijklmnopqrst']
  return { colors: Object.fromEntries(keys.map((key) => [key, `rgb(${keys.indexOf(key)}, 0, 0)`])), pages: [keys.slice(0, 10), keys.slice(10, 20), keys.slice(20)] }
}

test('colorPageCss: the stock palette needs no rule', () => {
  assert.equal(colorPageCss(stockPalette()), '')
})

test('colorPageCss: a :root rule names every extra key\'s variable, so SudokuPad\'s picture copies it (#1911); it sets no value, so the page\'s colors stay as the inline ones', () => {
  const palette = stockPalette()
  palette.colors.u0 = 'rgb(1, 2, 3)'
  palette.colors.u1 = 'rgb(4, 5, 6)'
  assert.equal(colorPageCss(palette).split('\n')[0], ':root { --cell-color-u0: initial; --cell-color-u1: initial; }')
})

test('colorPageCss: an extra key gets a button rule that outranks SudokuPad\'s blank one, and a cell rule', () => {
  const palette = stockPalette()
  palette.colors.u = 'rgb(1, 2, 3)'
  assert.equal(colorPageCss(palette), [
    ':root { --cell-color-u: initial; }',
    '.tool-colour button.digit[data-value="u"]:after { background: var(--cell-color-u); }',
    '.color-u { fill: var(--cell-color-u); }'
  ].join('\n'))
})

test('colorPageCss: a key that is no CSS name is escaped', () => {
  const palette = stockPalette()
  palette.colors['"'] = 'red'
  assert.equal(colorPageCss(palette), [
    ':root { --cell-color-\\22 : initial; }',
    '.tool-colour button.digit[data-value="\\22 "]:after { background: var(--cell-color-\\22 ); }',
    '.color-\\22  { fill: var(--cell-color-\\22 ); }'
  ].join('\n'))
})

const tens = (letter) => Array.from({ length: 10 }, (_, n) => `${letter}${n}`)

test('addColorPage: each page takes ten unused keys, u0-u9, v0-v9, w0-w9, slot 0 transparent, nine different colors', () => {
  const stock = stockPalette()
  const one = addColorPage(stock)
  const two = addColorPage(one)
  const three = addColorPage(two)
  assert.deepEqual(one.pages[3], tens('u'))
  assert.deepEqual(two.pages[4], tens('v'))
  assert.deepEqual(three.pages[5], tens('w'))
  for (const page of three.pages.slice(3)) {
    assert.equal(three.colors[page[0]], 'transparent')
    assert.equal(new Set(page.slice(1).map((key) => three.colors[key])).size, 9)
  }
  assert.equal(new Set(three.pages.slice(3).map((page) => three.colors[page[1]])).size, 3, 'each added page starts with its own preset')
  assert.equal(addColorPage(three), null)
  assert.deepEqual(stock, stockPalette(), 'the palette handed in is left as it was')
})

test('addColorPage: a key the palette already holds is not taken again', () => {
  const palette = stockPalette()
  palette.colors.u0 = 'red'
  assert.deepEqual(addColorPage(palette).pages[3], [...tens('u').slice(1), 'v0'])
})

test('removeColorPage: drops the last added page and its keys, and never a stock key', () => {
  const two = addColorPage(addColorPage(stockPalette()))
  const one = removeColorPage(two)
  assert.deepEqual(one, addColorPage(stockPalette()))
  assert.deepEqual(removeColorPage(one), stockPalette())
  assert.equal(removeColorPage(stockPalette()), null)
  assert.equal(two.pages.length, 5, 'the palette handed in is left as it was')
})

test('removeColorPage: a key another page shows stays, and a page the solver made is not an added one', () => {
  const palette = stockPalette()
  Object.assign(palette.colors, { u0: 'red', u1: 'blue', z: 'green' })
  palette.pages.push(['0', 'u0'], ['u1'], ['u0', 'u1'], ['z', 'u0'])
  const removed = removeColorPage(palette)
  assert.deepEqual(removed.pages.slice(3), [['0', 'u0'], ['u1'], ['z', 'u0']])
  assert.deepEqual([removed.colors.u0, removed.colors.u1], ['red', 'blue'])
  assert.equal(addedPageCount(removed), 1)
})

test('paintablePalette: a key SudokuPad cannot paint with is renamed to a free added key, its color and place kept', () => {
  const palette = stockPalette()
  Object.assign(palette.colors, { z: 'red', A: 'blue', B_: 'green', u0: 'black' })
  palette.pages.push(['z', 'A', 'B_', 'u0'])
  const renamed = paintablePalette(palette)
  assert.deepEqual(renamed.pages[3], ['z', 'u1', 'u2', 'u0'])
  assert.deepEqual(['z', 'u1', 'u2', 'u0'].map((key) => renamed.colors[key]), ['red', 'blue', 'green', 'black'])
  assert.equal(Object.keys(renamed.colors).length, 34)
  assert.deepEqual(palette.pages[3], ['z', 'A', 'B_', 'u0'], 'the palette handed in is left as it was')
})

test('paintablePalette: nothing to rename, or no palette object, is null', () => {
  for (const given of [stockPalette(), undefined, null, '{}', {}, { colors: {}, pages: 'x' }]) assert.equal(paintablePalette(given), null)
})

test('withoutAddedPages: every added page goes, a page of the solver\'s own stays, and null when there is none', () => {
  const stock = stockPalette()
  assert.equal(withoutAddedPages(stock), null)
  const own = { ...stock, pages: [...stock.pages, ['1', '2']] }
  assert.deepEqual(withoutAddedPages(addColorPage(addColorPage(own))), own)
})

test('samePalette: key order does not count; a color, a key or a page does', () => {
  const one = addColorPage(stockPalette())
  const reordered = { ...one, colors: Object.fromEntries(Object.entries(one.colors).reverse()) }
  assert.equal(samePalette(one, reordered), true)
  assert.equal(samePalette(one, { ...one, colors: { ...one.colors, u1: 'rgb(1, 2, 3)' } }), false)
  assert.equal(samePalette(one, { ...one, colors: { ...one.colors, x: 'rgb(1, 2, 3)' } }), false)
  assert.equal(samePalette(one, { ...one, pages: stockPalette().pages }), false)
})

test('the minimap is off by default, in the bottom left corner at 200 px, and its size runs from 120 to 400', () => {
  assert.deepEqual([DEFAULT_OPTIONS.minimap, DEFAULT_OPTIONS.minimapCorner, DEFAULT_OPTIONS.minimapSize], [false, 'bottom-left', 200])
  assert.deepEqual([MINIMAP_SIZES[0], MINIMAP_SIZES.at(-1)], [120, 400])
  assert.deepEqual(MINIMAP_CORNERS, ['bottom-left', 'bottom-right', 'top-left', 'top-right'])
})

test('the redraw wait is one named constant, 0 ms', () => {
  assert.equal(REDRAW_WAIT_MS, 0)
})

test('readOptions: a corner or size the dialog does not offer reads as the default', () => {
  assert.deepEqual(readOptions(fakeStore({ UiTweaks_minimapCorner: 'middle', UiTweaks_minimapSize: 205 })), DEFAULT_OPTIONS)
  assert.deepEqual(readOptions(fakeStore({ UiTweaks_minimapCorner: 'top-right', UiTweaks_minimapSize: 400, UiTweaks_minimap: true })), { ...DEFAULT_OPTIONS, minimapCorner: 'top-right', minimapSize: 400, minimap: true })
})

test('the first load chooses the minimap once, from Test Large Puzzle UI at that moment, and marks it whatever the answer', () => {
  assert.deepEqual(firstMinimapChoice(null, true), { mark: true, minimap: true })
  assert.deepEqual(firstMinimapChoice(null, false), { mark: true, minimap: false })
  assert.deepEqual(firstMinimapChoice(true, true), { mark: false, minimap: false })
  assert.deepEqual(firstMinimapChoice(true, false), { mark: false, minimap: false })
})

test('the first-load marker is no option row: Copy settings leaves it out and an option at its default saves no key', () => {
  const store = fakeStore({ [MINIMAP_ASKED_KEY]: true })
  assert.equal(Object.hasOwn(JSON.parse(copiedSettings(store)), MINIMAP_ASKED_KEY), false)
  saveOptions(store, DEFAULT_OPTIONS)
  assert.equal(store.getData(MINIMAP_ASKED_KEY), true)
  assert.equal(store.getData('UiTweaks_minimap'), null)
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

test('Mark weight (#1974): the slider lands on 0.75 px exactly, and Off at 0', () => {
  assert.ok(MARK_WEIGHTS.includes(75))
  assert.equal(DEFAULT_OPTIONS.markWeight, 0)
  assert.equal(readOptions(fakeStore({ UiTweaks_markWeight: 75 })).markWeight, 75)
  assert.equal(readOptions(fakeStore({ UiTweaks_markWeight: 77 })).markWeight, 0, 'a value off the steps reads as the default')
})

test('Mark weight: Off adds no CSS; on, the board has a round-joined stroke of the weight on center and corner marks alone', () => {
  assert.equal(buildCss(DEFAULT_OPTIONS), '')
  const css = buildCss({ ...DEFAULT_OPTIONS, markWeight: 75 })
  assert.ok(css.includes('#svgrenderer #cell-candidates text.cell-candidate { stroke: var(--puzzle-candidate, #000) !important; stroke-width: 0.75px !important; stroke-linejoin: round !important;'))
  assert.ok(css.includes('#svgrenderer #cell-pencilmarks text.cell-pencilmark { stroke: var(--puzzle-pencilmark, #000) !important; stroke-width: 0.75px !important;'))
  assert.ok(!css.includes('cell-given') && !css.includes('cell-value'))
})

test('Mark weight: a conflicting mark strokes in the conflict color, with the halo on or off', () => {
  for (const markHalo of [0, 4]) {
    const css = buildBoardCss({ ...DEFAULT_OPTIONS, markWeight: 75, markHalo })
    assert.ok(css.includes('.setting-checkpencilmarks #svgrenderer #cell-candidates .conflict, .setting-checkpencilmarks #svgrenderer #cell-pencilmarks .conflict { stroke: var(--puzzle-pencilmarkerror) !important; }'), String(markHalo))
  }
})

test('Mark weight: with the halo on, the stroke is not the halo\'s stroke: none, and the halo copies of marks widen by the weight', () => {
  const options = { ...DEFAULT_OPTIONS, markWeight: 75, markHalo: 4, haloStrength: 70 }
  assert.ok(buildHaloCss(options).includes('#svgrenderer #cell-candidates text, '))
  assert.ok(buildHaloCss(options).includes('> .cell-candidates text, #ui-tweaks-halo-layer > .ui-tweaks-halo > .cell-candidates tspan, #ui-tweaks-halo-layer > .ui-tweaks-halo > .cell-pencilmarks text, #ui-tweaks-halo-layer > .ui-tweaks-halo > .cell-pencilmarks tspan { stroke-width: 4.75px !important; }'))
  assert.ok(!buildHaloCss({ ...options, markWeight: 0 }).includes('4.75px'))
  assert.ok(!buildHaloCss({ ...options, markWeight: 0 }).includes('> .cell-candidates text'))
  assert.ok(!buildBoardCss(options).includes('stroke: none'), 'the board style holds no halo rule')
})

test('Mark weight: every center mark fits the cell with its stroke at the maximum weight and size, in Chrome and Firefox, with and without Large digits (the stroke is in board units, a cell being 64)', () => {
  const max = MARK_WEIGHTS[MARK_WEIGHTS.length - 1] / 100
  const strokeOnScreen = max * CELL_WIDTH / 64
  for (const firefox of [false, true]) {
    for (const large of [false, true]) {
      const widths = firefox ? (large ? FIREFOX_LARGE_CENTER_MARK_WIDTHS : FIREFOX_CENTER_MARK_WIDTHS) : (large ? LARGE_CENTER_MARK_WIDTHS : CENTER_MARK_WIDTHS)
      for (let count = 1; count <= 10; count++) {
        const scale = centerMarkScale(150, count, large, firefox, max)
        assert.ok(widths[count] * scale + strokeOnScreen <= CELL_WIDTH, `${count} ${large} ${firefox}`)
      }
    }
  }
  assert.ok(buildCss({ ...DEFAULT_OPTIONS, markWeight: 150, centerMarkSize: 150 }).includes(`[data-count="5"] { font-size: calc(1.2rem * ${centerMarkScale(150, 5, false, undefined, 1.5)}) !important; }`))
})

test('sizeText: Mark weight reads Off at 0 and its px otherwise; Halo size likewise; the minimap in px, the rest in percent', () => {
  assert.deepEqual([0, 75, 150].map((v) => sizeText('markWeight', v)), ['Off', '0.75 px', '1.5 px'])
  assert.deepEqual([0, 4].map((v) => sizeText('markHalo', v)), ['Off', '4 px'])
  assert.equal(sizeText('minimapSize', 200), '200 px')
  assert.equal(sizeText('centerMarkSize', 120), '120%')
})

test('Mark weight: a given mark strokes in its own given color, and a conflict still wins over it', () => {
  const css = buildBoardCss({ ...DEFAULT_OPTIONS, markWeight: 75 })
  assert.ok(css.includes('#svgrenderer #cell-candidates .cell-candidate .given { stroke: var(--puzzle-givenCandidate, #000) !important; }'))
  assert.ok(css.includes('#svgrenderer #cell-pencilmarks text.cell-pencilmark.givenCornermark { stroke: var(--puzzle-givenCornermark, #000) !important; }'))
  assert.ok(css.indexOf('.givenCornermark') < css.indexOf('--puzzle-pencilmarkerror'), 'the conflict rule comes last')
})

test('Mark weight: the sample shows the weight on its center and corner marks, and Off adds none', () => {
  assert.ok(!sampleBoardSvg(DEFAULT_OPTIONS).includes('stroke-linejoin: round'))
  const on = sampleBoardSvg({ ...DEFAULT_OPTIONS, markWeight: 75 })
  assert.ok(on.includes('#ui-tweaks-sample .sample-candidate { stroke: var(--puzzle-candidate, #000) !important; stroke-width: 0.75px !important;'))
  assert.ok(on.includes('#ui-tweaks-sample .sample-pencilmark { stroke: var(--puzzle-pencilmark, #000) !important;'))
  assert.ok(!on.includes('.conflict'))
  const both = sampleBoardSvg({ ...DEFAULT_OPTIONS, markWeight: 75, markHalo: 4 })
  assert.ok(both.includes('.sample-candidate, #ui-tweaks-sample .ui-tweaks-halo .sample-pencilmark { stroke-width: 4.75px !important; }'))
})
