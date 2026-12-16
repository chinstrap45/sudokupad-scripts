import { MIN_TARGET_PX } from '../../lib/plain.js'
import { NOTICE_HOST_ID } from '../../lib/sudokupad.js'
import { SWITCH_CLASS } from '../../lib/settings-dialog.js'
import { CLASS_PREFIX } from './names.js'
import { SIZE_RANGES, MARK_HALO, MARK_HALO_LABEL, HALO_STRENGTH, HALO_STRENGTH_LABEL, DIGIT_SIZE, CENTER_MARK_SIZE, CORNER_MARK_SIZE, SLOW_OPTIONS, SLOW_NOTE } from './options.js'

export const DIALOG_ID = `${CLASS_PREFIX}dialog`
export const DIALOG_STYLE_ID = `${DIALOG_ID}-style`
export const DIALOG_CSS = [
  `#${DIALOG_ID} .${CLASS_PREFIX}option { margin: 6px 0; }`,
  `#${DIALOG_ID} .${CLASS_PREFIX}choice { display: grid; grid-template-columns: 10em 1fr 4em; align-items: center; gap: 12px; }`,
  `#${DIALOG_ID} .${CLASS_PREFIX}range { min-width: 0; }`,
  `#${DIALOG_ID} .${CLASS_PREFIX}choice output { text-align: right; }`,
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
 * One slider row of the dialog, its value shown beside it.
 * @param {string} name
 * @param {string} label
 * @param {string} hint
 */
const sliderRow = (name, label, hint) => {
  const { min, max, step } = SIZE_RANGES[name]
  return `<div class="${CLASS_PREFIX}option"><label class="${CLASS_PREFIX}choice"><span>${label}${SLOW_OPTIONS.includes(name) ? ' *' : ''}</span><input type="range" class="${CLASS_PREFIX}range" data-option="${name}" min="${min}" max="${max}" step="${step}"><output data-readout="${name}"></output></label><small>${hint}</small></div>`
}
export const BOARD_TEXT_ROWS = `<div class="${CLASS_PREFIX}heading">Board text</div><div class="${CLASS_PREFIX}sample-holder"></div>` +
  sliderRow(MARK_HALO, MARK_HALO_LABEL, "An outline in SudokuPad's outline color behind every number on the board (givens, entered digits, center and corner marks, cage totals and the text of overlays and underlays), so they read on colored cells. While it is on, SudokuPad's own outline is off on that text. Larger sizes cost more on big puzzles.") +
  sliderRow(HALO_STRENGTH, HALO_STRENGTH_LABEL, 'How solid the halo is. Lower is fainter.') +
  sliderRow(DIGIT_SIZE, 'Digit size', 'Bigger givens and entered digits. A custom puzzle font keeps its own size.') +
  sliderRow(CENTER_MARK_SIZE, 'Center mark size', 'Bigger center marks. A mark stops growing where it would run past its cell.') +
  sliderRow(CORNER_MARK_SIZE, 'Corner mark size', 'Bigger corner marks. They stay in their cell but may overlap each other or a center mark.') +
  // The note explains the *, so it shows only while an option is starred.
  (SLOW_OPTIONS.length ? `<small class="${CLASS_PREFIX}slow-note">${SLOW_NOTE}</small>` : '')
// These buttons act at once, outside the Save/Cancel draft: the pages live in SudokuPad's own saved palette, not in UI Tweaks' options.
export const COLOR_PAGE_ROWS = `<div class="${CLASS_PREFIX}heading">Color pages</div><div class="${CLASS_PREFIX}option">` +
  '<button type="button" data-color-page="add">Add color page</button> <button type="button" data-color-page="remove">Remove last added page</button>' +
  "<small>A page of nine more cell colors, after SudokuPad's three. Takes effect at once. Recolor a page with SudokuPad's Alt edit mode.</small></div>"
