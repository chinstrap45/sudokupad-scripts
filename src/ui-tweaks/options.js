import { MINIMAP_CORNERS } from './minimap-geometry.js'
import { savedBoolean, tableDefaults, readTable, copiedTable, pasteReaders, withPasted, saveTable } from '../../lib/settings-table.js'

export const MINIMAP_OPTION_ID = 'minimap'

// Each option's saved boolean is kept under its own key, which is also its name in Copy settings.
/** @typedef {ReturnType<typeof tableDefaults>} Options the options by name: each one's value is a boolean, a number or a corner name, by its row */

export const OPTIONS = [
  { id: 'tab', key: 'UiTweaks_tab', label: 'Tab never switches to letters', hint: 'The button and / still switch. Alt, Shift and Alt+Tab leave the pad as it was.', default: true },
  { id: 'buttonOnly', key: 'UiTweaks_buttonOnly', label: 'Only the letter button switches to letters', hint: 'No key turns letters on, / still turns them off, and puzzles open on digits.', default: false },
  { id: 'hideSelect', key: 'UiTweaks_hideSelect', label: 'Hide the Select button', hint: 'The other buttons in the row close up.', default: false },
  { id: 'wrapButtons', key: 'UiTweaks_wrapButtons', label: 'Wrap buttons', hint: 'The bottom row of tool buttons wraps onto a second line after five. It has no effect with Auto Color Cells or Adjustable Grid Labels installed, which already wrap it.', default: false },
  { id: 'rightDrag', key: 'UiTweaks_rightDrag', label: 'Right-drag pans only when zoomed in', hint: 'With SudokuPad\'s Test Large Puzzle UI on, a right-drag pans the board only after you zoom in, and zooming back out centers it again.', default: true },
  { id: 'wheelMode', key: 'UiTweaks_wheelMode', label: 'Mouse wheel changes mode', hint: 'Over the board or the tool buttons, the wheel selects the next or previous tool button, wrapping round. With Test Large Puzzle UI on, Shift+wheel zooms the board instead.', default: false },
  { id: MINIMAP_OPTION_ID, key: 'UiTweaks_minimap', label: 'Minimap when zoomed in', hint: 'With SudokuPad\'s Test Large Puzzle UI on and the board zoomed in, a small picture of the whole board sits in a corner of the window, with a box round the part on screen. Press it to move the board there. Turning this on turns on Test Large Puzzle UI.', default: false }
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
  markWeight: { min: 0, max: 150, step: 5 },
  minimapSize: { min: 120, max: 400, step: 10 }
}
export const SIZE_NAMES = Object.keys(SIZE_RANGES)

// The digit halo (docs/research/digit-outline-halo/README.md): a size in px, 0 for Off, behind every board text SudokuPad's Outlines on digits strokes (docs/research/sudokupad-board-text-groups.md).
export const MARK_HALO = 'markHalo'
export const MARK_HALO_LABEL = 'Halo size'
export const MARK_HALO_SIZES = stepsOf(SIZE_RANGES.markHalo)
const MARK_HALO_KEY = 'UiTweaks_markHalo'
const MARK_HALO_DEFAULT = 0
// The readout beside a size slider: Halo size and the minimap's in px (the halo's also Off), Mark weight in px (also Off), the rest in percent.
/**
 * @param {string} name
 * @param {number} value
 */
export const sizeText = (name, value) => {
  if (name === MARK_WEIGHT) return value === MARK_WEIGHT_DEFAULT ? 'Off' : `${value / 100} px`
  if (name === MARK_HALO) return value === MARK_HALO_DEFAULT ? 'Off' : `${value} px`
  return name === MINIMAP_SIZE ? `${value} px` : `${value}%`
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

// The minimap's longer side in px, and the window corner it sits in.
export const MINIMAP_SIZE = 'minimapSize'
export const MINIMAP_SIZE_LABEL = 'Minimap size'
export const MINIMAP_SIZES = stepsOf(SIZE_RANGES.minimapSize)
const MINIMAP_SIZE_DEFAULT = 200
const MINIMAP_SIZE_KEY = 'UiTweaks_minimapSize'
/** @type {Reader} */
const savedMinimapSize = (data) => (MINIMAP_SIZES.includes(data) ? data : undefined)
export const MINIMAP_CORNER = 'minimapCorner'
const MINIMAP_CORNER_DEFAULT = 'bottom-left'
const MINIMAP_CORNER_KEY = 'UiTweaks_minimapCorner'
/** @type {Reader} */
const savedMinimapCorner = (data) => (MINIMAP_CORNERS.includes(data) ? data : undefined)
// The names of the options the dialog shows as a pulldown.
export const CHOICE_NAMES = [MINIMAP_CORNER]

// Whether the minimap was chosen for the user once already. Apart from the options: an option at its default saves no key, so a missing key cannot tell "never asked" from
// "switched off". No option row, so Copy settings leaves it out and Restore defaults keeps it.
export const MINIMAP_ASKED_KEY = 'UiTweaks_minimapAsked'

// What the first load with the minimap does: the choice is made once, from SudokuPad's Test Large Puzzle UI at that moment. `asked` is the saved marker.
/**
 * @param {unknown} asked
 * @param {boolean} largePuzzleOn
 * @returns {{ mark: boolean, minimap: boolean }}
 */
export const firstMinimapChoice = (asked, largePuzzleOn) => (asked === null || asked === undefined ? { mark: true, minimap: Boolean(largePuzzleOn) } : { mark: false, minimap: false })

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
  { name: MARK_WEIGHT, key: MARK_WEIGHT_KEY, fallback: MARK_WEIGHT_DEFAULT, read: savedMarkWeight },
  { name: MINIMAP_CORNER, key: MINIMAP_CORNER_KEY, fallback: MINIMAP_CORNER_DEFAULT, read: savedMinimapCorner },
  { name: MINIMAP_SIZE, key: MINIMAP_SIZE_KEY, fallback: MINIMAP_SIZE_DEFAULT, read: savedMinimapSize }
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

export const READERS = pasteReaders(OPTION_ROWS)

/** @param {Store} store */
export const copiedSettings = (store) => JSON.stringify(copiedTable(OPTION_ROWS, store))

// What a paste leaves in force: the options now saved, with only the pasted ones changed, so a box ticked in the dialog and not saved is not saved by it.
/**
 * @param {Record<string, unknown>} current
 * @param {Record<string, unknown>} values
 */
export const pastedOptions = (current, values) => withPasted(OPTION_ROWS, current, values)
