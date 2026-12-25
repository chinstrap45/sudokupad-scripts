import { SETTINGS_ICON_SVG, panelCss } from '../../lib/panel.js'
import { escapeHtml, wrapIndex } from '../../lib/basics.js'
import { sliderRowMarkup } from '../../lib/slider-row.js'
import { PAGE_BUTTON } from './page-look.js'
import { CLASS_PREFIX } from './runtime.js'
import { OPACITY, OPACITY_LABEL, THICKNESS } from './settings.js'

export const THICKNESS_SLIDER = `${CLASS_PREFIX}thickness`

export const OPACITY_SLIDER = `${CLASS_PREFIX}opacity`

export const SLIDERS = `${CLASS_PREFIX}sliders`

const SLIDER_ROW = `${CLASS_PREFIX}slider`

export const LINE_MODE_PULLDOWN = '.tool-pen .penlinemode'

export const LINE_MODE_KEY = 'ToolPen_linemode'

export const LINE_MODES = [['both', 'Center and edge'], ['centeronly', 'Center only'], ['edgeonly', 'Edge only']]

// 'both' is SudokuPad's own default.
/**
 * @param {any} data Saved data, whatever it holds.
 * @returns {string}
 */
export function normalizeLineMode (data) {
  return LINE_MODES.some(([value]) => value === data) ? data : LINE_MODES[0][0]
}

export const LINE_MODE_BUTTON = `${CLASS_PREFIX}mode`

export const SETTINGS_BUTTON = `${CLASS_PREFIX}settings`

const SETTINGS_LABEL = 'Pen Tool Extras settings'

export const TRAY_CLASS = `${CLASS_PREFIX}tray`

const CONTROL_BUTTONS = [LINE_MODE_BUTTON, PAGE_BUTTON, SETTINGS_BUTTON]

export const PEN_PANEL = '.tool-pen .controls-input'

export const controlButtonsSelector = CONTROL_BUTTONS.map((name) => `${PEN_PANEL} button.${name}`).join(', ')

export const PANEL_CSS = [
  `${LINE_MODE_PULLDOWN} { display: none; }`,
  ...panelCss({ panel: PEN_PANEL, colorButton: 'button[data-key]', controlButtons: controlButtonsSelector, tray: TRAY_CLASS, sliders: SLIDERS, sliderRow: SLIDER_ROW, picker: `${CLASS_PREFIX}picker`, wedgeSlider: THICKNESS_SLIDER, fadeSlider: OPACITY_SLIDER }),
  // Each control has its own column, so the gear stays in the third when the page button is left out.
  ...CONTROL_BUTTONS.map((name, i) => `${PEN_PANEL} button.${name} { order: ${i + 1}; grid-column: ${i + 1}; }`),
  `.${LINE_MODE_BUTTON} svg, .${PAGE_BUTTON} svg, .${SETTINGS_BUTTON} svg { width: 2.6rem; height: 2.6rem; }`,
  // SudokuPad's CSS fills every `svg path`, which would turn the icon's lines into blobs.
  `.${LINE_MODE_BUTTON} path, .${SETTINGS_BUTTON} path, .${SETTINGS_BUTTON} circle { fill: none !important; }`
].join('\n')

/** @type {Record<string, string>} */
const LINE_MODE_ICON_LINES = {
  center: '<path data-line="center" d="M7.5 7.5H16.5V16.5"/>',
  edge: '<path data-line="edge" d="M3 12H12V21"/>'
}

// Each icon is drawn at one size, 34 px on the longest side of its visible ink, centred on its ink, at 1200x900 (docs/research/pen-tool-extras/pen-tool-extras-panel-redesign-mockup.png). The
// corrections were measured from rendered pixels, one for each picture an icon can show, and live in its viewBox (live/pen-tool-extras/pen-tool-extras-panel-layout.live.mjs measures them again).
/** @type {Record<string, string>} */
const LINE_MODE_ICON_VIEWBOX = { both: '-0.62 -0.8 25.059 25.059', centeronly: '0.25 -0.57 24 24', edgeonly: '-0.54 -0.7 24.882 24.882' }

/** @type {Record<string, string[]>} */
const LINE_MODE_ICON_SHOWS = { both: ['center', 'edge'], centeronly: ['center'], edgeonly: ['edge'] }

/** @param {any} lineMode The saved line mode, whatever it holds. */
export function nextLineMode (lineMode) {
  const values = LINE_MODES.map(([value]) => value)
  return values[wrapIndex(values.indexOf(normalizeLineMode(lineMode)), 1, values.length)]
}

// The hover label is SudokuPad's own label for the current mode.
/** @param {any} lineMode The saved line mode, whatever it holds. */
export function renderLineModeButton (lineMode) {
  const mode = normalizeLineMode(lineMode)
  const label = escapeHtml(LINE_MODES.find(([value]) => value === mode)[1])
  return `<button class="${LINE_MODE_BUTTON}" data-control="penlinemode-step" data-mode="${mode}" title="${label}" aria-label="${label}">` +
    `<svg viewBox="${LINE_MODE_ICON_VIEWBOX[mode]}" fill="none" stroke="currentColor" aria-hidden="true"><path data-grid d="M3 3h18v18H3zM12 3v18M3 12h18" stroke-opacity="0.55" stroke-width="1"/>` +
    `<g stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${LINE_MODE_ICON_SHOWS[mode].map((name) => LINE_MODE_ICON_LINES[name]).join('')}</g></svg></button>`
}

// A hidden slider keeps an empty row so the other keeps its place.
/**
 * @param {number} thickness
 * @param {number} opacity
 * @param {Record<string, boolean>} show
 */
export function renderPanelSliders (thickness, opacity, show) {
  if (!show.thickness && !show.opacity) return ''
  return `<div class="${SLIDERS}">` +
    sliderRowMarkup(SLIDER_ROW, show.thickness, { id: THICKNESS_SLIDER, label: 'Thickness', range: THICKNESS, value: thickness }) +
    sliderRowMarkup(SLIDER_ROW, show.opacity, { id: OPACITY_SLIDER, label: OPACITY_LABEL, range: OPACITY, value: opacity }) +
    '</div>'
}

export function renderSettingsButton () {
  return `<button class="${SETTINGS_BUTTON}" data-control="penextras-settings" title="${SETTINGS_LABEL}" aria-label="${SETTINGS_LABEL}">` +
    `${SETTINGS_ICON_SVG}</button>`
}
