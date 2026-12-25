import { PEN_COLOR_NUMBERS } from '../../lib/pen-presets.js'
import { hasChord, typedIntoField, wrapIndex } from '../../lib/basics.js'
import { SLIDER_STEP_KEYS, heldSliderSteps, steppedSlider } from '../../lib/panel.js'
import { THICKNESS } from './settings.js'

export const PEN_COLOR_KEYS = PEN_COLOR_NUMBERS.map(String)

// Page N's characters line up with PEN_COLOR_KEYS, so a recolor changes the pen on every page.
// A stroke stores the character after its value (`pc:a`), and any lowercase letter draws, undoes and replays (docs/research/sudokupad-pen-tool.md, "Pen colors past nine").
// Page 1 is SudokuPad's own and stays first: stock SudokuPad can select only its characters.
// A pen value has no direction, so an arrow page's pen is two characters: `chars` for a line dragged the way SudokuPad draws the value, `reverse` for the other way.
// Only `chars` is ever selected.
export const PEN_PAGES = [
  { chars: PEN_COLOR_KEYS, dashed: false },
  { chars: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'], dashed: true },
  { chars: ['j', 'l', 'n', 'p', 'r', 't', 'v', 'x', 'z'], reverse: ['k', 'm', 'o', 'q', 's', 'u', 'w', 'y', '0'], dashed: false, arrowLines: true }
]

// SudokuPad's own `ToolPen_color` stays a digit: stock SudokuPad throws when the pen tool opens on a letter there, and this script may be removed with the letter saved.
export const PEN_KEY = 'PenColor_pen'

export const COLOR_CHARS = new Map(PEN_PAGES.flatMap((page, index) => page.chars.flatMap((pen, i) => {
  /** @param {boolean | null} forward */
  const entry = (forward) => ({ pen, page: index, number: PEN_COLOR_KEYS[i], forward, reverse: page.arrowLines ? page.reverse[i] : undefined })
  return page.arrowLines ? [[pen, entry(true)], [page.reverse[i], entry(false)]] : [[pen, entry(null)]]
})))

// An arrow page's reverse characters are on no button, so they are no pen.
/** @param {string} pen */
export function penOf (pen) {
  const entry = COLOR_CHARS.get(pen)
  return entry && entry.pen === pen ? entry : undefined
}

/** @param {string} pen */
export function penPageOf (pen) {
  const entry = penOf(pen)
  return entry ? entry.page : -1
}

/** @param {string} pen */
export function penNumber (pen) {
  const entry = penOf(pen)
  return entry && entry.number
}

/**
 * @param {number} page
 * @param {string} number
 */
export function penCharOn (page, number) {
  return PEN_PAGES[page].chars[PEN_COLOR_KEYS.indexOf(number)]
}

/** @param {KeyboardEvent} event */
export const hasModifier = (event) => hasChord(event) || event.shiftKey

/**
 * @param {KeyboardEvent} event
 * @param {number} page
 */
export function digitKeyPen (event, page) {
  if (hasModifier(event) || typedIntoField(event)) return null
  return PEN_COLOR_KEYS.includes(event.key) ? penCharOn(page, event.key) : null
}

// SudokuPad's own pen tool does nothing with these keys (docs/research/sudokupad-pen-tool.md § + and -). A held key repeats on Text Anywhere's ramp, timed by the
// script (see HELD_REPEAT_MS), so a keydown with `event.repeat` is ignored.
/** @type {Record<string, number>} lib/panel.js's SLIDER_STEP_KEYS, widened so any key can index it. */
const STEP_KEYS = SLIDER_STEP_KEYS

/** @param {KeyboardEvent} event */
export function thicknessKeyDirection (event) {
  const direction = STEP_KEYS[event.key]
  return !direction || event.repeat || hasChord(event) || typedIntoField(event) ? null : direction
}

/**
 * @param {KeyboardEvent} event
 * @param {number} thickness
 */
export function thicknessKeyStep (event, thickness) {
  const direction = thicknessKeyDirection(event)
  return direction === null ? null : steppedSlider(THICKNESS, thickness, direction)
}

/**
 * @param {number} direction
 * @param {number} heldMs
 * @param {number} thickness
 */
export const heldThicknessStep = (direction, heldMs, thickness) => steppedSlider(THICKNESS, thickness, direction * heldSliderSteps(heldMs))

// SudokuPad's `getData` parses what it reads, so a saved '3' comes back as the number 3.
/** @param {any} data Saved data, whatever it holds. */
export function normalizePen (data) {
  const pen = typeof data === 'number' ? String(data) : data
  return typeof pen === 'string' && penPageOf(pen) !== -1 ? pen : null
}

/** @param {Record<string, boolean>} styles */
export function enabledPages (styles) {
  return PEN_PAGES.map((_, index) => index).filter((index) => index === 0 || (PEN_PAGES[index].arrowLines ? styles.arrows : styles.dashed))
}

// `page` may itself be a page that is not enabled.
/**
 * @param {number} page
 * @param {number} delta
 * @param {Record<string, boolean>} styles
 */
export function stepEnabledPage (page, delta, styles) {
  const enabled = enabledPages(styles)
  let next = page
  do next = wrapIndex(next, delta, PEN_PAGES.length)
  while (!enabled.includes(next))
  return next
}

/**
 * @param {string} pen
 * @param {Record<string, boolean>} styles
 */
export function pageAfterSave (pen, styles) {
  const page = penPageOf(pen)
  return page === -1 || enabledPages(styles).includes(page) ? pen : penNumber(pen)
}
