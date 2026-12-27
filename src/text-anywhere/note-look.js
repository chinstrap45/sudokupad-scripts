import { LIGHT_TEXT, contrastRatio, parseColor, savedHex, toHex } from '../../lib/color-math.js'
import { shadeToContrast } from '../../lib/oklab.js'
import { escapeHtml, rem } from '../../lib/basics.js'
import { savedSliderValue, steppedSlider } from '../../lib/panel.js'
import { BACKGROUND_RADIUS, BOX_SHAPE_CSS, CLASS_PREFIX, DEFAULT_COLOR, DEFAULT_INK, DEFAULT_OPACITY, DEFAULT_WIDTH, MARGIN_COLOR, MAX_WIDTH, MIN_WIDTH, NOTE_COLOR_COUNT, NOTE_COLOR_VAR, NOTE_OPACITY_VAR, NOTE_OWN_COLOR_VAR, OPACITY_RANGE, OUTLINES, OUTLINE_EM, OUTLINE_LABELS, PAGE_BACKGROUND, PIXEL_VAR, WIDTH_RANGE, WIDTH_STEP, colorVar } from './constants.js'
import { inBox, notePadding, roundToTenth } from './geometry.js'
/** @import { TextNote, Rect, Run } from './types.js' */

// text-shadow joins with round corners, which -webkit-text-stroke does not: its miters grow spikes on A, V, W, M and 4. The ring of shadows is in em, so it follows the font size.
const HALO_SHADOWS = 16
/**
 * @param {string} outline
 * @param {string} color
 */
export function haloShadow (outline, color) {
  const reach = OUTLINE_EM[outline]
  if (reach === 0) return 'none'
  /** @param {number} value */
  const em = (value) => Math.round(value * 1000) / 1000
  return Array.from({ length: HALO_SHADOWS }, (_, k) => {
    const angle = 2 * Math.PI * k / HALO_SHADOWS
    return `${em(reach * Math.cos(angle))}em ${em(reach * Math.sin(angle))}em 0 ${color}`
  }).join(', ')
}

// `lit` is the part of the board's box that stays the page's light color (BoardMap.lit): all of it, or with Adjustable Grid Labels' frame under Dark Page the grid, what it draws and any light bands.
/**
 * @param {number[]} middle
 * @param {Rect} lit
 */
export const noteBackdrop = (middle, lit) => inBox(middle, lit) ? PAGE_BACKGROUND : MARGIN_COLOR

// WCAG 2.2 SC 1.4.3, the contrast text is read at.
const MIN_CONTRAST = 4.5

/**
 * @param {string} own
 * @param {string} behind
 */
export function readableShade (own, behind) {
  const [ink, ground] = [own, behind].map(parseColor)
  if (!ink || !ground || contrastRatio(ink, ground) >= MIN_CONTRAST) return null
  return shadeToContrast(ink, ground, MIN_CONTRAST, false)
}

// An off-board note's ink on `behind`: the default color, `own` equal to DEFAULT_INK on DEFAULT_COLOR, takes the light ink where that reads;
// a chosen color is only shaded until it reads. null where the note keeps `own`.
/**
 * @param {string} own
 * @param {string} behind
 * @param {boolean} [isDefaultColor]
 */
export function offBoardInk (own, behind, isDefaultColor = false) {
  const [ink, light, ground] = [own, LIGHT_TEXT, behind].map(parseColor)
  const isDefault = isDefaultColor && ink && toHex(ink) === DEFAULT_INK
  if (isDefault && ground && contrastRatio(light, ground) >= MIN_CONTRAST) return LIGHT_TEXT
  return readableShade(own, behind)
}

// The color an off-board note's text must read on: Dark Page's color `page`, or its box's. null where the note keeps its own color: with no Dark Page,
// and in a White or Yellow box, which the solver picked to read on. `light` is the page background a Tint box is mixed over, `ink` the note's own color.
/**
 * @param {{ bg?: boolean }} note
 * @param {string} boxColor
 * @param {{ ink: string, page: string, light: string }} colors
 */
export function shadedAgainst ({ bg }, boxColor, { ink, page, light }) {
  if (!page) return null
  if (!bg) return page
  return Object.hasOwn(BOXES, boxColor) ? BOXES[boxColor].ground({ ink, page, light }) : boxColor
}
/** @param {{ ink: string, light: string }} colors */
function tintGround ({ ink, light }) {
  const [own, ground] = [ink, light].map(parseColor)
  if (!own || !ground) return null
  return toHex(own.map((channel, i) => channel * BOX_TINT_PERCENT / 100 + ground[i] * (1 - BOX_TINT_PERCENT / 100)))
}

