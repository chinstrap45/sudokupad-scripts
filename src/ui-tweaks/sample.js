import { rem } from '../../lib/basics.js'
import { CLASS_PREFIX } from './names.js'
import { MARK_HALO, HALO_STRENGTH, markWeightPx, DIGIT_SIZE, CENTER_MARK_SIZE, CORNER_MARK_SIZE, TUCK_TOTALS } from './options.js'
import { HALO_CLASS, haloStrokeCss, centerMarkCss, cornerMarkCss, digitSizeCss, markWeightCss, haloWeightCss, tuckTotalsCss } from './board-css.js'

// The sample board at the top of Board text: one row of five cells (a given, an entered digit, a center mark, corner marks round a center mark, a cage total with corner marks), drawn with the draft options.
// Most of SudokuPad's board rules are scoped to #svgrenderer, so the sample carries its own copy of the stroke, fill and sizes (docs/research/sudokupad-digit-size.md,
// sudokupad-text-stroke.md, sudokupad-board-text-groups.md), and its halo is drawn by the same rules as the board's.
const SAMPLE_ID = `${CLASS_PREFIX}sample`
const SAMPLE_CELL = 64
const SAMPLE_COLORS = ['4', '8', '9', 'r', '3']
// SudokuPad's own geometry (docs/research/ui-tweaks/sample-board-geometry.md).
const SAMPLE_TEXT_Y = 0.56 * SAMPLE_CELL
const CAGE_INSET = 0.08 * SAMPLE_CELL
const CAGE_LABEL_X = 0.035 * SAMPLE_CELL
const CAGE_LABEL_Y = 0.162 * SAMPLE_CELL
const CAGE_LABEL_BOX_CLASS = 'sample-label-box'
/** @param {Record<string, any>} options */
function sampleBoardCss (options) {
  const scope = `#${SAMPLE_ID}`
  const halo = options[MARK_HALO]
  return [
    `${scope} text { fill: var(--color-black, #000); stroke: var(--puzzle-outlines); stroke-width: var(--text-stroke-width); stroke-linecap: butt; stroke-linejoin: miter; paint-order: stroke fill; font-family: Tahoma, Roboto, Arial, sans-serif; text-anchor: middle; dominant-baseline: middle; }`,
    `${scope} .sample-given { fill: var(--puzzle-given, #000); }`,
    `${scope} .sample-value { fill: var(--puzzle-value, #1d6ae5); }`,
    digitSizeCss(options[DIGIT_SIZE], { classes: ['.sample-given', '.sample-value'], scope, always: true }),
    `${scope} .sample-candidate { fill: var(--puzzle-candidate, #000); }`,
    `${scope} .sample-pencilmark { fill: var(--puzzle-pencilmark, #000); }`,
    `${scope} .sample-label { font-size: 13px; text-anchor: start; }`,
    markWeightCss(markWeightPx(options), { center: `${scope} .sample-candidate`, corner: `${scope} .sample-pencilmark`, colors: [] }),
    centerMarkCss(options[CENTER_MARK_SIZE], { cls: '.sample-candidate', scope, always: true, weight: markWeightPx(options) }),
    cornerMarkCss(options[CORNER_MARK_SIZE], { cls: '.sample-pencilmark', scope, always: true }),
    options[TUCK_TOTALS] && tuckTotalsCss([`${scope} .sample-label`, `${scope} .${CAGE_LABEL_BOX_CLASS}`]),
    halo && `${scope} text { stroke: none !important; }\n${haloStrokeCss(`${scope} .${HALO_CLASS}`, halo, options[HALO_STRENGTH])}${haloWeightCss([`${scope} .${HALO_CLASS} .sample-candidate`, `${scope} .${HALO_CLASS} .sample-pencilmark`], halo, markWeightPx(options))}`
  ].filter(Boolean).join('\n')
}
/**
 * @param {Record<string, any>} options
 * @param {{ compactMarks?: boolean }} [settings] SudokuPad's own settings that rewrite a mark's text; the ones that only move it reach the sample through its classes.
 */
