import { hiddenRowClass, hiddenRowRule } from '../../lib/dialog-rows.js'
import { colorBlockCss, presetChoices, renderColorBlock } from '../../lib/color-block.js'
import { sliderReadout } from '../../lib/panel.js'
import { paletteNoteHtml } from '../../lib/palette.js'
import { PRESETS_LEFT_OUT, missingColorsText } from '../../lib/pen-presets.js'
import { FIELD_INDENT_COLOR, FIELD_INDENT_PX, SWITCH_CLASS } from '../../lib/settings-dialog.js'
import { twoColumnCss, twoColumnHtml } from '../../lib/two-column.js'
import { PRESET_LABELS } from './colors.js'
import { PEN_COLOR_KEYS } from './pen-values.js'
import { CLASS_PREFIX } from './runtime.js'
import { SETTINGS, SETTING_NAMES } from './settings.js'

export const DIALOG_ID = `${CLASS_PREFIX}editor`
export const DIALOG_STYLE_ID = `${DIALOG_ID}-style`

/** @type {Record<string, string[]>} */
const MARK_PICTURES = {
  x: ['16', '<path d="M3 3 L13 13 M13 3 L3 13"/>'],
  directions: ['30', '<path d="M3 11 L8 5 L13 11 M17 5 L22 11 L27 5"/>'],
  circle: ['16', '<circle cx="8" cy="8" r="5.2"/>'],
  dot: ['16', '<circle cx="8" cy="8" r="3.2" fill="currentColor"/>']
}

/** @param {string} key */
const markPicture = (key) => {
  const [width, shapes] = MARK_PICTURES[key]
  return `<svg width="${width}" height="16" viewBox="0 0 ${width} 16" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${shapes}</svg>`
}

const NOTE = `${CLASS_PREFIX}note`

const { layout, sectionTitle, divider: DIVIDER } = twoColumnHtml(CLASS_PREFIX)

const MARKS_LINE_COLOR = '#eee'

const SLIDER_PX = 96

const MARK_CELL_PX = 28

const MARK_COLUMNS = ['x', 'circle', 'directions', 'dot']

/** @type {[string, ([string, string] | null)[]][]} A row's label and its four boxes, each the setting's name and label or none. */
const MARK_ROWS = [
  ['Edge', [['x', 'Edge X Mark'], ['circle', 'Edge Circle'], ['directions', 'Edge Directions'], null]],
  ['Corner', [['cornerX', 'Corner X Mark'], ['cornerCircle', 'Corner Circle'], null, null]],
  ['Cell', [['cellCross', 'Cell Cross'], ['cellCircle', 'Cell Circle'], null, ['cellDot', 'Cell Dot']]]
]

const SLIDER_COLUMNS = `${CLASS_PREFIX}columns`

const CELL = `${CLASS_PREFIX}cell`

/**
 * @param {readonly number[]} missing
 * @param {string | null} fromPreset
 */
const missingNote = (missing, fromPreset) => missing.length ? `<div class="${NOTE}">${missingColorsText(missing, fromPreset)}</div>` : ''

const EDITOR = `#${DIALOG_ID}`

// A row under a box is hidden while the box is unticked: the dialog's code sets its class (a rule on `:has()` of the box would restyle far more than the dialog, once it has been open).
const ROW_HIDDEN = hiddenRowClass(CLASS_PREFIX)

/**
 * @param {Record<string, any>} state
 * @param {string} path A box's path in the settings, as `lineStyles.dashed` or `outline`.
 */
const boxTicked = (state, path) => Boolean(path.split('.').reduce((at, key) => at?.[key], state))

const ROWS_UNDER_A_BOX = SETTING_NAMES.filter((name) => SETTINGS[name].dialog.under)

/**
 * @param {ParentNode} box
 * @param {Record<string, any>} draft
 */
export function syncHiddenRows (box, draft) {
  for (const name of ROWS_UNDER_A_BOX) {
    box.querySelector(`[data-row="${name}"]`)?.classList.toggle(ROW_HIDDEN, !boxTicked(draft, SETTINGS[name].dialog.under))
  }
}

