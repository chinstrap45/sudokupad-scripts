import { MIN_TARGET_PX } from '../../lib/basics.js'
import { NOTICE_HOST_ID } from '../../lib/sudokupad.js'
import { SWITCH_CLASS } from '../../lib/settings-dialog.js'
import { twoColumnCss, twoColumnHtml } from '../../lib/two-column.js'
import { CLASS_PREFIX } from './names.js'
import { SIZE_RANGES, MARK_HALO, MARK_HALO_LABEL, HALO_STRENGTH, HALO_STRENGTH_LABEL, DIGIT_SIZE, CENTER_MARK_SIZE, CORNER_MARK_SIZE, MARK_WEIGHT, MARK_WEIGHT_LABEL, MINIMAP_OPTION_ID, MINIMAP_CORNER, MINIMAP_SIZE, MINIMAP_SIZE_LABEL, SLOW_OPTIONS, SLOW_NOTE, OPTIONS } from './options.js'
import { MINIMAP_CORNERS } from './minimap-geometry.js'

/** @type {Record<string, string>} */
const MINIMAP_CORNER_LABELS = { 'bottom-left': 'Bottom left', 'bottom-right': 'Bottom right', 'top-left': 'Top left', 'top-right': 'Top right' }

export const DIALOG_ID = `${CLASS_PREFIX}dialog`
export const DIALOG_STYLE_ID = `${DIALOG_ID}-style`
// Room for a switch's line and for a slider row. The tracks give way in a window too narrow for both.
const COLUMNS = 'minmax(0, 400px) minmax(0, 450px)'
export const DIALOG_CSS = [
  twoColumnCss({ editor: `#${DIALOG_ID}`, prefix: CLASS_PREFIX, columns: COLUMNS, width: 'max-content' }),
  `#${DIALOG_ID} input[data-option]:disabled { opacity: 0.5; cursor: default; }`,
  `#${DIALOG_ID} .${CLASS_PREFIX}option { margin: 6px 0; }`,
  `#${DIALOG_ID} .${CLASS_PREFIX}choice { display: grid; grid-template-columns: 10em 1fr 4em; align-items: center; gap: 12px; }`,
  `#${DIALOG_ID} .${CLASS_PREFIX}range { min-width: 0; }`,
  `#${DIALOG_ID} .${CLASS_PREFIX}minimap-section { margin-top: 18px; }`,
  `#${DIALOG_ID} .${CLASS_PREFIX}minimap-note { display: block; margin: -2px 0 6px 2.6em; }`,
  `#${DIALOG_ID} .${CLASS_PREFIX}choice select { min-width: 0; align-self: center; }`,
  `#${DIALOG_ID} .${CLASS_PREFIX}choice output { text-align: right; }`,
  `#${DIALOG_ID} .${CLASS_PREFIX}sample-holder { margin: 6px 0 10px; }`,
  `#${DIALOG_ID} [data-color-page] { font: inherit; min-height: ${MIN_TARGET_PX}px; margin: 4px 8px 4px 0; padding: 4px 12px; }`,
  `#${DIALOG_ID} [data-color-page]:disabled { opacity: 0.5; }`,
  // The notice bars sit at the foot of the page, where this dialog's buttons reach on a laptop's height, so they go to the top while it is open.
  `body:has(#${DIALOG_ID}) #${NOTICE_HOST_ID} { top: 8px !important; bottom: auto !important; }`
].join('\n')
/** @param {{ id: string, label: string, hint: string }} option */
const optionRow = (option) =>
  `<label class="${CLASS_PREFIX}option"><input type="checkbox" class="${SWITCH_CLASS}" data-option="${option.id}"><span>${option.label}<small>${option.hint}</small></span></label>`

/**
 * @param {string} name
 * @param {string} label
 * @param {string} hint
 */
const sliderRow = (name, label, hint) => {
  const { min, max, step } = SIZE_RANGES[name]
  return `<div class="${CLASS_PREFIX}option"><label class="${CLASS_PREFIX}choice"><span>${label}${SLOW_OPTIONS.includes(name) ? ' *' : ''}</span><input type="range" class="${CLASS_PREFIX}range" data-option="${name}" min="${min}" max="${max}" step="${step}"><output data-readout="${name}"></output></label><small>${hint}</small></div>`
}

/**
 * @param {string} name
 * @param {string} label
 * @param {string} hint
 * @param {string[][]} choices [value, label] pairs
 */
const choiceRow = (name, label, hint, choices) =>
  `<div class="${CLASS_PREFIX}option"><label class="${CLASS_PREFIX}choice"><span>${label}</span><select data-option="${name}">${choices.map(([value, text]) => `<option value="${value}">${text}</option>`).join('')}</select><span></span></label><small>${hint}</small></div>`
const { layout, sectionTitle, divider } = twoColumnHtml(CLASS_PREFIX)
const SWITCH_ROWS_TITLE = sectionTitle('Keys and buttons')
const MINIMAP_OPTION = OPTIONS.find((option) => option.id === MINIMAP_OPTION_ID)
// The note names Test Large Puzzle UI while it is off, which page.js fills.
const MINIMAP_ROWS = `<div class="${CLASS_PREFIX}minimap-section">` + sectionTitle('Minimap') + optionRow(MINIMAP_OPTION) + `<small class="${CLASS_PREFIX}minimap-note" data-minimap-note></small>` +
  choiceRow(MINIMAP_CORNER, 'Corner', 'The map sits in this corner of the window. The top corners are below the top bar.', MINIMAP_CORNERS.map((corner) => [corner, MINIMAP_CORNER_LABELS[corner]])) +
  sliderRow(MINIMAP_SIZE, MINIMAP_SIZE_LABEL, "The map's longer side, in px. It shrinks to fit a small window.") + '</div>'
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
  SWITCH_ROWS_TITLE + OPTIONS.filter((option) => option !== MINIMAP_OPTION).map(optionRow).join('') + MINIMAP_ROWS,
  BOARD_TEXT_ROWS + divider + COLOR_PAGE_ROWS)
