import { GROWING_MARKS } from './mark-rules.js'
import { dashDeclarations } from './page-look.js'
import { CELL_UNITS, FULL_WIDTH_VALUES } from './pen-lines.js'
import { PEN_COLOR_KEYS, PEN_PAGES } from './pen-values.js'
import { CLASS_PREFIX, PEN_LAYER } from './runtime.js'
import { THICKNESS } from './settings.js'

// The drag highlight (`.penhint`, also the erase highlight) is moved here, right above the pen layer, so the pen layer's opacity does not fade it.
export const HINT_LAYER_ID = `${CLASS_PREFIX}hint`

const MARK_PER_THICKNESS = 0.5

// Edge and corner marks keep their size up to the default thickness and grow above it, to 1 + MARK_GROWTH times at the largest, by a CSS scale (which also resizes
// marks already drawn) about the mark's middle. At 16 an edge X then reaches 12.8 from its middle against the line's half width of 8, so it clears a line of the same thickness.
const MARK_GROWTH = 0.6

// The outline is made in two steps. The layer's alpha is first grown square by OUTLINE_SQUARE_SHARE of the width, so a thin shape (a one-wide dot) is wide enough for
// the second step to keep; then it is blurred and cut at OUTLINE_CUT, which rounds the corners a square growth alone steps round and adds the rest of the width. Along a
// straight edge the blurred alpha falls to OUTLINE_CUT at OUTLINE_CUT_SIGMAS blur widths (the normal curve's 95th percentile) out, which sets the blur width. The cut is a steep
// ramp (OUTLINE_SOFTNESS per unit of alpha) so the edge is not jagged. A blur alone dims a thin shape below the cut at the largest widths, and its outline fades to a faint halo.
const OUTLINE_SQUARE_SHARE = 1 / 3

const OUTLINE_CUT = 0.05

const OUTLINE_CUT_SIGMAS = 1.645

const OUTLINE_SOFTNESS = 16

export const OUTLINE_FILTER_ID = `${CLASS_PREFIX}outline-filter`

// A CSS `filter: url(#id)` needs the filter's element in the document.
export const OUTLINE_HOLDER_ID = `${CLASS_PREFIX}outline-holder`

// The filter's region, in cell units, is far past any grid (100000 is over 1500 cells): the default region is a margin of the layer's bounding box, which gives a lone
// horizontal line no height to hold an outline in.
const OUTLINE_REGION = { min: -100000, size: 200000 }

/** @param {number} thickness */
export function markGrowthScale (thickness) {
  if (thickness <= THICKNESS.fallback) return 1
  const grown = 1 + MARK_GROWTH * (thickness - THICKNESS.fallback) / (THICKNESS.max - THICKNESS.fallback)
  return Math.round(grown * 1e4) / 1e4
}

// The marks are scaled by markGrowthScale about their middle (`fill-box` is the path's own box, which is centred on the edge midpoint or corner), and their stroke width is
// divided by that scale so the stroke stays as thick and only the mark's length grows. Lines are never scaled. `:root:root` outranks SudokuPad's `.cell-pen` and `.pen-3`
// width rules whichever stylesheet loads last, and the two lists share no value, so no value has two width rules.
/** @param {number} thickness */
export function buildThicknessCss (thickness) {
  const selector = (values) => values.map((v) => `:root:root .cell-pen.pen-${v}`).join(', ')
  const scale = markGrowthScale(thickness)
  return [
    `${selector(FULL_WIDTH_VALUES)} { stroke-width: ${thickness}; }`,
    `${selector(GROWING_MARKS)} { stroke-width: ${thickness * MARK_PER_THICKNESS / scale}; transform: scale(${scale}); transform-box: fill-box; transform-origin: center; }`
  ].join('\n')
}

