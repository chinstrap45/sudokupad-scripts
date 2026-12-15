import { BOTTOM_ROW, BOTTOM_ROW_CSS } from '../../lib/bottom-row.js'
import { rem } from '../../lib/plain.js'
import { CLASS_PREFIX } from './names.js'
import { DIGIT_PAD, DIGIT_PAD_DEFAULT, MARK_HALO, HALO_STRENGTH, DIGIT_SIZE, DIGIT_SIZE_DEFAULT, CENTER_MARK_SIZE, CORNER_MARK_SIZE, MARK_SIZE_DEFAULT } from './options.js'

// SudokuPad sizes every controls button 4rem square and the digit font 2rem (1.4rem in the corner and centre tools), and refits #controls to its box on each resize, so a size in rem is refitted with the rest of the column.
const DIGIT_BUTTON_REM = 4
const DIGIT_FONT_REM = 2
const DELETE_EXTRA_REM = 0.3
const DIGIT_FONT_SMALL_REM = 1.4
function digitPadCss (percent) {
  if (percent === DIGIT_PAD_DEFAULT) return false
  const scaled = (value) => rem(value * percent / 100)
  const side = `${scaled(DIGIT_BUTTON_REM)}rem`
  const deleteWidth = `${rem(2 * scaled(DIGIT_BUTTON_REM) + DELETE_EXTRA_REM)}rem`
  return [
    // SudokuPad puts the pen line-mode box at 13rem, over the Delete row of 4rem rows: three rows and a 1rem gap.
    `.penlinemode { top: ${rem(3 * scaled(DIGIT_BUTTON_REM) + 1)}rem !important; height: ${side} !important; }`,
    `.controls-input button.digit { flex: 0 0 ${side} !important; width: ${side} !important; height: ${side} !important; font-size: ${scaled(DIGIT_FONT_REM)}rem !important; }`,
    // SudokuPad's own 8.3rem: two digit columns of 4rem and their 0.3rem of margin, less the Delete key's own margin.
    `.controls-input button[data-control="delete"] { flex: 0 0 ${deleteWidth} !important; width: ${deleteWidth} !important; height: ${side} !important; }`,
    `.tool-corner .controls-input button.digit, .tool-centre .controls-input button.digit { font-size: ${scaled(DIGIT_FONT_SMALL_REM)}rem !important; }`
  ].join('\n')
}

const HIDE_SELECT_CSS = `${BOTTOM_ROW} [data-control="select"] { display: none !important; }`

// A group's own stroke would paint its halo over the groups below it, so the halos are one layer of copies, over SudokuPad's pen and under the marks, so the halo cuts a pen line
// round each digit (docs/research/digit-outline-halo/README.md § One layer, § Over the pen).
export const HALO_LAYER_ID = `${CLASS_PREFIX}halo-layer`
export const HALO_CLASS = `${CLASS_PREFIX}halo`
export const HALO_TOP_CLASS = `${CLASS_PREFIX}halo-top`
const HALO_CELL_GROUPS = ['cell-givens', 'cell-values', 'cell-candidates', 'cell-pencilmarks']
// #underlay, #cages and #overlay hold shapes as well as text (docs/research/sudokupad-board-text-groups.md).
export const HALO_MIXED_GROUPS = ['underlay', 'cages', 'overlay']
export const HALO_GROUPS = [...HALO_MIXED_GROUPS, ...HALO_CELL_GROUPS]
// The groups that lie under the layer: their texts are copied over it too.
export const HALO_UNDER_GROUPS = [...HALO_MIXED_GROUPS, 'cell-givens']
export const MIXED_SHAPE_SELECTOR = ':is(rect, circle, ellipse, path, polygon)'
// A puzzle's own textStroke is written into the text's inline style (SvgRenderer.renderText; f-puzzles' white text gets a black one), so that stroke stays.
const SETTER_STROKE = ':not([style*="stroke:"])'
// The halo's color is --puzzle-outlines' color alone: the variable is itself translucent (alpha 0.7), and the strength is the halo's whole alpha.
const HALO_COLOR = 'rgb(from var(--puzzle-outlines) r g b / 1)'
// A copy is filled and stroked in the halo color, so the stroke of width `size` reaches size / 2 past the glyph, as SudokuPad's own stroke of that width does.
// The strength is the opacity of the whole group, so two strokes that overlap show one even shade. A copy's own styles are inline, on its tspans too
// (a center mark is one <text> with a <tspan> per digit), hence !important and both selectors.
/**
 * @param {string} group the selector of the group that holds the copies
 * @param {number} size
 * @param {number} strength percent
 */
export const haloStrokeCss = (group, size, strength) =>
  `${group} text, ${group} tspan { fill: ${HALO_COLOR} !important; fill-opacity: 1 !important; stroke: ${HALO_COLOR} !important; stroke-opacity: 1 !important; stroke-width: ${size}px !important; stroke-linejoin: round !important; stroke-linecap: round !important; paint-order: normal !important; }\n` +
  `${group} { opacity: ${strength / 100}; }`
/**
 * @param {number} size
 * @param {number} strength percent
 */
function haloCss (size, strength) {
  if (!size) return false
  const texts = [...HALO_CELL_GROUPS.map((id) => `#svgrenderer #${id} text`), ...HALO_MIXED_GROUPS.map((id) => `#svgrenderer #${id} text${SETTER_STROKE}`)]
  return `${texts.join(', ')} { stroke: none !important; }\n` +
    haloStrokeCss(`#${HALO_LAYER_ID} > .${HALO_CLASS}`, size, strength)
}

