/** @param {number} x */
export const clamp255 = (x) => Math.max(0, Math.min(255, x))

export const LIGHT_TEXT = '#dddddd'
export const DARK_TEXT = '#222222'

export const COLOR_FUNCTION = /^(rgb|hsl)a?\(([^)]*)\)$/
export const HEX_DIGITS = /^#([0-9a-f]{3}|[0-9a-f]{6})$/
export const HEX_ALPHA = /^#[0-9a-f]{3}([0-9a-f])$|^#[0-9a-f]{6}([0-9a-f]{2})$/

export const SAVED_HEX = /^#[0-9a-f]{6}$/i

/** @param {unknown} value */
export const savedHex = (value) => typeof value === 'string' && SAVED_HEX.test(value) ? value.toLowerCase() : undefined

/** @param {string} text */
export const alphaOf = (text) => text.endsWith('%') ? Number(text.slice(0, -1)) / 100 : Number(text)

/** @param {string} value */
export function colorFunction (value) {
  const fn = COLOR_FUNCTION.exec(value)
  if (!fn) return null
  const parts = fn[2].split(/[,/\s]+/).filter(Boolean)
  return { kind: fn[1], args: parts.slice(0, 3), alpha: parts.length > 3 ? alphaOf(parts[3]) : undefined }
}

// A page lists `transparent`, or a color with alpha 0, to leave a slot empty (key 0 of each default page).
/** @param {unknown} text */
export function isTransparent (text) {
  if (typeof text !== 'string') return false
  const value = text.trim().toLowerCase()
  if (value === 'transparent') return true
  const hex = HEX_ALPHA.exec(value)
  if (hex) return parseInt(hex[1] ?? hex[2], 16) === 0
  const fn = colorFunction(value)
  return Boolean(fn && fn.alpha <= 0)
}

// SudokuPad's own cell color 3 is `rgb(-36, -36, -36)`, which clamps to black.
/**
 * @param {unknown} text
 * @returns {Rgb | null}
 */
export function parseColor (text) {
  if (typeof text !== 'string' || isTransparent(text)) return null
  const value = text.trim().toLowerCase()
  const hex = HEX_DIGITS.exec(value)
  if (hex) {
    const digits = hex[1].length === 3 ? [...hex[1]].map((c) => c + c).join('') : hex[1]
    return [0, 2, 4].map((i) => parseInt(digits.slice(i, i + 2), 16))
  }
  const fn = colorFunction(value)
  if (!fn || fn.kind !== 'rgb' || fn.args.length < 3) return null
  const channels = fn.args.map(Number)
  return channels.some(Number.isNaN) ? null : channels.map((x) => Math.round(clamp255(x)))
}

/** @param {Rgb} rgb */
export const toHex = (rgb) => '#' + rgb.map((x) => Math.round(clamp255(x)).toString(16).padStart(2, '0')).join('')

/** @param {Rgb} rgb */
export function wcagLuminance (rgb) {
  const [r, g, b] = rgb.map((c) => {
    const x = c / 255
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/**
 * @param {Rgb} one
 * @param {Rgb} other
 */
export function contrastRatio (one, other) {
  const a = wcagLuminance(one) + 0.05
  const b = wcagLuminance(other) + 0.05
  return Math.max(a, b) / Math.min(a, b)
}

/**
 * @param {string} background
 * @param {string} [light]
 * @param {string} [dark]
 */
export function textColorFor (background, light = LIGHT_TEXT, dark = DARK_TEXT) {
  const rgb = parseColor(background)
  if (!rgb) throw new RangeError(`color-math: ${background} is not a color`)
  return contrastRatio(rgb, parseColor(light)) >= contrastRatio(rgb, parseColor(dark)) ? light : dark
}
