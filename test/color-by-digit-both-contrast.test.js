'use strict'

// #1498: in Both, a digit on a cell the script colored reads at 4.5:1 on that cell.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { contrastRatio, hexChannels, oklch } = require('./contrast.js')
const { PRELOADS, buildDigitCss, darkenColor, parseColor, renderChips, renderMenu, shownChips } = require('../color-by-digit.user.js')

// SudokuPad's default palette (tool-color.css), typed out as the independent source.
const PALETTE = {
  1: 'rgb(214, 214, 214)',
  2: 'rgb(124, 124, 124)',
  3: 'rgb(-36, -36, -36)',
  4: 'rgb(179, 229, 106)',
  5: 'rgb(232, 124, 241)',
  6: 'rgb(228, 150, 50)',
  7: 'rgb(245, 58, 55)',
  8: 'rgb(252, 235, 63)',
  9: 'rgb(61, 153, 245)',
  e: 'rgb(238, 153, 170)',
  h: 'rgb(160, 90, 30)',
  j: 'rgb(145, 30, 180)',
  m: 'rgb(76, 175, 80)',
  q: 'rgb(158, 204, 250)'
}
const colorOf = (key) => PALETTE[key] ?? ''

// A cell color as the board shows it: 60% of it over white, typed out here and not read from the script, as the independent source.
const onBoard = (color) => color.match(/-?\d+/g).map((c) => Math.round(0.6 * Math.max(0, Number(c)) + 0.4 * 255))
const reads = (ink, cellColor) => contrastRatio(hexChannels(ink), onBoard(cellColor))
const fillOf = (css, selector) => (new RegExp(`(?:^|\\n)${selector.replace(/[[\]().*]/g, '\\$&')} { fill: (#[0-9a-f]{6}) }`).exec(css) || [])[1]
const entered = (digit, on) => `#cell-values [data-color-by-digit="${digit}"]${on === undefined ? '' : `[data-color-by-digit-on="${on}"]`}`
const corner = (digit, on) => `#svgrenderer #cell-pencilmarks .cell-pencilmark[data-val="${digit}"][data-color-by-digit-on="${on}"]`
const centre = (digit, on) => `#svgrenderer #cell-candidates tspan[data-val="${digit}"][data-color-by-digit-on="${on}"]`

// Every digit of `digitGroups` on every cell color of `cellGroups`.
function checkPairs (cellGroups, digitGroups, palette, name) {
  const css = buildDigitCss(digitGroups, palette, cellGroups)
  for (const group of digitGroups) {
    for (const digit of group.digits) {
      cellGroups.forEach((cell, on) => {
        const where = `${name}: ${digit} (${group.key}) on ${cell.key}`
        const ink = fillOf(css, entered(digit, on))
        assert.equal(reads(ink, palette(cell.key)) >= 4.5, true, `${where}: ${ink} is ${reads(ink, palette(cell.key))}`)
        assert.equal(fillOf(css, corner(digit, on)), ink, where)
        assert.equal(fillOf(css, centre(digit, on)), ink, where)
      })
    }
  }
}

test('buildDigitCss given the cell groups darkens each shade to 4.5:1 on each cell color, for every preload', () => {
  for (const [name, groups] of Object.entries(PRELOADS)) checkPairs(groups, groups, colorOf, name)
})

test('buildDigitCss holds 4.5:1 where the digit profile differs from the cell profile, and for a puzzle\'s own palette', () => {
  checkPairs(PRELOADS['Low/5/High'], PRELOADS['Odd/Even'], colorOf, 'split')
  const own = { a: 'rgb(255, 214, 230)', b: 'rgb(90, 200, 190)' }
  const groups = [{ key: 'a', digits: ['1'] }, { key: 'b', digits: ['2'] }]
  checkPairs(groups, groups, (key) => own[key], 'own palette')
})

test('the shade on a cell keeps its hue and is only darker, and one that already reads is left as it is', () => {
  const groups = [{ key: '6', digits: ['1'] }]
  const plain = darkenColor(parseColor(PALETTE[6]))
  const on = fillOf(buildDigitCss(groups, colorOf, groups), entered('1', 0))
  assert.equal(oklch(on).L < oklch(plain).L, true, `${on} against ${plain}`)
  assert.equal(Math.abs(oklch(on).h - oklch(plain).h) < 3, true, `${oklch(on).h} against ${oklch(plain).h}`)
  const pale = fillOf(buildDigitCss([{ key: 'j', digits: ['1'] }], colorOf, [{ key: '1', digits: ['1'] }]), entered('1', 0))
  assert.equal(pale, darkenColor(parseColor(PALETTE.j)))
})

