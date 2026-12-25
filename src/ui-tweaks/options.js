import { savedBoolean, tableDefaults, readTable, copiedTable, pasteReaders, withPasted, saveTable, saveChangedTable } from '../../lib/settings-table.js'

// Each option's saved boolean is kept under its own key, which is also its name in Copy settings.
/** @typedef {ReturnType<typeof tableDefaults>} Options the options by name: each one's value is a boolean, a number or a corner name, by its row */

export const OPTIONS = [
  { id: 'tab', key: 'UiTweaks_tab', label: 'Tab never switches to letters', hint: 'The letter button and / still switch.', default: true },
  { id: 'buttonOnly', key: 'UiTweaks_buttonOnly', label: 'Only the letter button switches to letters', hint: 'Puzzles open on digits. / still turns letters off.', default: false },
  { id: 'hideSelect', key: 'UiTweaks_hideSelect', label: 'Hide the Select button', hint: '', default: false },
  { id: 'wrapButtons', key: 'UiTweaks_wrapButtons', label: 'Wrap buttons', hint: 'Puts the buttons after the fifth on a second line.', default: false },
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
/** @type {Reader} */
const savedMarkHalo = (data) => (MARK_HALO_SIZES.includes(data) ? data : undefined)

// How solid the halo is, in percent: the alpha of its color.
export const HALO_STRENGTH = 'haloStrength'
export const HALO_STRENGTH_LABEL = 'Halo strength'
export const HALO_STRENGTHS = stepsOf(SIZE_RANGES.haloStrength)
const HALO_STRENGTH_KEY = 'UiTweaks_haloStrength'
const HALO_STRENGTH_DEFAULT = 70
/** @type {Reader} */
const savedHaloStrength = (data) => (HALO_STRENGTHS.includes(data) ? data : undefined)

// The sizes of digits (givens and entered) and of center and corner marks, in percent of SudokuPad's own (docs/research/sudokupad-digit-size.md).
export const DIGIT_SIZE = 'digitSize'
export const DIGIT_SIZES = stepsOf(SIZE_RANGES.digitSize)
export const DIGIT_SIZE_DEFAULT = 100
const DIGIT_SIZE_KEY = 'UiTweaks_digitSize'
/** @type {Reader} */
const savedDigitSize = (data) => (DIGIT_SIZES.includes(data) ? data : undefined)
export const CENTER_MARK_SIZE = 'centerMarkSize'
export const CORNER_MARK_SIZE = 'cornerMarkSize'
export const MARK_SIZES = stepsOf(MARK_RANGE)
export const MARK_SIZE_DEFAULT = 100
const CENTER_MARK_SIZE_KEY = 'UiTweaks_centerMarkSize'
const CORNER_MARK_SIZE_KEY = 'UiTweaks_cornerMarkSize'
/** @type {Reader} */
const savedMarkSize = (data) => (MARK_SIZES.includes(data) ? data : undefined)

// Mark weight: the stroke that thickens center and corner marks, in hundredths of a board px so the slider lands on 0.75 exactly; 0 is Off.
export const MARK_WEIGHT = 'markWeight'
export const MARK_WEIGHT_LABEL = 'Mark weight'
export const MARK_WEIGHTS = stepsOf(SIZE_RANGES.markWeight)
export const MARK_WEIGHT_DEFAULT = 0
/** @param {Record<string, any>} options the weight in px */
export const markWeightPx = (options) => options[MARK_WEIGHT] / 100
const MARK_WEIGHT_KEY = 'UiTweaks_markWeight'
/** @type {Reader} */
const savedMarkWeight = (data) => (MARK_WEIGHTS.includes(data) ? data : undefined)

// The options with a choice that adds more than 100 ms to an entry's redraw on Sudokuvania 2 (docs/research/ui-tweaks/slow-board-text-choices.md).
/** @type {string[]} */
export const SLOW_OPTIONS = []
export const SLOW_NOTE = '* can slow a very large puzzle.'

export const OPTION_ROWS = [
  ...OPTIONS.map((option) => ({ name: option.id, key: option.key, fallback: option.default, read: savedBoolean })),
  { name: MARK_HALO, key: MARK_HALO_KEY, fallback: MARK_HALO_DEFAULT, read: savedMarkHalo },
  { name: HALO_STRENGTH, key: HALO_STRENGTH_KEY, fallback: HALO_STRENGTH_DEFAULT, read: savedHaloStrength },
  { name: DIGIT_SIZE, key: DIGIT_SIZE_KEY, fallback: DIGIT_SIZE_DEFAULT, read: savedDigitSize },
  { name: CENTER_MARK_SIZE, key: CENTER_MARK_SIZE_KEY, fallback: MARK_SIZE_DEFAULT, read: savedMarkSize },
  { name: CORNER_MARK_SIZE, key: CORNER_MARK_SIZE_KEY, fallback: MARK_SIZE_DEFAULT, read: savedMarkSize },
  { name: MARK_WEIGHT, key: MARK_WEIGHT_KEY, fallback: MARK_WEIGHT_DEFAULT, read: savedMarkWeight }
]
export const DEFAULT_OPTIONS = tableDefaults(OPTION_ROWS)

/** @param {Store} store */
export const readOptions = (store) => readTable(OPTION_ROWS, store)

// An option at its default leaves no key, so a default that changes later reaches everyone who never chose another.
/**
 * @param {Store} store
 * @param {Record<string, unknown>} options
 */
export const saveOptions = (store, options) => saveTable(store, OPTION_ROWS, options)

// A Save writes only the options changed in this tab, and those Restore defaults set, so an option another tab saved is left as it is.
/**
 * @param {Store} store
 * @param {Record<string, unknown>} draft
 * @param {Record<string, unknown>} current
 * @param {Set<string>} [restored]
 */
export const saveChangedOptions = (store, draft, current, restored) => saveChangedTable(store, OPTION_ROWS, draft, current, restored)

// A paste writes the options it carries and no others.
/**
 * @param {Store} store
 * @param {Record<string, unknown>} options
 * @param {Record<string, unknown>} values
 */
export const savePastedOptions = (store, options, values) => saveTable(store, OPTION_ROWS.filter((row) => row.key in values), options)

export const READERS = pasteReaders(OPTION_ROWS)

/** @param {Store} store */
export const copiedSettings = (store) => JSON.stringify(copiedTable(OPTION_ROWS, store))

// What a paste leaves in force: the options now saved, with only the pasted ones changed, so a box ticked in the dialog and not saved is not saved by it.
/**
 * @param {Record<string, unknown>} current
 * @param {Record<string, unknown>} values
 */
export const pastedOptions = (current, values) => withPasted(OPTION_ROWS, current, values)
