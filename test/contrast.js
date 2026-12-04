'use strict'

// WCAG contrast ratio of two [r, g, b] colors (0-255 channels), worked out from the published formula and not from a script's own helpers.
/** @param {number[]} a @param {number[]} b */
function contrastRatio (a, b) {
  const luminance = (/** @type {number[]} */ rgb) => {
    const [r, g, bl] = rgb.map((c) => c / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl
  }
  const [x, y] = [luminance(a) + 0.05, luminance(b) + 0.05]
  return Math.max(x, y) / Math.min(x, y)
}

/** @type {(hex: string) => number[]} */
const hexChannels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))

// sRGB -> OKLCH by Ottosson's published matrices, likewise not a script's own conversion. Returns { L, C, h } with h in degrees.
/** @param {string} hex */
function oklch (hex) {
  const [r, g, b] = hexChannels(hex).map((v) => {
    const c = v / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  return { L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, C: Math.hypot(A, B), h: (Math.atan2(B, A) * 180 / Math.PI + 360) % 360 }
}

module.exports = { contrastRatio, hexChannels, oklch }
