/* eslint-disable no-unused-vars */
/**
 * @param {unknown} value
 * @returns {value is Record<string, any>}
 */
const isPlainObject = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value)
/** @param {number} value */
const rem = (value) => Math.round(value * 100) / 100

// SudokuPad hands every tool the keys typed into a page field too, so a key typed into a field is left to it.
/** @param {any} event */
const typedIntoField = (event) => Boolean(event.target && event.target.closest && event.target.closest('input, textarea, select, [contenteditable]'))

// Ctrl, Alt and Cmd start the browser's and SudokuPad's own chords; Shift alone is a key's own case.
/** @param {{ ctrlKey?: boolean, altKey?: boolean, metaKey?: boolean }} event */
const hasChord = (event) => Boolean(event.ctrlKey || event.altKey || event.metaKey)

/** @param {unknown} text */
const escapeHtml = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))

// A mouse event's `button` numbers the button that changed; its `buttons` has one bit per button held.
const PRIMARY_BUTTON = 0
const SECONDARY_BUTTON = 2
const PRIMARY_HELD = 1
const SECONDARY_HELD = 2

// The settings dialog's one purple: the Save fill and a dropdown's arrow. It is a shade lighter than SUDOKUPAD_PURPLE, which the focus rings keep.
const DIALOG_PURPLE = '#6b3fa0'

// WCAG 2.2 SC 2.5.8: a target is at least this many px each way.
const MIN_TARGET_PX = 24
