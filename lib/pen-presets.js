import { parseColor } from './color-math.js'
import { darkenColor, toOklab } from './oklab.js'
// copy-global parseColor, darkenColor, toOklab
// SudokuPad's own pen colors (tool-pen.css). Color 9 is rgb(-36, -36, -36) there, which clamps to black.
export const SUDOKUPAD_PEN_COLORS = Object.freeze({
  1: '#1f8020',
  2: '#e87cf1',
  3: '#e49632',
  4: '#f53a37',
  5: '#d2be32',
  6: '#3d99f5',
  7: '#d6d6d6',
  8: '#7c7c7c',
  9: '#000000'
})
export const PEN_COLOR_NUMBERS = Object.freeze([1, 2, 3, 4, 5, 6, 7, 8, 9])
// The OKLCH chroma under which a darkened color counts as gray: SudokuPad's grays are 0, a tinted dark gray such as rgb(10, 20, 30) is about 0.024, and the
// least saturated darkened default colors are above 0.08.
export const GREY_CHROMA = 0.04
export const PAGE_PRESETS = ['page-1', 'page-2', 'page-3']
export const SUDOKUPAD_PRESET = 'sudokupad'
export const PALETTE_PRESET_LABELS = {
  'page-1': 'Darker page 1',
  'page-2': 'Darker page 2',
  'page-3': 'Darker page 3',
  [SUDOKUPAD_PRESET]: 'SudokuPad colors'
}

// A color set (lib/color-set.js) without its `fromPreset`.
export const SUDOKUPAD_SET = Object.freeze({ colors: SUDOKUPAD_PEN_COLORS, preset: SUDOKUPAD_PRESET, missing: Object.freeze([]) })

// Color N is the color at index N of the page: SudokuPad shows index K on the cell color button with data-key K, so color N lines up with cell color button N.
// Of the darkened colors, the darkest one under GREY_CHROMA becomes #000000, so the darkest color is black as in SudokuPad's own set.
/**
 * @param {readonly any[]} keys
 * @param {(key: any) => string} readCell
 */
export function darkerPageColors (keys, readCell) {
  const colors = {}
  const missing = []
  const derived = []
  PEN_COLOR_NUMBERS.forEach((n) => {
    const rgb = n < keys.length ? parseColor(readCell(keys[n])) : null
    if (rgb) {
      colors[n] = darkenColor(rgb)
      derived.push(n)
    } else {
      colors[n] = SUDOKUPAD_PEN_COLORS[n]
      missing.push(n)
    }
  })
  let darkest = null
  let darkestLightness = Infinity
  for (const n of derived) {
    const [lightness, a, b] = toOklab(parseColor(colors[n]))
    if (Math.hypot(a, b) < GREY_CHROMA && lightness < darkestLightness) {
      darkest = n
      darkestLightness = lightness
    }
  }
  if (darkest) colors[darkest] = '#000000'
  return { colors, missing }
}

/**
 * @param {readonly number[]} missing
 * @param {string} fromPreset
 */
export function missingColorsText (missing, fromPreset) {
  const page = PAGE_PRESETS.indexOf(fromPreset) + 1
  const list = (missing.length === 1 ? 'pen color ' : 'pen colors ') + missing.join(', ')
  return `Cell color page ${page} has no usable color at the matching button, so ${list} keep${missing.length === 1 ? 's' : ''} SudokuPad's own.`
}

/** @param {number} pageCount */
export function paletteOptions (pageCount) {
  return [...PAGE_PRESETS.slice(0, pageCount), SUDOKUPAD_PRESET]
}

/**
 * @param {string} preset
 * @param {unknown[][]} pages
 * @param {(key: any) => string} readCell
 */
export function paletteColors (preset, pages, readCell) {
  if (preset === SUDOKUPAD_PRESET) return SUDOKUPAD_SET
  const page = paletteOptions(pages.length).indexOf(preset)
  if (page === -1) throw new RangeError(`palette: ${preset} is not a preset of this palette`)
  return { ...darkerPageColors(pages[page], readCell), preset }
}

// An `outcome` for paletteNoteHtml.
export const PRESETS_LEFT_OUT = 'the Darker page presets are left out'
