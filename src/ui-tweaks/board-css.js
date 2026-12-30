import { BOTTOM_ROW, BOTTOM_ROW_CSS } from '../../lib/bottom-row.js'
import { isFirefox } from '../../lib/browser.js'
import { HALO_LAYER_ID, HALO_GROUP_ORDER } from '../../lib/ui-tweaks-halo.js'
import { CLASS_PREFIX } from './names.js'
import { MARK_HALO, HALO_STRENGTH, markWeightPx, DIGIT_SIZE, DIGIT_SIZE_DEFAULT, CENTER_MARK_SIZE, CORNER_MARK_SIZE, MARK_SIZE_DEFAULT, TUCK_TOTALS } from './options.js'

const HIDE_SELECT_CSS = `${BOTTOM_ROW} [data-control="select"] { display: none !important; }`

// A group's own stroke would paint its halo over the groups below it, so the halos are one layer of copies, over SudokuPad's pen and under the marks, so the halo cuts a pen line
// round each digit (docs/research/digit-outline-halo/README.md § One layer, § Over the pen).
export const HALO_CLASS = `${CLASS_PREFIX}halo`
export const HALO_TOP_CLASS = `${CLASS_PREFIX}halo-top`
const HALO_CELL_GROUPS = ['cell-givens', 'cell-values', ...HALO_GROUP_ORDER]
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
// A copy is filled and stroked in the halo color, so a stroke of width `size` reaches size / 2 past the glyph, as SudokuPad's own does. The strength is the whole group's opacity,
// so overlapping strokes show one even shade. A copy's own styles are inline, on its tspans too (a center mark is one <text> with a <tspan> per digit), hence !important and both selectors.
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
 * @param {number} weight Mark weight in px, 0 for Off
 */
function haloCss (size, strength, weight) {
  if (!size) return false
  const texts = [...HALO_CELL_GROUPS.map((id) => `#svgrenderer #${id} text`), ...HALO_MIXED_GROUPS.map((id) => `#svgrenderer #${id} text${SETTER_STROKE}`)]
  return `${texts.join(', ')} { stroke: none !important; }\n` +
    haloStrokeCss(`#${HALO_LAYER_ID} > .${HALO_CLASS}`, size, strength) +
    haloWeightCss(HALO_GROUP_ORDER.flatMap((id) => [`#${HALO_LAYER_ID} > .${HALO_CLASS} > .${id} text`, `#${HALO_LAYER_ID} > .${HALO_CLASS} > .${id} tspan`]), size, weight)
}

// Mark weight (#1974): four text-shadow copies in the mark's own fill color, in px of the board (a cell is 64). A shadow cannot be said to be "the fill", so each fill SudokuPad gives a mark has its
// shadow written in the same variable; a fill another script sets by a rule of its own is not followed.
const CENTER_INK = 'var(--puzzle-candidate, #000)'
const CORNER_INK = 'var(--puzzle-pencilmark, #000)'
// Later wins at equal specificity, so the conflict color comes last.
/** @type {[string[], string][]} */
const BOARD_MARK_COLORS = [
  [['#svgrenderer #cell-candidates .cell-candidate .given'], 'var(--puzzle-givenCandidate, #000)'],
  [['#svgrenderer #cell-pencilmarks text.cell-pencilmark.givenCornermark'], 'var(--puzzle-givenCornermark, #000)'],
  [['.setting-checkpencilmarks #svgrenderer #cell-candidates .conflict', '.setting-checkpencilmarks #svgrenderer #cell-pencilmarks .conflict'], 'var(--puzzle-pencilmarkerror)']
]
/**
 * Widens the halo copies of marks by the weight, so the halo shows as far round a thickened mark as round a plain one.
 * @param {string[]} selectors the texts of the halo copies of the marks
 * @param {number} size the halo size
 * @param {number} weight px, 0 for Off
 */
export const haloWeightCss = (selectors, size, weight) => (weight ? '\n' + `${selectors.join(', ')} { stroke-width: ${size + weight}px !important; }` : '')
/**
 * @param {number} weight px, 0 for Off
 * @param {{ center?: string, corner?: string, colors?: [string[], string][] }} [where] selectors of the marks, and [selectors, ink] for a mark SudokuPad fills another way
 */
