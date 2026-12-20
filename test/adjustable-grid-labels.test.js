'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { labelOf, rangeOfCells, r1c1OfRange, sideLabels, savedLabelledRange, labelledRangeIn, loadLabelledRange, saveLabelledRange, forgetLabelledRange, RANGE_PREFIX, RANGE_INDEX_KEY, labelPlacements, fitDecision, bandRects, bandRuns, frameHole, selectionBands, cellsName, cornerBox, cornerName, OPTION_NAMES, penSpot, cellMiddle, cellsTouching, sidesOn, migrateSides, upgradedSides, pairedReach, GROUP_ID, R1C1_ROW_ATTR, R1C1_COL_ATTR, FEATURES, DEFAULT_SETTINGS, SIZE_RANGE, readSettings, saveSettings, buildCss, highlightFill, fixedNumbers, renderMenu, iconHtml, copiedSettings, READERS, r1c1For, savedPick, cellAtPoint, loadPick, savePick, forgetPick, PICK_PREFIX, PICK_INDEX_KEY, ROW_BUTTON_RULES, numberingOf, shownHighlight, upgradeSaved, EARLIER_LOOK, LOOK_KEY, drawnBoxes } = require('../src/adjustable-grid-labels/adjustable-grid-labels.js')
const { fakeStore, quietly } = require('./fake-store.js')
const { pastedSettings } = require('../lib/settings-dialog.js')
const { lackingInternals } = require('../lib/sudokupad.js')

// The settings with the look an install from before the quiet one keeps.
const EARLIER = { ...DEFAULT_SETTINGS, ...EARLIER_LOOK }

test('labelOf: the r1c1 row or column is 1 and the one after it 2', () => {
  assert.equal(labelOf(3, 3), 1)
  assert.equal(labelOf(4, 3), 2)
  assert.equal(labelOf(11, 3), 9)
})

test('labelOf: the rows or columns before label 1 read 0, -1 and so on', () => {
  assert.equal(labelOf(2, 3), 0)
  assert.equal(labelOf(1, 3), -1)
  assert.equal(labelOf(0, 3), -2)
})

test('r1c1OfRange: r1c1 is the first row and column of SudokuPad\'s range', () => {
  assert.deepEqual(r1c1OfRange([[0, 0], [8, 8]]), { row: 0, col: 0 })
  assert.deepEqual(r1c1OfRange([[1, 1], [9, 9]]), { row: 1, col: 1 })
  assert.deepEqual(r1c1OfRange([[0, 1], [9, 9]]), { row: 0, col: 1 })
})

test('r1c1OfRange: a range that is not two pairs of whole numbers throws, so the drawing turns off rather than guessing', () => {
  for (const bad of [undefined, null, [], [[0]], [[0, 'a'], [8, 8]], [[0.5, 0], [8, 8]], 'range']) {
    assert.throws(() => r1c1OfRange(bad), /range/, JSON.stringify(bad))
  }
})

test('sideLabels: a plain 9x9 is numbered 1 to 9 on both axes', () => {
  const nine = ['1', '2', '3', '4', '5', '6', '7', '8', '9']
  assert.deepEqual(sideLabels({ rows: 9, cols: 9 }, { row: 0, col: 0 }), { rows: nine, cols: nine })
})

test('sideLabels: every row and column of an outer ring is labelled, 0 before label 1 and on past the sudoku', () => {
  const ring = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10']
  assert.deepEqual(sideLabels({ rows: 11, cols: 11 }, { row: 1, col: 1 }), { rows: ring, cols: ring })
  assert.deepEqual(sideLabels({ rows: 11, cols: 11 }, { row: 0, col: 1 }).rows, ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11'])
  assert.deepEqual(sideLabels({ rows: 2, cols: 3 }, { row: 1, col: 2 }), { rows: ['0', '1'], cols: ['-1', '0', '1'] })
})

// A digit whose ink sits left of its advance, as a tabular "1" does, in board units from the origin: the gaps must still come out equal.
const LOPSIDED_INK = { left: -1, right: 5, ascent: 10, descent: 0.5 }
const ALL_SIDES = { top: true, bottom: true, left: true, right: true }
const BAND = 48
// The labels of a grid with 64-unit cells, placed on the bands `bandRects` gives it.
const placed64 = (grid, r1c1, sides, ink = () => LOPSIDED_INK, reach, labelling) => labelPlacements(sideLabels(grid, r1c1, labelling), 64, bandRects(grid, 64, sides, BAND, reach), ink)
const placedFor = (sides, ink) => placed64({ rows: 3, cols: 2 }, { row: 1, col: 0 }, sides, ink)

test('labelPlacements: four sides, the bottom matching the top and the right matching the left', () => {
  const placed = placedFor(ALL_SIDES)
  const side = (name) => placed.filter((p) => p.side === name)
  assert.deepEqual(side('left').map((p) => p.text), ['0', '1', '2'])
  assert.deepEqual(side('right').map((p) => p.text), ['0', '1', '2'])
  assert.deepEqual(side('top').map((p) => p.text), ['1', '2'])
  assert.deepEqual(side('bottom').map((p) => p.text), ['1', '2'])
  assert.equal(placed.length, 10)
})

test('labelPlacements: a side switched off has no labels, and the others keep theirs', () => {
  const placed = placedFor({ top: true, bottom: false, left: false, right: true })
  assert.deepEqual([...new Set(placed.map((p) => p.side))], ['top', 'right'])
  assert.equal(placed.length, 5)
  assert.deepEqual(placedFor({ top: false, bottom: false, left: false, right: false }), [])
})

test('labelPlacements: each label\'s ink is centred on its side\'s band and on its row or column', () => {
  const size = 64
  const width = 2 * size
  const height = 3 * size
  const placed = placedFor(ALL_SIDES)
  const at = (side, text) => placed.find((p) => p.side === side && p.text === text)
  const ink = ({ x, y }) => ({ left: x - LOPSIDED_INK.left, right: x + LOPSIDED_INK.right, top: y - LOPSIDED_INK.ascent, bottom: y + LOPSIDED_INK.descent })
  const middle = (box) => ({ x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 })
  const near = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-9, `${what}: ${a} is not ${b}`)
  near(middle(ink(at('top', '1'))).y, -BAND / 2, 'top band')
  near(middle(ink(at('bottom', '1'))).y, height + BAND / 2, 'bottom band')
  near(middle(ink(at('left', '1'))).x, -BAND / 2, 'left band')
  near(middle(ink(at('right', '1'))).x, width + BAND / 2, 'right band')
  near(middle(ink(at('top', '1'))).x, 0.5 * size, 'top 1 across')
  near(middle(ink(at('bottom', '2'))).x, 1.5 * size, 'bottom 2 across')
  near(middle(ink(at('left', '1'))).y, 1.5 * size, 'left 1 down')
  near(middle(ink(at('right', '2'))).y, 2.5 * size, 'right 2 down')
})

test('labelPlacements: a wider label stays centred on the band, so its ink is in the band', () => {
  const wide = (text) => (text.length > 1 ? { left: 0, right: 16, ascent: 10, descent: 0 } : { left: 0, right: 8, ascent: 10, descent: 0 })
  const placed = placed64({ rows: 11, cols: 11 }, { row: 1, col: 1 }, ALL_SIDES, wide)
  const at = (side, text) => placed.find((p) => p.side === side && p.text === text)
  assert.equal(at('left', '10').x + 8, -BAND / 2, 'the two-digit label\'s ink is centred')
  assert.equal(at('left', '1').x + 4, -BAND / 2, 'the one-digit label\'s ink is centred')
  assert.ok(at('left', '10').x > -BAND && at('left', '10').x + 16 < 0, 'its ink is inside the band')
  assert.ok(at('right', '10').x > 11 * 64 && at('right', '10').x + 16 < 11 * 64 + BAND, 'on the right too')
})

test('labelPlacements: each side\'s labels sit across the middle of the band it is given, and a side with no band has none', () => {
  const labels = { rows: ['7'], cols: ['8', ''] }
  const bands = [{ side: 'top', x: 0, y: -100, width: 20, height: 40 }, { side: 'right', x: 300, y: 0, width: 60, height: 10 }]
  assert.deepEqual(labelPlacements(labels, 10, bands, () => ({ left: 0, right: 4, ascent: 6, descent: 0 })), [
    { side: 'top', text: '8', x: 3, y: -77 },
    { side: 'right', text: '7', x: 328, y: 8 }
  ])
})

// A viewBox of 100 by 100 at the origin, and a drawing well inside it.
const VIEW = { x: 0, y: 0, width: 100, height: 100 }
const INSIDE = { x: 10, y: 10, width: 80, height: 80 }

test('fitDecision: the first draw is a change, and fits the board only when it reaches past the view', () => {
  assert.deepEqual(fitDecision(undefined, INSIDE, VIEW), { changed: true, refit: false })
  assert.deepEqual(fitDecision(undefined, VIEW, VIEW), { changed: true, refit: false }, 'up to the view\'s edge is inside it')
  assert.deepEqual(fitDecision(undefined, { ...INSIDE, x: -5 }, VIEW), { changed: true, refit: true })
})

test('fitDecision: labels reaching past any one side of the view fit the board', () => {
  const past = { left: { ...INSIDE, x: -2, width: 92 }, top: { ...INSIDE, y: -2, height: 92 }, right: { ...INSIDE, width: 92 }, bottom: { ...INSIDE, height: 92 } }
  for (const [side, extent] of Object.entries(past)) assert.deepEqual(fitDecision(INSIDE, extent, VIEW), { changed: true, refit: true }, side)
})

test('fitDecision: labels drawn back from any one side of their last extent fit the board', () => {
  const back = { left: { ...INSIDE, x: 12, width: 78 }, top: { ...INSIDE, y: 12, height: 78 }, right: { ...INSIDE, width: 78 }, bottom: { ...INSIDE, height: 78 } }
  for (const [side, extent] of Object.entries(back)) assert.deepEqual(fitDecision(INSIDE, extent, VIEW), { changed: true, refit: true }, side)
})

test('fitDecision: labels that grow inside the view are a change with no fit', () => {
  assert.deepEqual(fitDecision(INSIDE, { x: 5, y: 5, width: 90, height: 90 }, VIEW), { changed: true, refit: false })
})

test('fitDecision: a change under one unit on every figure is no change, even past the view; one unit is a change', () => {
  const reaching = { ...INSIDE, x: -5 }
  assert.deepEqual(fitDecision(reaching, { x: -4.01, y: 10.99, width: 79.01, height: 80.99 }, VIEW), { changed: false, refit: false })
  for (const key of ['x', 'y', 'width', 'height']) assert.equal(fitDecision(INSIDE, { ...INSIDE, [key]: INSIDE[key] + 1 }, VIEW).changed, true, key)
})

test('fitDecision: labels with no width never fit the board', () => {
  assert.deepEqual(fitDecision(INSIDE, { x: -5, y: -5, width: 0, height: 0 }, VIEW), { changed: true, refit: false })
})

test('bandRects: a band for each side that is on, the grid\'s edge to `band` outside it, and a corner beside a side that is on is filled by both', () => {
  const grid = { rows: 3, cols: 2 }
  assert.deepEqual(bandRects(grid, 64, { top: true, bottom: false, left: false, right: true }, 48), [
    { side: 'top', x: 0, y: -48, width: 176, height: 48 },
    { side: 'right', x: 128, y: -48, width: 48, height: 240 }
  ])
  const all = Object.fromEntries(bandRects(grid, 64, ALL_SIDES, 48).map((rect) => [rect.side, rect]))
  assert.deepEqual(all.top, { side: 'top', x: -48, y: -48, width: 224, height: 48 })
  assert.deepEqual(all.bottom, { side: 'bottom', x: -48, y: 192, width: 224, height: 48 })
  assert.deepEqual(all.left, { side: 'left', x: -48, y: -48, width: 48, height: 288 })
  assert.deepEqual(all.right, { side: 'right', x: 128, y: -48, width: 48, height: 288 })
  assert.deepEqual(bandRects(grid, 64, { top: false, bottom: false, left: false, right: false }, 48), [])
})

