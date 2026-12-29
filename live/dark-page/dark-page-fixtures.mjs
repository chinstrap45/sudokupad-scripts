// What Dark Page's live tests share.
/** @typedef {import('playwright').Page} Page */

export const DATA_KEY = 'DarkPage_color'
// SudokuPad's own purple, read with no script installed.
export const OWN_PURPLE = 'rgb(106, 27, 154)'
export const DIALOG_PICKER = '.dialog input[type=color]'
export const SWATCH = '.dialog .dark-page-swatch'

/** The names of the swatches and the Custom… box that are marked as the color in the dialog. @param {Page} p */
export const marked = (p) => p.evaluate(() => [...document.querySelectorAll('.dialog .dark-page-swatch[aria-pressed=true], .dialog .dark-page-custom[data-marked=true]')].map((b) => b.getAttribute('aria-label') || b.textContent))

/** @param {Page} p */
export const pageColorOf = (p) => p.evaluate(() => window.getComputedStyle(document.body).backgroundColor)
