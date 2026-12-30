import { savedBoolean, oneOf, copiedTable, settingsOf } from '../../lib/settings-table.js'
import { COLOR_PAGES_KEY, PALETTE_KEY, copiedPages, readCopiedPages, savedPalette } from './color-pages.js'

// Each option's saved boolean is kept under its own key, which is also its name in Copy settings.
/** @typedef {Record<string, any>} Options the options by name: each one's value is a boolean, a number or a corner name, by its row */

export const OPTIONS = [
  { id: 'tab', key: 'UiTweaks_tab', label: 'Tab never switches to letters', hint: 'The letter button and / still switch.', default: true },
  { id: 'buttonOnly', key: 'UiTweaks_buttonOnly', label: 'Only the letter button switches to letters', hint: 'Puzzles open on digits. / still turns letters off.', default: false },
  { id: 'hideSelect', key: 'UiTweaks_hideSelect', label: 'Hide the Select button', hint: '', default: false },
  { id: 'wrapButtons', key: 'UiTweaks_wrapButtons', label: 'Wrap buttons', hint: 'Puts the buttons after the fifth on a second line.', default: false },
  { id: 'screenshotButton', key: 'UiTweaks_screenshotButton', label: 'Screenshot button', hint: 'Opens SudokuPad\'s Screenshot dialog.', default: false },
  { id: 'rightDrag', key: 'UiTweaks_rightDrag', label: 'Right-drag pans only when zoomed in', hint: 'Zooming back out centers the board.', default: true },
  { id: 'wheelMode', key: 'UiTweaks_wheelMode', label: 'Mouse wheel changes mode', hint: 'Scroll over the board or the tool buttons. Shift+wheel zooms a large puzzle.', default: false }
]
// The size rows are sliders: each range holds every step an earlier pulldown offered, so a saved value still reads as it is.
/** @param {{ min: number, max: number, step: number }} range */
const stepsOf = ({ min, max, step }) => Array.from({ length: (max - min) / step + 1 }, (_, i) => min + i * step)
const MARK_RANGE = { min: 100, max: 150, step: 5 }
/** @type {Record<string, { min: number, max: number, step: number }>} */
export const SIZE_RANGES = {
  markHalo: { min: 0, max: 10, step: 1 },
  haloStrength: { min: 20, max: 100, step: 5 },
  digitSize: { min: 100, max: 130, step: 1 },
  centerMarkSize: MARK_RANGE,
  cornerMarkSize: MARK_RANGE,
  markWeight: { min: 0, max: 150, step: 5 }
}
export const SIZE_NAMES = Object.keys(SIZE_RANGES)

// The digit halo (docs/research/digit-outline-halo/README.md): a size in px, 0 for Off, behind every board text SudokuPad's Outlines on digits strokes (docs/research/sudokupad-board-text-groups.md).
export const MARK_HALO = 'markHalo'
export const MARK_HALO_LABEL = 'Halo size'
export const MARK_HALO_SIZES = stepsOf(SIZE_RANGES.markHalo)
const MARK_HALO_KEY = 'UiTweaks_markHalo'
const MARK_HALO_DEFAULT = 0
// The readout beside a size slider: Halo size and Mark weight in px (each also Off), the rest in percent.
/**
 * @param {string} name
 * @param {number} value
 */
export const sizeText = (name, value) => {
  if (name === MARK_WEIGHT) return value === MARK_WEIGHT_DEFAULT ? 'Off' : `${value / 100} px`
  if (name === MARK_HALO) return value === MARK_HALO_DEFAULT ? 'Off' : `${value} px`
  return `${value}%`
}
const savedMarkHalo = oneOf(MARK_HALO_SIZES)

// How solid the halo is, in percent: the alpha of its color.
export const HALO_STRENGTH = 'haloStrength'
export const HALO_STRENGTH_LABEL = 'Halo strength'
export const HALO_STRENGTHS = stepsOf(SIZE_RANGES.haloStrength)
const HALO_STRENGTH_KEY = 'UiTweaks_haloStrength'
const HALO_STRENGTH_DEFAULT = 70
const savedHaloStrength = oneOf(HALO_STRENGTHS)

