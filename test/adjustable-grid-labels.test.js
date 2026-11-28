'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { labelOf, r1c1OfRange, sideLabels, labelPlacements, hoverBands, DARK_PAGE_VAR, drawnReach, GROUP_ID, R1C1_ROW_ATTR, R1C1_COL_ATTR, lackingInternals, FEATURES, DEFAULT_SETTINGS, SIZE_RANGE, readSettings, saveSettings, buildCss, copiedSettings, pastedSettings, READERS, r1c1For, savedPick, cellAtPoint, loadPick, savePick, forgetPick, PICK_PREFIX, PICK_INDEX_KEY, ROW_BUTTON_RULES } = require('../adjustable-grid-labels.user.js')
const { fakeStore, quietly } = require('./fake-store.js')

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
const placedFor = (sides, ink = () => LOPSIDED_INK) => labelPlacements({ rows: 3, cols: 2 }, { row: 1, col: 0 }, 64, sides, ink)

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

test('labelPlacements: each label\'s ink is the same gap from the grid on all four sides, and centred on its row or column', () => {
  const size = 64
  const width = 2 * size
  const height = 3 * size
  const placed = placedFor(ALL_SIDES)
  const at = (side, text) => placed.find((p) => p.side === side && p.text === text)
  // Ink box of a label drawn from its start at x on the baseline y.
  const ink = ({ x, y }) => ({ left: x - LOPSIDED_INK.left, right: x + LOPSIDED_INK.right, top: y - LOPSIDED_INK.ascent, bottom: y + LOPSIDED_INK.descent })
  const gaps = {
    top: -ink(at('top', '1')).bottom,
    bottom: ink(at('bottom', '1')).top - height,
    left: -ink(at('left', '1')).right,
    right: ink(at('right', '1')).left - width
  }
  const near = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-9, `${what}: ${a} is not ${b}`)
  for (const side of ['bottom', 'left', 'right']) near(gaps[side], gaps.top, `${side} gap`)
  assert.ok(gaps.top > 0 && gaps.top < 16, `the gap ${gaps.top} is outside the grid and inside SudokuPad's 16-unit margin`)
  const middle = (box) => ({ x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 })
  near(middle(ink(at('top', '1'))).x, 0.5 * size, 'top 1 across')
  near(middle(ink(at('bottom', '2'))).x, 1.5 * size, 'bottom 2 across')
  near(middle(ink(at('left', '1'))).y, 1.5 * size, 'left 1 down')
  near(middle(ink(at('right', '2'))).y, 2.5 * size, 'right 2 down')
})

test('labelPlacements: a wider label reaches further out, never into the grid', () => {
  const wide = (text) => (text.length > 1 ? { left: 0, right: 16, ascent: 10, descent: 0 } : { left: 0, right: 8, ascent: 10, descent: 0 })
  const placed = labelPlacements({ rows: 11, cols: 11 }, { row: 1, col: 1 }, 64, ALL_SIDES, wide)
  const at = (side, text) => placed.find((p) => p.side === side && p.text === text)
  assert.equal(at('left', '10').x + 16, at('left', '1').x + 8, 'the two right edges line up')
  assert.equal(at('right', '10').x, at('right', '1').x, 'the two left edges line up')
  assert.ok(at('left', '10').x < at('left', '1').x, 'on the left the wider label starts further out')
  assert.ok(at('right', '10').x + 16 > at('right', '1').x + 8, 'on the right the wider label ends further out')
  assert.ok(at('left', '10').x + 16 < 0, 'the wider left label ends before the grid')
  assert.ok(at('right', '10').x > 11 * 64, 'the wider right label starts past the grid')
})

test('the settings: Show labels and all four sides on, and the font size SudokuPad\'s own', () => {
  assert.deepEqual(DEFAULT_SETTINGS, { show: true, top: true, bottom: true, left: true, right: true, size: 100 })
  assert.deepEqual(readSettings(fakeStore()), DEFAULT_SETTINGS)
  assert.match(buildCss(DEFAULT_SETTINGS.size), /font-size: 0\.9rem;/)
  assert.match(buildCss(150), /font-size: 1\.35rem;/)
})

test('the settings read back what was saved, each in its envelope, and a default saves as no key', () => {
  const store = fakeStore()
  saveSettings(store, { ...DEFAULT_SETTINGS, show: false, left: false, size: 130 })
  assert.deepEqual(store.data, {
    AdjustableGridLabels_show: { v: 0, data: false },
    AdjustableGridLabels_left: { v: 0, data: false },
    AdjustableGridLabels_fontSize: { v: 0, data: 130 }
  })
  assert.deepEqual(readSettings(store), { ...DEFAULT_SETTINGS, show: false, left: false, size: 130 })
  saveSettings(store, DEFAULT_SETTINGS)
  assert.deepEqual(store.data, {})
})