test('bandRects: a band starts past the outer border\'s outer half, so it never paints over the border', () => {
  const rects = Object.fromEntries(bandRects({ rows: 3, cols: 2 }, 64, ALL_SIDES, 48, { top: 0, bottom: 0, left: 0, right: 0 }, 1.5).map((rect) => [rect.side, rect]))
  assert.deepEqual(rects.top, { side: 'top', x: -49.5, y: -49.5, width: 227, height: 48 })
  assert.deepEqual(rects.bottom, { side: 'bottom', x: -49.5, y: 193.5, width: 227, height: 48 })
  assert.deepEqual(rects.left, { side: 'left', x: -49.5, y: -49.5, width: 48, height: 291 })
  assert.deepEqual(rects.right, { side: 'right', x: 129.5, y: -49.5, width: 48, height: 291 })
})

test('bandRects: a reach past the border keeps the band at the reach, and a reach inside it at the border', () => {
  const rects = Object.fromEntries(bandRects({ rows: 3, cols: 2 }, 64, { top: true }, 48, { top: 10, left: 0 }, 1.5).map((rect) => [rect.side, rect]))
  assert.equal(rects.top.y, -58)
  assert.equal(bandRects({ rows: 3, cols: 2 }, 64, { top: true }, 48, { top: 1 }, 1.5)[0].y, -49.5)
})

test('bandRects: a side that is off leaves the two corners beside it unfilled', () => {
  const rects = Object.fromEntries(bandRects({ rows: 3, cols: 2 }, 64, { top: true, bottom: false, left: true, right: true }, 48).map((rect) => [rect.side, rect]))
  assert.deepEqual(rects.top, { side: 'top', x: -48, y: -48, width: 224, height: 48 })
  assert.deepEqual(rects.left, { side: 'left', x: -48, y: -48, width: 48, height: 240 })
  assert.deepEqual(rects.right, { side: 'right', x: 128, y: -48, width: 48, height: 240 })
})

test('bandRects: with 2 sides the bands join at the top-left corner only', () => {
  const rects = Object.fromEntries(bandRects({ rows: 3, cols: 2 }, 64, sidesOn(2), 48).map((rect) => [rect.side, rect]))
  assert.deepEqual(Object.keys(rects), ['top', 'left'])
  assert.deepEqual(rects.top, { side: 'top', x: -48, y: -48, width: 176, height: 48 })
  assert.deepEqual(rects.left, { side: 'left', x: -48, y: -48, width: 48, height: 240 })
})

test('bandRects: with art past the grid, the corner is filled out to the neighbour\'s band, so the strip beside the art is not white', () => {
  const rects = Object.fromEntries(bandRects({ rows: 3, cols: 2 }, 64, ALL_SIDES, 48, { top: 32, bottom: 0, left: 10, right: 0 }).map((rect) => [rect.side, rect]))
  assert.deepEqual(rects.top, { side: 'top', x: -58, y: -80, width: 234, height: 48 })
  assert.deepEqual(rects.left, { side: 'left', x: -58, y: -80, width: 48, height: 320 })
})

test('bandRuns: with 2 sides, a line at each band\'s far end and the area past it, to flood wider than the board', () => {
  const runs = Object.fromEntries(bandRuns(bandRects({ rows: 3, cols: 2 }, 64, sidesOn(2), 48)).map((run) => [run.side, run]))
  const reach = 240 + 64
  // The line is a sliver at the band's end, so it adds nothing to what SudokuPad fits the box to; the flood starts a unit inside the band and runs on to the box's edge.
  assert.deepEqual(runs.top, { side: 'top', x1: 128, y1: -48, x2: 128, y2: 0, flood: { x: 127, y: -48, width: reach + 1, height: 48 } })
  assert.deepEqual(runs.left, { side: 'left', x1: -48, y1: 192, x2: 0, y2: 192, flood: { x: -48, y: 191, width: 48, height: reach + 1 } })
})

test('bandRuns: with art past the grid, each line is at the far end of its band, which sits past the art', () => {
  const runs = Object.fromEntries(bandRuns(bandRects({ rows: 3, cols: 2 }, 64, sidesOn(2), 48, { top: 32, left: 10, right: 20, bottom: 5 })).map((run) => [run.side, run]))
  // The top band is 80 out and the left 58 out; each ends at the grid's far edge, as the band does with that side off, whatever the art's reach there.
  assert.deepEqual([runs.top.x1, runs.top.y1, runs.top.y2], [128, -80, -32])
  assert.deepEqual([runs.left.y1, runs.left.x1, runs.left.x2], [192, -58, -10])
})

test('bandRuns: with 4 sides there are none, since the bands already join into a frame', () => {
  assert.deepEqual(bandRuns(bandRects({ rows: 3, cols: 2 }, 64, ALL_SIDES, 48)), [])
})

test('frameHole: the grid and the art drawn past it, on every side, whether or not that side is on', () => {
  assert.deepEqual(frameHole({ rows: 3, cols: 2 }, 64, { top: 32, bottom: 0, left: 10, right: 5 }), { x: -10, y: -32, width: 143, height: 224 })
  assert.deepEqual(frameHole({ rows: 3, cols: 2 }, 64), { x: 0, y: 0, width: 128, height: 192 })
  assert.deepEqual(frameHole({ rows: 3, cols: 2 }, 64, { top: -12, bottom: -1, left: -64, right: -0.5 }), { x: 0, y: 0, width: 128, height: 192 })
})

