'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { loadLib } = require('../test/load-lib.js')

const NAMES = ['savedHex', 'parseColor', 'isTransparent', 'toHex', 'textColorFor', 'contrastRatio', 'LIGHT_TEXT', 'DARK_TEXT']
const { savedHex, parseColor, isTransparent, toHex, textColorFor, contrastRatio, LIGHT_TEXT, DARK_TEXT } =
  loadLib(['color-math'], NAMES)

test('parseColor reads #rgb and #rrggbb in either case', () => {
  assert.deepEqual(parseColor('#3d99f5'), [61, 153, 245])
  assert.deepEqual(parseColor('#3D99F5'), [61, 153, 245])
  assert.deepEqual(parseColor('#fff'), [255, 255, 255])
  assert.deepEqual(parseColor(' #a1c '), [170, 17, 204])
})

test('parseColor reads rgb() and rgba() with comma, space or slash separators', () => {
  for (const text of ['rgb(61, 153, 245)', 'rgb(61,153,245)', 'rgb(61 153 245)', 'rgba(61, 153, 245, 0.5)', 'rgba(61 153 245 / 0.5)', 'RGB(61, 153, 245)', 'rgb(61 153 245 / 1)',
    'rgba(61 153 245 / 50%)', 'rgba(61, 153, 245, 50%)', 'rgba(61, 153, 245, x)']) {
    assert.deepEqual(parseColor(text), [61, 153, 245], text)
  }
})

test('parseColor clamps channels to 0 to 255 and rounds them', () => {
  assert.deepEqual(parseColor('rgb(-36, -36, -36)'), [0, 0, 0])
  assert.deepEqual(parseColor('rgb(300, 12.4, 0)'), [255, 12, 0])
  assert.deepEqual(parseColor('rgb(0.5, 254.6, 1e2)'), [1, 255, 100])
})

test('parseColor gives null for transparent, empty and unreadable values', () => {
  for (const bad of ['transparent', ' TRANSPARENT ', 'rgba(0, 0, 0, 0)', 'rgba(9 9 9 / 0)', '', '  ', 'banana', 'rgb(1, 2)', 'rgb(1, 2, x)', '#abcd', '#abcdef0', 'red', 'hsl(0, 100%, 50%)', undefined, null, 42]) {
    assert.equal(parseColor(bad), null, String(bad))
  }
})

test('isTransparent names only the fully transparent', () => {
  for (const clear of ['transparent', ' TRANSPARENT ', 'rgba(0, 0, 0, 0)', 'rgba(9, 9, 9, 0)', 'rgb(9 9 9 / 0)', 'rgba(9 9 9 / 0%)', '#abc0', '#AABBCC00',
    'hsla(0, 100%, 50%, 0)', 'hsl(0 100% 50% / 0%)']) assert.equal(isTransparent(clear), true, clear)
  for (const seen of ['rgb(0, 0, 0)', 'rgba(0, 0, 0, 0.1)', 'rgba(0 0 0 / 1%)', '#abc', '#abc1', '#aabbcc01', 'hsla(0, 100%, 50%, 0.5)', 'hsl(0, 100%, 0%)',
    'red', '', undefined, null, 'banana']) assert.equal(isTransparent(seen), false, String(seen))
})

test('toHex writes #rrggbb, rounding and clamping', () => {
  assert.equal(toHex([61, 153, 245]), '#3d99f5')
  assert.equal(toHex([-4, 255.4, 0.6]), '#00ff01')
})

test('textColorFor gives light text on a dark background and dark text on a light one, switching where their contrast with the background is equal', () => {
  assert.equal(LIGHT_TEXT, '#dddddd')
  assert.equal(DARK_TEXT, '#222222')
  for (const dark of ['#000000', '#333333', '#0000ff']) assert.equal(textColorFor(dark), LIGHT_TEXT, dark)
  for (const light of ['#ffffff', '#cccccc', '#ffff00']) assert.equal(textColorFor(light), DARK_TEXT, light)
  // Mid grays either side of the contrast crossover, where a plain half-way split on lightness differs.
  assert.equal(textColorFor('#777777'), DARK_TEXT)
  assert.equal(textColorFor('#707070'), LIGHT_TEXT)
  // The switch falls between these two neighbouring grays.
  assert.equal(textColorFor('#747474'), LIGHT_TEXT)
  assert.equal(textColorFor('#757575'), DARK_TEXT)
})

test('textColorFor picks between the pair it is given, with the same switch rule', () => {
  assert.equal(textColorFor('#000000', '#ffffff', '#000000'), '#ffffff')
  assert.equal(textColorFor('#ffffff', '#ffffff', '#000000'), '#000000')
  // Mid gray: black has 5.3:1 on #777777 and white 4.5:1.
  assert.equal(textColorFor('#777777', '#ffffff', '#000000'), '#000000')
  assert.equal(textColorFor('#707070', '#ffffff', '#000000'), '#ffffff')
  // White and black switch one gray later than the default pair, so #757575 takes the light text of this pair and the dark text of the default one.
  assert.equal(textColorFor('#757575', '#ffffff', '#000000'), '#ffffff')
  assert.equal(textColorFor('#757575'), DARK_TEXT)
  assert.equal(textColorFor('#767676', '#ffffff', '#000000'), '#000000')
})

test('contrastRatio is WCAG\'s ratio: 21 for black on white, 1 for a color on itself, the same either way round', () => {
  assert.equal(contrastRatio([0, 0, 0], [255, 255, 255]), 21)
  assert.equal(contrastRatio([119, 119, 119], [119, 119, 119]), 1)
  // #777777 on white is the familiar 4.48:1.
  assert.equal(contrastRatio([119, 119, 119], [255, 255, 255]).toFixed(2), '4.48')
  assert.equal(contrastRatio([255, 255, 255], [119, 119, 119]), contrastRatio([119, 119, 119], [255, 255, 255]))
})

test('textColorFor reads any color parseColor reads, and refuses text it cannot read', () => {
  assert.equal(textColorFor('rgb(0 0 0)'), LIGHT_TEXT)
  assert.equal(textColorFor('#fff'), DARK_TEXT)
  assert.throws(() => textColorFor('transparent'), /not a color/)
})

test('savedHex reads a string of # and six hex digits in any case, lowercased', () => {
  assert.equal(savedHex('#336699'), '#336699')
  assert.equal(savedHex('#ABCDEF'), '#abcdef')
  assert.equal(savedHex('#a1B2c3'), '#a1b2c3')
})

test('savedHex reads anything else as nothing saved', () => {
  for (const bad of ['', 'red', '#fff', '#12345', '#1234567', '#12345g', '123456', ' #123456', '#123456\n', '#12345678']) assert.equal(savedHex(bad), undefined, JSON.stringify(bad))
  for (const bad of [null, undefined, 123456, {}, ['#123456'], true]) assert.equal(savedHex(bad), undefined, String(bad))
})