test('on a cell too dark for black to reach 4.5:1, the shade is lightened until it does', () => {
  checkPairs([{ key: '3', digits: ['1'] }], [{ key: '9', digits: ['1'] }], colorOf, 'black cell')
})

test('buildDigitCss with no cell groups, as Digit has it, keeps the plain shades alone', () => {
  const css = buildDigitCss(PRELOADS['Low/5/High'], colorOf)
  assert.equal(css.includes('data-color-by-digit-on'), false)
  assert.equal(fillOf(css, entered('1')), darkenColor(parseColor(PALETTE[6])))
})

const chipsIn = (svg) => [...svg.matchAll(/<rect x="[\d.]+" y="0" width="[\d.]+" height="[\d.]+" fill="([^"]*)"(?: fill-opacity="[\d.]+")?\/><text[^>]*fill="([^"]*)"[^>]*>([^<]*)</g)]
  .map((m) => ({ fill: m[1], ink: m[2], digit: m[3] }))
const boardInk = (cellGroups, digitGroups, digit) => {
  const on = cellGroups.findIndex((g) => g.digits.includes(digit))
  return fillOf(buildDigitCss(digitGroups, colorOf, cellGroups), entered(digit, on < 0 ? undefined : on))
}

test('the button\'s chips in Both show the shades the board shows, one profile or two', () => {
  for (const digitName of ['Low/5/High', 'Odd/Even', 'Each digit']) {
    const cellGroups = PRELOADS['Low/5/High']
    const digitGroups = PRELOADS[digitName]
    const chips = chipsIn(renderChips(shownChips('both', cellGroups, digitGroups), colorOf, { size: 16, style: 'both' }))
    assert.equal(chips.length, 3)
    for (const chip of chips) assert.equal(chip.ink, boardInk(cellGroups, digitGroups, chip.digit), `${digitName} ${chip.digit}`)
  }
})

test('a Both chip of a digit in no cell group shows the plain shade, as the board does on an uncolored cell', () => {
  const chips = chipsIn(renderChips([{ digit: '1', cellKey: undefined, digitProfileKey: '8' }], colorOf, { size: 16, style: 'both' }))
  assert.deepEqual(chips, [{ fill: '#fff', ink: darkenColor(parseColor(PALETTE[8])), digit: '1' }])
})

const rowsOf = (html) => html.split('data-role="menu-row"').slice(1).map(chipsIn)

const NAMED = ['Low/5/High', 'Odd/Even'].map((name) => ({ name, groups: PRELOADS[name] }))

// Every chip of every row against the board with the row's profile on the cells and `digitsFor(row)` on the digits.
function checkRows (state, digitsFor) {
  const rows = rowsOf(renderMenu(state, colorOf, { on: true, cell: true, digit: true }))
  assert.equal(rows.length, NAMED.length)
  rows.forEach((chips, i) => {
    assert.equal(chips.length > 0, true)
    for (const chip of chips) assert.equal(chip.ink, boardInk(NAMED[i].groups, digitsFor(NAMED[i].groups), chip.digit), `row ${i} digit ${chip.digit}`)
  })
}

test('in Both, each menu row\'s chips show the shades the board shows with that profile on the cells', () => {
  checkRows({ profiles: NAMED, active: 0 }, (row) => row)
  checkRows({ profiles: NAMED, active: 0, digitActive: 1 }, () => PRELOADS['Odd/Even'])
})

test('in Digit, each menu row\'s chips show its profile in the Digit look, whatever the separate digit profile is', () => {
  const digitLook = NAMED.map(({ groups }) => chipsIn(renderChips(shownChips('digit', groups, groups), colorOf, { size: 16, style: 'digit' })))
  for (const state of [{ profiles: NAMED, active: 0 }, { profiles: NAMED, active: 0, digitActive: 1 }]) {
    assert.deepEqual(rowsOf(renderMenu(state, colorOf, { on: true, cell: false, digit: true })), digitLook, JSON.stringify(state.digitActive))
  }
})

test('in Cell and while coloring is off, the menu\'s chips keep the Cell look', () => {
  const groups = PRELOADS['Low/5/High']
  const state = { profiles: [{ name: 'Low/5/High', groups }], active: 0 }
  const cellLook = chipsIn(renderChips(shownChips('cell', groups, groups), colorOf, { size: 16 }))
  for (const mode of [{ on: false, cell: false, digit: true }, { on: false, cell: true, digit: true }, { on: true, cell: true, digit: false }]) {
    assert.deepEqual(rowsOf(renderMenu(state, colorOf, mode)), [cellLook], JSON.stringify(mode))
  }
})
