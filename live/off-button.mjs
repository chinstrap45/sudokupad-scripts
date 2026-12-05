// A tool button as a solver sees and hears it, for the suites of the scripts that gray one (lib/off-button.js).
// Not a check itself, so `live/**/*.live.mjs` skips it.
/** @param {import('playwright').Page} p @param {string} button */
export const buttonLook = (p, button) => p.locator(button).evaluate((/** @type {HTMLElement} */ element) => ({
  title: element.title,
  label: element.getAttribute('aria-label'),
  disabled: element.getAttribute('aria-disabled'),
  // What is drawn, not the class that asks for it.
  grayed: [...element.querySelectorAll('.icon > :not([data-role="menu"])')].some((part) => window.getComputedStyle(part).filter.includes('grayscale'))
}))