// SudokuPad's own rule gives each stroke path `opacity: 0.8`, and each segment of a line is its own path, so strokes that overlap darken where they do. Here the paths are
// solid and the group they are drawn in carries the opacity, so the layer fades as one picture and an overlap shows the same as the rest of its stroke (where two colors
// cross, the later one covers the earlier). `:root:root` outranks SudokuPad's rule whichever stylesheet loads last.
/** @param {number} opacity */
export function buildOpacityCss (opacity) {
  return `:root:root .cell-pen { opacity: 1; }\n:root:root ${PEN_LAYER} { opacity: ${opacity / 100}; }`
}

// SudokuPad's `.penhint` is 16 wide and 0.6 opaque whatever the pen (tool-pen.css).
export const HINT_WIDTH = 16

const HINT_OPACITY = 0.6

const HINT_ERASE_OPACITY = 0.5

export const HINT_ARROWS_CLASS = `${CLASS_PREFIX}hint-arrows`

/** @param {number} dash */
export function buildFeedbackCss (dash) {
  const colorsOf = (pages) => pages.flatMap((page) => page.chars.map((char, i) => [char, PEN_COLOR_KEYS[i]]))
  const dashed = PEN_PAGES.filter((page) => page.dashed).flatMap((page) => page.chars)
  return [
    // The hint layer fades as one picture, so an arrowhead over the line shows the line's shade. The erase hint keeps its stock 0.5 overall.
    `:root:root #${HINT_LAYER_ID} { opacity: ${HINT_OPACITY}; }`,
    `:root:root #${HINT_LAYER_ID} .penhint { opacity: 1; }`,
    `:root:root #${HINT_LAYER_ID} .penhint.pencolor-erase { opacity: calc(${HINT_ERASE_OPACITY} / ${HINT_OPACITY}); }`,
    `:root:root .penhint:is(${dashed.map((char) => `.pencolor-${char}`).join(', ')}) { ${dashDeclarations(HINT_WIDTH, dash, CELL_UNITS)} }`,
    ...colorsOf(PEN_PAGES.filter((page) => page.arrowLines)).map(([char, key]) =>
      `:root:root .${HINT_ARROWS_CLASS}.pencolor-${char} { fill: var(--puzzle-pencolor-${key}); stroke: none; }`)
  ].join('\n')
}

// A filter runs on the layer's picture before its opacity does, so the outline fades with the marks. The highlight (`.penhint`) is in its own group beside the layer, so it is not outlined.
/** @param {boolean} outline */
export function buildOutlineCss (outline) {
  return outline ? `:root:root ${PEN_LAYER} { filter: url(#${OUTLINE_FILTER_ID}); }` : ''
}

// The layer's alpha is grown in the two steps described at OUTLINE_SQUARE_SHARE, as one shape, so the outline does not cut across where lines join or cross. The filter works
// in sRGB so the layer's own colors pass through unchanged.
/** @param {number} width */
export function renderOutlineFilter (width) {
  const { min, size } = OUTLINE_REGION
  const square = Math.round(width * OUTLINE_SQUARE_SHARE * 1000) / 1000
  return `<svg id="${OUTLINE_HOLDER_ID}" width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="${OUTLINE_FILTER_ID}" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB" x="${min}" y="${min}" width="${size}" height="${size}">` +
    `<feMorphology in="SourceAlpha" operator="dilate" radius="${square}" result="squared"/>` +
    `<feGaussianBlur in="squared" stdDeviation="${Math.round((width - square) / OUTLINE_CUT_SIGMAS * 1000) / 1000}" result="blurred"/>` +
    `<feComponentTransfer in="blurred" result="grown"><feFuncA type="linear" slope="${OUTLINE_SOFTNESS}" intercept="${Math.round((0.5 - OUTLINE_SOFTNESS * OUTLINE_CUT) * 1000) / 1000}"/></feComponentTransfer>` +
    '<feFlood flood-color="#ffffff" result="white"/>' +
    '<feComposite in="white" in2="grown" operator="in" result="halo"/>' +
    '<feMerge><feMergeNode in="halo"/><feMergeNode in="SourceGraphic"/></feMerge></filter></svg>'
}
