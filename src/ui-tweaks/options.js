import { savedBoolean, tableDefaults, readTable, copiedTable, pasteReaders, withPasted, saveTable } from '../../lib/settings-table.js'

// Each option's saved boolean is kept under its own key, which is also its name in Copy settings.
export const OPTIONS = [
  { id: 'tab', key: 'UiTweaks_tab', label: 'Tab never switches to letters', hint: 'The button and / still switch. Alt, Shift and Alt+Tab leave the pad as it was.', default: true },
  { id: 'buttonOnly', key: 'UiTweaks_buttonOnly', label: 'Only the letter button switches to letters', hint: 'No key turns letters on, / still turns them off, and puzzles open on digits.', default: false },
  { id: 'hideSelect', key: 'UiTweaks_hideSelect', label: 'Hide the Select button', hint: 'The other buttons in the row close up.', default: false },
  { id: 'wrapButtons', key: 'UiTweaks_wrapButtons', label: 'Wrap buttons', hint: 'The bottom row of tool buttons wraps onto a second line after five. It has no effect with Auto Color Cells or Adjustable Grid Labels installed, which already wrap it.', default: false },
  { id: 'rightDrag', key: 'UiTweaks_rightDrag', label: 'Right-drag pans only when zoomed in', hint: 'With SudokuPad\'s Test Large Puzzle UI on, a right-drag pans the board only after you zoom in, and zooming back out centers it again.', default: true },
  { id: 'wheelMode', key: 'UiTweaks_wheelMode', label: 'Mouse wheel changes mode', hint: 'Over the board or the tool buttons, the wheel selects the next or previous tool button, wrapping round. With Test Large Puzzle UI on, Shift+wheel zooms the board instead.', default: false }
]
export const DIGIT_PAD = 'digitPad'
export const DIGIT_PAD_LABEL = 'Digit pad size'
export const DIGIT_PAD_STEPS = [{ label: 'Smaller', percent: 80 }, { label: 'Normal', percent: 100 }, { label: 'Larger', percent: 125 }, { label: 'Largest', percent: 150 }]
const DIGIT_PAD_SIZES = DIGIT_PAD_STEPS.map((step) => step.percent)
export const DIGIT_PAD_DEFAULT = 100
const DIGIT_PAD_KEY = 'UiTweaks_digitPad'
// The eight percentages an earlier build offered; a saved one reads as the nearest step, a tie going to the one nearer Normal.
const OLD_DIGIT_PAD_PERCENTS = [80, 90, 100, 110, 120, 130, 140, 150]
const nearestStep = (percent) => DIGIT_PAD_SIZES.reduce((best, size) => {
  const [gap, bestGap] = [Math.abs(size - percent), Math.abs(best - percent)]
  return gap < bestGap || (gap === bestGap && Math.abs(size - DIGIT_PAD_DEFAULT) < Math.abs(best - DIGIT_PAD_DEFAULT)) ? size : best
})
const savedDigitPad = (data) => (DIGIT_PAD_SIZES.includes(data) || OLD_DIGIT_PAD_PERCENTS.includes(data) ? nearestStep(data) : undefined)

// The digit halo (docs/research/digit-outline-halo/README.md): a size in px, 0 for Off, behind every board text SudokuPad's Outlines on digits strokes (docs/research/sudokupad-board-text-groups.md).
export const MARK_HALO = 'markHalo'
export const MARK_HALO_LABEL = 'Halo size'
export const MARK_HALO_SIZES = [0, 2, 4, 6, 8, 10]
const MARK_HALO_KEY = 'UiTweaks_markHalo'
export const MARK_HALO_DEFAULT = 0
const savedMarkHalo = (data) => (MARK_HALO_SIZES.includes(data) ? data : undefined)

// How solid the halo is, in percent: the alpha of its color.
export const HALO_STRENGTH = 'haloStrength'
export const HALO_STRENGTH_LABEL = 'Halo strength'
export const HALO_STRENGTHS = [50, 70, 85, 100]
const HALO_STRENGTH_KEY = 'UiTweaks_haloStrength'
const HALO_STRENGTH_DEFAULT = 70
const savedHaloStrength = (data) => (HALO_STRENGTHS.includes(data) ? data : undefined)

// The sizes of digits (givens and entered) and of center and corner marks, in percent of SudokuPad's own (docs/research/sudokupad-digit-size.md).
export const DIGIT_SIZE = 'digitSize'
export const DIGIT_SIZES = [100, 105, 110, 115, 120]
export const DIGIT_SIZE_DEFAULT = 100
const DIGIT_SIZE_KEY = 'UiTweaks_digitSize'
const savedDigitSize = (data) => (DIGIT_SIZES.includes(data) ? data : undefined)
export const CENTER_MARK_SIZE = 'centerMarkSize'
export const CORNER_MARK_SIZE = 'cornerMarkSize'
export const MARK_SIZES = [100, 110, 120, 130]
export const MARK_SIZE_DEFAULT = 100
const CENTER_MARK_SIZE_KEY = 'UiTweaks_centerMarkSize'
const CORNER_MARK_SIZE_KEY = 'UiTweaks_cornerMarkSize'
const savedMarkSize = (data) => (MARK_SIZES.includes(data) ? data : undefined)

// The options with a choice that adds more than 100 ms to an entry's redraw on Sudokuvania 2 (docs/research/ui-tweaks/slow-board-text-choices.md).
export const SLOW_OPTIONS = [MARK_HALO]
export const SLOW_NOTE = '* can slow a very large puzzle.'

export const OPTION_ROWS = [
  ...OPTIONS.map((option) => ({ name: option.id, key: option.key, fallback: option.default, read: savedBoolean })),
  { name: DIGIT_PAD, key: DIGIT_PAD_KEY, fallback: DIGIT_PAD_DEFAULT, read: savedDigitPad },
  { name: MARK_HALO, key: MARK_HALO_KEY, fallback: MARK_HALO_DEFAULT, read: savedMarkHalo },
  { name: HALO_STRENGTH, key: HALO_STRENGTH_KEY, fallback: HALO_STRENGTH_DEFAULT, read: savedHaloStrength },
  { name: DIGIT_SIZE, key: DIGIT_SIZE_KEY, fallback: DIGIT_SIZE_DEFAULT, read: savedDigitSize },
  { name: CENTER_MARK_SIZE, key: CENTER_MARK_SIZE_KEY, fallback: MARK_SIZE_DEFAULT, read: savedMarkSize },
  { name: CORNER_MARK_SIZE, key: CORNER_MARK_SIZE_KEY, fallback: MARK_SIZE_DEFAULT, read: savedMarkSize }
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
