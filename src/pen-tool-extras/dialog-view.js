import { colorBlockCss, presetChoices, renderColorBlock } from '../../lib/color-block.js'
import { paletteNoteHtml } from '../../lib/palette.js'
import { PRESETS_LEFT_OUT, missingColorsText } from '../../lib/pen-presets.js'
import { FIELD_INDENT_COLOR, FIELD_INDENT_PX, SWITCH_CLASS } from '../../lib/settings-dialog.js'
import { PRESET_LABELS } from './colors.js'
import { PEN_COLOR_KEYS } from './pen-values.js'
import { CLASS_PREFIX } from './runtime.js'
import { SETTINGS, SETTING_NAMES } from './settings.js'

export const DIALOG_ID = `${CLASS_PREFIX}editor`
export const DIALOG_STYLE_ID = `${DIALOG_ID}-style`

const MARK_PICTURES = {
  x: ['16', '<path d="M3 3 L13 13 M13 3 L3 13"/>'],
  directions: ['30', '<path d="M3 11 L8 5 L13 11 M17 5 L22 11 L27 5"/>'],
  circle: ['16', '<circle cx="8" cy="8" r="5.2"/>'],
  dot: ['16', '<circle cx="8" cy="8" r="3.2" fill="currentColor"/>']
}

const markPicture = (key) => {
  const [width, shapes] = MARK_PICTURES[key]
  return `<svg width="${width}" height="16" viewBox="0 0 ${width} 16" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${shapes}</svg>`
}

const NOTE = `${CLASS_PREFIX}note`

const SECTION_TITLE = `${CLASS_PREFIX}section-title`

const DIVIDER = `<div class="${CLASS_PREFIX}divider"></div>`

const GRID_LINE_COLOR = '#ddd'

const MARKS_LINE_COLOR = '#eee'

const COLUMN_GAP_PX = 24

const SLIDER_PX = 96

const MARK_CELL_PX = 28

const MARK_COLUMNS = ['x', 'circle', 'directions', 'dot']

const MARK_ROWS = [
  ['Edge', [['x', 'Edge X Mark'], ['circle', 'Edge Circle'], ['directions', 'Edge Directions'], null]],
  ['Corner', [['cornerX', 'Corner X Mark'], ['cornerCircle', 'Corner Circle'], null, null]],
  ['Cell', [['cellCross', 'Cell Cross'], ['cellCircle', 'Cell Circle'], null, ['cellDot', 'Cell Dot']]]
]

const ONE_COLUMN_BELOW_PX = 600

const SLIDER_COLUMNS = `${CLASS_PREFIX}columns`

const CELL = `${CLASS_PREFIX}cell`

const missingNote = (missing, fromPreset) => missing.length ? `<div class="${NOTE}">${missingColorsText(missing, fromPreset)}</div>` : ''

const sectionTitle = (text) => `<div class="${SECTION_TITLE}">${text}</div>`

const EDITOR = `#${DIALOG_ID}`

// Scoped by the editor's id, so SudokuPad's other dialogs are left alone; `:has` reaches the dialog and its buttons from the editor, so they are styled from the first frame.
const OPTIONS = `.dialog:has(${EDITOR}) .dialog-options`

const hiddenRowCss = (name) => `${EDITOR}:not(:has(input[data-box="${SETTINGS[name].dialog.under}"]:checked)) [data-row="${name}"] { visibility: hidden; }`