export const DIALOG_CSS = [
  // The first column is as wide as the marks table; the pen colors fill it and never set it.
  twoColumnCss({ editor: EDITOR, prefix: CLASS_PREFIX, columns: 'max-content 1fr' }),
  hiddenRowRule(EDITOR, CLASS_PREFIX),
  `${EDITOR} .${NOTE} { margin: 6px 0; max-width: 20em; }`,
  // In the first column the note wraps to the column set by the marks table; it never sets it.
  `${EDITOR} .${CELL} .${NOTE} { width: 0; min-width: 100%; max-width: none; }`,
  // Close rows: at 1366x650 the dialog has no height to spare with Save in view.
  // Every slider row has one label column, so the five sliders start at the same x.
  `${EDITOR} .${SLIDER_COLUMNS} { display: grid; grid-template-columns: 8em ${SLIDER_PX}px 2.5em; column-gap: 8px; align-items: center; }`,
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
  `${EDITOR} .${CELL} small { width: 0; min-width: 100%; }`,
  `${EDITOR} .${CLASS_PREFIX}mark-head { color: ${FIELD_INDENT_COLOR}; }`,
  `${EDITOR} .${CLASS_PREFIX}mark-head svg { stroke-width: 2.6; overflow: visible; }`,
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
  /**
   * @param {string} key
   * @param {string} name
   */
  const markBox = (key, name) =>
    `<label title="${name}" class="${CLASS_PREFIX}mark">` +
    `<input type="checkbox" data-box="marks.${key}" aria-label="${name}" title="${name}"${state.marks[key] ? ' checked' : ''}></label>`
  /** @param {string} key */
  const sliderRow = (key) => {
    const { range, dialog: { label, under } } = SETTINGS[key]
    const value = state[key]
    return `<div data-row="${key}" class="${SLIDER_COLUMNS}${under && !boxTicked(state, under) ? ` ${ROW_HIDDEN}` : ''}">` +
      `<label for="${CLASS_PREFIX}setting-${key}" ${under ? ` class="${CLASS_PREFIX}under"` : ''}>${label}</label>` +
      `<input type="range" data-setting="${key}" min="${range.min}" max="${range.max}" step="${range.step}" value="${value}" id="${CLASS_PREFIX}setting-${key}" class="${CLASS_PREFIX}range">` +
      `<output data-readout="${key}">${sliderReadout(range, value)}</output></div>`
  }
  /** @param {string} path */
  const rowsUnder = (path) => SETTING_NAMES.filter((name) => SETTINGS[name].dialog.under === path).map(sliderRow).join('')
  /**
   * @param {string} path
   * @param {boolean} checked
   * @param {string} text
   * @param {{ under?: boolean, title?: string }} [options]
   */
  const labelled = (path, checked, text, { under = false, title = '' } = {}) =>
    `<label${under ? ` class="${CLASS_PREFIX}under"` : ''}${title ? ` title="${title}"` : ''}>` +
    `<input type="checkbox" class="${SWITCH_CLASS}" data-box="${path}"${checked ? ' checked' : ''}>${text}</label>`
  /** @param {string} name */
  const settingRows = (name) => {
    const { range, dialog: { labels, box } } = SETTINGS[name]
    if (range) return sliderRow(name) + (box ? labelled(`${box}.${name}`, state[box][name], 'Slider in panel', { under: true, title: SETTINGS[box].dialog.title }) : '')
    if (labels) return Object.entries(labels).map(([flagName, text]) => labelled(`${name}.${flagName}`, state[name][flagName], text) + rowsUnder(`${name}.${flagName}`)).join('')
    return labelled(name, state[name], SETTINGS[name].dialog.label) + rowsUnder(name)
  }
  /** @param {string} title */
  const section = (title) => sectionTitle(title) + SETTING_NAMES.filter((name) => SETTINGS[name].dialog.section === title).map(settingRows).join('')
  /** @param {[string, ([string, string] | null)[]]} row */
  const markRow = ([label, boxes]) => `<div>${label}</div>` + boxes.map((b) => b === null ? '<div></div>' : markBox(...b)).join('')
  /** @param {string} picture */
  const columnHead = (picture) => `<div class="${CLASS_PREFIX}mark-head">${markPicture(picture)}</div>`
  const marksTable = `<div class="${CLASS_PREFIX}marks-table">` +
    '<div></div>' + MARK_COLUMNS.map(columnHead).join('') + MARK_ROWS.map(markRow).join('') +
    '</div>'
  return layout(
    sectionTitle('Pen colors') + colorBlock + paletteNoteHtml(state.paletteNote, PRESETS_LEFT_OUT, NOTE) + missingNote(state.missing, state.fromPreset),
    section('Line settings') + DIVIDER + section('Line styles'),
    sectionTitle('Marks to cycle') + '<small>What clicks step through.</small>' + marksTable,
    section('Other'))
}
