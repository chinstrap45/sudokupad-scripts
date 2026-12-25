import { CELL_UNITS, DIAGONAL_LINES, ORTHOGONAL_LINES, arrowHeadScaleOf, arrowHeads } from './pen-lines.js'
import { COLOR_CHARS, PEN_COLOR_KEYS, PEN_PAGES, enabledPages, stepEnabledPage } from './pen-values.js'
import { CLASS_PREFIX } from './runtime.js'
import { THICKNESS } from './settings.js'

export const PAGE_BUTTON = `${CLASS_PREFIX}page`

export const PAGE_ATTRIBUTE = 'data-pen-page'

/** @param {string} svg */
const swatchMask = (svg) => `url("data:image/svg+xml,${encodeURIComponent(svg).replace(/'/g, '%27')}") center / 100% no-repeat`

// Page 1 has no page attribute selector, so it applies with the extra pages off too, where nothing sets the attribute; the pages after it outrank it by that attribute.
/**
 * @param {string} n
 * @param {number} page
 * @param {string} svg
 */
const swatchRule = (n, page, svg) => {
  const mask = swatchMask(svg)
  return `.tool-pen button[data-key="${n}"]${page === 1 ? '' : `[${PAGE_ATTRIBUTE}="${page}"]`}:after { background-color: var(--puzzle-pencolor-${n}); -webkit-mask: ${mask}; mask: ${mask}; }`
}

// A dash of 0 is a zero-length dash with the round cap `.cell-pen` already has.
// `:root:root`: as penColorVar's (colors.js).
/**
 * @param {number} thickness
 * @param {number} dash
 */
export function buildPagesCss (thickness, dash) {
  const rules = PEN_PAGES.flatMap((page, index) => PEN_COLOR_KEYS.map((n) => swatchRule(n, index + 1, pageSwatch(page, dash, 0))))
  COLOR_CHARS.forEach(({ page: index, number }, c) => {
    if (index === 0) return
    rules.push(`.pencolor-${c} { stroke: var(--puzzle-pencolor-${number}); }`)
    // A line is stroked and an arrow is filled, in the same color: the arrows' path has no stroke of its own.
    if (PEN_PAGES[index].arrowLines) rules.push(`:root:root .pencolor-${c} [data-arrow-line-part='arrows'] { fill: var(--puzzle-pencolor-${number}); stroke: none; }`)
  })
  PEN_PAGES.forEach((page, index) => {
    if (index === 0 || !page.dashed) return
    const colors = `:is(${page.chars.map((char) => `.pencolor-${char}`).join(',')})`
    /**
     * @param {string[]} values
     * @param {number} length
     */
    const lines = (values, length) => `:root:root .cell-pen:is(${values.map((v) => `.pen-${v}`).join(',')})${colors} { ${dashDeclarations(thickness, dash, length)} }`
    rules.push(lines(ORTHOGONAL_LINES, CELL_UNITS), lines(DIAGONAL_LINES, CELL_UNITS * Math.SQRT2))
  })
  return rules.join('\n')
}

// The slant is atan(28 / 40), the rise over the run of the line the button first showed. Above the line is a dot for each enabled page with the current one
// filled, as SudokuPad's color tool's page button has.
export const PAGE_BUTTON_ANGLE = 35

// The viewBox of the icon that shows each page's style (the page the button turns to), drawn 34 px on its longest side and centred on its ink: see LINE_MODE_ICON_VIEWBOX.
const PAGE_ICON_VIEWBOX = ['0.09 -2.31 24.352 24.352', '0 -2.5 24.6 24.6', '0.12 -2.18 24.352 24.352']

/**
 * @param {number} current
 * @param {number} dash
 * @param {Record<string, boolean>} styles
 */
