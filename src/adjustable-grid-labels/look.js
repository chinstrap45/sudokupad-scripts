import { arrowBoxHtml, MENU_DIVIDER_HTML } from '../../lib/arrow-menu.js'
import { buttonSwitchHtml } from '../../lib/button-switch.js'
import { parseColor, savedHex, toHex } from '../../lib/color-math.js'
import { DARK_PAGE_COLOR_VAR } from '../../lib/page-style-watch.js'
import { rem } from '../../lib/basics.js'
import { DIALOG_BUTTON_FACE, dialogShellCss } from '../../lib/settings-dialog.js'
import { sliderRowMarkup } from '../../lib/slider-row.js'
import { BOARD_SELECTOR, FRAME_ID } from './labels.js'
import { SCRIPT_NAME, CLASS_PREFIX, GROUP_ID, NUMBERS_ID, SUDOKUPAD_LABELS_ID } from './names.js'
import { PENPA_LABEL_REM, SIZE_RANGE, DEFAULT_SIZE, QUIET_COLOR, QUIET_GRAY, SIDE_CHOICES, FRAME_CHOICES } from './saved.js'

// SVG text fills black unless told, so `currentColor` makes the labels the board's text color, as SudokuPad's labels compute to, when that color is chosen.
// One rule hides SudokuPad's labels while these show; its setting is never changed. On the dark frame the numbers are Penpa's dark-desk `#f3f4f6`
// (penpa-edit docs/ui/desk.css, `.ui-dark`).
export const RUN_CLASS = `${CLASS_PREFIX}run`
// On the board while a frame, dark or light, is drawn.
export const FRAMED_CLASS = `${CLASS_PREFIX}framed`
// DARK_PAGE_COLOR_VAR (lib/page-style-watch.js) is Dark Page's page color on the body. While Dark Page is on, the board's box takes it past the light area, and on
// the dark frame (frame setting Dark) the bands do too, so the dark area runs into the page whatever dark color the solver chose.
const PAGE_COLOR = `var(${DARK_PAGE_COLOR_VAR})`
const NUMBERS_ON_DARK = '#f3f4f6'
/**
 * @param {Record<string, any>} settings
 * @param {boolean} darkPageOn
 */
export const darkFrame = ({ frame }, darkPageOn) => darkPageOn && frame === 'dark'
// Dark Page's body text is light, so a Light frame under it needs a dark color of its own, Dark Page's own.
const NUMBERS_ON_LIGHT_FRAME = '#222222'
/**
 * @param {Record<string, any>} settings
 * @param {boolean} darkPageOn
 */
export const fixedNumbers = (settings, darkPageOn) => (darkFrame(settings, darkPageOn) ? NUMBERS_ON_DARK : settings.color === QUIET_COLOR ? QUIET_GRAY : darkPageOn ? NUMBERS_ON_LIGHT_FRAME : null)
const SELECTION_TINT = { ink: [17, 24, 39], alpha: 0.08 }
const SELECTION_TINT_DARK_PAGE = { ink: [255, 255, 255], alpha: 0.15 }
/** @param {{ ink: number[], alpha: number }} tint */
const tintFill = ({ ink, alpha }) => `rgba(${ink.join(', ')}, ${alpha})`
const SELECTION_FILL = tintFill(SELECTION_TINT)
const SELECTION_FILL_DARK_PAGE = tintFill(SELECTION_TINT_DARK_PAGE)
/**
 * @param {Record<string, any>} settings
 * @param {boolean} darkPageOn
 */
export const highlightFill = (settings, darkPageOn) => settings.highlightColor || (darkFrame(settings, darkPageOn) ? SELECTION_FILL_DARK_PAGE : SELECTION_FILL)
// The highlight as it looks on the band, one opaque color, which the dialog's swatch shows: a chosen color, else the tint over the band's color, or over
// `pageColor`, Dark Page's, on the dark frame.
/**
 * @param {Record<string, any>} settings
 * @param {boolean} darkPageOn
 * @param {string} [pageColor]
 */