test('a malformed saved setting reads as its default, the others stand, and the bad value is kept aside', () => {
  const store = fakeStore({
    AdjustableGridLabels_top: { v: 0, data: 'no' },
    AdjustableGridLabels_fontSize: { v: 0, data: 105 },
    AdjustableGridLabels_show: 'off',
    AdjustableGridLabels_right: { v: 0, data: false }
  })
  const { result, warnings } = quietly(() => readSettings(store))
  assert.deepEqual(result, { ...DEFAULT_SETTINGS, right: false })
  assert.deepEqual(store.data.AdjustableGridLabels_top_unreadable, { v: 0, data: 'no' })
  assert.deepEqual(store.data.AdjustableGridLabels_fontSize_unreadable, { v: 0, data: 105 })
  assert.equal(warnings.length, 3, warnings.join('\n'))
})

test('the font size takes the slider\'s steps only', () => {
  const size = (data) => quietly(() => readSettings(fakeStore({ AdjustableGridLabels_fontSize: { v: 0, data } }))).result.size
  assert.equal(size(SIZE_RANGE.min), SIZE_RANGE.min)
  assert.equal(size(SIZE_RANGE.max), SIZE_RANGE.max)
  for (const bad of [SIZE_RANGE.min - SIZE_RANGE.step, SIZE_RANGE.max + SIZE_RANGE.step, 105, '100', null, 1.5]) assert.equal(size(bad), 100, JSON.stringify(bad))
})

test('Copy settings writes every setting by its key, and Paste takes good values and skips bad ones', () => {
  const copied = JSON.parse(copiedSettings(fakeStore({ AdjustableGridLabels_bottom: { v: 0, data: false } })))
  assert.deepEqual(copied, {
    AdjustableGridLabels_show: true,
    AdjustableGridLabels_top: true,
    AdjustableGridLabels_bottom: false,
    AdjustableGridLabels_left: true,
    AdjustableGridLabels_right: true,
    AdjustableGridLabels_fontSize: 100
  })
  const { values, skipped } = pastedSettings(JSON.stringify({ AdjustableGridLabels_show: false, AdjustableGridLabels_top: 'yes', AdjustableGridLabels_fontSize: 120 }), READERS)
  assert.deepEqual(values, { AdjustableGridLabels_show: false, AdjustableGridLabels_fontSize: 120 })
  assert.equal(skipped, 1)
})

test('the r1c1 row\'s buttons take the shared dialog\'s footer button rules, Save\'s own excepted', () => {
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
  const Framework = { getData () {}, setData () {}, removeData () {}, addSetting () {}, showDialog () {}, closeDialog () {}, app: { svgRenderer: { getElem () {}, constructor: { CellSize: 64 } } } }
  assert.deepEqual([...lackingInternals(FEATURES, { Framework, app: { puzzle: { on () {} } } })], [['app.puzzle.getMinMaxRC', ['labels']]])
})

test('a SudokuPad with no removeData turns the settings and the pick off, and leaves the labels on', () => {
  const Framework = { getData () {}, setData () {}, addSetting () {}, showDialog () {}, closeDialog () {}, app: { svgRenderer: { getElem () {}, constructor: { CellSize: 64 } } } }
  assert.deepEqual([...lackingInternals(FEATURES, { Framework, app: { puzzle: { on () {}, getMinMaxRC () {} } } })], [['Framework.removeData', ['settings', 'pick']]])
})

