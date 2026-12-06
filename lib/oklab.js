/* eslint-disable no-unused-vars */
/* global clamp255, toHex, parseColor, contrastRatio */ // eslint-disable-line no-redeclare
// The share of its OKLCH lightness a cell color keeps when darkened: low enough to read against cell colors drawn at 60% opacity, high enough that the lightest still show as 5px lines on white and the nine stay apart.
const LIGHTNESS_FACTOR = 0.75
const GAMUT_EDGE = 1e-6

/** @param {number} c */
const toLinear = (c) => { const x = c / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4 }
/** @param {number} x */
const fromLinear = (x) => 255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055)

// Ottosson's published matrices. The way back returns the unclamped linear channels, so a caller can tell an out-of-gamut color.
/** @param {Rgb} rgb */
function toOklab ([r, g, b]) {
  const [lr, lg, lb] = [r, g, b].map(toLinear)
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb)
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb)
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  ]
}

/** @param {number[]} lab */
function fromOklabLinear ([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s
  ]
}

/** @param {number[]} linear */
const inGamut = (linear) => linear.every((x) => x >= -GAMUT_EDGE && x <= 1 + GAMUT_EDGE)

// Moving lightness at fixed chroma can leave sRGB, so chroma is reduced just far enough to fit (a bisection), which keeps the hue.
/**
 * @param {number[]} lab
 * @param {number} target
 */
function atLightness ([, a, b], target) {
  let low = 1
  if (!inGamut(fromOklabLinear([target, a, b]))) {
    low = 0
    let high = 1
    for (let i = 0; i < 30; i++) {
      const mid = (low + high) / 2
      if (inGamut(fromOklabLinear([target, a * mid, b * mid]))) low = mid
      else high = mid
    }
  }
  const out = fromOklabLinear([target, a * low, b * low])
  return toHex(out.map((x) => fromLinear(Math.max(0, Math.min(1, x)))))
}

/** @param {Rgb} rgb */
function darkenColor (rgb) {
  const lab = toOklab(rgb.map(clamp255))
  return atLightness(lab, lab[0] * LIGHTNESS_FACTOR)
}

const SHADE_STEPS = 30

// `rgb` moved in OKLab lightness, its hue kept, to the nearest shade that reads on `ground` at `minContrast`, as a hex; the color itself, as hex, where it reads already.
// It moves toward whichever of white and black contrasts more with `ground`, so one of them always gets there; with `preferDarker` it tries black first and
// goes toward white only where black cannot reach the ratio.
/**
 * @param {Rgb} rgb
 * @param {Rgb} ground
 * @param {number} minContrast
 * @param {boolean} preferDarker
 */
function shadeToContrast (rgb, ground, minContrast, preferDarker) {
  const reads = (hex) => contrastRatio(parseColor(hex), ground) >= minContrast
  if (contrastRatio(rgb, ground) >= minContrast) return toHex(rgb)
  const lab = toOklab(rgb)
  const lighterFirst = !preferDarker && contrastRatio([255, 255, 255], ground) >= contrastRatio([0, 0, 0], ground)
  for (const end of lighterFirst ? [1, 0] : [0, 1]) {
    const shade = (share) => atLightness(lab, lab[0] + (end - lab[0]) * share)
    if (!reads(shade(1))) continue
    let [short, enough] = [0, 1]
    for (let i = 0; i < SHADE_STEPS; i++) {
      const middle = (short + enough) / 2
      if (reads(shade(middle))) enough = middle
      else short = middle
    }
    return shade(enough)
  }
  throw new RangeError(`oklab: no shade of ${toHex(rgb)} reads on rgb(${ground.join(', ')})`)
}