export function markWeightCss (weight, { center = '#svgrenderer #cell-candidates text.cell-candidate', corner = '#svgrenderer #cell-pencilmarks text.cell-pencilmark', colors = BOARD_MARK_COLORS } = {}) {
  if (!weight) return false
  // Copies of the digit in its own ink, shifted half the weight left, right, up and down. A stroke over the fill left pale specks inside round digits (#2338).
  const half = Math.round(weight / 2 * 1e4) / 1e4
  // SudokuPad's own outline stroke would paint over the shadow, so it goes: the mark's stroke was replaced by the weight's before, too.
  const look = (/** @type {string} */ ink) => `stroke: none !important; text-shadow: ${[[half, 0], [-half, 0], [0, half], [0, -half]].map(([x, y]) => `${x}px ${y}px 0 ${ink}`).join(', ')} !important;`
  return [
    `${center} { ${look(CENTER_INK)} }`,
    `${corner} { ${look(CORNER_INK)} }`,
    ...colors.map(([selectors, ink]) => `${selectors.join(', ')} { ${look(ink)} }`)
  ].join('\n')
}

// SudokuPad's center mark is 1.2rem (1.3rem under Large digits) up to 5 digits and, from 6, a percent of its parent: 65% at 10 digits and for 9 under Large digits.
// A mark's width is measured at SudokuPad 0.616.0 on a cell 70.59 px across (docs/research/center-marks-on-colored-cells/README.md § Crowding), in the same px.
// A 6 to 10 digit width is the wider of two Chromium readings: digits rounded to whole pixels (headless Linux) and not rounded (§ The Chromium sweep).
export const CELL_WIDTH = 70.59
// A cell is 64 units of the board, whatever its size on screen.
const BOARD_CELL = 64
export const CENTER_MARK_WIDTHS = { 1: 12.13, 2: 24.27, 3: 36.4, 4: 48.53, 5: 60.67, 6: 59.56, 7: 62.49, 8: 63.56, 9: 62.51, 10: 66.18 }
// Under Large digits a 9-digit mark is 65% of its parent, not 70%, so it has a width of its own.
export const LARGE_CENTER_MARK_WIDTHS = { ...CENTER_MARK_WIDTHS, 1: 13.24, 2: 26.47, 3: 39.71, 4: 52.94, 5: 66.18, 9: 59.56 }
// Firefox has widths of its own (the same section of that note).
export const FIREFOX_CENTER_MARK_WIDTHS = { 1: 11.92, 2: 23.83, 3: 35.75, 4: 47.67, 5: 59.56, 6: 57.83, 7: 62.63, 8: 63.58, 9: 62.63, 10: 64.62 }
export const FIREFOX_LARGE_CENTER_MARK_WIDTHS = { ...FIREFOX_CENTER_MARK_WIDTHS, 1: 12.92, 2: 25.83, 3: 38.75, 4: 51.67, 5: 64.59, 9: 58.16 }
const CENTER_COUNT_PERCENTS = { 6: 97, 7: 90, 8: 80, 9: 70, 10: 65 }
const LARGE_DIGITS_COUNT_PERCENTS = { 9: 65 }
/**
 * The step `percent`, held to the largest hundredth at which a mark of `count` digits still fits its cell's width.
 * @param {number} percent
 * @param {number} count
 * @param {boolean} [large] under Large digits
 * @param {boolean} [firefox] by Firefox's widths
 * @param {number} [weight] Mark weight in board px, a cell being 64: its stroke widens the mark by that much
 */