export function shownHighlight (settings, darkPageOn, pageColor = '') {
  if (settings.highlightColor) return settings.highlightColor
  const onDarkFrame = darkFrame(settings, darkPageOn)
  const under = parseColor(onDarkFrame ? pageColor : settings.band)
  const { ink, alpha } = onDarkFrame ? SELECTION_TINT_DARK_PAGE : SELECTION_TINT
  return toHex(under.map((channel, i) => channel + (ink[i] - channel) * alpha))
}
// The numbers take no stroke, whatever SudokuPad's own rule gives board text: its Outlines on digits setting strokes every `#svgrenderer text` white (`--text-stroke-width: 2px`), docs/research/sudokupad-text-stroke.md.
/**
 * @param {Record<string, any>} settings
 * @param {boolean} [darkPageOn]
 */
export const buildCss = (settings, darkPageOn = false) => {
  const { size, color, bold, band } = settings
  const onDarkFrame = darkFrame(settings, darkPageOn)
  return [
    `#${NUMBERS_ID} text { font-size: ${rem(PENPA_LABEL_REM * size / 100)}rem; font-weight: ${bold ? 'bold' : 'normal'}; font-variant-numeric: tabular-nums; fill: ${savedHex(color) || fixedNumbers(settings, darkPageOn) || 'currentColor'}; stroke: none !important; stroke-width: 0 !important; paint-order: normal !important; }`,
    `#${GROUP_ID} rect { fill: ${onDarkFrame ? PAGE_COLOR : band}; }`,
    `#${GROUP_ID} feFlood { flood-color: ${onDarkFrame ? PAGE_COLOR : band}; }`,
    // More specific than Dark Page's own rule for the box (the `:not` adds an id for that alone), whichever script's style comes last; no `:has()`, which made the browser
    // restyle the page for every mark (#2085). The box sits at a fraction of a pixel, and the light area's fill showed
    // through its partly covered last pixel column and row: a page-colored outline round the box covers it.
    // Not a `box-shadow`: Chromium reads no opaque area from a box drawn with one, and on a screen that smooths text it then splits the board into layers (#2362, docs/research/large-puzzle-speed.md § Dark Page with the grid labels).
    ...(darkPageOn ? [`#${FRAME_ID} { fill: var(--body-bg); pointer-events: none; }`, `html body ${BOARD_SELECTOR}.${FRAMED_CLASS}:not(#${GROUP_ID}) { background-color: ${PAGE_COLOR} !important; outline: 2px solid ${PAGE_COLOR}; }`] : []),
    `#${SUDOKUPAD_LABELS_ID} { display: none !important; }`
  ].join('\n')
}

export const BUTTON_NAME = 'adjustablegridlabels'
export const BUTTON = `#control-${BUTTON_NAME}`
const MENU_ID = `${CLASS_PREFIX}menu`
export const MENU = `#${MENU_ID}`
export const ARROW = `${BUTTON} [data-role="menu"]`
export const MENU_SIZE_ID = `${CLASS_PREFIX}menu-size`
const MENU_COLOR_ID = `${CLASS_PREFIX}menu-color`

export const ROW_CLASS = `${CLASS_PREFIX}row`
/**
 * @param {string} id
 * @param {string} name
 */
export const sizeRow = (id, name) => `<div class="${ROW_CLASS}"><label class="${CLASS_PREFIX}row-name" for="${id}">${name}</label>` +
  `<input type="range" id="${id}" data-setting="size" min="${SIZE_RANGE.min}" max="${SIZE_RANGE.max}" step="${SIZE_RANGE.step}"><output data-readout="size"></output></div>`
// The slider is the pen panel's (lib/slider-row.js); its value is a placeholder, since the menu is drawn from the saved settings after it is built.
// A color input has no empty value, so the dialog's Default color button is the one way to unset the color, and the menu's swatch says where it is.
export const MENU_SLIDER_ROW = `${CLASS_PREFIX}menu-slider`
/** @param {boolean} more */
const menuLookRows = (more) => `<label class="${ROW_CLASS}"><input type="color" id="${MENU_COLOR_ID}" data-setting="color" aria-label="Number color" title="Number color${more ? '. The default color is set in Settings.' : ''}"><span>Number color</span></label>` +
  `<div class="${ROW_CLASS}"><span>Size</span>${sliderRowMarkup(MENU_SLIDER_ROW, true, { id: MENU_SIZE_ID, label: 'Size', range: SIZE_RANGE, value: DEFAULT_SIZE }).replace('<input ', '<input data-setting="size" ')}<output data-readout="size"></output></div>`
