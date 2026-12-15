import { writeStyle } from './write-style.js'
// copy-global writeStyle // eslint-disable-line no-redeclare
export const OFF_BUTTON_CLASS = 'sudokupad-scripts-off'
export const OFF_BUTTON_STYLE_ID = 'sudokupad-scripts-off-button'
// The `:not(#…)` gives the rules an id's weight, to outrank a script's own `#control-…` pressed look. The corner arrow stays as it was: its menu still opens.
export const OFF_BUTTON = `.${OFF_BUTTON_CLASS}[aria-disabled]:not(#sudokupad-scripts-none)`
export const OFF_BUTTON_GRAY = 'filter: grayscale(1); opacity: .35;'
export const OFF_BUTTON_CSS = [
  `${OFF_BUTTON} { color: #8a8a8a !important; cursor: default !important; box-shadow: none !important; }`,
  `${OFF_BUTTON} .icon > :not([data-role="menu"]) { ${OFF_BUTTON_GRAY} }`,
  // A button with no `.icon` holds its picture directly.
  `${OFF_BUTTON} > svg { ${OFF_BUTTON_GRAY} }`
].join('\n')

/**
 * @param {HTMLElement} button
 * @param {string} label
 * @param {string | null} offNote
 */
export function nameToolButton (button, label, offNote) {
  const off = offNote !== null
  if (off) writeStyle(OFF_BUTTON_STYLE_ID, OFF_BUTTON_CSS, button.ownerDocument)
  const name = off ? offNote : label
  button.title = name
  button.setAttribute('aria-label', name)
  button.classList.toggle(OFF_BUTTON_CLASS, off)
  // Not `disabled`, which would also swallow the tooltip and a click on the corner arrow inside the button.
  if (off) button.setAttribute('aria-disabled', 'true')
  else button.removeAttribute('aria-disabled')
  // The arrow inside would otherwise read as disabled with the button, and its menu still opens.
  const arrow = button.querySelector('[data-role="menu"]')
  if (off) arrow?.setAttribute('aria-disabled', 'false')
  else arrow?.removeAttribute('aria-disabled')
}