export function renderPageIcon (current, dash, styles) {
  const next = stepEnabledPage(current, 1, styles)
  const pages = enabledPages(styles)
  const dots = pages.map((page, i) =>
    `<circle cx="${20 - 3 * (pages.length - i - 1)}" cy="3" r="1.1" data-page-dot="${page === current ? 'filled' : 'outline'}"${page === current ? '' : ' fill="none"'}/>`)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="${PAGE_ICON_VIEWBOX[next]}">` +
    `<g data-page-sample="${next + 1}" ${SWATCH_PAINT}>${swatchPicture(PEN_PAGES[next], dash, PAGE_BUTTON_ANGLE)}</g>` +
    `<g stroke="currentColor" fill="currentColor" stroke-width="0.5">${dots.join('')}</g></svg>`
}

// The round caps take half a line width of the `stroke-dasharray` gap at each end, so the gap that shows is one line width less: this keeps it at least one, on a straight
// and a diagonal piece alike.
const MIN_DASH_GAP_PER_THICKNESS = 2

const DOT_SPACING_PER_THICKNESS = 2

// With the spacing exactly `length / dots` the last dot falls on the segment's end, where the browser draws no zero-length dash, so a line's far end would have no dot;
// shrinking the spacing puts it a hair before the end (0.0064 of a unit on a cell of 64).
const END_DOT_SHRINK = 0.9999

// Each segment is its own path with its own pattern, so a whole number of periods is fitted to the segment's `length`. A dash of 0 is dots (a zero-length dash with the round cap), one on each end of the segment.
// A dash's pattern starts half a dash in, so the two halves at a cell boundary make one whole dash: the ends of a line, every turn and every join are inked, as on a solid line.
// A dash too long to leave a gap of MIN_DASH_GAP_PER_THICKNESS line widths is shortened, so a page 2 line never draws solid.
/**
 * @param {number} thickness
 * @param {number} dash
 * @param {number} length
 */
function dashPattern (thickness, dash, length) {
  if (dash === 0) {
    return { on: 0, gap: END_DOT_SHRINK * length / Math.max(1, Math.round(length / (DOT_SPACING_PER_THICKNESS * thickness))), offset: 0 }
  }
  const minGap = MIN_DASH_GAP_PER_THICKNESS * thickness
  let periods = Math.max(1, Math.round(length / ((dash + DOT_SPACING_PER_THICKNESS) * thickness)))
  while (periods > 1 && length / periods - dash * thickness < minGap) periods--
  const period = length / periods
  const on = Math.min(dash * thickness, period - minGap)
  return { on, gap: period - on, offset: on / 2 }
}

/**
 * @param {number} thickness
 * @param {number} dash
 * @param {number} length
 */
export function dashDeclarations (thickness, dash, length) {
  const { on, gap, offset } = dashPattern(thickness, dash, length)
  return `stroke-dasharray: ${on} ${gap};${dash === 0 ? '' : ` stroke-dashoffset: ${offset};`}`
}

const SWATCH_LINE = { width: 3, from: 2, to: 22, middle: 12 }

// The dash layout was worked out at width 2. The width 3 round caps add 0.5 to each end of a dash, so each dash is 1 shorter and each gap 1 longer to show the same gaps, and
// the offset moves by half of that to keep each dash centred. A dot (a dash of 0) cannot be shorter.
const SWATCH_PATTERN_WIDTH = 2

// The scale at which a head sticks out 2.4 past the width 3 line, whatever the arrow spacing.
const SWATCH_ARROW_SCALE = 0.4588

/** @param {number} dash */
function swatchDashes (dash) {
  const { on, gap } = dashPattern(SWATCH_PATTERN_WIDTH, dash, SWATCH_LINE.to - SWATCH_LINE.from)
  const shown = Math.max(0, on - 1)
  return { on: shown, gap: gap + 1, offset: shown / 2 }
}

const swatchArrows = () => arrowHeads([SWATCH_LINE.from, SWATCH_LINE.middle], [SWATCH_LINE.to, SWATCH_LINE.middle], arrowHeadScaleOf(THICKNESS.fallback) * SWATCH_ARROW_SCALE, 2)

// `currentColor`, so one picture works both as a CSS mask and inline.
const SWATCH_PAINT = "fill='none' stroke='currentColor' stroke-linecap='round'"

/**
 * @param {PenPage} page
 * @param {number} dash
 * @param {number} angle
 */
function swatchPicture (page, dash, angle) {
  const { on, gap, offset } = swatchDashes(dash)
  /** @param {number} x */
  const round = (x) => Math.round(x * 1000) / 1000
  const dashes = page.dashed ? ` stroke-dasharray='${round(on)} ${round(gap)}' stroke-dashoffset='${round(offset)}'` : ''
  const line = `<path d='M${SWATCH_LINE.from} ${SWATCH_LINE.middle}H${SWATCH_LINE.to}' stroke-width='${SWATCH_LINE.width}'${dashes}/>${page.arrowLines ? `<path d='${swatchArrows()}' fill='currentColor' stroke='none'/>` : ''}`
  return `<g transform='rotate(${-angle} ${SWATCH_LINE.middle} ${SWATCH_LINE.middle})'>${line}</g>`
}

/** @typedef {{ chars: string[], reverse?: string[], dashed: boolean, arrowLines?: boolean }} PenPage */
/**
 * @param {PenPage} page
 * @param {number} dash
 * @param {number} angle
 */
export const pageSwatch = (page, dash, angle) => `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' ${SWATCH_PAINT}>${swatchPicture(page, dash, angle)}</svg>`