/**
 * @param {string} id
 * @param {string} name
 * @param {string} label
 * @param {string} [hint]
 */
export const colorRow = (id, name, label, hint = '') => `<div class="${ROW_CLASS}"><label class="${CLASS_PREFIX}row-name" for="${id}">${label}</label>` +
  `<input type="color" id="${id}" data-setting="${name}"><output data-readout="${name}"></output><button type="button" data-act="default-${name}">Default color</button></div>${hint && `<small>${hint}</small>`}`
/** @type {Record<string, string>} */
const FRAME_NAMES = { dark: 'Dark', light: 'Light' }
/** @param {string} id */
export const frameRow = (id) => `<div class="${ROW_CLASS}"><label class="${CLASS_PREFIX}row-name" for="${id}">Frame under Dark Page</label>` +
  `<select id="${id}" data-setting="frame">${FRAME_CHOICES.map((choice) => `<option value="${choice}">${FRAME_NAMES[choice]}</option>`).join('')}</select></div>` +
  '<small>Dark puts white numbers on the page\'s dark color. Light keeps the look of a normal page.</small>'

// A numbering row starts pick mode; its reset is a second item beside it, and an empty box keeps the values in one column while there is none.
/** @param {{ act: string, name: string, value: string, resetAct: string, resetName: string, changed: boolean, off: string }} row */
const numberingRow = ({ act, name, value, resetAct, resetName, changed, off }) =>
  `<div class="${CLASS_PREFIX}line${off && ` ${CLASS_PREFIX}line-off`}"><button type="button" data-act="${act}"${off}><span>${name}</span><span class="${CLASS_PREFIX}value">${value}</span></button>` +
  (changed ? `<button type="button" class="${CLASS_PREFIX}reset" data-act="${resetAct}" aria-label="${resetName}" title="${resetName}"${off}>↺</button>` : `<span class="${CLASS_PREFIX}reset"></span>`) + '</div>'

// The numbering rows move the labels, so they are off while the labels are, or the pick is.
/**
 * @param {Record<string, any>} settings
 * @param {{ pickOff?: boolean, more?: boolean, numbering?: Partial<ReturnType<typeof import('./labels.js').numberingOf>> }} [menu]
 */
export function renderMenu ({ show, sides }, { pickOff = false, more = true, numbering = {} } = {}) {
  /** @param {string} text */
  const title = (text) => `<div class="${CLASS_PREFIX}menu-title">${text}</div>`
  /** @param {number} count */
  const radio = (count) => `<button type="button" role="menuitemradio" data-act="sides" data-sides="${count}" aria-checked="${sides === count}">${count} sides</button>`
  const off = show && !pickOff ? '' : ' disabled'
  const { r1c1 = '', r1c1Changed = false, range = '', rangeChanged = false } = numbering
  return title('Sides') + SIDE_CHOICES.map(radio).join('') +
    title('Look') + menuLookRows(more) +
    title('Numbering') +
    numberingRow({ act: 'pick', name: 'Choose r1c1…', value: r1c1, resetAct: 'reset', resetName: 'Reset r1c1', changed: r1c1Changed, off }) +
    numberingRow({ act: 'pick-range', name: 'Choose labelled cells…', value: range, resetAct: 'reset-range', resetName: 'Reset labelled cells', changed: rangeChanged, off }) +
    (more ? `${MENU_DIVIDER_HTML}<button type="button" class="${CLASS_PREFIX}more" data-act="more">⚙ Settings…</button>` : '')
}

/** @param {boolean} show */
export const buttonLabel = (show) => `${SCRIPT_NAME}: ${show ? 'on' : 'off'}`