// The sizes of digits (givens and entered) and of center and corner marks, in percent of SudokuPad's own (docs/research/sudokupad-digit-size.md).
export const DIGIT_SIZE = 'digitSize'
export const DIGIT_SIZES = stepsOf(SIZE_RANGES.digitSize)
export const DIGIT_SIZE_DEFAULT = 100
const DIGIT_SIZE_KEY = 'UiTweaks_digitSize'
const savedDigitSize = oneOf(DIGIT_SIZES)
export const CENTER_MARK_SIZE = 'centerMarkSize'
export const CORNER_MARK_SIZE = 'cornerMarkSize'
export const MARK_SIZES = stepsOf(MARK_RANGE)
export const MARK_SIZE_DEFAULT = 100
const CENTER_MARK_SIZE_KEY = 'UiTweaks_centerMarkSize'
const CORNER_MARK_SIZE_KEY = 'UiTweaks_cornerMarkSize'
const savedMarkSize = oneOf(MARK_SIZES)

// Mark weight: the shadows that thicken center and corner marks, in hundredths of a board px so the slider lands on 0.75 exactly; 0 is Off.
export const MARK_WEIGHT = 'markWeight'
export const MARK_WEIGHT_LABEL = 'Mark weight'
export const MARK_WEIGHTS = stepsOf(SIZE_RANGES.markWeight)
export const MARK_WEIGHT_DEFAULT = 0
/** @param {Record<string, any>} options the weight in px */
export const markWeightPx = (options) => options[MARK_WEIGHT] / 100
const MARK_WEIGHT_KEY = 'UiTweaks_markWeight'
const savedMarkWeight = oneOf(MARK_WEIGHTS)

// The one switch among the Board text rows: like the sizes, it shows on the board and in the sample while the dialog is open.
export const TUCK_TOTALS = 'tuckTotals'
const TUCK_TOTALS_KEY = 'UiTweaks_tuckTotals'
export const BOARD_TEXT_NAMES = [...SIZE_NAMES, TUCK_TOTALS]

export const OPTION_ROWS = [
  ...OPTIONS.map((option) => ({ name: option.id, key: option.key, fallback: option.default, read: savedBoolean })),
  { name: MARK_HALO, key: MARK_HALO_KEY, fallback: MARK_HALO_DEFAULT, read: savedMarkHalo },
  { name: HALO_STRENGTH, key: HALO_STRENGTH_KEY, fallback: HALO_STRENGTH_DEFAULT, read: savedHaloStrength },
  { name: DIGIT_SIZE, key: DIGIT_SIZE_KEY, fallback: DIGIT_SIZE_DEFAULT, read: savedDigitSize },
  { name: CENTER_MARK_SIZE, key: CENTER_MARK_SIZE_KEY, fallback: MARK_SIZE_DEFAULT, read: savedMarkSize },
  { name: CORNER_MARK_SIZE, key: CORNER_MARK_SIZE_KEY, fallback: MARK_SIZE_DEFAULT, read: savedMarkSize },
  { name: MARK_WEIGHT, key: MARK_WEIGHT_KEY, fallback: MARK_WEIGHT_DEFAULT, read: savedMarkWeight },
  { name: TUCK_TOTALS, key: TUCK_TOTALS_KEY, fallback: false, read: savedBoolean }
]
export const optionsTable = settingsOf(OPTION_ROWS)
export const DEFAULT_OPTIONS = optionsTable.defaults
export const { read: readOptions, pasted: pastedOptions } = optionsTable

/** @type {Record<string, Reader>} */
export const READERS = { ...optionsTable.readers, [COLOR_PAGES_KEY]: readCopiedPages }
/** @param {Store} store */
export function copiedSettings (store) {
  const palette = savedPalette(store.getData(PALETTE_KEY))
  const pages = palette ? copiedPages(palette) : []
  return JSON.stringify({ ...copiedTable(OPTION_ROWS, store), ...(pages.length > 0 && { [COLOR_PAGES_KEY]: pages }) })
}