export const DIALOG_CSS = [
  // Sized to its content and centred in the window; the paragraph around the editor loses SudokuPad's bottom margin so the vertical line meets the footer's line.
  `.dialog:has(${EDITOR}) { width: fit-content !important; max-width: 96vw !important; }`,
  `.dialog p:has(> ${EDITOR}) { margin-bottom: 0 !important; }`,
  `${OPTIONS} { margin-top: 0 !important; }`,
  ...SETTING_NAMES.filter((name) => SETTINGS[name].dialog.under).map(hiddenRowCss),
  `${EDITOR} .${NOTE} { margin: 6px 0; max-width: 20em; }`,
  // In the first column the note wraps to the column set by the marks table; it never sets it.
  `${EDITOR} .${CELL} .${NOTE} { width: 0; min-width: 100%; max-width: none; }`,
  // The first column is as wide as the marks table; the pen colors fill it and never set it.
  `${EDITOR} .${CLASS_PREFIX}layout { display: grid; grid-template-columns: max-content 1fr; margin-top: 8px; }`,
  // Every cell has its own top line, so the vertical line starts at the line under the title.
  `${EDITOR} .${CELL} { min-width: 0; padding: 10px ${COLUMN_GAP_PX}px 10px 0; border-top: 1px solid ${GRID_LINE_COLOR}; }`,
  `${EDITOR} .${CELL}:nth-child(2n) { border-left: 1px solid ${GRID_LINE_COLOR}; padding: 10px 0 10px ${COLUMN_GAP_PX}px; }`,
  `${EDITOR} .${SECTION_TITLE} { font-weight: 600; margin: 0 0 4px; }`,
  // It starts at the vertical line: the column gap and the line's own width back.
  `${EDITOR} .${CLASS_PREFIX}divider { border-top: 1px solid ${GRID_LINE_COLOR}; margin: 10px 0 10px calc(-1 * (${COLUMN_GAP_PX}px + 1px)); }`,
  // Close rows: at 1366x650 the dialog has no height to spare with Save in view.
  // Every slider row has one label column, so the five sliders start at the same x.
  `${EDITOR} .${SLIDER_COLUMNS} { display: grid; grid-template-columns: 8em ${SLIDER_PX}px 2em; column-gap: 8px; align-items: center; }`,
  `${EDITOR} .${CLASS_PREFIX}under { margin-left: ${FIELD_INDENT_PX}px; color: ${FIELD_INDENT_COLOR}; }`,
  `${EDITOR} .${CLASS_PREFIX}range { width: 100%; min-width: 0; }`,
  `${EDITOR} .${CLASS_PREFIX}marks-table { display: grid; grid-template-columns: max-content repeat(${MARK_COLUMNS.length}, ${MARK_CELL_PX}px); margin: 2px 0 0; }`,
  `${EDITOR} .${CLASS_PREFIX}marks-table > * { display: flex; align-items: center; justify-content: center; height: ${MARK_CELL_PX}px; box-sizing: border-box; margin: 0; }`,
  `${EDITOR} .${CLASS_PREFIX}marks-table > :nth-child(${MARK_COLUMNS.length + 1}n+1) { justify-content: flex-start; padding-right: 10px; }`,
  `${EDITOR} .${CLASS_PREFIX}marks-table > :not(:nth-child(${MARK_COLUMNS.length + 1}n+1)) { border-left: 1px solid ${MARKS_LINE_COLOR}; }`,
  `${EDITOR} .${CLASS_PREFIX}marks-table > :nth-child(n+${MARK_COLUMNS.length + 2}) { border-top: 1px solid ${MARKS_LINE_COLOR}; }`,
  // The mark's box is its whole cell, so its click area is too.
  `${EDITOR} .${CLASS_PREFIX}mark { padding: 0; }`,
  `${EDITOR} .${CLASS_PREFIX}mark input { margin: 0; }`,
  // The line wraps to the column set by the marks table; it never sets it.
  `${EDITOR} .${CELL} small { width: 0; min-width: 100%; }`,
  `${EDITOR} .${CLASS_PREFIX}mark-head { color: ${FIELD_INDENT_COLOR}; }`,
  `${EDITOR} .${CLASS_PREFIX}mark-head svg { stroke-width: 2.6; overflow: visible; }`,
  `@media (max-width: ${ONE_COLUMN_BELOW_PX}px) {
${EDITOR} .${CLASS_PREFIX}layout { grid-template-columns: minmax(0, 1fr); }
${EDITOR} .${CELL}:nth-child(n) { border-left: none; padding: 10px 0; }
${EDITOR} .${CLASS_PREFIX}divider { margin-left: 0; }
}`,
  colorBlockCss(CLASS_PREFIX, EDITOR)
].join('\n')

