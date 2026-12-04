'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { loadLib } = require('../test/load-lib.js')

// oklab.js reads clamp255 and toHex from color-math.js.
const NAMES = ['parseColor', 'toHex', 'toOklab', 'atLightness', 'darkenColor', 'LIGHTNESS_FACTOR']
const { parseColor, toHex, toOklab, atLightness, darkenColor, LIGHTNESS_FACTOR } = loadLib(['color-math', 'oklab'], NAMES)

// OKLCH from the module's own OKLab, whose matrices the golden shades below pin.
const oklch = (hex) => {
  const [L, a, b] = toOklab(parseColor(hex))
  return { L, h: (Math.atan2(b, a) * 180 / Math.PI + 360) % 360 }
}
const hueGap = (a, b) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b))

test('darkenColor keeps the hue, lowers OKLCH lightness by the named factor, and gives #rrggbb', () => {
  for (const rgb of [[61, 153, 245], [245, 58, 55], [232, 124, 241], [228, 150, 50], [179, 229, 106]]) {
    const hex = toHex(rgb)
    const out = darkenColor(rgb)
    assert.match(out, /^#[0-9a-f]{6}$/)
    assert.ok(hueGap(oklch(hex).h, oklch(out).h) < 3, `${hex} -> ${out}`)
    assert.ok(Math.abs(oklch(out).L - oklch(hex).L * LIGHTNESS_FACTOR) < 0.02, `${hex} -> ${out}`)
  }
  assert.ok(LIGHTNESS_FACTOR < 1 && LIGHTNESS_FACTOR > 0)
})

test('darkenColor gives the golden shades', () => {
  const before = [
    [[61, 153, 245], '#0065b5'], [[245, 58, 55], '#b10011'], [[232, 124, 241], '#aa40b3'], [[228, 150, 50], '#a06200'],
    [[179, 229, 106], '#719f17'], [[255, 255, 255], '#aeaeae'], [[0, 0, 0], '#000000'], [[252, 235, 63], '#ada000'],
    [[214, 214, 214], '#919191'], [[255, 0, 0], '#ae0000'], [[0, 255, 255], '#00aeae'], [[-36, -36, -36], '#000000'],
    [[999, -5, 40], '#ae0018'], [[1, 1, 1], '#000000']
  ]
  for (const [rgb, shade] of before) assert.equal(darkenColor(rgb), shade, JSON.stringify(rgb))
})

test('a darkened light color has OKLCH lightness under 0.8, the bar for a 5px line on white', () => {
  for (const rgb of [[252, 235, 63], [214, 214, 214], [255, 255, 255]]) assert.ok(oklch(darkenColor(rgb)).L < 0.8, JSON.stringify(rgb))
})

test('atLightness moves a color to the lightness asked for, white and black at its ends', () => {
  const blue = toOklab([0, 101, 181])
  assert.equal(atLightness(blue, 1), '#ffffff')
  assert.equal(atLightness(blue, 0), '#000000')
  const [lightness] = toOklab(parseColor(atLightness(blue, 0.7)))
  assert.ok(Math.abs(lightness - 0.7) < 0.01, String(lightness))
})
