import { MIN_TARGET_PX } from '../../lib/plain.js'
import { NOTICE_HOST_ID } from '../../lib/sudokupad.js'
import { SWITCH_CLASS } from '../../lib/settings-dialog.js'
import { CLASS_PREFIX } from './names.js'
import { DIGIT_PAD, DIGIT_PAD_LABEL, DIGIT_PAD_STEPS, MARK_HALO, MARK_HALO_LABEL, MARK_HALO_SIZES, MARK_HALO_DEFAULT, HALO_STRENGTH, HALO_STRENGTH_LABEL, HALO_STRENGTHS, DIGIT_SIZE, DIGIT_SIZES, CENTER_MARK_SIZE, CORNER_MARK_SIZE, MARK_SIZES, SLOW_OPTIONS, SLOW_NOTE } from './options.js'

export const DIALOG_ID = `${CLASS_PREFIX}dialog`
export const DIALOG_STYLE_ID = `${DIALOG_ID}-style`
export const DIALOG_CSS = [
  `#${DIALOG_ID} .${CLASS_PREFIX}option { margin: 6px 0; }`,
  `#${DIALOG_ID} .${CLASS_PREFIX}choice { display: flex; align-items: center; gap: 12px; }`,
  `#${DIALOG_ID} .${CLASS_PREFIX}heading { margin: 14px 0 4px; font-weight: bold; }`,
  `#${DIALOG_ID} .${CLASS_PREFIX}sample-holder { margin: 6px 0 10px; }`,
  `#${DIALOG_ID} [data-color-page] { font: inherit; min-height: ${MIN_TARGET_PX}px; margin: 4px 8px 4px 0; padding: 4px 12px; }`,
  `#${DIALOG_ID} [data-color-page]:disabled { opacity: 0.5; }`,
  // The notice bars sit at the foot of the page, where this dialog's buttons reach on a laptop's height, so they go to the top while it is open.
  `body:has(#${DIALOG_ID}) #${NOTICE_HOST_ID} { top: 8px !important; bottom: auto !important; }`
].join('\n')
export const optionRow = (option) =>
  `<label class="${CLASS_PREFIX}option"><input type="checkbox" class="${SWITCH_CLASS}" data-option="${option.id}"><span>${option.label}<small>${option.hint}</small></span></label>`

/**
 * One pulldown row of the dialog.
 * @param {string} name
 * @param {string} label
 * @param {{ value: number, text: string }[]} choices
 * @param {string} hint
 */
const selectRow = (name, label, choices, hint) => `<div class="${CLASS_PREFIX}option"><label class="${CLASS_PREFIX}choice">${label}${SLOW_OPTIONS.includes(name) ? ' *' : ''}<select data-option="${name}">${choices.map((choice) => `<option value="${choice.value}">${choice.text}</option>`).join('')}</select></label><small>${hint}</small></div>`
export const DIGIT_PAD_ROW = selectRow(DIGIT_PAD, DIGIT_PAD_LABEL, DIGIT_PAD_STEPS.map((step) => ({ value: step.percent, text: step.label })), 'Smaller or larger digit buttons. SudokuPad fits the whole controls column to the window, so the digits grow most on a large screen, and on a laptop the other buttons shrink to make room.')
const MARK_SIZE_CHOICES = MARK_SIZES.map((size) => ({ value: size, text: `${size}%` }))
export const BOARD_TEXT_ROWS = `<div class="${CLASS_PREFIX}heading">Board text</div><div class="${CLASS_PREFIX}sample-holder"></div>` +
  selectRow(MARK_HALO, MARK_HALO_LABEL, MARK_HALO_SIZES.map((size) => ({ value: size, text: size === MARK_HALO_DEFAULT ? 'Off' : `${size} px` })), "An outline in SudokuPad's outline color behind every number on the board (givens, entered digits, center and corner marks, cage totals and the text of overlays and underlays), so they read on colored cells. While it is on, SudokuPad's own outline is off on that text. Larger sizes cost more on big puzzles.") +
  selectRow(HALO_STRENGTH, HALO_STRENGTH_LABEL, HALO_STRENGTHS.map((percent) => ({ value: percent, text: `${percent}%` })), 'How solid the halo is. Lower is fainter.') +
  selectRow(DIGIT_SIZE, 'Digit size', DIGIT_SIZES.map((size) => ({ value: size, text: `${size}%` })), 'Bigger givens and entered digits. A custom puzzle font keeps its own size.') +
  selectRow(CENTER_MARK_SIZE, 'Center mark size', MARK_SIZE_CHOICES, 'Bigger center marks. A mark stops growing where it would run past its cell.') +
  selectRow(CORNER_MARK_SIZE, 'Corner mark size', MARK_SIZE_CHOICES, 'Bigger corner marks. They stay in their cell but may overlap each other or a center mark.') +
  `<small class="${CLASS_PREFIX}slow-note">${SLOW_NOTE}</small>`
// These buttons act at once, outside the Save/Cancel draft: the pages live in SudokuPad's own saved palette, not in UI Tweaks' options.
export const COLOR_PAGE_ROWS = `<div class="${CLASS_PREFIX}heading">Color pages</div><div class="${CLASS_PREFIX}option">` +
  '<button type="button" data-color-page="add">Add color page</button> <button type="button" data-color-page="remove">Remove last added page</button>' +
  "<small>A page of nine more cell colors, after SudokuPad's three. Takes effect at once. Recolor a page with SudokuPad's Alt edit mode.</small></div>"
export const SELECT_ROWS = [DIGIT_PAD, MARK_HALO, HALO_STRENGTH, DIGIT_SIZE, CENTER_MARK_SIZE, CORNER_MARK_SIZE]