// Its values are drafts that take effect on Save, so the panel's sliders and these agree when the dialog opens.
/** @typedef {ColorSet & Record<string, any> & { presets: readonly string[], paletteNote?: string }} EditorState The dialog's draft: the color set and the settings by name. */
/** @param {EditorState} state */
export function renderEditor (state) {
  const colorBlock = renderColorBlock({
    prefix: CLASS_PREFIX,
    label: 'Pen color preset',
    options: presetChoices(state.preset, state.presets, PRESET_LABELS),
    swatches: PEN_COLOR_KEYS.map((n) => ({ key: String(n), value: state.colors[n], label: `Pen color ${n}` }))
  })
  const markBox = (key, name) =>
    `<label title="${name}" class="${CLASS_PREFIX}mark">` +
    `<input type="checkbox" data-box="marks.${key}" aria-label="${name}" title="${name}"${state.marks[key] ? ' checked' : ''}></label>`
  const sliderRow = (key) => {
    const { range, dialog: { label, under } } = SETTINGS[key]
    const value = state[key]
    return `<div data-row="${key}" class="${SLIDER_COLUMNS}">` +
      `<label for="${CLASS_PREFIX}setting-${key}" ${under ? ` class="${CLASS_PREFIX}under"` : ''}>${label}</label>` +
      `<input type="range" data-setting="${key}" min="${range.min}" max="${range.max}" step="${range.step}" value="${value}" id="${CLASS_PREFIX}setting-${key}" class="${CLASS_PREFIX}range">` +
      `<output data-readout="${key}">${value}</output></div>`
  }
  const rowsUnder = (path) => SETTING_NAMES.filter((name) => SETTINGS[name].dialog.under === path).map(sliderRow).join('')
  const labelled = (path, checked, text, { under = false, title = '' } = {}) =>
    `<label${under ? ` class="${CLASS_PREFIX}under"` : ''}${title ? ` title="${title}"` : ''}>` +
    `<input type="checkbox" class="${SWITCH_CLASS}" data-box="${path}"${checked ? ' checked' : ''}>${text}</label>`
  const settingRows = (name) => {
    const { range, dialog: { labels, box } } = SETTINGS[name]
    if (range) return sliderRow(name) + (box ? labelled(`${box}.${name}`, state[box][name], 'Slider in panel', { under: true, title: SETTINGS[box].dialog.title }) : '')
    if (labels) return Object.entries(labels).map(([flagName, text]) => labelled(`${name}.${flagName}`, state[name][flagName], text) + rowsUnder(`${name}.${flagName}`)).join('')
    return labelled(name, state[name], SETTINGS[name].dialog.label) + rowsUnder(name)
  }
  const section = (title) => sectionTitle(title) + SETTING_NAMES.filter((name) => SETTINGS[name].dialog.section === title).map(settingRows).join('')
  const markRow = ([label, boxes]) => `<div>${label}</div>` + boxes.map((b) => b === null ? '<div></div>' : markBox(...b)).join('')
  const columnHead = (picture) => `<div class="${CLASS_PREFIX}mark-head">${markPicture(picture)}</div>`
  const marksTable = `<div class="${CLASS_PREFIX}marks-table">` +
    '<div></div>' + MARK_COLUMNS.map(columnHead).join('') + MARK_ROWS.map(markRow).join('') +
    '</div>'
  const cell = (markup) => `<div class="${CELL}">${markup}</div>`
  return `<div class="${CLASS_PREFIX}layout">` +
    cell(sectionTitle('Pen colors') + colorBlock + paletteNoteHtml(state.paletteNote, PRESETS_LEFT_OUT, NOTE) + missingNote(state.missing, state.fromPreset)) +
    cell(section('Line settings') + DIVIDER + section('Line styles')) +
    cell(sectionTitle('Marks to cycle') + '<small>What clicks step through.</small>' + marksTable) +
    cell(section('Other')) + '</div>'
}
