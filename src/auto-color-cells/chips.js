// How a profile's chips and the mode button's icon look.
import { arrowBoxHtml } from '../../lib/arrow-menu.js'
import { buttonSwitchHtml } from '../../lib/button-switch.js'
import { contrastRatio, parseColor } from '../../lib/color-math.js'
import { escapeHtml } from '../../lib/basics.js'
import { CHIP_MAX_GROUPS } from './groups.js'
import { SCRIPT_NAME } from './identity.js'
import { MODE_NAMES } from './saved-settings.js'

/** @typedef {import('./types.js').Chip} Chip */

// SudokuPad draws a cell color at `CELL_COLOR_OPACITY` over its white board.
const overWhite = (rgb, opacity) => rgb.map((c) => opacity * c + (1 - opacity) * 255)

const UNREADABLE_FILL = '#ccc'
// SudokuPad draws a cell color this strong on the board and on its own color buttons (tool-color.css, --cell-color-opacity).
export const CELL_COLOR_OPACITY = 0.6

// The icon is drawn in 100 by 100 units. A run of three cells reaches a little past its sides, into the button's margin,
// and stays above the arrow box in the lower right.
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
  '<div class="icon" style="position:relative"><svg viewBox="0 0 100 100" overflow="visible" xmlns="http://www.w3.org/2000/svg">' +
  iconRun(word, chips, colorOf) + '</svg>' + buttonSwitchHtml(word !== 'off') + arrowBoxHtml('Auto Color Cells profiles', 'Profiles') + '</div>'

/** @param {string} word */
export const buttonLabel = (word) => `${SCRIPT_NAME}: ${MODE_NAMES[word]}`
// SudokuPad's own color for an entered digit, which a painted digit key shows on its group's color.
export const ENTERED_DIGIT_BLUE = 'rgb(29, 106, 229)'

const DIM_LINE = '#aaa'
// On, a chip is filled with its group's color (`tints`) and its digit is SudokuPad's own blue; off, it is white with a grey digit.
const CHIP_LOOKS = {
  on: { tints: true, ink: ENTERED_DIGIT_BLUE, line: '#000' },
  off: { tints: false, ink: '#888', line: DIM_LINE }
}
const RUN_CELL = 10
const CHIP_INK_CONTRAST = 3

// A chip's digit, darkened until it reads at 3:1 on the chip's color, which sits on white; on a chip too dark for that it is lightened instead.
// The board's own digit blue falls just short on orange.
function chipInk (ink, fill, opacity) {
  const under = parseColor(fill)
  const rgb = parseColor(ink)
  if (!under || !rgb) return ink
  const shown = overWhite(under, opacity)
  const ratio = (text) => contrastRatio(shown, text)
  const toward = (target) => {
    let shifted = rgb
    while (ratio(shifted) < CHIP_INK_CONTRAST && shifted.some((c) => c !== target)) shifted = shifted.map((c) => Math.round(c + (target - c) * 0.05))
    return shifted
  }
  if (ratio(rgb) >= CHIP_INK_CONTRAST) return ink
  const darker = toward(0)
  const moved = ratio(darker) >= CHIP_INK_CONTRAST ? darker : toward(255)
  return `rgb(${moved.join(', ')})`
}
const STROKE = 'stroke-width="1" vector-effect="non-scaling-stroke" shape-rendering="crispEdges"'

function chipRun (count, size, x, y, inner, outline) {
  const width = count * RUN_CELL
  const place = x === undefined ? '' : ` x="${x}" y="${y}"`
  return `<svg data-role="chips" width="${count * size}" height="${size}"${place} viewBox="0 0 ${width} ${RUN_CELL}" overflow="visible" aria-hidden="true">` +
    `${inner}<rect x="0" y="0" width="${width}" height="${RUN_CELL}" fill="none" ${outline} ${STROKE}/></svg>`
}

const verticalLine = (i, attrs) => `<line x1="${i * RUN_CELL}" y1="0" x2="${i * RUN_CELL}" y2="${RUN_CELL}" ${attrs} ${STROKE}/>`

// A profile with no groups shows three blank cells, dashed like a color on no page, so the run does not read as broken.
function renderBlankChips (size, x, y) {
  const dash = `stroke="${DIM_LINE}" stroke-dasharray="2 2"`
  const cells = Array.from({ length: CHIP_MAX_GROUPS }, (_, i) => `<rect data-role="blank-chip" x="${i * RUN_CELL}" y="0" width="${RUN_CELL}" height="${RUN_CELL}" fill="#fff"/>`).join('')
  const dividers = Array.from({ length: CHIP_MAX_GROUPS - 1 }, (_, i) => verticalLine(i + 1, dash)).join('')
  return chipRun(CHIP_MAX_GROUPS, size, x, y, cells + dividers, dash)
}

// A run of joined cells, one per chip: fills first, then single dividers and one outline over them, so no line is doubled.
// `size` is one cell's width, in pixels or in the units of an enclosing SVG, which `x` and `y` place it in.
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