// The icon's numbers are white; on a dark page the band is light purple, so showButtonState sets this variable to Dark Page's button face (`BUTTON_BG` in dark-page.user.js; test/cross-script-names.test.js keeps them equal) instead.
export const ICON_INK_VAR = '--agl-icon-ink'
export const ICON_INK = '#fff'
export const ICON_INK_ON_DARK = '#2a2a2a'
// The cells are fainter than the band so the band leads. The switch starts off; showButtonState draws the real state as the button goes in.
export const iconHtml = () => {
  const band = '<path data-id="band" d="M11 8H53a3 3 0 0 1 3 3V23H23V53a3 3 0 0 1-3 3H11a3 3 0 0 1-3-3V11a3 3 0 0 1 3-3Z"/>'
  const cells = [0, 1].map((r) => [0, 1].map((c) => `<rect data-id="cell" x="${26 + c * 15}" y="${26 + r * 15}" width="15" height="15"/>`).join('')).join('')
  const across = [0, 1].map((i) => `<text x="${33.5 + i * 15}" y="20">${i + 1}</text>`).join('')
  const down = [0, 1].map((i) => `<text x="15.5" y="${37.5 + i * 15}">${i + 1}</text>`).join('')
  return '<div class="icon" style="position:relative"><svg viewBox="0 0 64 64" overflow="visible" xmlns="http://www.w3.org/2000/svg">' +
    `<g fill="currentColor">${band}</g><g fill="none" stroke="currentColor" stroke-width="2" opacity=".55">${cells}</g>` +
    `<g style="fill:var(${ICON_INK_VAR},${ICON_INK});font:900 12px sans-serif" text-anchor="middle">${across}${down}</g></svg>` +
    buttonSwitchHtml(false) +
    arrowBoxHtml(`${SCRIPT_NAME} menu`, 'Sides and row 1, column 1') + '</div>'
}

// On a dialog row whose setting has no effect for now.
export const ROW_HIDDEN = `${CLASS_PREFIX}row-hidden`
export const DIALOG_ID = `${CLASS_PREFIX}dialog`
// The shared dialog's footer buttons (lib/settings-dialog.js), whose rules the Color row's button takes, so a restyle of the footer reaches them.
const FOOTER_BUTTON = `.dialog:has(#${DIALOG_ID}) .dialog-options button`
const ROW_BUTTON = `#${DIALOG_ID} .${ROW_CLASS} button`
// Every footer button rule but the Save button's own, moved onto the row's buttons.
export const ROW_BUTTON_RULES = dialogShellCss(DIALOG_ID).split('\n')
  .filter((rule) => rule.startsWith(FOOTER_BUTTON) && !rule.startsWith(`${FOOTER_BUTTON}[`))
  .map((rule) => ROW_BUTTON + rule.slice(FOOTER_BUTTON.length))
export const DIALOG_CSS = [
  // Close rows: the labels behind the dialog follow the draft, and a taller dialog would cover them.
  `#${DIALOG_ID} .${CLASS_PREFIX}option { margin: 2px 0; }`,
  `#${DIALOG_ID} .${ROW_CLASS} { display: flex; align-items: center; gap: 18px; margin: 2px 0; }`,
  `#${DIALOG_ID} .${ROW_CLASS} + small { margin: -2px 0 4px; }`,
  `#${DIALOG_ID} .${ROW_HIDDEN}, #${DIALOG_ID} .${ROW_HIDDEN} + small { visibility: hidden; }`,
  // One width for the rows' names, so the slider and the color input start in one column.
  `#${DIALOG_ID} .${CLASS_PREFIX}row-name { flex: none; width: 11em; }`,
  `#${DIALOG_ID} .${ROW_CLASS} input[type=range] { flex: none; width: 180px; }`,
  ...ROW_BUTTON_RULES,
  `${ROW_BUTTON} { padding: 0 18px !important; height: 30px !important; line-height: 28px !important; }`,
  `${ROW_BUTTON}:disabled { opacity: .45; cursor: default; background: ${DIALOG_BUTTON_FACE} !important; box-shadow: none !important; }`
].join('\n')
