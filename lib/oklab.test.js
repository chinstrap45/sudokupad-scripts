'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { loadLib } = require('../test/load-lib.js')

// oklab.js reads clamp255, toHex, parseColor and contrastRatio from color-math.js.
const NAMES = ['parseColor', 'toHex', 'toOklab', 'atLightness', 'darkenColor', 'LIGHTNESS_FACTOR', 'shadeToContrast', 'contrastRatio']
const { parseColor, toHex, toOklab, atLightness, darkenColor, LIGHTNESS_FACTOR, shadeToContrast, contrastRatio } = loadLib(['color-math', 'oklab'], NAMES)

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

const ratio = (hex, ground) => contrastRatio(parseColor(hex), ground)
const lightness = (hex) => toOklab(parseColor(hex))[0]

test('shadeToContrast moves toward whichever of white and black contrasts more, and stops at the ratio', () => {
  const onBlack = shadeToContrast([0, 101, 181], [0, 0, 0], 4.5, false)
  assert.ok(lightness(onBlack) > lightness('#0065b5'), 'lighter on black')
  assert.ok(ratio(onBlack, [0, 0, 0]) >= 4.5 && ratio(onBlack, [0, 0, 0]) < 4.7, onBlack)
  const onWhite = shadeToContrast([173, 160, 0], [255, 255, 255], 4.5, false)
  assert.ok(lightness(onWhite) < lightness('#ada000'), 'darker on white')
  assert.ok(ratio(onWhite, [255, 255, 255]) >= 4.5 && ratio(onWhite, [255, 255, 255]) < 4.7, onWhite)
})

test('shadeToContrast on a mid ground goes lighter without preferDarker and darker with it', () => {
  // #808000-ish olive ground: white contrasts more than black here, yet black reaches 4.5 too.
  const ground = [0x9a, 0x7d, 0x4a]
  assert.ok(contrastRatio([255, 255, 255], ground) > 3 && contrastRatio([0, 0, 0], ground) >= 4.5, 'black reaches 4.5 on it')
  const own = [0x66, 0x88, 0x66]
  const farther = shadeToContrast(own, ground, 4.5, false)
  const darker = shadeToContrast(own, ground, 4.5, true)
  const whiteFirst = contrastRatio([255, 255, 255], ground) >= contrastRatio([0, 0, 0], ground)
  assert.equal(lightness(farther) > lightness(toHex(own)), whiteFirst)
  assert.ok(lightness(darker) < lightness(toHex(own)), 'preferDarker darkens')
  assert.ok(ratio(darker, ground) >= 4.5)
  assert.ok(ratio(farther, ground) >= 4.5)
})

test('shadeToContrast with preferDarker lightens when black cannot reach the ratio', () => {
  const lifted = shadeToContrast([10, 10, 60], [20, 20, 40], 4.5, true)
  assert.ok(lightness(lifted) > lightness('#0a0a3c'))
  assert.ok(ratio(lifted, [20, 20, 40]) >= 4.5)
})

test('shadeToContrast keeps the hue and gives a color that reads already back as it is', () => {
  assert.equal(shadeToContrast([0, 0, 0], [255, 255, 255], 4.5, false), '#000000')
  const shade = shadeToContrast([200, 60, 60], [255, 255, 255], 4.5, true)
  const [, a, b] = toOklab(parseColor(shade)); const [, a0, b0] = toOklab([200, 60, 60])
  assert.ok(Math.abs(Math.atan2(b, a) - Math.atan2(b0, a0)) < 0.05)
})