test('buildCss: the label numbers take no stroke, whatever SudokuPad\'s rule for board text says, on a light page and a Dark Page', () => {
  for (const dark of [false, true]) assert.match(buildCss(DEFAULT_SETTINGS, dark), /#adjustable-grid-labels text \{[^}]*stroke: none !important; stroke-width: 0 !important; paint-order: normal !important;/)
})

test('buildCss: on a new install the band is the page\'s white and the numbers gray, or Dark Page\'s own page color and white on a Dark Page; a chosen color wins on both', () => {
  const css = (dark, color = DEFAULT_SETTINGS.color) => buildCss({ ...DEFAULT_SETTINGS, color }, dark)
  assert.match(css(false), /#adjustable-grid-labels rect \{ fill: #ffffff; \}/)
  assert.match(css(false), /fill: #8a8a8a;/)
  assert.doesNotMatch(css(false), /-frame/)
  assert.match(css(true), /rect \{ fill: var\(--dark-page-color\); \}/)
  assert.match(css(true), /#adjustable-grid-labels-frame \{ fill: var\(--body-bg\); pointer-events: none; \}/)
  assert.match(css(true), /html body:has\(#adjustable-grid-labels\) #svgrenderer \{ background-color: var\(--dark-page-color\) !important; box-shadow: 0 0 0 2px var\(--dark-page-color\); \}/)
  assert.match(css(true), /text \{[^}]*fill: #f3f4f6;/)
  assert.match(css(true, '#ff0000'), /text \{[^}]*fill: #ff0000;/)
})

test('the settings of a new install: Show labels on, 2 sides, 60%, the default color, not bold, the selection highlight on, the corner name off, no letters, the Dark frame, a white band and no highlight color', () => {
  assert.deepEqual(DEFAULT_SETTINGS, { show: true, sides: 2, size: 60, color: 'quiet', bold: false, highlight: true, nameSelected: false, letters: false, frame: 'dark', band: '#ffffff', highlightColor: '' })
  assert.deepEqual(readSettings(fakeStore()), DEFAULT_SETTINGS)
  assert.match(buildCss(DEFAULT_SETTINGS), /font-size: 1\.2rem;/)
  assert.match(buildCss({ ...DEFAULT_SETTINGS, size: 100 }), /font-size: 2rem;/)
  assert.match(buildCss({ ...DEFAULT_SETTINGS, size: 150 }), /font-size: 3rem;/)
})

test('buildCss: with the page\'s text color the labels take it, a chosen color fills them, and Bold makes them bold', () => {
  const rule = (settings) => buildCss({ ...EARLIER, ...settings }).split('\n')[0]
  assert.match(rule({}), /fill: currentColor;/)
  assert.match(rule({ color: '#ff0000' }), /fill: #ff0000;/)
  assert.match(rule({}), /font-weight: bold;/)
  assert.match(rule({ bold: false }), /font-weight: normal;/)
  assert.match(rule({}), /font-variant-numeric: tabular-nums;/)
})

test('the color and Bold are kept under their own keys, the default color and a regular weight as no key', () => {
  const store = fakeStore()
  saveSettings(store, { ...DEFAULT_SETTINGS, color: '#00aa11', bold: true })
  assert.deepEqual(store.data, { AdjustableGridLabels_color: { v: 0, data: '#00aa11' }, AdjustableGridLabels_bold: { v: 0, data: true } })
  assert.deepEqual(readSettings(store), { ...DEFAULT_SETTINGS, color: '#00aa11', bold: true })
  saveSettings(store, DEFAULT_SETTINGS)
  assert.deepEqual(store.data, {})
})

test('the dialog names the highlight "Highlight selected rows and columns"', () => {
  assert.equal(OPTION_NAMES.highlight, 'Highlight selected rows and columns')
  assert.equal(OPTION_NAMES.bold, 'Bold')
})

test('a saved Highlight on hover carries over to the selection highlight, off staying off and on staying on, and the other settings are kept', () => {
  const saved = { AdjustableGridLabels_highlight: { v: 0, data: false }, AdjustableGridLabels_sides: { v: 0, data: 2 }, AdjustableGridLabels_fontSize: { v: 0, data: 110 } }
  assert.deepEqual(readSettings(fakeStore(saved)), { ...DEFAULT_SETTINGS, highlight: false, sides: 2, size: 110 })
  assert.equal(readSettings(fakeStore({ AdjustableGridLabels_highlight: { v: 0, data: true } })).highlight, true)
  assert.equal(readSettings(fakeStore()).highlight, true)
})

test('Highlight selected rows and columns is kept under its own key, off as a saved false and on as no key, and a malformed value reads as on', () => {
  const store = fakeStore()
  saveSettings(store, { ...DEFAULT_SETTINGS, highlight: false })
  assert.deepEqual(store.data, { AdjustableGridLabels_highlight: { v: 0, data: false } })
  assert.equal(readSettings(store).highlight, false)
  saveSettings(store, DEFAULT_SETTINGS)
  assert.deepEqual(store.data, {})
  assert.equal(quietly(() => readSettings(fakeStore({ AdjustableGridLabels_highlight: { v: 0, data: 'no' } }))).result.highlight, true)
  assert.deepEqual(pastedSettings(JSON.stringify({ AdjustableGridLabels_highlight: false }), READERS).values, { AdjustableGridLabels_highlight: false })
})

test('a malformed saved color reads as the default', () => {
  for (const data of ['red', '#12345', 5, null]) {
    const { result } = quietly(() => readSettings(fakeStore({ AdjustableGridLabels_color: { v: 0, data } })))
    assert.equal(result.color, 'quiet', JSON.stringify(data))
  }
})

const radios = (html) => [...html.matchAll(/data-sides="(\d)"[^>]*? aria-checked="(\w+)">([^<]*)</g)].map(([, count, checked, text]) => [count, checked, text])
const disabled = (html) => [...html.matchAll(/data-act="([\w-]+)"[^>]* disabled>/g)].map(([, act]) => act)
const CHANGED = { r1c1: 'r2c2', r1c1Changed: true, range: 'r1c1 – r7c7', rangeChanged: true }

test('renderMenu: two radio rows with the saved sides checked, and Settings… the last row', () => {
  assert.deepEqual(radios(renderMenu({ ...DEFAULT_SETTINGS, sides: 4 })), [['2', 'false', '2 sides'], ['4', 'true', '4 sides']])
  const html = renderMenu(DEFAULT_SETTINGS)
  assert.deepEqual(radios(html), [['2', 'true', '2 sides'], ['4', 'false', '4 sides']])
  assert.equal([...html.matchAll(/role="menuitemradio"/g)].length, 2)
  assert.doesNotMatch(html, /data-side=|chip|<a /)
  assert.match(html, /data-act="more"[^>]*>⚙ Settings…<\/button>$/)
  assert.doesNotMatch(renderMenu(DEFAULT_SETTINGS, { more: false }), /Settings…/)
})

test('renderMenu: the numbering is two whole rows with the current values, off while the labels or the pick are', () => {
  const html = renderMenu(DEFAULT_SETTINGS, { numbering: CHANGED })
  assert.match(html, /<button[^>]* data-act="pick"[^>]*><span>Choose r1c1…<\/span><span class="adjustable-grid-labels-value">r2c2<\/span><\/button>/)
  assert.match(html, /<button[^>]* data-act="pick-range"[^>]*><span>Choose labelled cells…<\/span><span class="adjustable-grid-labels-value">r1c1 – r7c7<\/span><\/button>/)
  assert.deepEqual(disabled(html), [])
  const all = ['pick', 'reset', 'pick-range', 'reset-range']
  assert.deepEqual(disabled(renderMenu({ ...DEFAULT_SETTINGS, show: false }, { numbering: CHANGED })), all)
  assert.deepEqual(disabled(renderMenu(DEFAULT_SETTINGS, { numbering: CHANGED, pickOff: true })), all)
})

test('renderMenu: each ↺ reset is there only while its own value is not the default', () => {
  const resets = (numbering) => [...renderMenu(DEFAULT_SETTINGS, { numbering }).matchAll(/data-act="(reset(?:-range)?)"[^>]*>↺</g)].map(([, act]) => act)
  assert.deepEqual(resets({ ...CHANGED, r1c1Changed: false, rangeChanged: false }), [])
  assert.deepEqual(resets({ ...CHANGED, rangeChanged: false }), ['reset'])
  assert.deepEqual(resets({ ...CHANGED, r1c1Changed: false }), ['reset-range'])
  assert.deepEqual(resets(CHANGED), ['reset', 'reset-range'])
})

test('numberingOf: with nothing picked, r1c1 is where SudokuPad puts it, every cell is labelled, and neither is changed', () => {
  const grid = { rows: 9, cols: 9 }
  assert.deepEqual(numberingOf(grid, [[0, 0], [8, 8]]), { r1c1: 'top left', r1c1Changed: false, range: 'all', rangeChanged: false })
  assert.equal(numberingOf(grid, [[0, 1], [8, 8]]).r1c1, 'r1c2', 'the top row alone is not the top left')
  assert.equal(numberingOf(grid, [[1, 0], [8, 8]]).r1c1, 'r2c1', 'nor the left column alone')
  assert.deepEqual(numberingOf({ rows: 11, cols: 11 }, [[1, 1], [9, 9]]), { r1c1: 'r2c2', r1c1Changed: false, range: 'all', rangeChanged: false })
})

test('numberingOf: a pick or a range is changed only when it differs from the default', () => {
  const grid = { rows: 11, cols: 11 }
  const rule = [[1, 1], [9, 9]]
  assert.deepEqual(numberingOf(grid, rule, { picked: { row: 2, col: 3 } }).r1c1, 'r3c4')
  assert.equal(numberingOf(grid, rule, { picked: { row: 2, col: 3 } }).r1c1Changed, true)
  assert.equal(numberingOf(grid, rule, { picked: { row: 1, col: 1 } }).r1c1Changed, false)
  assert.equal(numberingOf(grid, rule, { picked: { row: 0, col: 0 } }).r1c1, 'top left')
  assert.equal(numberingOf(grid, rule, { picked: { row: 0, col: 0 } }).r1c1Changed, true)
  assert.equal(numberingOf(grid, rule, { range: { row1: 0, col1: 0, row2: 10, col2: 10 } }).rangeChanged, false)
  assert.equal(numberingOf(grid, rule, { range: { row1: 0, col1: 0, row2: 10, col2: 11 } }).rangeChanged, false, 'a range off the grid labels every cell')
  for (const short of [{ row1: 1 }, { col1: 1 }, { row2: 9 }, { col2: 9 }]) {
    assert.equal(numberingOf(grid, rule, { range: { row1: 0, col1: 0, row2: 10, col2: 10, ...short } }).rangeChanged, true, JSON.stringify(short))
  }
})

test('numberingOf: the range is named by the numbers on the board, counted from r1c1, letters included', () => {
  const grid = { rows: 11, cols: 11 }
  const range = { row1: 0, col1: 1, row2: 9, col2: 10 }
  assert.equal(numberingOf(grid, [[1, 1], [9, 9]], { range }).range, 'r0c1 – r9c10')
  assert.equal(numberingOf(grid, [[1, 1], [9, 9]], { range, picked: { row: 2, col: 2 }, letters: true }).range, 'rAcB – r8c9')
})

test('sidesOn: 2 sides are the top and the left, 4 are all of them', () => {
  assert.deepEqual(sidesOn(2), { top: true, left: true, bottom: false, right: false })
  assert.deepEqual(sidesOn(4), ALL_SIDES)
})

test('renderMenu: the Look rows are the swatch with its words, then Size with the dialog\'s steps and its percent, and no Default color or Bold', () => {
  const html = renderMenu(DEFAULT_SETTINGS)
  const titles = [...html.matchAll(/menu-title">([^<]+)</g)].map(([, title]) => title)
  assert.deepEqual(titles, ['Sides', 'Look', 'Numbering'])
  const look = html.slice(html.indexOf('>Look<'), html.indexOf('>Numbering<'))
  assert.equal((look.match(/class="adjustable-grid-labels-row[ "]/g) || []).length, 2, 'two rows')
  assert.match(look, /<input type="color"[^>]*data-setting="color"[^>]*><span>Number color<\/span>/)
  assert.match(look, /<span>Size<\/span>/)
  assert.match(look, new RegExp(`<div class="adjustable-grid-labels-menu-slider"[^>]*><input data-setting="size" type="range"[^>]* min="${SIZE_RANGE.min}" max="${SIZE_RANGE.max}" step="${SIZE_RANGE.step}"`))
  assert.match(look, /<output data-readout="size">/)
  assert.doesNotMatch(look, /Default color|default-color/)
  assert.match(look, /title="Number color\. The default color is set in Settings\."/)
  assert.match(renderMenu(DEFAULT_SETTINGS, { more: false }), /title="Number color"/)
  assert.doesNotMatch(html, /bold|Bold/)
  assert.doesNotMatch(html, /highlight/i)
})

test('the settings read back what was saved, each in its envelope, and a default saves as no key', () => {
  const store = fakeStore()
  saveSettings(store, { ...DEFAULT_SETTINGS, show: false, sides: 4, size: 110 })
  assert.deepEqual(store.data, {
    AdjustableGridLabels_show: { v: 0, data: false },
    AdjustableGridLabels_sides: { v: 0, data: 4 },
    AdjustableGridLabels_fontSize: { v: 0, data: 110 }
  })
  assert.deepEqual(readSettings(store), { ...DEFAULT_SETTINGS, show: false, sides: 4, size: 110 })
  saveSettings(store, DEFAULT_SETTINGS)
  assert.deepEqual(store.data, {})
})

test('a malformed saved setting reads as its default, the others stand, and the bad value is kept aside', () => {
  const store = fakeStore({
    AdjustableGridLabels_sides: { v: 0, data: 3 },
    AdjustableGridLabels_fontSize: { v: 0, data: 103 },
    AdjustableGridLabels_show: 'off',
    AdjustableGridLabels_bold: { v: 0, data: false }
  })
  const { result, warnings } = quietly(() => readSettings(store))
  assert.deepEqual(result, { ...DEFAULT_SETTINGS, bold: false })
  assert.deepEqual(store.data.AdjustableGridLabels_sides_unreadable, { v: 0, data: 3 })
  assert.deepEqual(store.data.AdjustableGridLabels_fontSize_unreadable, { v: 0, data: 103 })
  assert.equal(warnings.length, 3, warnings.join('\n'))
})

test('the font size takes the slider\'s steps only, from 20% to 120% by 5', () => {
  const size = (data) => quietly(() => readSettings(fakeStore({ AdjustableGridLabels_fontSize: { v: 0, data } }))).result.size
  assert.deepEqual(SIZE_RANGE, { min: 20, max: 120, step: 5 })
  assert.equal(size(20), 20)
  assert.equal(size(25), 25)
  assert.equal(size(120), 120)
  for (const bad of [15, 22, 101.5, '100', null, 1.5]) assert.equal(size(bad), 60, JSON.stringify(bad))
})

test('a saved font size above the maximum loads as the maximum and breaks no other setting', () => {
  const store = fakeStore({ AdjustableGridLabels_fontSize: { v: 0, data: 200 }, AdjustableGridLabels_bold: { v: 0, data: false } })
  const { result, warnings } = quietly(() => readSettings(store))
  assert.deepEqual(result, { ...DEFAULT_SETTINGS, size: 120, bold: false })
  assert.deepEqual(warnings, [])
  assert.equal(store.data.AdjustableGridLabels_fontSize_unreadable, undefined)
  const size = (data) => quietly(() => readSettings(fakeStore({ AdjustableGridLabels_fontSize: { v: 0, data } }))).result.size
  for (const old of [130, 150, 200]) assert.equal(size(old), 120, String(old))
  for (const bad of [125, 210, 1e9, 200.5, '200', Infinity]) assert.equal(size(bad), 60, JSON.stringify(bad))
})

test('Copy settings writes every setting by its key, and Paste takes good values and skips bad ones', () => {
  const copied = JSON.parse(copiedSettings(fakeStore({ AdjustableGridLabels_sides: { v: 0, data: 2 } })))
  assert.deepEqual(copied, {
    AdjustableGridLabels_show: true,
    AdjustableGridLabels_sides: 2,
    AdjustableGridLabels_fontSize: 60,
    AdjustableGridLabels_color: 'quiet',
    AdjustableGridLabels_bold: false,
    AdjustableGridLabels_highlight: true,
    AdjustableGridLabels_nameSelected: false,
    AdjustableGridLabels_letters: false,
    AdjustableGridLabels_frame: 'dark',
    AdjustableGridLabels_bandColor: '#ffffff',
    AdjustableGridLabels_highlightColor: ''
  })
  const { values, skipped } = pastedSettings(JSON.stringify({ AdjustableGridLabels_show: false, AdjustableGridLabels_sides: 3, AdjustableGridLabels_fontSize: 120, AdjustableGridLabels_color: '#abcdef', AdjustableGridLabels_bold: false }), READERS)
  assert.deepEqual(values, { AdjustableGridLabels_show: false, AdjustableGridLabels_fontSize: 120, AdjustableGridLabels_color: '#abcdef', AdjustableGridLabels_bold: false })
  assert.equal(skipped, 1)
  for (const color of ['', 'quiet']) assert.deepEqual(pastedSettings(JSON.stringify({ AdjustableGridLabels_color: color }), READERS).values, { AdjustableGridLabels_color: color })
  assert.deepEqual(pastedSettings(JSON.stringify({ AdjustableGridLabels_highlightColor: 'quiet' }), READERS), { values: {}, skipped: 1 })
})

test('Paste takes the frame, the band color and the highlight color, an unset highlight color as the empty string, and skips a bad one', () => {
  const paste = (data) => pastedSettings(JSON.stringify(data), READERS)
  assert.deepEqual(paste({ AdjustableGridLabels_frame: 'light', AdjustableGridLabels_bandColor: '#FFFFFF', AdjustableGridLabels_highlightColor: '#a9d4f5' }).values, { AdjustableGridLabels_frame: 'light', AdjustableGridLabels_bandColor: '#ffffff', AdjustableGridLabels_highlightColor: '#a9d4f5' })
  assert.deepEqual(paste({ AdjustableGridLabels_highlightColor: '' }).values, { AdjustableGridLabels_highlightColor: '' })
  assert.deepEqual(paste({ AdjustableGridLabels_frame: 'Light', AdjustableGridLabels_bandColor: '', AdjustableGridLabels_highlightColor: 'blue' }), { values: {}, skipped: 3 })
})

test('the frame, the band color and the highlight color are saved by their own keys, each default as no key', () => {
  const store = fakeStore()
  saveSettings(store, { ...DEFAULT_SETTINGS, frame: 'light', band: '#eeeeee', highlightColor: '#a9d4f5' })
  assert.deepEqual(store.data, {
    AdjustableGridLabels_frame: { v: 0, data: 'light' },
    AdjustableGridLabels_bandColor: { v: 0, data: '#eeeeee' },
    AdjustableGridLabels_highlightColor: { v: 0, data: '#a9d4f5' }
  })
  assert.deepEqual(readSettings(store), { ...DEFAULT_SETTINGS, frame: 'light', band: '#eeeeee', highlightColor: '#a9d4f5' })
  saveSettings(store, DEFAULT_SETTINGS)
  assert.deepEqual(store.data, {})
})

test('a malformed frame or color reads as its default and is kept aside under its key', () => {
  const store = fakeStore({
    AdjustableGridLabels_frame: { v: 0, data: 'white' },
    AdjustableGridLabels_bandColor: { v: 0, data: 'red' },
    AdjustableGridLabels_highlightColor: { v: 0, data: '#12345' }
  })
  const { result, warnings } = quietly(() => readSettings(store))
  assert.deepEqual(result, DEFAULT_SETTINGS)
  assert.deepEqual(store.data.AdjustableGridLabels_frame_unreadable, { v: 0, data: 'white' })
  assert.deepEqual(store.data.AdjustableGridLabels_bandColor_unreadable, { v: 0, data: 'red' })
  assert.deepEqual(store.data.AdjustableGridLabels_highlightColor_unreadable, { v: 0, data: '#12345' })
  assert.equal(warnings.length, 3, warnings.join('\n'))
})

test('buildCss: the band color fills the bands on a normal page, and not on the dark frame', () => {
  const band = { ...DEFAULT_SETTINGS, band: '#ffffff' }
  assert.match(buildCss(band, false), /#adjustable-grid-labels rect \{ fill: #ffffff; \}/)
  assert.match(buildCss(band, false), /feFlood \{ flood-color: #ffffff; \}/)
  assert.match(buildCss(band, true), /rect \{ fill: var\(--dark-page-color\); \}/)
})

test('buildCss: a Light frame under Dark Page is the normal page: the band color, dark numbers, no frame rule, no box background', () => {
  const css = buildCss({ ...DEFAULT_SETTINGS, frame: 'light', band: '#ffffff' }, true)
  assert.match(css, /#adjustable-grid-labels rect \{ fill: #ffffff; \}/)
  assert.match(css, /feFlood \{ flood-color: #ffffff; \}/)
  assert.match(css, /text \{[^}]*fill: #8a8a8a;/)
  assert.match(buildCss({ ...EARLIER, frame: 'light' }, true), /text \{[^}]*fill: #222222;/)
  assert.doesNotMatch(css, /-frame|dark-page-color|#svgrenderer/)
  assert.match(buildCss({ ...DEFAULT_SETTINGS, frame: 'light', color: '#ff0000' }, true), /text \{[^}]*fill: #ff0000;/)
  assert.match(buildCss({ ...EARLIER, frame: 'light' }, false), /fill: currentColor;/)
  assert.match(buildCss({ ...DEFAULT_SETTINGS, frame: 'dark' }, true), /text \{[^}]*fill: #f3f4f6;/)
})

test('highlightFill: unset is the light band\'s or the dark frame\'s own tint, a chosen color is opaque on both', () => {
  assert.equal(highlightFill(DEFAULT_SETTINGS, false), 'rgba(17, 24, 39, 0.08)')
  assert.equal(highlightFill(DEFAULT_SETTINGS, true), 'rgba(255, 255, 255, 0.15)')
  assert.equal(highlightFill({ ...DEFAULT_SETTINGS, frame: 'light' }, true), 'rgba(17, 24, 39, 0.08)')
  for (const dark of [false, true]) assert.equal(highlightFill({ ...DEFAULT_SETTINGS, highlightColor: '#a9d4f5' }, dark), '#a9d4f5')
  assert.equal(highlightFill({ ...DEFAULT_SETTINGS, frame: 'light', highlightColor: '#a9d4f5' }, true), '#a9d4f5')
})

test('shownHighlight: an unset highlight shows as its tint over the band it is drawn on, a chosen color as itself', () => {
  // rgb(17, 24, 39) at 8% over Penpa's gutter #e4e1d8 and over white, and white at 15% over a dark page color #223344.
  assert.equal(shownHighlight({ ...DEFAULT_SETTINGS, band: '#e4e1d8' }, false), '#d3d1ca')
  assert.equal(shownHighlight({ ...DEFAULT_SETTINGS, band: '#ffffff' }, false), '#ecedee')
  assert.equal(shownHighlight({ ...DEFAULT_SETTINGS, frame: 'light', band: '#ffffff' }, true, '#223344'), '#ecedee')
  assert.equal(shownHighlight(DEFAULT_SETTINGS, true, '#223344'), '#435260')
  assert.equal(shownHighlight({ ...DEFAULT_SETTINGS, highlightColor: '#a9d4f5' }, true, '#223344'), '#a9d4f5')
})

test('fixedNumbers: the default color is gray on a light page and a Light frame, and white on the dark frame', () => {
  assert.equal(fixedNumbers({ color: 'quiet', frame: 'dark' }, false), '#8a8a8a')
  assert.equal(fixedNumbers({ color: 'quiet', frame: 'light' }, true), '#8a8a8a')
  assert.equal(fixedNumbers({ color: 'quiet', frame: 'dark' }, true), '#f3f4f6')
})

test('fixedNumbers: with the page\'s text color the dark frame is Penpa\'s light numbers, a Light frame under Dark Page the dark text, a normal page none (the page\'s own)', () => {
  assert.equal(fixedNumbers({ frame: 'dark' }, true), '#f3f4f6')
  assert.equal(fixedNumbers({ frame: 'light' }, true), '#222222')
  assert.equal(fixedNumbers({ frame: 'dark' }, false), null)
})

// The four side keys of 0.3.2 and earlier become the choice once: all four on, or none saved, is 4 sides, and anything else is 2.
const old = (side, data) => [`AdjustableGridLabels_${side}`, { v: 0, data }]
const migrated = (entries) => {
  const store = fakeStore(Object.fromEntries(entries))
  migrateSides(store)
  return store.data
}

test('migrateSides: all four on is 4 sides, and nothing saved writes nothing; the old keys are gone', () => {
  assert.deepEqual(migrated([]), {})
  assert.deepEqual(migrated([old('top', true), old('bottom', true), old('left', true), old('right', true)]), { AdjustableGridLabels_sides: { v: 0, data: 4 } })
})

test('migrateSides: every other saved combination is 2 sides, and the old keys are removed', () => {
  for (const entries of [[old('bottom', false)], [old('right', false)], [old('top', false), old('left', false)], [old('top', false), old('bottom', false), old('left', false), old('right', false)], [old('left', true), old('top', false)]]) {
    assert.deepEqual(migrated(entries), {}, JSON.stringify(entries))
  }
})

test('migrateSides: a choice already saved stands, and a malformed old value reads as on', () => {
  assert.deepEqual(migrated([old('bottom', false), ['AdjustableGridLabels_sides', { v: 0, data: 4 }]]), { AdjustableGridLabels_sides: { v: 0, data: 4 } })
  const { result } = quietly(() => migrated([old('top', 'no'), old('left', true)]))
  assert.deepEqual(result.AdjustableGridLabels_sides, { v: 0, data: 4 })
  assert.equal(result.AdjustableGridLabels_top, undefined)
})

const EARLIER_SETTINGS = { sides: 4, size: 100, color: '', bold: true, band: '#e4e1d8' }
const upgraded = (saved) => {
  const store = fakeStore(saved)
  quietly(() => upgradeSaved(store))
  return { store, settings: quietly(() => readSettings(store)).result }
}

test('upgradeSaved: a new install holds no key, so it reads the new look, and only the mark that it has run is written', () => {
  const { store, settings } = upgraded({})
  assert.deepEqual(settings, DEFAULT_SETTINGS)
  assert.deepEqual(Object.keys(store.data), [LOOK_KEY])
})

test('upgradeSaved: any earlier key of the script keeps the look the install had', () => {
  assert.deepEqual(EARLIER_LOOK, EARLIER_SETTINGS)
  for (const saved of [
    { AdjustableGridLabels_show: { v: 0, data: false } },
    { AdjustableGridLabels_letters: { v: 0, data: true } },
    { [PICK_INDEX_KEY]: { v: 0, data: [] } },
    { [RANGE_INDEX_KEY]: { v: 0, data: [] } },
    { AdjustableGridLabels_color_unreadable: 'red' }
  ]) {
    const { settings } = upgraded({ ...saved })
    assert.deepEqual(Object.fromEntries(Object.keys(EARLIER_SETTINGS).map((name) => [name, settings[name]])), EARLIER_SETTINGS, JSON.stringify(saved))
  }
})

test('upgradeSaved: a setting the solver chose stands, and the old side keys still become their own choice', () => {
  const { settings } = upgraded({ AdjustableGridLabels_fontSize: { v: 0, data: 75 }, AdjustableGridLabels_color: { v: 0, data: '#00aa11' } })
  assert.deepEqual(settings, { ...DEFAULT_SETTINGS, ...EARLIER_SETTINGS, size: 75, color: '#00aa11' })
  const oldSides = (entries) => upgraded(Object.fromEntries(entries))
  assert.equal(oldSides([old('bottom', false)]).settings.sides, 2)
  assert.equal(oldSides([old('bottom', false)]).settings.bold, true)
  assert.equal(oldSides([old('bottom', true)]).settings.sides, 4)
})

test('upgradeSaved: an unreadable value on an earlier install takes the earlier default, its copy set aside', () => {
  const { store, settings } = upgraded({ AdjustableGridLabels_fontSize: 'big', AdjustableGridLabels_color: { v: 0, data: 'red' } })
  assert.equal(settings.size, 100)
  assert.equal(settings.color, '')
  assert.equal(store.data.AdjustableGridLabels_fontSize_unreadable, 'big')
  assert.deepEqual(store.data.AdjustableGridLabels_color_unreadable, { v: 0, data: 'red' })
})

test('upgradeSaved: an unreadable value whose copy the browser refused stays where it is', () => {
  const store = fakeStore({ AdjustableGridLabels_fontSize: 'big' })
  quietly(() => upgradeSaved({ ...store, setData: (key, value) => { if (!key.endsWith('_unreadable')) store.setData(key, value) } }))
  assert.equal(store.data.AdjustableGridLabels_fontSize, 'big')
  assert.equal(store.getData(LOOK_KEY), null)
})

test('upgradeSaved: it runs once, so a new install that saves a setting keeps the new look', () => {
  const { store } = upgraded({})
  saveSettings(store, { ...DEFAULT_SETTINGS, show: false })
  upgradeSaved(store)
  assert.deepEqual(readSettings(store), { ...DEFAULT_SETTINGS, show: false })
})

test('upgradeSaved: a write the browser refused leaves it to run again', () => {
  const store = fakeStore({ AdjustableGridLabels_show: { v: 0, data: false } })
  upgradeSaved({ ...store, setData: (key, value) => { if (key !== 'AdjustableGridLabels_bold') store.setData(key, value) } })
  assert.equal(store.getData(LOOK_KEY), null)
  upgradeSaved(store)
  assert.equal(readSettings(store).bold, true)
  assert.notEqual(store.getData(LOOK_KEY), null)
})

const refusing = (store, refused) => ({ ...store, setData: (key, value) => { if (!refused.includes(key)) store.setData(key, value) } })
const OLD_KEYS = ['top', 'bottom', 'left', 'right'].map((side) => `AdjustableGridLabels_${side}`)
const allOn = () => [old('top', true), old('bottom', true), old('left', true), old('right', true)]

test('migrateSides: a choice the browser refused leaves the old side keys, so the next load reads it', () => {
  const store = fakeStore(Object.fromEntries(allOn()))
  migrateSides(refusing(store, ['AdjustableGridLabels_sides']))
  assert.deepEqual(OLD_KEYS.filter((key) => store.getData(key) === null), [])
  migrateSides(store)
  assert.deepEqual(store.data, { AdjustableGridLabels_sides: { v: 0, data: 4 } })
})

test('upgradeSaved: 4 sides from the old keys survive a refused mark and a refused choice', () => {
  for (const refused of [[LOOK_KEY], ['AdjustableGridLabels_sides']]) {
    const store = fakeStore(Object.fromEntries([...allOn(), ['AdjustableGridLabels_show', { v: 0, data: false }]]))
    quietly(() => upgradeSaved(refusing(store, refused)))
    assert.deepEqual(OLD_KEYS.filter((key) => store.getData(key) === null), [], refused.join())
    quietly(() => upgradeSaved(store))
    assert.equal(readSettings(store).sides, 4)
    assert.notEqual(store.getData(LOOK_KEY), null)
    assert.deepEqual(OLD_KEYS.filter((key) => store.getData(key) !== null), [])
  }
})

test('upgradeSaved: 2 sides from the old keys survive a refused mark, and the next load does not take the earlier 4', () => {
  for (const extra of [[], [['AdjustableGridLabels_show', { v: 0, data: false }]]]) {
    const store = fakeStore(Object.fromEntries([old('bottom', false), ...extra]))
    quietly(() => upgradeSaved(refusing(store, [LOOK_KEY])))
    assert.notEqual(store.getData(OLD_KEYS[1]), null)
    quietly(() => upgradeSaved(store))
    assert.equal(readSettings(store).sides, 2)
    assert.notEqual(store.getData(LOOK_KEY), null)
  }
})

test('drawnBoxes: a child with no screen matrix adds no box, and one with a matrix adds its own', () => {
  const was = globalThis.window
  Object.assign(globalThis, { window: { DOMPoint: class { constructor (x, y) { Object.assign(this, { x, y }) } matrixTransform () { return { x: /** @type {any} */ (this).x, y: /** @type {any} */ (this).y } } } } })
  try {
    const child = (id, ctm) => ({ id, getBBox: () => ({ x: 0, y: 0, width: 10, height: 20 }), getScreenCTM: () => ctm })
    const svg = (children) => ({ children, getScreenCTM: () => ({ inverse: () => ({ multiply: (m) => m }) }) })
    assert.deepEqual(drawnBoxes(svg([child('a', null)])), [])
    assert.deepEqual(drawnBoxes(svg([child('a', null), child('b', {})])), [{ x: 0, y: 0, width: 10, height: 20 }])
  } finally { Object.assign(globalThis, { window: was }) }
})

test('upgradedSides: pasted old keys become the choice by the same rule, and a pasted choice wins', () => {
  assert.deepEqual(upgradedSides({ AdjustableGridLabels_top: true, AdjustableGridLabels_bottom: true, AdjustableGridLabels_left: true, AdjustableGridLabels_right: true, AdjustableGridLabels_bold: false }), { AdjustableGridLabels_sides: 4, AdjustableGridLabels_bold: false })
  assert.deepEqual(upgradedSides({ AdjustableGridLabels_bottom: false }), { AdjustableGridLabels_sides: 2 })
  assert.deepEqual(upgradedSides({ AdjustableGridLabels_bottom: false, AdjustableGridLabels_sides: 4 }), { AdjustableGridLabels_sides: 4 })
  assert.deepEqual(upgradedSides({ AdjustableGridLabels_bottom: true }), { AdjustableGridLabels_sides: 4 }, 'a key missing from the paste counts as on')
  assert.deepEqual(upgradedSides({ AdjustableGridLabels_top: 'no', AdjustableGridLabels_left: false }), { AdjustableGridLabels_sides: 'no' }, 'a malformed old value reaches the reader, which skips it')
  assert.deepEqual(pastedSettings(JSON.stringify({ AdjustableGridLabels_top: 'no' }), READERS, upgradedSides), { values: {}, skipped: 1 })
  const plain = { AdjustableGridLabels_bold: true }
  assert.equal(upgradedSides(plain), plain)
  assert.deepEqual(pastedSettings(JSON.stringify({ AdjustableGridLabels_left: false }), READERS, upgradedSides).values, { AdjustableGridLabels_sides: 2 })
})

test('the Color row\'s button takes the shared dialog\'s footer button rules, Save\'s own excepted', () => {
  const selectors = ROW_BUTTON_RULES.map((rule) => rule.slice(0, rule.indexOf(' {')))
  const row = '#adjustable-grid-labels-dialog .adjustable-grid-labels-row button'
  assert.deepEqual(selectors, [row, `${row}:hover`, `${row}:active`, `${row}:focus-visible`])
})

test('the label group\'s id and its r1c1 attributes, which the stream rig reads, are fixed', () => {
  assert.equal(GROUP_ID, 'adjustable-grid-labels')
  assert.equal(R1C1_ROW_ATTR, 'data-r1c1-row')
  assert.equal(R1C1_COL_ATTR, 'data-r1c1-col')
})

test('a SudokuPad with no getMinMaxRC turns the labels off, and only them', () => {
  const Framework = { getData () {}, setData () {}, removeData () {}, addSetting () {}, addControlButton () {}, showDialog () {}, closeDialog () {}, app: { svgRenderer: { getElem () {}, constructor: { CellSize: 64 } } } }
  assert.deepEqual([...lackingInternals(FEATURES, { Framework, app: { refreshControls () {}, on () {}, off () {}, puzzle: { on () {}, off () {}, selectedCells: [] } } })], [['app.puzzle.getMinMaxRC', ['labels']]])
})

test('a SudokuPad with no removeData turns the settings and the pick off, and leaves the labels on', () => {
  const Framework = { getData () {}, setData () {}, addSetting () {}, addControlButton () {}, showDialog () {}, closeDialog () {}, app: { svgRenderer: { getElem () {}, constructor: { CellSize: 64 } } } }
  assert.deepEqual([...lackingInternals(FEATURES, { Framework, app: { refreshControls () {}, on () {}, off () {}, puzzle: { on () {}, off () {}, selectedCells: [], getMinMaxRC () {} } } })], [['Framework.removeData', ['settings', 'pick', 'button']]])
})

test('a SudokuPad with no showDialog turns the settings off, and only them', () => {
  const Framework = { getData () {}, setData () {}, removeData () {}, addSetting () {}, addControlButton () {}, closeDialog () {}, app: { svgRenderer: { getElem () {}, constructor: { CellSize: 64 } } } }
  assert.deepEqual([...lackingInternals(FEATURES, { Framework, app: { refreshControls () {}, on () {}, off () {}, puzzle: { on () {}, off () {}, selectedCells: [], getMinMaxRC () {} } } })], [['Framework.showDialog', ['settings']]])
})

test('a SudokuPad with no addControlButton turns the button off, and only it', () => {
  const Framework = { getData () {}, setData () {}, removeData () {}, addSetting () {}, showDialog () {}, closeDialog () {}, app: { svgRenderer: { getElem () {}, constructor: { CellSize: 64 } } } }
  assert.deepEqual([...lackingInternals(FEATURES, { Framework, app: { refreshControls () {}, on () {}, off () {}, puzzle: { on () {}, off () {}, selectedCells: [], getMinMaxRC () {} } } })], [['Framework.addControlButton', ['button']]])
})

test('a SudokuPad whose puzzle has no off, or no selectedCells, turns the selection highlight off, and only it', () => {
  const Framework = { getData () {}, setData () {}, removeData () {}, addSetting () {}, addControlButton () {}, showDialog () {}, closeDialog () {}, app: { svgRenderer: { getElem () {}, constructor: { CellSize: 64 } } } }
  assert.deepEqual([...lackingInternals(FEATURES, { Framework, app: { refreshControls () {}, on () {}, off () {}, puzzle: { on () {}, selectedCells: [], getMinMaxRC () {} } } })], [['app.puzzle.off', ['highlight']]])
  assert.deepEqual([...lackingInternals(FEATURES, { Framework, app: { refreshControls () {}, on () {}, off () {}, puzzle: { on () {}, off () {}, getMinMaxRC () {} } } })], [['app.puzzle.selectedCells', ['highlight']]])
})

const RANGE = [[1, 1], [9, 9]]
const RING_GRID = { rows: 11, cols: 11 }

test('r1c1For: with no pick label 1 is where SudokuPad\'s rule puts it', () => {
  assert.deepEqual(r1c1For(RANGE, undefined, RING_GRID), { row: 1, col: 1 })
})

test('r1c1For: a pick is label 1, on the picked cell\'s own row and column, with 0 and the negatives before it', () => {
  const pick = { row: 3, col: 2 }
  assert.deepEqual(r1c1For(RANGE, pick, RING_GRID), pick)
  assert.deepEqual(sideLabels(RING_GRID, r1c1For(RANGE, pick, RING_GRID)).rows.slice(0, 4), ['-2', '-1', '0', '1'])
  assert.deepEqual(sideLabels(RING_GRID, r1c1For(RANGE, pick, RING_GRID)).cols.slice(0, 3), ['-1', '0', '1'])
})

test('r1c1For: with no pick, a malformed range from SudokuPad throws rather than giving fractional labels', () => {
  assert.throws(() => r1c1For([[0.5, 0], [8, 8]], undefined, RING_GRID), /range/)
})

test('r1c1For: a pick outside the grid the puzzle has now reads as no pick', () => {
  assert.deepEqual(r1c1For(RANGE, { row: 11, col: 0 }, RING_GRID), { row: 1, col: 1 })
  assert.deepEqual(r1c1For(RANGE, { row: 0, col: 11 }, RING_GRID), { row: 1, col: 1 })
})

test('savedPick: a row and column of whole numbers is a pick, and anything else is none', () => {
  assert.deepEqual(savedPick({ row: 0, col: 4 }), { row: 0, col: 4 })
  for (const bad of [null, undefined, 3, 'a', [], [1, 2], {}, { row: 1 }, { row: 1, col: '2' }, { row: 1.5, col: 2 }, { row: -1, col: 2 }, { row: 1, col: 2, extra: 3 }]) {
    assert.equal(savedPick(bad), undefined, JSON.stringify(bad))
  }
})

test('cellAtPoint: a point in a cell gives its row and column; a point off the grid gives none', () => {
  assert.deepEqual(cellAtPoint({ x: 0, y: 0 }, RING_GRID, 64), { row: 0, col: 0 })
  assert.deepEqual(cellAtPoint({ x: 130, y: 70 }, RING_GRID, 64), { row: 1, col: 2 })
  assert.deepEqual(cellAtPoint({ x: 11 * 64 - 0.5, y: 11 * 64 - 0.5 }, RING_GRID, 64), { row: 10, col: 10 })
  for (const [x, y] of [[-1, 10], [10, -1], [11 * 64, 10], [10, 11 * 64], [NaN, 5]]) assert.equal(cellAtPoint({ x, y }, RING_GRID, 64), null, `${x},${y}`)
})

test('savePick and loadPick: a puzzle\'s pick is kept in the envelope under its own key, and another puzzle has none', () => {
  const store = fakeStore()
  savePick(store, 'a', { row: 2, col: 3 })
  assert.deepEqual(store.data[PICK_PREFIX + 'a'], { v: 0, data: { row: 2, col: 3 } })
  assert.deepEqual(store.data[PICK_INDEX_KEY], ['a'])
  assert.deepEqual(loadPick(store, 'a'), { row: 2, col: 3 })
  assert.equal(loadPick(store, 'b'), undefined)
})

test('forgetPick: Reset removes the saved row and the puzzle\'s place in the index', () => {
  const store = fakeStore()
  savePick(store, 'a', { row: 2, col: 3 })
  savePick(store, 'b', { row: 1, col: 1 })
  forgetPick(store, 'a')
  assert.equal(loadPick(store, 'a'), undefined)
  assert.equal(PICK_PREFIX + 'a' in store.data, false)
  assert.deepEqual(store.data[PICK_INDEX_KEY], ['b'])
  forgetPick(store, 'never')
  assert.deepEqual(store.data[PICK_INDEX_KEY], ['b'])
  forgetPick(store, 'b')
  assert.deepEqual(store.data, {}, 'the last pick leaves no key behind')
})

test('forgetPick: an index entry left with no saved row is removed too, so it takes none of the 50 places', () => {
  const store = fakeStore({ [PICK_INDEX_KEY]: ['a', 'b'], [PICK_PREFIX + 'b']: { v: 0, data: { row: 1, col: 1 } } })
  forgetPick(store, 'a')
  assert.deepEqual(store.data[PICK_INDEX_KEY], ['b'])
})

test('a malformed pick index reads as no index: a pick still saves and Reset still forgets, and the bad index is kept aside', () => {
  for (const bad of ['x', [1, 2], { v: 0, data: 'x' }]) {
    const store = fakeStore({ [PICK_INDEX_KEY]: bad })
    const { warnings } = quietly(() => savePick(store, 'a', { row: 2, col: 3 }))
    assert.deepEqual(loadPick(store, 'a'), { row: 2, col: 3 }, JSON.stringify(bad))
    assert.deepEqual(store.data[PICK_INDEX_KEY], ['a'], JSON.stringify(bad))
    assert.deepEqual(store.data[PICK_INDEX_KEY + '_unreadable'], bad, JSON.stringify(bad))
    assert.equal(warnings.length, 1, warnings.join('\n'))
    const reset = fakeStore({ [PICK_INDEX_KEY]: bad, [PICK_PREFIX + 'a']: { v: 0, data: { row: 2, col: 3 } } })
    quietly(() => forgetPick(reset, 'a'))
    assert.equal(PICK_PREFIX + 'a' in reset.data, false, JSON.stringify(bad))
  }
})

test('loadPick: a malformed saved pick reads as no pick, is kept aside, and throws nothing', () => {
  const store = fakeStore({ [PICK_PREFIX + 'a']: { v: 0, data: { row: 'x', col: 1 } } })
  const { result, warnings } = quietly(() => loadPick(store, 'a'))
  assert.equal(result, undefined)
  assert.deepEqual(store.data[PICK_PREFIX + 'a_unreadable'], { v: 0, data: { row: 'x', col: 1 } })
  assert.equal(warnings.length, 1)
})

test('savePick: the 51st puzzle with a pick drops the oldest puzzle\'s and keeps the other 50', () => {
  const store = fakeStore()
  const ids = Array.from({ length: 51 }, (_, i) => `p${i + 1}`)
  ids.forEach((id) => savePick(store, id, { row: 1, col: 1 }))
  assert.deepEqual(store.data[PICK_INDEX_KEY], ids.slice(1))
  assert.equal(PICK_PREFIX + 'p1' in store.data, false)
  assert.deepEqual(loadPick(store, 'p51'), { row: 1, col: 1 })
})

// How far the middle of a label's ink is from the grid's edge on its side.
const inkMiddle = (placed, side, text) => {
  const at = placed.find((p) => p.side === side && p.text === text)
  const size = 64
  const width = 2 * size
  const height = 3 * size
  const ink = { left: at.x - LOPSIDED_INK.left, right: at.x + LOPSIDED_INK.right, top: at.y - LOPSIDED_INK.ascent, bottom: at.y + LOPSIDED_INK.descent }
  const middle = { x: (ink.left + ink.right) / 2, y: (ink.top + ink.bottom) / 2 }
  return { top: -middle.y, bottom: middle.y - height, left: -middle.x, right: middle.x - width }[side]
}
const placedReaching = (reach) => placed64({ rows: 3, cols: 2 }, { row: 1, col: 0 }, ALL_SIDES, undefined, reach)

test('labelPlacements: a side whose drawing reaches past the grid has its band and labels wholly beyond it', () => {
  const reach = { top: 32, bottom: 20, left: 7, right: 50 }
  const placed = placedReaching(reach)
  for (const [side, text] of [['top', '1'], ['bottom', '2'], ['left', '1'], ['right', '2']]) {
    assert.equal(inkMiddle(placed, side, text), reach[side] + BAND / 2, `${side}: the ink is centred on the band beyond its drawing`)
  }
  const rects = bandRects({ rows: 3, cols: 2 }, 64, ALL_SIDES, BAND, reach)
  const at = (side) => rects.find((r) => r.side === side)
  assert.equal(at('top').y, -reach.top - BAND)
  assert.equal(at('bottom').y, 3 * 64 + reach.bottom)
  assert.equal(at('left').x, -reach.left - BAND)
  assert.equal(at('right').x, 2 * 64 + reach.right)
})

test('labelPlacements: a side moves out as one line, and the other sides keep their place', () => {
  const placed = placedReaching({ top: 0, bottom: 0, left: 30, right: 0 })
  const base = placedFor(ALL_SIDES)
  const left = placed.filter((p) => p.side === 'left')
  assert.equal(new Set(left.map((p) => p.x)).size, 1, 'the left labels share one x')
  assert.deepEqual(placed.filter((p) => p.side !== 'left'), base.filter((p) => p.side !== 'left'))
  assert.deepEqual(left.map((p) => p.y), base.filter((p) => p.side === 'left').map((p) => p.y))
})

test('labelPlacements and bandRects: no reach, a reach inside the grid margin and an omitted reach all leave every label and band where it was', () => {
  const base = placedFor(ALL_SIDES)
  const bands = bandRects({ rows: 3, cols: 2 }, 64, ALL_SIDES, BAND)
  assert.deepEqual(placedReaching(undefined), base)
  assert.deepEqual(placedReaching({ top: 0, bottom: 0, left: 0, right: 0 }), base)
  assert.deepEqual(placedReaching({ top: -12, bottom: -1, left: -64, right: -0.5 }), base)
  assert.deepEqual(bandRects({ rows: 3, cols: 2 }, 64, ALL_SIDES, BAND, { top: -12, bottom: -1, left: -64, right: -0.5 }), bands)
})

test('pairedReach: how far each pair of opposite sides stands out for the boxes drawn, the grid being rows by cols cells of the given size', () => {
  const boxes = [{ x: -28, y: -31, width: 633, height: 638 }, { x: -32, y: -32, width: 640, height: 640 }]
  assert.deepEqual(pairedReach(boxes, { rows: 9, cols: 9 }, 64), { top: 32, bottom: 32, left: 32, right: 32 })
  assert.deepEqual(pairedReach([{ x: 10, y: 10, width: 700, height: 20 }], { rows: 9, cols: 9 }, 64), { top: -10, bottom: -10, left: 134, right: 134 })
})

test('pairedReach: nothing drawn reaches nowhere, and an empty box counts for nothing', () => {
  assert.deepEqual(pairedReach([], { rows: 9, cols: 9 }, 64), { top: 0, bottom: 0, left: 0, right: 0 })
  assert.deepEqual(pairedReach([{ x: 0, y: 0, width: 0, height: 0 }], { rows: 9, cols: 9 }, 64), { top: 0, bottom: 0, left: 0, right: 0 })
})

test('pairedReach: a box with no thickness still counts, the furthest box on either side of a pair wins, and the right and bottom are measured against columns and rows', () => {
  const grid = { rows: 3, cols: 5 }
  assert.deepEqual(pairedReach([{ x: -1, y: -9, width: 100, height: 0 }], grid, 10), { top: 9, bottom: 9, left: 49, right: 49 })
  const boxes = [{ x: -5, y: -1, width: 70, height: 33 }, { x: -2, y: -8, width: 53, height: 20 }, { x: -1, y: 0, width: 66, height: 40 }]
  assert.deepEqual(pairedReach(boxes, grid, 10), { top: 10, bottom: 10, left: 15, right: 15 })
})

test('pairedReach: opposite sides take the larger of their two reaches, so a drawing past three sides of an 8x8 puts the fourth out as far', () => {
  assert.deepEqual(pairedReach([{ x: -64, y: -64, width: 576, height: 640 }], { rows: 8, cols: 8 }, 64), { top: 64, bottom: 64, left: 64, right: 64 })
  assert.deepEqual(pairedReach([{ x: -3, y: -32, width: 151, height: 214 }], { rows: 3, cols: 2 }, 64), { top: 32, bottom: 32, left: 20, right: 20 })
})

// The selection highlight: on every side that is on, a square box filling the label band's whole cell for each row and each column that holds a selected
// cell: the cell's whole length along the side and the band's whole depth across it, with no inset and no radius.
const selectionFor = (cells, sides, reach) => selectionBands(cells, 64, bandRects({ rows: 3, cols: 2 }, 64, sides, BAND, reach), sideLabels({ rows: 3, cols: 2 }, { row: 0, col: 0 }))
const bySide = (bands) => Object.fromEntries(bands.map((band) => [band.side, band]))
const near = (actual, expected, message) => assert.ok(Math.abs(actual - expected) < 1e-9, `${message}: ${actual} is not ${expected}`)
const along = (band) => (band.side === 'top' || band.side === 'bottom' ? band.x : band.y)

test('selectionBands: one cell selected bands its row and its column once on each side that is on, none for a side that is off', () => {
  assert.deepEqual(selectionFor([{ row: 1, col: 1 }], ALL_SIDES).map((b) => b.side), ['top', 'bottom', 'left', 'right'])
  assert.deepEqual(selectionFor([{ row: 1, col: 1 }], { top: true, bottom: false, left: true, right: false }).map((b) => b.side), ['top', 'left'])
  assert.deepEqual(selectionFor([{ row: 1, col: 1 }], { top: false, bottom: false, left: false, right: false }), [])
})

test('selectionBands: nothing selected bands nothing', () => {
  assert.deepEqual(selectionFor([], ALL_SIDES), [])
})

test('selectionBands: several cells band every row and every column they hold, each once', () => {
  const cells = [{ row: 0, col: 0 }, { row: 0, col: 1 }, { row: 2, col: 1 }, { row: 2, col: 0 }, { row: 0, col: 1 }]
  const bands = selectionFor(cells, ALL_SIDES)
  const on = (side) => bands.filter((b) => b.side === side).map(along).sort((a, b) => a - b)
  assert.deepEqual(on('top'), [0, 64])
  assert.deepEqual(on('bottom'), [0, 64])
  assert.deepEqual(on('left'), [0, 128])
  assert.deepEqual(on('right'), [0, 128])
})

test('selectionBands: a top band is its whole column\'s width and a left band its whole row\'s height', () => {
  const { top, bottom, left, right } = bySide(selectionFor([{ row: 2, col: 1 }], ALL_SIDES))
  for (const band of [top, bottom]) {
    near(band.x, 64, `${band.side} x`)
    near(band.width, 64, `${band.side} width`)
  }
  for (const band of [left, right]) {
    near(band.y, 128, `${band.side} y`)
    near(band.height, 64, `${band.side} height`)
  }
})

test('selectionBands: a band is the label band\'s whole depth with no inset, wherever the band is on its side', () => {
  const reach = { top: 0, bottom: 7, left: 11, right: 0 }
  const bands = bySide(selectionFor([{ row: 0, col: 0 }], ALL_SIDES, reach))
  const labelBand = Object.fromEntries(bandRects({ rows: 3, cols: 2 }, 64, ALL_SIDES, BAND, reach).map((rect) => [rect.side, rect]))
  for (const side of ['top', 'bottom']) {
    near(bands[side].y, labelBand[side].y, `${side} y`)
    near(bands[side].height, labelBand[side].height, `${side} height`)
  }
  for (const side of ['left', 'right']) {
    near(bands[side].x, labelBand[side].x, `${side} x`)
    near(bands[side].width, labelBand[side].width, `${side} width`)
  }
})

// The last-press mark: where the pen put a press, in cell units from the grid's top left (a cell's middle is at .5, its edges at whole numbers).
const GRID9 = { rows: 9, cols: 9 }
const sorted = (cells) => cells.map(({ row, col }) => [row, col]).sort((a, b) => a[0] - b[0] || a[1] - b[1])

test('cellMiddle: a cell\'s middle is at .5 in both', () => {
  assert.deepEqual(cellMiddle({ row: 3, col: 4 }), { r: 3.5, c: 4.5 })
})

test('penSpot: an edge X, SudokuPad\'s or Pen Tool Extras\', is the middle of its edge', () => {
  assert.deepEqual(penSpot({ row: 3, col: 4 }, '3', 9), { r: 3.5, c: 5 }, 'right edge')
  assert.deepEqual(penSpot({ row: 3, col: 4 }, '4', 9), { r: 4, c: 4.5 }, 'bottom edge')
  assert.deepEqual(penSpot({ row: 3, col: 0 }, 'b', 9), { r: 3.5, c: 0 }, 'left border edge')
  assert.deepEqual(penSpot({ row: 0, col: 4 }, 'c', 9), { r: 0, c: 4.5 }, 'top border edge')
  assert.deepEqual(penSpot({ row: 3, col: 4 }, 'h', 9), { r: 3.5, c: 5 }, 'Pen Tool Extras\' arrow on the right edge')
})

test('penSpot: a Pen Tool Extras corner mark is its corner, not the cell it is stored on', () => {
  assert.deepEqual(penSpot({ row: 3, col: 3 }, 'u', 9), { r: 4, c: 4 })
  assert.deepEqual(penSpot({ row: 0, col: 4 }, 'w', 9), { r: 0, c: 4 })
})

test('penSpot: a cell mark, or a value no script knows, has no spot: the cell pressed stands', () => {
  for (const value of ['5', '6', 'z', '!']) assert.equal(penSpot({ row: 2, col: 2 }, value, 9), null, value)
})

test('cellsTouching: a cell\'s middle is that cell alone', () => {
  assert.deepEqual(sorted(cellsTouching({ r: 3.5, c: 4.5 }, GRID9)), [[3, 4]])
})

test('cellsTouching: an inner edge is the two cells either side of it', () => {
  assert.deepEqual(sorted(cellsTouching({ r: 3.5, c: 5 }, GRID9)), [[3, 4], [3, 5]])
  assert.deepEqual(sorted(cellsTouching({ r: 4, c: 4.5 }, GRID9)), [[3, 4], [4, 4]])
})

test('cellsTouching: an inner corner is its four cells, two rows and two columns', () => {
  assert.deepEqual(sorted(cellsTouching({ r: 2, c: 2 }, GRID9)), [[1, 1], [1, 2], [2, 1], [2, 2]])
})

test('cellsTouching: an edge on the grid\'s border is the one cell it belongs to, and an outer corner its one cell', () => {
  assert.deepEqual(sorted(cellsTouching({ r: 3.5, c: 0 }, GRID9)), [[3, 0]])
  assert.deepEqual(sorted(cellsTouching({ r: 0, c: 4.5 }, GRID9)), [[0, 4]])
  assert.deepEqual(sorted(cellsTouching({ r: 3.5, c: 9 }, GRID9)), [[3, 8]])
  assert.deepEqual(sorted(cellsTouching({ r: 9, c: 9 }, GRID9)), [[8, 8]])
  assert.deepEqual(sorted(cellsTouching({ r: 0, c: 4 }, GRID9)), [[0, 3], [0, 4]], 'a corner on the top border is two cells')
})

test('iconHtml: one joined L band with white 1 and 2 across and down, a 2x2 of fainter cells in its angle, and the menu arrow', () => {
  const html = iconHtml()
  const texts = [...html.matchAll(/<text x="([\d.]+)" y="([\d.]+)"[^>]*>(\d)<\/text>/g)].map(([, x, y, digit]) => ({ x: +x, y: +y, digit }))
  assert.deepEqual(texts.map((t) => t.digit), ['1', '2', '1', '2'], 'four numbers, no corner number and no third column')
  assert.ok(texts[0].y < texts[2].y && texts[0].x > texts[2].x, 'the first two run across the top, the last two down the left')
  const [, bandGroup, bandPath] = html.match(/<g fill="(currentColor)"><path data-id="band" d="([^"]*)"\/><\/g>/) || []
  assert.ok(bandGroup, 'the band is one filled shape')
  assert.equal((bandPath.match(/M/g) || []).length, 1, 'one outline with no hole')
  assert.equal((bandPath.match(/Z/g) || []).length, 1, 'closed')
  assert.match(bandPath, /V23H23V/, 'the outline turns the inner corner at (23, 23), so the strips meet in a filled corner square')
  const cells = [...html.matchAll(/<rect data-id="cell" x="([\d.]+)" y="([\d.]+)"/g)].map(([, x, y]) => [x, y])
  assert.equal(cells.length, 4)
  assert.equal(new Set(cells.map(([x]) => x)).size, 2, 'two columns of cells')
  assert.equal(new Set(cells.map(([, y]) => y)).size, 2, 'two rows of cells')
  assert.match(html, /<g fill="none" stroke="currentColor" stroke-width="2" opacity="\.55">(<rect data-id="cell"[^>]*\/>){4}<\/g>/, 'the cells are fainter than the band')
  assert.match(html, /<g style="fill:var\(--agl-icon-ink,#fff\)[^>]*>(<text[^>]*>\d<\/text>){4}<\/g>/, 'the numbers are white unless a dark page sets the ink')
  assert.match(html, /data-role="switch"/, 'the switch showButtonState redraws')
  assert.match(html, /data-role="menu"/, 'the corner arrow stays')
})

// The selected cells' name in the top-left corner (#1335), counted from the r1c1 cell as the labels are.
const R1C1 = { row: 0, col: 0 }
const at = (...pairs) => pairs.map(([row, col]) => ({ row, col }))

test('the dialog names the corner name "Name selected cells in the top-left corner", and it is off and kept under its own key', () => {
  assert.equal(OPTION_NAMES.nameSelected, 'Name selected cells in the top-left corner')
  const store = fakeStore()
  saveSettings(store, { ...DEFAULT_SETTINGS, nameSelected: true })
  assert.deepEqual(store.data, { AdjustableGridLabels_nameSelected: { v: 0, data: true } })
  assert.equal(readSettings(store).nameSelected, true)
  assert.equal(quietly(() => readSettings(fakeStore({ AdjustableGridLabels_nameSelected: { v: 0, data: 'yes' } }))).result.nameSelected, false)
  assert.deepEqual(pastedSettings(JSON.stringify({ AdjustableGridLabels_nameSelected: true }), READERS).values, { AdjustableGridLabels_nameSelected: true })
})

const nameOf = (cells, r1c1, labelling) => cellsName(cells, sideLabels({ rows: 12, cols: 12 }, r1c1, labelling))

test('cellsName: one cell is rNcN, counted from the r1c1 cell', () => {
  assert.equal(nameOf(at([2, 4]), R1C1), 'r3c5')
  assert.equal(nameOf(at([2, 4]), { row: 1, col: 1 }), 'r2c4')
  assert.equal(nameOf(at([0, 0]), { row: 1, col: 1 }), 'r0c0')
})

test('cellsName: cells in one row are the row and their columns, in one column the rows and the column, each sorted', () => {
  assert.equal(nameOf(at([2, 6], [2, 4], [2, 5]), R1C1), 'r3c567')
  assert.equal(nameOf(at([6, 4], [2, 4], [4, 4]), R1C1), 'r357c5')
})

test('cellsName: any other set is a count, a block included; nothing is empty', () => {
  assert.equal(nameOf(at([0, 0], [1, 1]), R1C1), '2 cells')
  assert.equal(nameOf(at([0, 0], [0, 1], [1, 0], [1, 1]), R1C1), '4 cells')
  assert.equal(nameOf([], R1C1), '')
})

test('cellsName: labels that are not one digit are joined with commas, so r1c9,10 is not read as r1c910', () => {
  assert.equal(nameOf(at([0, 8], [0, 9], [0, 10]), R1C1), 'r1c9,10,11')
  assert.equal(nameOf(at([8, 0], [9, 0]), R1C1), 'r9,10c1')
  assert.equal(nameOf(at([0, 0], [0, 1], [0, 2]), { row: 0, col: 2 }), 'r1c-1,0,1')
})

test('cornerBox: the square where the top and left bands meet, from the top band\'s top and the left band\'s left to the grid\'s corner', () => {
  const bands = bandRects({ rows: 3, cols: 2 }, 64, ALL_SIDES, BAND, { top: 5, left: 2 })
  assert.deepEqual(cornerBox(bands), { x: -(2 + BAND), y: -(5 + BAND), width: BAND, height: BAND }, 'the bands\' own corner, not the drawing\'s area out to the grid')
  const two = bandRects({ rows: 3, cols: 2 }, 64, { top: true, left: true, bottom: false, right: false }, BAND)
  assert.deepEqual(cornerBox(two), { x: -BAND, y: -BAND, width: BAND, height: BAND })
})

test('cornerBox: no top or no left band has no corner', () => {
  assert.equal(cornerBox(bandRects({ rows: 3, cols: 2 }, 64, { top: true, left: false, bottom: true, right: true }, BAND)), null)
  assert.equal(cornerBox([]), null)
})

// A canvas-like ink: each character 10 wide at font size 20, 14 high, so the ink scales with the font size asked for.
const inkAt = (size) => (text) => ({ left: size * 0.1, right: text.length * size / 2, ascent: size * 0.7, descent: size * 0.2 })

test('cornerName: a short name is drawn at the cap of the label\'s size, centred in the corner on its ink', () => {
  const box = { x: -48, y: -48, width: 48, height: 48 }
  const placed = cornerName('r1c1', box, 20, inkAt(20))
  assert.equal(placed.text, 'r1c1')
  assert.equal(placed.size, 20 * 0.62)
  const ink = inkAt(placed.size)('r1c1')
  near(placed.x + (ink.right - ink.left) / 2, -24, 'ink middle across')
  near(placed.y - (ink.ascent - ink.descent) / 2, -24, 'ink middle down')
})

test('cornerName: a long name is made small enough that its ink fits inside the corner with room to spare', () => {
  const box = { x: -48, y: -48, width: 48, height: 48 }
  const short = cornerName('r1c1', box, 20, inkAt(20))
  const long = cornerName('r10c10,11,12', box, 20, inkAt(20))
  assert.ok(long.size < short.size)
  const ink = inkAt(long.size)('r10c10,11,12')
  assert.ok(ink.left + ink.right <= box.width * 0.9 + 1e-9)
})

test('cornerName: a corner that is short and wide is limited by its height', () => {
  const wide = { x: -200, y: -10, width: 200, height: 10 }
  const placed = cornerName('r1c1', wide, 20, inkAt(20))
  const ink = inkAt(placed.size)('r1c1')
  assert.ok(placed.size < 20 * 0.62, 'under the cap')
  near(ink.ascent + ink.descent, 10 * 0.9, 'the ink takes 90% of the height')
})

test('cornerName: nothing to name draws nothing', () => {
  assert.equal(cornerName('', { x: -48, y: -48, width: 48, height: 48 }, 20, inkAt(20)), null)
})

const LETTERS = { letters: true }

test('sideLabels with letters: a ring of 0 alone stays 0, and a -1 or lower turns every label before 1, 0 included, into letters from A (#1345)', () => {
  const grid = { rows: 11, cols: 11 }
  assert.deepEqual(sideLabels(grid, { row: 1, col: 1 }, LETTERS).rows.slice(0, 3), ['0', '1', '2'])
  assert.deepEqual(sideLabels(grid, { row: 2, col: 2 }, LETTERS).rows.slice(0, 4), ['A', 'B', '1', '2'])
  assert.deepEqual(sideLabels(grid, { row: 4, col: 4 }, LETTERS).cols.slice(0, 5), ['A', 'B', 'C', 'D', '1'])
})

test('sideLabels with letters: rows and columns are decided apart, and labels past the far end stay numbers', () => {
  const labels = sideLabels({ rows: 12, cols: 12 }, { row: 2, col: 1 }, LETTERS)
  assert.deepEqual(labels.rows.slice(0, 3), ['A', 'B', '1'])
  assert.deepEqual(labels.cols.slice(0, 3), ['0', '1', '2'])
  assert.deepEqual(labels.rows.slice(-3), ['8', '9', '10'])
})

test('sideLabels: without letters a ring reads 0, -1 and so on, as before', () => {
  assert.deepEqual(sideLabels({ rows: 4, cols: 4 }, { row: 3, col: 3 }).rows, ['-2', '-1', '0', '1'])
  assert.deepEqual(sideLabels({ rows: 4, cols: 4 }, { row: 3, col: 3 }, { letters: false }).rows, ['-2', '-1', '0', '1'])
})

test('sideLabels with letters: a ring past Z goes on as a spreadsheet\'s columns do', () => {
  const rows = sideLabels({ rows: 30, cols: 1 }, { row: 28, col: 0 }, LETTERS).rows
  assert.deepEqual([rows[0], rows[25], rows[26], rows[27], rows[28]], ['A', 'Z', 'AA', 'AB', '1'])
})

test('sideLabels with a range: rows and columns outside it have no label, the letters still decided over the whole grid (#1346)', () => {
  const range = { row1: 1, col1: 1, row2: 4, col2: 8 }
  const labels = sideLabels({ rows: 9, cols: 12 }, { row: 2, col: 2 }, { letters: true, range })
  assert.deepEqual(labels.rows, ['', 'B', '1', '2', '3', '', '', '', ''])
  assert.deepEqual(labels.cols.slice(0, 4), ['', 'B', '1', '2'])
  assert.deepEqual(labels.cols.slice(9), ['', '', ''], 'columns 10 to 12 have none')
})

test('sideLabels with no range labels every row and column', () => {
  assert.deepEqual(sideLabels({ rows: 9, cols: 12 }, { row: 0, col: 0 }, { range: null }).cols.length, 12)
  assert.deepEqual(sideLabels({ rows: 9, cols: 12 }, { row: 0, col: 0 }, { range: null }).cols.filter((label) => label === ''), [])
})

test('labelPlacements: with a range no label is drawn for a row or column outside it, and the others keep their place (#1346)', () => {
  const range = { row1: 0, col1: 0, row2: 2, col2: 0 }
  const all = placed64({ rows: 3, cols: 2 }, { row: 0, col: 0 }, ALL_SIDES)
  const cut = placed64({ rows: 3, cols: 2 }, { row: 0, col: 0 }, ALL_SIDES, undefined, {}, { range })
  assert.deepEqual(cut, all.filter((label) => !(['top', 'bottom'].includes(label.side) && label.text === '2')))
  assert.equal(cut.length, all.length - 2)
})

test('labelPlacements with letters: a label is a letter where the ring is deeper than 0', () => {
  const placed = placed64({ rows: 3, cols: 1 }, { row: 2, col: 0 }, { left: true }, undefined, {}, LETTERS)
  assert.deepEqual(placed.map(({ text }) => text), ['A', 'B', '1'])
})

test('selectionBands: a row or column with no label gets no band, the other axis keeps its own (#1346)', () => {
  const bands = bandRects({ rows: 3, cols: 3 }, 64, ALL_SIDES, BAND)
  const labels = sideLabels({ rows: 3, cols: 3 }, { row: 0, col: 0 }, { range: { row1: 0, col1: 0, row2: 2, col2: 1 } })
  const made = selectionBands(at([1, 2]), 64, bands, labels)
  assert.deepEqual(made.map(({ side }) => side).sort(), ['left', 'right'], 'the row is labelled and the column is not')
})

test('cellsName with letters: the name follows the labels as drawn, rAc5 and not r0c5 (#1345)', () => {
  assert.equal(nameOf(at([0, 4]), { row: 2, col: 0 }, LETTERS), 'rAc5')
  assert.equal(nameOf(at([0, 4], [1, 4]), { row: 2, col: 0 }, LETTERS), 'rABc5')
  assert.equal(nameOf(at([0, 4]), { row: 1, col: 0 }, LETTERS), 'r0c5', 'a lone 0 stays 0')
})

test('cellsName with a range: a cell outside it is left out of the name, and none inside leaves the corner empty (#1346)', () => {
  const range = { row1: 0, col1: 0, row2: 8, col2: 8 }
  assert.equal(nameOf(at([2, 4], [2, 10]), R1C1, { range }), 'r3c5')
  assert.equal(nameOf(at([2, 10]), R1C1, { range }), '')
  assert.equal(nameOf(at([2, 4], [3, 10], [4, 11]), R1C1, { range }), 'r3c5')
})

test('the settings: Letters is kept under its own key, off as no key, and a malformed value reads as off', () => {
  const store = fakeStore()
  saveSettings(store, { ...DEFAULT_SETTINGS, letters: true })
  assert.deepEqual(store.data, { AdjustableGridLabels_letters: { v: 0, data: true } })
  assert.equal(readSettings(store).letters, true)
  assert.equal(quietly(() => readSettings(fakeStore({ AdjustableGridLabels_letters: { v: 0, data: 'yes' } }))).result.letters, false)
  assert.deepEqual(pastedSettings(JSON.stringify({ AdjustableGridLabels_letters: true }), READERS).values, { AdjustableGridLabels_letters: true })
  assert.equal(OPTION_NAMES.letters, 'Letters for the labels before 1')
})

test('savedLabelledRange: two corners of whole numbers, first no later than last, are a range, and anything else is none', () => {
  const good = { row1: 0, col1: 0, row2: 8, col2: 8 }
  assert.deepEqual(savedLabelledRange(good), good)
  assert.deepEqual(savedLabelledRange({ row1: 2, col1: 3, row2: 2, col2: 3 }), { row1: 2, col1: 3, row2: 2, col2: 3 })
  for (const bad of [null, undefined, 3, [], {}, { row1: 0, col1: 0, row2: 8 }, { ...good, extra: 1 }, { ...good, row1: 9 }, { ...good, col1: 9 }, { ...good, row2: -1 }, { ...good, col2: 1.5 }, { ...good, row1: '0' }]) {
    assert.equal(savedLabelledRange(bad), undefined, JSON.stringify(bad))
  }
})

test('labelledRangeIn: a range the grid has both corners of stands, one outside it reads as no range', () => {
  const range = { row1: 0, col1: 0, row2: 8, col2: 8 }
  assert.deepEqual(labelledRangeIn(range, { rows: 9, cols: 12 }), range)
  assert.equal(labelledRangeIn(range, { rows: 8, cols: 12 }), null)
  assert.equal(labelledRangeIn(range, { rows: 9, cols: 8 }), null)
  assert.equal(labelledRangeIn(undefined, { rows: 9, cols: 12 }), null)
})

test('saveLabelledRange, loadLabelledRange and forgetLabelledRange: a puzzle\'s range is its own envelope and index, apart from its pick', () => {
  const store = fakeStore()
  const range = { row1: 0, col1: 0, row2: 8, col2: 8 }
  savePick(store, 'a', { row: 1, col: 1 })
  saveLabelledRange(store, 'a', range)
  assert.deepEqual(store.data[RANGE_PREFIX + 'a'], { v: 0, data: range })
  assert.deepEqual(store.data[RANGE_INDEX_KEY], ['a'])
  assert.deepEqual(loadLabelledRange(store, 'a'), range)
  assert.equal(loadLabelledRange(store, 'b'), undefined)
  forgetLabelledRange(store, 'a')
  assert.equal(loadLabelledRange(store, 'a'), undefined)
  assert.equal(RANGE_INDEX_KEY in store.data, false)
  assert.deepEqual(loadPick(store, 'a'), { row: 1, col: 1 }, 'Reset of the range leaves the pick')
  forgetPick(store, 'a')
  assert.deepEqual(store.data, {})
})

test('loadLabelledRange: a malformed saved range reads as none and is kept aside', () => {
  const store = fakeStore({ [RANGE_PREFIX + 'a']: { v: 0, data: { row1: 5, col1: 0, row2: 1, col2: 8 } } })
  const { result, warnings } = quietly(() => loadLabelledRange(store, 'a'))
  assert.equal(result, undefined)
  assert.equal(RANGE_PREFIX + 'a_unreadable' in store.data, true)
  assert.equal(warnings.length, 1)
})

test('saveLabelledRange: the 51st puzzle with a range drops the oldest puzzle\'s range only', () => {
  const store = fakeStore()
  const ids = Array.from({ length: 51 }, (_, i) => `p${i + 1}`)
  savePick(store, 'p1', { row: 1, col: 1 })
  ids.forEach((id) => saveLabelledRange(store, id, { row1: 0, col1: 0, row2: 1, col2: 1 }))
  assert.deepEqual(store.data[RANGE_INDEX_KEY], ids.slice(1))
  assert.equal(RANGE_PREFIX + 'p1' in store.data, false)
  assert.deepEqual(loadPick(store, 'p1'), { row: 1, col: 1 })
})

test('cellsName with a range: the count is of the cells inside it, a cut-off cell not counted (#1346)', () => {
  const range = { row1: 0, col1: 0, row2: 8, col2: 8 }
  assert.equal(nameOf(at([0, 0], [1, 1], [2, 10]), R1C1, { range }), '2 cells')
})

test('cellsName and selectionBands: a row or column with no label yet, as before the first draw, counts as unlabelled and throws nothing', () => {
  const none = { rows: [], cols: [] }
  assert.equal(cellsName(at([0, 0]), none), '')
  assert.deepEqual(selectionBands(at([0, 0]), 64, bandRects({ rows: 1, cols: 1 }, 64, ALL_SIDES, BAND), none), [])
})

test('rangeOfCells: two cells in either order are the first and the last corner of the rectangle between them', () => {
  const range = { row1: 2, col1: 7, row2: 6, col2: 9 }
  assert.deepEqual(rangeOfCells({ row: 6, col: 7 }, { row: 2, col: 9 }), range)
  assert.deepEqual(rangeOfCells({ row: 2, col: 9 }, { row: 6, col: 7 }), range)
})