// A keypad button's data-value is text, and Framework.getData parses a saved number back as a number.
/** @param {any} value */
export function savedColorNumber (value) {
  const n = typeof value === 'string' && /^[0-9]$/.test(value) ? Number(value) : value
  return Number.isInteger(n) && n >= 1 && n <= NOTE_COLOR_COUNT ? n : undefined
}
/** @param {any} saved */
export const readColor = (saved) => savedColorNumber(saved) ?? DEFAULT_COLOR
/** @param {any} saved */
export const readWidth = (saved) => savedSliderValue(WIDTH_RANGE, saved) ?? DEFAULT_WIDTH
/** @param {any} saved */
const readFlag = (saved) => saved === true
export const readBackground = readFlag
// A box preset is one row of all three facts, so a preset missing one fails the type check: its `label`, its `fill` (the note's color and the backdrop behind it, as `boxFill`) and the
// `ground` its text must read on (shadedAgainst; null where the note keeps its own color).
// `backdrop` is the color behind the note (noteBackdrop). Tint ignores it: 15% of a color on Dark Page's black would be near black.
/** @type {Record<string, { label: string, fill: (noteColor: string, backdrop: string) => string, ground: (colors: { ink: string, page: string, light: string }) => string | null }>} */
const BOXES = {
  page: { label: 'Page', fill: (_noteColor, backdrop) => backdrop, ground: ({ page }) => page },
  white: { label: 'White', fill: () => BOX_WHITE, ground: () => null },
  yellow: { label: 'Yellow', fill: () => BOX_YELLOW, ground: () => null },
  tint: { label: 'Tint', fill: (noteColor) => `color-mix(in srgb, ${noteColor} ${BOX_TINT_PERCENT}%, ${PAGE_BACKGROUND})`, ground: tintGround }
}
/** @type {Record<string, string>} */
export const BOX_PRESETS = Object.fromEntries(Object.entries(BOXES).map(([name, { label }]) => [name, label]))
export const BOX_CUSTOM = 'custom'
const BOX_CUSTOM_LABEL = 'Own'
export const BOX_WHITE = '#ffffff'
export const DEFAULT_BOX_COLOR = 'page'
export const BOX_YELLOW = '#fff4b0'
const BOX_TINT_PERCENT = 15
/** @param {any} saved */
export const readBoxColor = (saved) => Object.hasOwn(BOX_PRESETS, saved) ? saved : savedHex(saved) ?? DEFAULT_BOX_COLOR
/** @param {string} setting */
export const boxChoice = (setting) => Object.hasOwn(BOX_PRESETS, setting) ? setting : BOX_CUSTOM
/**
 * @param {string} setting
 * @param {string} noteColor
 * @param {string} [backdrop]
 */
export const boxFill = (setting, noteColor, backdrop = PAGE_BACKGROUND) => Object.hasOwn(BOXES, setting) ? BOXES[setting].fill(noteColor, backdrop) : setting
// The frame is one screen pixel: PIXEL_VAR is that in the units of a note's group, and a fixed note's group, in screen pixels, sets none.
export const FRAME_COLOR = '#c4c4c4'
export const readFrame = readFlag
/** @param {boolean} on */
export const frameShadow = (on) => on ? `0 0 0 var(${PIXEL_VAR}, 1px) ${FRAME_COLOR}` : 'none'
const FONT_PROPORTIONAL = 'proportional'
const FONT_FIXED = 'fixed'
export const FONTS = { [FONT_PROPORTIONAL]: 'Proportional', [FONT_FIXED]: 'Fixed width' }
export const DEFAULT_FONT = FONT_PROPORTIONAL
export const FIXED_FONT_STACK = "ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace"
/** @param {any} saved */
export const readFont = (saved) => Object.hasOwn(FONTS, saved) ? saved : DEFAULT_FONT
/**
 * @param {string} font
 * @param {string} boardFont
 */
export const noteFontFamily = (font, boardFont) => font === FONT_FIXED ? FIXED_FONT_STACK : boardFont
/** @param {string} font */
export const renderFontChoice = (font) =>
  `<select data-role="font-choice" aria-label="Font">${Object.entries(FONTS).map(([value, label]) => `<option value="${value}"${value === font ? ' selected' : ''}>${label}</option>`).join('')}</select>`