export function sampleBoardSvg (options, { compactMarks = false } = {}) {
  const size = SAMPLE_CELL
  const cells = SAMPLE_COLORS.map((key, i) => `<rect x="${i * size}" y="0" width="${size}" height="${size}" fill="var(--cell-color-${key}, #ccc)" fill-opacity="var(--cell-color-opacity, 0.6)" stroke="#888" stroke-width="1"/>`)
  const text = (/** @type {string} */ cls, /** @type {number} */ x, /** @type {number} */ y, /** @type {string} */ content, /** @type {string} */ extra = '') => `<text class="${cls}" x="${x}" y="${y}"${extra}>${content}</text>`
  const centered = (/** @type {string} */ cls, /** @type {number} */ cell, /** @type {string} */ content, /** @type {string} */ extra = '') => text(cls, rem(cell * size + size / 2), rem(SAMPLE_TEXT_Y), content, extra)
  // SudokuPad's own `.pm-N` rules move each corner mark from the middle of its cell, under Large digits too, and its alt marks rules,
  // on `.cell-pencilmark[data-val]`, place it by its value instead.
  const corners = (/** @type {number} */ cell, /** @type {string[]} */ digits) => digits.map((digit, i) => centered(`sample-pencilmark cell-pencilmark pm-${i}`, cell, digit, ` data-val="${digit}"`))
  const left = 4 * size + CAGE_INSET
  const right = 5 * size - CAGE_INSET
  // SudokuPad's Compact marks writes a run of 5 or more center marks as a range, and counts the range's characters.
  const nine = compactMarks ? '1-9' : '123456789'
  const texts = [
    centered('sample-given', 0, '5'),
    centered('sample-value', 1, '7'),
    centered('sample-candidate', 2, nine, ` data-count="${nine.length}"`),
    ...corners(3, ['1', '2', '3']),
    centered('sample-candidate', 3, '4567', ' data-count="4"'),
    text('sample-label', rem(4 * size + CAGE_LABEL_X), rem(CAGE_LABEL_Y), '15'),
    ...corners(4, ['1', '2'])
  ].join('')
  const shapes = [
    `<path class="sample-cage" d="M${rem(left)} ${rem(CAGE_INSET)} H${rem(right)} V${rem(size - CAGE_INSET)} H${rem(left)} Z" fill="none" stroke="#000" stroke-width="1.5" stroke-dasharray="5 3" shape-rendering="geometricPrecision"/>`,
    // Sized from the total's text once it is on the page (fitCageLabelBox).
    `<rect class="${CAGE_LABEL_BOX_CLASS}" fill="rgba(255,255,255,0.9)" stroke="none"/>`
  ].join('')
  return `<svg id="${SAMPLE_ID}" viewBox="0 0 ${size * SAMPLE_COLORS.length} ${size}" width="${size * SAMPLE_COLORS.length}" role="img" aria-label="A sample of the board text at these settings" style="max-width: 100%; height: auto; display: block;">` +
    `<style>${sampleBoardCss(options)}</style>` +
    `${cells.join('')}${shapes}${options[MARK_HALO] ? `<g class="${HALO_CLASS}">${texts}</g>` : ''}${texts}</svg>`
}
// SudokuPad draws the box behind a cage total from the text's own bounds, 2 px lower at the top and 3 px shorter.
/** @param {Element} holder */
export function fitCageLabelBox (holder) {
  const label = /** @type {SVGTextElement} */ (holder.querySelector('.sample-label'))
  const box = /** @type {Element} */ (holder.querySelector(`.${CAGE_LABEL_BOX_CLASS}`))
  const { x, y, width, height } = label.getBBox()
  for (const [name, value] of Object.entries({ x, y: y + 2, width, height: height - 3 })) box.setAttribute(name, String(value))
}
