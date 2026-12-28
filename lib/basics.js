/**
 * @param {unknown} value
 * @returns {value is Record<string, any>}
 */
export const isPlainObject = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value)
/** @param {number} value */
export const rem = (value) => Math.round(value * 100) / 100

// SudokuPad hands every tool the keys typed into a page field too, so a key typed into a field is left to it.
/** @param {any} event */
export const typedIntoField = (event) => Boolean(event.target && event.target.closest && event.target.closest('input, textarea, select, [contenteditable]'))

// Ctrl, Alt and Cmd start the browser's and SudokuPad's own chords; Shift alone is a key's own case.
/** @param {{ ctrlKey?: boolean, altKey?: boolean, metaKey?: boolean }} event */
export const hasChord = (event) => Boolean(event.ctrlKey || event.altKey || event.metaKey)

/** @param {unknown} text */
export const escapeHtml = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))

// A mouse event's `button` numbers the button that changed; its `buttons` has one bit per button held.
// Every class Auto Rules Resizer puts on the page starts with this; UI Tweaks' halo reads none of them (#2288).
export const RULES_RESIZER_CLASS_PREFIX = 'rules-resizer-'

export const PRIMARY_BUTTON = 0
export const SECONDARY_BUTTON = 2
export const PRIMARY_HELD = 1
export const SECONDARY_HELD = 2

// The settings dialog's purple, a shade lighter than SUDOKUPAD_PURPLE.
export const DIALOG_PURPLE = '#6b3fa0'

// WCAG 2.2 SC 2.5.8: a target is at least this many px each way.
export const MIN_TARGET_PX = 24

/**
 * @param {string} id
 * @param {string} css
 * @param {Document} [doc]
 */
export function writeStyle (id, css, doc = document) {
  let style = doc.getElementById(id)
  if (!style) {
    style = doc.createElement('style')
    style.id = id
    doc.head.appendChild(style)
  }
  if (style.textContent !== css) style.textContent = css
}

/**
 * @param {number} index
 * @param {number} delta
 * @param {number} count
 */
export const wrapIndex = (index, delta, count) => (((index + delta) % count) + count) % count
