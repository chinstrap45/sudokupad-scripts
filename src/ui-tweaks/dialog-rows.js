import { MIN_TARGET_PX } from '../../lib/basics.js'
import { NOTICE_HOST_ID } from '../../lib/sudokupad.js'
import { switchRow, rangeRow, rowRules } from '../../lib/dialog-rows.js'
import { twoColumnCss, twoColumnHtml } from '../../lib/two-column.js'
import { CLASS_PREFIX } from './names.js'
import { SIZE_RANGES, MARK_HALO, MARK_HALO_LABEL, HALO_STRENGTH, HALO_STRENGTH_LABEL, DIGIT_SIZE, CENTER_MARK_SIZE, CORNER_MARK_SIZE, MARK_WEIGHT, MARK_WEIGHT_LABEL, SLOW_OPTIONS, SLOW_NOTE, OPTIONS } from './options.js'

export const DIALOG_ID = `${CLASS_PREFIX}dialog`
export const DIALOG_STYLE_ID = `${DIALOG_ID}-style`
// Room for a switch's line and for a slider row. The tracks give way in a window too narrow for both.
const COLUMNS = 'minmax(0, 400px) minmax(0, 450px)'
export const DIALOG_CSS = [
  twoColumnCss({ editor: `#${DIALOG_ID}`, prefix: CLASS_PREFIX, columns: COLUMNS, width: 'max-content' }),
  `#${DIALOG_ID} input[data-option]:disabled { opacity: 0.5; cursor: default; }`,
  ...rowRules(`#${DIALOG_ID}`, CLASS_PREFIX),
  `#${DIALOG_ID} .${CLASS_PREFIX}sample-holder { margin: 6px 0 10px; }`,
  `#${DIALOG_ID} [data-color-page] { font: inherit; min-height: ${MIN_TARGET_PX}px; margin: 4px 8px 4px 0; padding: 4px 12px; }`,
  `#${DIALOG_ID} [data-color-page]:disabled { opacity: 0.5; }`,
  // The notice bars sit at the foot of the page, where this dialog's buttons reach on a laptop's height, so they go to the top while it is open.
  `body:has(#${DIALOG_ID}) #${NOTICE_HOST_ID} { top: 8px !important; bottom: auto !important; }`
].join('\n')
/** @param {{ id: string, label: string, hint: string }} option */
const optionRow = (option) => switchRow(CLASS_PREFIX, option)

/**
 * @param {string} name
 * @param {string} label
 * @param {string} hint
 */
const sliderRow = (name, label, hint) => rangeRow(CLASS_PREFIX, { name, label, hint, range: SIZE_RANGES[name], star: SLOW_OPTIONS.includes(name) })
const { layout, sectionTitle, divider } = twoColumnHtml(CLASS_PREFIX)
const SWITCH_ROWS_TITLE = sectionTitle('Keys and buttons')
const BOARD_TEXT_ROWS = sectionTitle('Board text') + `<div class="${CLASS_PREFIX}sample-holder"></div>` +
  sliderRow(MARK_HALO, MARK_HALO_LABEL, "An outline in SudokuPad's outline color behind every number on the board (givens, entered digits, center and corner marks, cage totals and the text of overlays and underlays), so they read on colored cells. While it is on, SudokuPad's own outline is off on that text. Larger sizes cost more on big puzzles.") +
  sliderRow(HALO_STRENGTH, HALO_STRENGTH_LABEL, 'How solid the halo is. Lower is fainter.') +
  sliderRow(DIGIT_SIZE, 'Digit size', 'Bigger givens and entered digits. A custom puzzle font keeps its own size.') +
  sliderRow(CENTER_MARK_SIZE, 'Center mark size', 'Bigger center marks. A mark stops growing where it would run past its cell.') +
  sliderRow(CORNER_MARK_SIZE, 'Corner mark size', 'Bigger corner marks. They stay in their cell but may overlap each other or a center mark.') +
  sliderRow(MARK_WEIGHT, MARK_WEIGHT_LABEL, 'Thicker center and corner marks, for a stream that makes thin text look stepped. Off leaves them as SudokuPad draws them. Givens and entered digits stay as they are.') +
  // The note explains the *.
  (SLOW_OPTIONS.length ? `<small class="${CLASS_PREFIX}slow-note">${SLOW_NOTE}</small>` : '')
// The pages live in SudokuPad's own saved palette, not in UI Tweaks' options; the dialog drafts them beside the options.
const COLOR_PAGE_ROWS = sectionTitle('Color pages') + `<div class="${CLASS_PREFIX}option">` +
  '<button type="button" data-color-page="add">Add color page</button> <button type="button" data-color-page="remove">Remove last added page</button>' +
  "<small>A page of nine more cell colors, after SudokuPad's three. Recolor a page with SudokuPad's Alt edit mode. Cells painted from a removed page turn gray, and adding the page again brings back its standard colors.</small></div>"

export const dialogBody = () => layout(
  SWITCH_ROWS_TITLE + OPTIONS.map(optionRow).join(''),
  BOARD_TEXT_ROWS + divider + COLOR_PAGE_ROWS)