test('a SudokuPad with no showDialog turns the settings off, and only them', () => {
  const Framework = { getData () {}, setData () {}, removeData () {}, addSetting () {}, closeDialog () {}, app: { svgRenderer: { getElem () {}, constructor: { CellSize: 64 } } } }
  assert.deepEqual([...lackingInternals(FEATURES, { Framework, app: { puzzle: { on () {}, getMinMaxRC () {} } } })], [['Framework.showDialog', ['settings']]])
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

const inkGap = (placed, side, text, reach = 0) => {
  const at = placed.find((p) => p.side === side && p.text === text)
  const size = 64
  const width = 2 * size
  const height = 3 * size
  const ink = { left: at.x - LOPSIDED_INK.left, right: at.x + LOPSIDED_INK.right, top: at.y - LOPSIDED_INK.ascent, bottom: at.y + LOPSIDED_INK.descent }
  return { top: -ink.bottom, bottom: ink.top - height, left: -ink.right, right: ink.left - width }[side] - reach
}
const placedReaching = (reach) => labelPlacements({ rows: 3, cols: 2 }, { row: 1, col: 0 }, 64, ALL_SIDES, () => LOPSIDED_INK, reach)

test('labelPlacements: a side whose drawing reaches past the grid has its labels wholly beyond it, by the usual gap', () => {
  const usual = inkGap(placedFor(ALL_SIDES), 'top', '1')
  const reach = { top: 32, bottom: 20, left: 7, right: 50 }
  const placed = placedReaching(reach)
  for (const [side, text] of [['top', '1'], ['bottom', '2'], ['left', '1'], ['right', '2']]) {
    const got = inkGap(placed, side, text, reach[side])
    assert.ok(Math.abs(got - usual) < 1e-9, `${side}: ${got} beyond its drawing, not ${usual}`)
  }
})

test('labelPlacements: a side moves out as one line, and the other sides keep their place', () => {
  const placed = placedReaching({ top: 0, bottom: 0, left: 30, right: 0 })
  const base = placedFor(ALL_SIDES)
  const left = placed.filter((p) => p.side === 'left')
  assert.equal(new Set(left.map((p) => p.x)).size, 1, 'the left labels share one x')
  assert.deepEqual(placed.filter((p) => p.side !== 'left'), base.filter((p) => p.side !== 'left'))
  assert.deepEqual(left.map((p) => p.y), base.filter((p) => p.side === 'left').map((p) => p.y))
})

test('labelPlacements: no reach, a reach inside the grid margin and an omitted reach all leave every label where it was', () => {
  const base = placedFor(ALL_SIDES)
  assert.deepEqual(placedReaching(undefined), base)
  assert.deepEqual(placedReaching({ top: 0, bottom: 0, left: 0, right: 0 }), base)
  assert.deepEqual(placedReaching({ top: -12, bottom: -1, left: -64, right: -0.5 }), base)
})

test('drawnReach: how far the boxes drawn go past the grid on each side, the grid being rows by cols cells of the given size', () => {
  const boxes = [{ x: -28, y: -31, width: 633, height: 638 }, { x: -32, y: -32, width: 640, height: 640 }]
  assert.deepEqual(drawnReach(boxes, { rows: 9, cols: 9 }, 64), { top: 32, bottom: 32, left: 32, right: 32 })
  assert.deepEqual(drawnReach([{ x: 10, y: 10, width: 700, height: 20 }], { rows: 9, cols: 9 }, 64), { top: -10, bottom: -546, left: -10, right: 134 })
})

test('drawnReach: nothing drawn reaches nowhere, and an empty box counts for nothing', () => {
  assert.deepEqual(drawnReach([], { rows: 9, cols: 9 }, 64), { top: 0, bottom: 0, left: 0, right: 0 })
  assert.deepEqual(drawnReach([{ x: 0, y: 0, width: 0, height: 0 }], { rows: 9, cols: 9 }, 64), { top: 0, bottom: 0, left: 0, right: 0 })
})

test('drawnReach: a box with no thickness still counts, the furthest box on each side wins, and the right and bottom are measured against columns and rows', () => {
  const grid = { rows: 3, cols: 5 }
  assert.deepEqual(drawnReach([{ x: -1, y: -9, width: 100, height: 0 }], grid, 10), { top: 9, bottom: -39, left: 1, right: 49 })
  const boxes = [{ x: -5, y: -1, width: 70, height: 33 }, { x: -2, y: -8, width: 53, height: 20 }, { x: -1, y: 0, width: 66, height: 40 }]
  assert.deepEqual(drawnReach(boxes, grid, 10), { top: 8, bottom: 10, left: 5, right: 15 })
})

// The hover band: the label of the hovered cell's row and column on every side that is on, a rounded box a cell long less a small end inset each way,
// and as deep as the side's labels' ink plus a margin each side.
const bandsFor = (cell, sides) => hoverBands(cell, 64, placedFor(sides))
const bySide = (bands) => Object.fromEntries(bands.map((band) => [band.side, band]))

test('hoverBands: one band per side that is on, none for a side that is off', () => {
  assert.deepEqual(bandsFor({ row: 1, col: 1 }, ALL_SIDES).map((b) => b.side), ['top', 'bottom', 'left', 'right'])
  assert.deepEqual(bandsFor({ row: 1, col: 1 }, { top: true, bottom: false, left: true, right: false }).map((b) => b.side), ['top', 'left'])
  assert.deepEqual(bandsFor({ row: 1, col: 1 }, { top: false, bottom: false, left: false, right: false }), [])
})

test('hoverBands: a top band is its column\'s cell wide less the end inset, a left band its row\'s cell tall', () => {
  const { top, left } = bySide(bandsFor({ row: 2, col: 1 }, ALL_SIDES))
  const inset = 0.04 * 64
  assert.equal(top.x, 64 + inset)
  assert.equal(top.width, 64 - 2 * inset)
  assert.equal(left.y, 128 + inset)
  assert.equal(left.height, 64 - 2 * inset)
})

test('hoverBands: the band moves with the cell, a row only moving the left and right and a column only the top and bottom', () => {
  const before = bySide(bandsFor({ row: 0, col: 0 }, ALL_SIDES))
  const after = bySide(bandsFor({ row: 2, col: 0 }, ALL_SIDES))
  assert.deepEqual(after.top, before.top)
  assert.deepEqual(after.bottom, before.bottom)
  assert.ok(Math.abs(after.left.y - before.left.y - 128) < 1e-9)
  assert.ok(Math.abs(after.right.y - before.right.y - 128) < 1e-9)
})

test('hoverBands: a band is as deep as the label\'s ink with a margin each side, and encloses it', () => {
  const placed = placedFor(ALL_SIDES)
  const { top } = bySide(hoverBands({ row: 0, col: 0 }, 64, placed))
  const label = placed.find((p) => p.side === 'top' && p.index === 0)
  assert.equal(top.y, label.y - LOPSIDED_INK.ascent - 0.06 * 64)
  assert.equal(top.height, LOPSIDED_INK.ascent + LOPSIDED_INK.descent + 2 * 0.06 * 64)
})

test('hoverBands: the bands of one side are as wide as that side\'s widest label, so a left column of bands lines up', () => {
  const inkOf = (text) => ({ left: 0, right: text.length * 8, ascent: 10, descent: 0 })
  const placed = labelPlacements({ rows: 11, cols: 11 }, { row: 1, col: 1 }, 64, ALL_SIDES, inkOf)
  const one = bySide(hoverBands({ row: 5, col: 5 }, 64, placed)).left
  const ten = bySide(hoverBands({ row: 10, col: 5 }, 64, placed)).left
  assert.equal(one.x, ten.x)
  assert.equal(one.width, ten.width)
})

test('hoverBands: a band has a radius, and a cell outside the grid has none', () => {
  assert.ok(bandsFor({ row: 0, col: 0 }, ALL_SIDES).every((b) => b.radius > 0))
  assert.deepEqual(bandsFor({ row: 3, col: 2 }, ALL_SIDES), [])
  assert.deepEqual(bandsFor({ row: -1, col: -1 }, ALL_SIDES), [])
})

test('hoverBands: every side\'s band encloses its label\'s ink, and a side\'s bands are as deep as its widest label', () => {
  const inkOf = (text) => ({ left: text.length * 2, right: text.length * 8, ascent: 10, descent: 3 })
  const placed = labelPlacements({ rows: 11, cols: 11 }, { row: 1, col: 1 }, 64, ALL_SIDES, inkOf)
  for (const cell of [{ row: 0, col: 0 }, { row: 10, col: 10 }, { row: 5, col: 5 }]) {
    for (const band of hoverBands(cell, 64, placed)) {
      const label = placed.find((p) => p.side === band.side && p.index === (band.side === 'top' || band.side === 'bottom' ? cell.col : cell.row))
      const inkBox = { x: label.x - label.ink.left, y: label.y - label.ink.ascent, right: label.x + label.ink.right, bottom: label.y + label.ink.descent }
      assert.ok(band.x <= inkBox.x && band.y <= inkBox.y && band.x + band.width >= inkBox.right && band.y + band.height >= inkBox.bottom, `${band.side} band encloses its label ${label.text}`)
      const widest = placed.filter((p) => p.side === band.side).map((p) => (band.side === 'left' || band.side === 'right' ? p.ink.left + p.ink.right : p.ink.ascent + p.ink.descent))
      const depth = band.side === 'left' || band.side === 'right' ? band.width : band.height
      assert.ok(Math.abs(depth - (Math.max(...widest) + 2 * 0.06 * 64)) < 1e-9, `${band.side} band is as deep as the side's widest label`)
    }
  }
})

test('the hover band reads the page color variable Dark Page sets', () => {
  assert.equal(DARK_PAGE_VAR, require('../dark-page.user.js').PAGE_COLOR_VAR)
})
