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
  // The host and the dialog's overlay come in either order; no `:has()` on <body>, for the reason in lib/welcome-bar.js.
  `.dialog-overlay:has(#${DIALOG_ID}) ~ #${NOTICE_HOST_ID}, #${NOTICE_HOST_ID}:has(~ .dialog-overlay #${DIALOG_ID}) { top: 8px !important; bottom: auto !important; }`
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
  sliderRow(MARK_HALO, MARK_HALO_LABEL, 'An outline behind every number, so it reads on colored cells. Large sizes can slow big puzzles.') +
  sliderRow(HALO_STRENGTH, HALO_STRENGTH_LABEL, 'Lower is fainter.') +
  sliderRow(DIGIT_SIZE, 'Digit size', 'Custom puzzle fonts keep their own size.') +
  sliderRow(CENTER_MARK_SIZE, 'Center mark size', 'Marks stop growing at the edge of their cell.') +
  sliderRow(CORNER_MARK_SIZE, 'Corner mark size', 'Large marks may overlap.') +
  sliderRow(MARK_WEIGHT, MARK_WEIGHT_LABEL, 'Thickens center and corner marks.') +
  // The note explains the *.
  (SLOW_OPTIONS.length ? `<small class="${CLASS_PREFIX}slow-note">${SLOW_NOTE}</small>` : '')
// The pages live in SudokuPad's own saved palette, not in UI Tweaks' options; the dialog drafts them beside the options.
const COLOR_PAGE_ROWS = sectionTitle('Color pages') + `<div class="${CLASS_PREFIX}option">` +
  '<button type="button" data-color-page="add">Add color page</button> <button type="button" data-color-page="remove">Remove last added page</button>' +
  '<small>Each page adds nine cell colors. Removing one turns its cells gray.</small></div>'

export const dialogBody = () => layout(
  SWITCH_ROWS_TITLE + OPTIONS.map(optionRow).join(''),
  BOARD_TEXT_ROWS + divider + COLOR_PAGE_ROWS)