const HALO_CELL_COLOR = '#8fb8e8'
const SAMPLE_BOX_STYLE = `display:inline-block;${BOX_SHAPE_CSS}`
const FRAME_CHOICES = [['off', 'None'], ['on', 'Thin gray']]
/** @param {{ outline: string, box: string, custom: string, frame: boolean, textColor: string }} looks */
export function renderSamplePicks ({ outline, box, custom, frame, textColor }) {
  /**
   * @param {string} role
   * @param {string} value
   * @param {string} label
   * @param {boolean} pressed
   * @param {string} sample
   */
  const pickButton = (role, value, label, pressed, sample) =>
    `<button type="button" class="${CLASS_PREFIX}pick" data-role="${role}" data-value="${value}" aria-label="${escapeHtml(label)}" aria-pressed="${pressed}">${sample}<span class="${CLASS_PREFIX}pick-label">${escapeHtml(label)}</span></button>`
  /**
   * @param {string} title
   * @param {string} note
   * @param {string[]} buttons
   * @param {string} [after]
   */
  const row = (title, note, buttons, after = '') => `<div class="${CLASS_PREFIX}section-title">${title}<span class="${CLASS_PREFIX}pick-note">${note}</span></div><div class="${CLASS_PREFIX}pick-row">${buttons.join('')}</div>${after}`
  /** @param {string} name */
  const halo = (name) => `<span class="${CLASS_PREFIX}sample" data-cell style="background:${HALO_CELL_COLOR};color:${escapeHtml(textColor)};font-size:20px;text-shadow:${escapeHtml(haloShadow(name, PAGE_BACKGROUND))}">A</span>`
  /**
   * @param {string} fill
   * @param {boolean} framed
   */
  const boxed = (fill, framed) => `<span class="${CLASS_PREFIX}sample" style="color:${escapeHtml(textColor)};font-size:18px"><span style="${SAMPLE_BOX_STYLE};background:${escapeHtml(fill)};box-shadow:${frameShadow(framed)}">A=B</span></span>`
  const choice = boxChoice(box)
  /** @param {string} id */
  const fillFor = (id) => id === BOX_CUSTOM ? custom : boxFill(id, textColor)
  return row('Halo round the letters', 'for notes without a box', OUTLINES.map((name) => pickButton('outline-pick', name, OUTLINE_LABELS[name], outline === name, halo(name)))) +
    row('Box color', 'for notes with Background on',
      [...Object.keys(BOX_PRESETS), BOX_CUSTOM].map((id) => pickButton('box-pick', id, BOX_PRESETS[id] ?? BOX_CUSTOM_LABEL, choice === id, boxed(fillFor(id), frame))),
      choice === BOX_CUSTOM ? `<input type="color" class="${CLASS_PREFIX}swatch" data-role="box-custom" value="${escapeHtml(custom)}" aria-label="Own box color" title="Own box color">` : '') +
    row('Box border', 'the line round a note with a box',
      FRAME_CHOICES.map(([value, label]) => pickButton('frame-pick', value, label, frame === (value === 'on'), boxed(fillFor(choice), value === 'on'))))
}
// Board units, as a text's height.
const TEXT_SIZE_PER_WIDTH = 2
const TEXT_SIZE_BASE = 8
/** @param {number} width */
export const textSizeFor = (width) => TEXT_SIZE_PER_WIDTH * width + TEXT_SIZE_BASE
// The 9x9's width is the slider's own; a bigger grid has smaller cells on screen, so a new note's width grows with the grid to keep its line about as tall on screen.
export const REFERENCE_GRID = 9
/** @param {number} gridSize */
const gridRatio = (gridSize) => (gridSize > 0 ? gridSize : REFERENCE_GRID) / REFERENCE_GRID
// The panel's size slider on a grid of `gridSize` cells on its longer side (#2049): the 9x9's smallest and largest text as they look on screen, scaled to the grid, in the whole sizes
// and half-width steps a note is stored in (notes-store.js refuses a size that is not a whole number). The 9x9's own range is WIDTH_RANGE.
/** @param {number} gridSize */
export function widthRange (gridSize) {
  const ratio = gridRatio(gridSize)
  const wholeSize = (/** @type {number} */ size) => Math.floor(size * ratio + 1e-9)
  return {
    min: ratio < 1 ? widthFor(wholeSize(textSizeFor(MIN_WIDTH))) : MIN_WIDTH,
    max: ratio > 1 ? widthFor(wholeSize(textSizeFor(MAX_WIDTH))) : MAX_WIDTH,
    step: WIDTH_STEP
  }
}
/**
 * @param {number} width
 * @param {number} direction
 * @param {number} [gridSize]
 */
export const sizeStep = (width, direction, gridSize = REFERENCE_GRID) => steppedSlider(widthRange(gridSize), width, direction)
// The nearest step of `range` inside it.
/**
 * @param {{ min: number, max: number, step: number }} range
 * @param {number} width
 */
const snapped = ({ min, max, step }, width) => Math.min(max, Math.max(min, min + Math.round((width - min) / step) * step))
/**
 * @param {number} width
 * @param {number} ratio
 * @param {number} gridSize the grid the result is a width on
 */
const gridScaledWidth = (width, ratio, gridSize) => snapped(widthRange(gridSize), widthFor(textSizeFor(width) * ratio))
/**
 * @param {number} width
 * @param {number} gridSize
 */
