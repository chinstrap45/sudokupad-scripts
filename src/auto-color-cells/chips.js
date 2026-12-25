import { arrowBoxHtml } from '../../lib/arrow-menu.js'
import { buttonSwitchHtml } from '../../lib/button-switch.js'
import { contrastRatio, parseColor } from '../../lib/color-math.js'
import { escapeHtml } from '../../lib/basics.js'
import { shadeToContrast } from '../../lib/oklab.js'
import { CHIP_MAX_GROUPS } from './groups.js'
import { SCRIPT_NAME } from './identity.js'
import { MODE_NAMES } from './saved-settings.js'

/** @typedef {import('./types.js').Chip} Chip */

/**
 * @param {number[]} rgb
 * @param {number} opacity
 */
const overWhite = (rgb, opacity) => rgb.map((c) => opacity * c + (1 - opacity) * 255)

const UNREADABLE_FILL = '#ccc'
// SudokuPad draws a cell color this strong on the board and on its own color buttons (tool-color.css, --cell-color-opacity).
export const CELL_COLOR_OPACITY = 0.6

// In the icon's 100-unit box three cells run a little past the sides, into the button's margin, and stay above the arrow box.
const ICON_CELL = 38
/**
 * @param {string} word
 * @param {Chip[]} chips
 * @param {(key: string) => string} colorOf
 */
function iconRun (word, chips, colorOf) {
  return renderChips(chips, colorOf, { size: ICON_CELL, style: word, x: 50 - (chips.length || CHIP_MAX_GROUPS) * ICON_CELL / 2, y: 50 - ICON_CELL / 2 })
}

// SudokuPad's own app buttons put their icon in <div class="icon">.
/**
 * @param {string} word
 * @param {Chip[]} chips
 * @param {(key: string) => string} colorOf
 */
export const iconHtml = (word, chips, colorOf) =>
  `<div class="icon" data-on="${word !== 'off'}" style="position:relative"><svg viewBox="0 0 100 100" overflow="visible" xmlns="http://www.w3.org/2000/svg">` +
  iconRun(word, chips, colorOf) + '</svg>' + buttonSwitchHtml(word !== 'off') + arrowBoxHtml('Auto Color Cells profiles', 'Profiles') + '</div>'

/** @param {string} word */
export const buttonLabel = (word) => `${SCRIPT_NAME}: ${MODE_NAMES[word]}`
// SudokuPad's own color for an entered digit.
export const ENTERED_DIGIT_BLUE = 'rgb(29, 106, 229)'

const DIM_LINE = '#aaa'
/** @type {Record<string, { tints: boolean, ink: string, line: string }>} */
const CHIP_LOOKS = {
  on: { tints: true, ink: ENTERED_DIGIT_BLUE, line: '#000' },
  off: { tints: false, ink: '#888', line: DIM_LINE }
}
const RUN_CELL = 10
const CHIP_INK_CONTRAST = 3

// Shaded to read on the chip's color over white: the board's digit blue falls just short on orange.
/**
 * @param {string} ink
 * @param {string} fill
 * @param {number} opacity
 */
function chipInk (ink, fill, opacity) {
  const under = parseColor(fill)
  const rgb = parseColor(ink)
  if (!under || !rgb) return ink
  const shown = overWhite(under, opacity)
  if (contrastRatio(shown, rgb) >= CHIP_INK_CONTRAST) return ink
  return shadeToContrast(rgb, shown, CHIP_INK_CONTRAST, true)
}
const STROKE = 'stroke-width="1" vector-effect="non-scaling-stroke" shape-rendering="crispEdges"'

/**
 * @param {number} count
 * @param {number} size
 * @param {number | undefined} x
 * @param {number | undefined} y
 * @param {string} inner
 * @param {string} outline
 */
function chipRun (count, size, x, y, inner, outline) {
  const width = count * RUN_CELL
  const place = x === undefined ? '' : ` x="${x}" y="${y}"`
  return `<svg data-role="chips" width="${count * size}" height="${size}"${place} viewBox="0 0 ${width} ${RUN_CELL}" overflow="visible" aria-hidden="true">` +
    `${inner}<rect x="0" y="0" width="${width}" height="${RUN_CELL}" fill="none" ${outline} ${STROKE}/></svg>`
}

/**
 * @param {number} i
 * @param {string} attrs
 */
const verticalLine = (i, attrs) => `<line x1="${i * RUN_CELL}" y1="0" x2="${i * RUN_CELL}" y2="${RUN_CELL}" ${attrs} ${STROKE}/>`

// Three dashed blank cells, so a profile with no groups does not read as broken.
/**
 * @param {number} size
 * @param {number | undefined} x
 * @param {number | undefined} y
 */
function renderBlankChips (size, x, y) {
  const dash = `stroke="${DIM_LINE}" stroke-dasharray="2 2"`
  const cells = Array.from({ length: CHIP_MAX_GROUPS }, (_, i) => `<rect data-role="blank-chip" x="${i * RUN_CELL}" y="0" width="${RUN_CELL}" height="${RUN_CELL}" fill="#fff"/>`).join('')
  const dividers = Array.from({ length: CHIP_MAX_GROUPS - 1 }, (_, i) => verticalLine(i + 1, dash)).join('')
  return chipRun(CHIP_MAX_GROUPS, size, x, y, cells + dividers, dash)
}

// Fills first, then single dividers and one outline over them, so no line is doubled. `size` is one cell's width, in pixels or an enclosing SVG's units.
/**
 * @param {Chip[]} chips
 * @param {(key: string) => string} colorOf
 * @param {{ size: number, style?: string, x?: number, y?: number }} run
 */
export function renderChips (chips, colorOf, { size, style = 'on', x, y }) {
  if (chips.length === 0) return renderBlankChips(size, x, y)
  const { tints, ink: inkOn, line } = CHIP_LOOKS[style]
  const cells = chips.map(({ digit, cellKey: key }, i) => {
    // A digit in no group is left uncolored on the board, so its chip is white, not the gray of an unreadable color.
    const tinted = tints && key !== undefined
    const fill = tinted ? colorOf(key) || UNREADABLE_FILL : '#fff'
    const tint = tinted ? ` fill-opacity="${CELL_COLOR_OPACITY}"` : ''
    const ink = chipInk(inkOn, fill, tinted ? CELL_COLOR_OPACITY : 1)
    // A tinted chip sits on white, so its digit reads against the same color on a dark button.
    const base = tint ? `<rect data-role="chip-base" x="${i * RUN_CELL}" y="0" width="${RUN_CELL}" height="${RUN_CELL}" fill="#fff"/>` : ''
    return `<g data-role="chip" data-key="${escapeHtml(key ?? '')}">${base}<rect x="${i * RUN_CELL}" y="0" width="${RUN_CELL}" height="${RUN_CELL}" fill="${escapeHtml(fill)}"${tint}/>` +
      `<text x="${i * RUN_CELL + RUN_CELL / 2}" y="${RUN_CELL * 0.74}" font-family="sans-serif" font-weight="800" font-size="${RUN_CELL * 0.68}" text-anchor="middle" fill="${escapeHtml(ink)}">${escapeHtml(digit)}</text></g>`
  }).join('')
  const stroke = `stroke="${line}"`
  const dividers = chips.slice(1).map((_, i) => verticalLine(i + 1, stroke)).join('')
  return chipRun(chips.length, size, x, y, cells + dividers, stroke)
}