export function centerMarkScale (percent, count, large = false, firefox = isFirefox(), weight = 0) {
  const widths = firefox
    ? (large ? FIREFOX_LARGE_CENTER_MARK_WIDTHS : FIREFOX_CENTER_MARK_WIDTHS)
    : (large ? LARGE_CENTER_MARK_WIDTHS : CENTER_MARK_WIDTHS)
  const width = widths[/** @type {keyof typeof CENTER_MARK_WIDTHS} */ (count)]
  return Math.min(percent / 100, Math.floor((CELL_WIDTH - weight * CELL_WIDTH / BOARD_CELL) / width * 100) / 100)
}
// `always` writes the rules at 100 too: the page needs none there, since SudokuPad's own sizes stand, but a copy outside #svgrenderer has no such rules to fall back on.
/**
 * @param {number} percent
 * @param {{ cls?: string, scope?: string, always?: boolean, weight?: number }} [where] weight: Mark weight in px
 */
export function centerMarkCss (percent, { cls = '.cell-candidate', scope = '', always = false, weight = 0 } = {}) {
  if (percent === MARK_SIZE_DEFAULT && !always) return false
  const at = (/** @type {boolean} */ large) => `${large ? '.setting-largedigits ' : ''}${scope ? `${scope} ` : ''}${cls}`
  const rule = (/** @type {number} */ count, /** @type {string} */ size, /** @type {boolean} */ large) =>
    `${at(large)}[data-count="${count}"] { font-size: calc(${size} * ${centerMarkScale(percent, count, large, isFirefox(), weight)}) !important; }`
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
// which a 3rem rule would override, so under one the digits keep the font's own size. The selector starts with the cell class, not `body`, so the Screenshot copies
// it (docs/research/sudokupad-screenshot-tool.md, #2033); the screenshot has no body class, so the rule applies there.
const NO_PUZZLE_FONT = ':not(body[class*="puzzlefont-"] *)'
/**
 * @param {number} percent
 * @param {{ classes?: string[], scope?: string, always?: boolean }} [where]
 */
export const digitSizeCss = (percent, { classes = [`.cell-given${NO_PUZZLE_FONT}`, `.cell-value${NO_PUZZLE_FONT}`], scope = '', always = false } = {}) => (percent !== DIGIT_SIZE_DEFAULT || always) &&
  `${classes.map((cls) => `${scope ? `${scope} ` : ''}${cls}`).join(', ')} { font-size: calc(3rem * ${percent / 100}) !important; }`

// A cage's total is a text on a white box, both of the class cage-label, and the halo's copies keep the class: one rule moves them all.
// It scales each from its own top left corner and sets no font size, since SudokuPad sizes the box from the text's own bounds, which a font size changes and a transform does not.
// Tuned by eye, in board units (a cell is 64): a smaller move or a larger scale puts a two-digit total's box over a corner mark's digit at the default size (from 13.5 down), and a larger move puts it
// past the cell's edge or its digits under a box border (to 1.5 in).
// The selector starts with the class, so the Screenshot copies it (docs/research/sudokupad-screenshot-tool.md).
/** @param {string[]} [selectors] */
export const tuckTotalsCss = (selectors = ['.cage-label']) =>
  `${selectors.join(', ')} { transform: translate(-0.7px, -2px) scale(0.85); transform-box: fill-box; transform-origin: 0 0; }`

/** @param {Record<string, any>} options */
export function buildCss (options) {
  return [options.hideSelect && HIDE_SELECT_CSS, options.wrapButtons && BOTTOM_ROW_CSS, haloCss(options[MARK_HALO], options[HALO_STRENGTH], markWeightPx(options)), markWeightCss(markWeightPx(options)), digitSizeCss(options[DIGIT_SIZE]), centerMarkCss(options[CENTER_MARK_SIZE], { weight: markWeightPx(options) }), cornerMarkCss(options[CORNER_MARK_SIZE]), options[TUCK_TOTALS] && tuckTotalsCss()].filter(Boolean).join('\n')
}
/**
 * The halo's rule alone, for its own style: '' with Halo size Off.
 * @param {Record<string, any>} options
 */
export const buildHaloCss = (options) => haloCss(options[MARK_HALO], options[HALO_STRENGTH], markWeightPx(options)) || ''
/**
 * @param {Record<string, any>} options
 */
export const buildBoardCss = (options) => buildCss({ ...options, [MARK_HALO]: 0 })