export const newNoteWidth = (width, gridSize) => gridScaledWidth(width, gridRatio(gridSize), gridSize)
// The saved next-note size stays in 9x9 units, so a size taken from a note on this grid is scaled back.
/**
 * @param {number} noteWidth
 * @param {number} gridSize
 */
export const nextNoteWidth = (noteWidth, gridSize) => gridScaledWidth(noteWidth, 1 / gridRatio(gridSize), REFERENCE_GRID)
// With no note to size, the slider sets the next note's size, which is saved in 9x9 units: the widths it can show are the ones a saved width gives back on this grid (a 9x9's range
// scaled to it), so a thumb dragged past them would snap back.
/** @param {number} gridSize */
export function nextWidthRange (gridSize) {
  const { min, max, step } = widthRange(gridSize)
  return { min: Math.max(min, newNoteWidth(MIN_WIDTH, gridSize)), max: Math.min(max, newNoteWidth(MAX_WIDTH, gridSize)), step }
}
// One step of the next note's width: on a grid bigger than the 9x9 a saved step is coarser than a grid one, so steps are taken until the width the saved size gives back is another.
/**
 * @param {number} width
 * @param {number} direction
 * @param {number} gridSize
 */
export function nextNoteStep (width, direction, gridSize) {
  const range = nextWidthRange(gridSize)
  const shown = (/** @type {number} */ value) => Math.min(range.max, Math.max(range.min, newNoteWidth(nextNoteWidth(value, gridSize), gridSize)))
  const from = shown(width)
  for (let next = width + direction * range.step; next >= range.min - range.step && next <= range.max + range.step; next += direction * range.step) {
    if (shown(next) !== from) return shown(next)
  }
  return from
}
// A note steps from its own size, not from the width the panel shows for the first selected note.
/**
 * @param {TextNote} note
 * @param {number} direction
 * @param {number} [gridSize]
 */
export const steppedNote = (note, direction, gridSize) => ({ ...note, size: textSizeFor(sizeStep(widthFor(note.size), direction, gridSize)) })
/** @param {number} size */
export const widthFor = (size) => (size - TEXT_SIZE_BASE) / TEXT_SIZE_PER_WIDTH
/** @param {TextNote} note */
export const noteOpacityPercent = (note) => note.opacity ?? DEFAULT_OPACITY
/** @param {TextNote} note */
export const noteOpacity = (note) => noteOpacityPercent(note) / 100
/** @param {any} saved */
export const readOpacity = (saved) => savedSliderValue(OPACITY_RANGE, saved) ?? DEFAULT_OPACITY

/** @param {number} n */
export const noteColorCss = (n) => `var(${colorVar(n)}, var(--puzzle-pencolor-${n}))`

// `scale` is pixels of the note's box per board unit. A note with no background is padded by its halo's reach, since its box clips what overflows it.
/**
 * @param {TextNote} note
 * @param {number[]} point
 * @param {number} scale
 * @param {string} backdrop
 * @param {{ outline: string, boxColor: string, frame: boolean }} look
 * @param {string} [ink] the color the text is drawn in: the note's own, or a shade of it
 */
export function noteStyle (note, [x, y], scale, backdrop, look, ink = noteColorCss(note.color)) {
  /** @param {number} units */
  const px = (units) => `${roundToTenth(units * scale)}px`
  const [width, height] = note.box ? note.box.map(px) : ['', '']
  const limit = note.box ? 'none' : ''
  const pad = notePadding(note, look.outline)
  const [padX, padY] = pad.map(px)
  const own = noteColorCss(note.color)
  return {
    left: `${rem(x - pad[0] * scale)}px`,
    top: `${rem(y - pad[1] * scale)}px`,
    caretColor: ink,
    fontSize: px(note.size),
    width,
    height,
    maxWidth: limit,
    maxHeight: limit,
    color: ink,
    opacity: String(noteOpacity(note)),
    [NOTE_OPACITY_VAR]: String(noteOpacity(note)),
    [NOTE_COLOR_VAR]: ink,
    [NOTE_OWN_COLOR_VAR]: own,
    backgroundColor: note.bg ? boxFill(look.boxColor, own, backdrop) : 'transparent',
    boxShadow: note.bg ? frameShadow(look.frame) : 'none',
    textShadow: note.bg ? 'none' : haloShadow(look.outline, backdrop),
    padding: `${padY} ${padX}`,
    borderRadius: note.bg ? px(BACKGROUND_RADIUS * note.size) : '0'
  }
}

/** @param {Run} run */
export const flagStyle = (run) => ({ ...(run.bold && { fontWeight: 'bold' }), ...(run.italic && { fontStyle: 'italic' }), ...(run.underline && { textDecoration: 'underline' }) })