// SudokuPad's center mark is 1.2rem (1.3rem under Large digits) up to 5 digits and, from 6, a percent of its parent: 65% at 10 digits and for 9 under Large digits.
// A mark's width is measured at SudokuPad 0.616.0 on a cell 70.59 px across (docs/research/center-marks-on-colored-cells/README.md § Crowding), in the same px.
// A 9-digit mark's width under Large digits was read as the same as without it, so the 6 to 10 digit widths serve both.
export const CELL_WIDTH = 70.59
export const CENTER_MARK_WIDTHS = { 1: 12.13, 2: 24.27, 3: 36.4, 4: 48.53, 5: 60.67, 6: 59.56, 7: 61.77, 8: 61.77, 9: 59.56, 10: 66.18 }
export const LARGE_CENTER_MARK_WIDTHS = { ...CENTER_MARK_WIDTHS, 1: 13.24, 2: 26.47, 3: 39.71, 4: 52.94, 5: 66.18 }
const CENTER_COUNT_PERCENTS = { 6: 97, 7: 90, 8: 80, 9: 70, 10: 65 }
const LARGE_DIGITS_COUNT_PERCENTS = { 9: 65 }
/**
 * The scale of a center mark of `count` digits at a step of `percent`: the step, held to the largest hundredth at which the mark still fits its cell's width.
 * @param {number} percent
 * @param {number} count
 * @param {boolean} [large] under Large digits
 */
export function centerMarkScale (percent, count, large = false) {
  const widths = large ? LARGE_CENTER_MARK_WIDTHS : CENTER_MARK_WIDTHS
  const width = widths[/** @type {keyof typeof CENTER_MARK_WIDTHS} */ (count)]
  return Math.min(percent / 100, Math.floor(CELL_WIDTH / width * 100) / 100)
}
// `always` writes the rules at 100 too: the page needs none there, since SudokuPad's own sizes stand, but a copy outside #svgrenderer has no such rules to fall back on.
/**
 * @param {number} percent
 * @param {{ cls?: string, scope?: string, always?: boolean }} [where]
 */
export function centerMarkCss (percent, { cls = '.cell-candidate', scope = '', always = false } = {}) {
  if (percent === MARK_SIZE_DEFAULT && !always) return false
  const at = (/** @type {boolean} */ large) => `${large ? '.setting-largedigits ' : ''}${scope ? `${scope} ` : ''}${cls}`
  const rule = (/** @type {number} */ count, /** @type {string} */ size, /** @type {boolean} */ large) =>
    `${at(large)}[data-count="${count}"] { font-size: calc(${size} * ${centerMarkScale(percent, count, large)}) !important; }`
  const counts = [1, 2, 3, 4, 5]
  return [
    `${at(false)} { font-size: calc(1.2rem * ${percent / 100}) !important; }`,
    `${at(true)} { font-size: calc(1.3rem * ${percent / 100}) !important; }`,
    ...counts.map((count) => rule(count, '1.2rem', false)),
    ...Object.entries(CENTER_COUNT_PERCENTS).map(([count, of]) => rule(Number(count), `${of}%`, false)),
    ...counts.map((count) => rule(count, '1.3rem', true)),
    ...Object.entries(LARGE_DIGITS_COUNT_PERCENTS).map(([count, of]) => rule(Number(count), `${of}%`, true))
  ].join('\n')
}
/**
 * @param {number} percent
 * @param {{ cls?: string, scope?: string, always?: boolean }} [where]
 */
export const cornerMarkCss = (percent, { cls = '.cell-pencilmark', scope = '', always = false } = {}) => (percent !== MARK_SIZE_DEFAULT || always) && [
  `${scope ? `${scope} ` : ''}${cls} { font-size: calc(1.1rem * ${percent / 100}) !important; }`,
  `.setting-largedigits ${scope ? `${scope} ` : ''}${cls} { font-size: calc(1.3rem * ${percent / 100}) !important; }`
].join('\n')

// SudokuPad draws a given and an entered digit at 3rem, with and without Large digits. Its Custom Puzzle Font sets a size per font by a class on the body,
// which a 3rem rule would override, so under one the digits keep the font's own size.
const NO_PUZZLE_FONT = 'body:not([class*="puzzlefont-"])'
/**
 * @param {number} percent
 * @param {{ classes?: string[], scope?: string, always?: boolean }} [where]
 */
export const digitSizeCss = (percent, { classes = [`${NO_PUZZLE_FONT} .cell-given`, `${NO_PUZZLE_FONT} .cell-value`], scope = '', always = false } = {}) => (percent !== DIGIT_SIZE_DEFAULT || always) &&
  `${classes.map((cls) => `${scope ? `${scope} ` : ''}${cls}`).join(', ')} { font-size: calc(3rem * ${percent / 100}) !important; }`

/** @param {Record<string, any>} options */
export function buildCss (options) {
  return [options.hideSelect && HIDE_SELECT_CSS, options.wrapButtons && BOTTOM_ROW_CSS, digitPadCss(options[DIGIT_PAD]), haloCss(options[MARK_HALO], options[HALO_STRENGTH]), digitSizeCss(options[DIGIT_SIZE]), centerMarkCss(options[CENTER_MARK_SIZE]), cornerMarkCss(options[CORNER_MARK_SIZE])].filter(Boolean).join('\n')
}
