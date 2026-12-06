// A tool button as a solver sees, hears and presses it, for the suites of the scripts that gray one (lib/off-button.js).
// Not a check itself, so `live/**/*.live.mjs` skips it.
import { middleOf } from './input.mjs'

// A real press on the button's middle: Playwright's own click waits for an `aria-disabled` button to be enabled.
/** @param {import('playwright').Page} p @param {string} button */
export const pressMiddle = async (p, button) => p.mouse.click(...middleOf(await p.locator(button).boundingBox()))

/** @param {import('playwright').Page} p @param {string} button */
export const buttonLook = (p, button) => p.locator(button).evaluate((/** @type {HTMLElement} */ element) => ({
  title: element.title,
  label: element.getAttribute('aria-label'),
  disabled: element.getAttribute('aria-disabled'),
  // What is drawn, not the class that asks for it: the icon's parts, or the picture of a button with no `.icon` (Pen Tool Extras' page button).
  grayed: [...element.querySelectorAll('.icon > :not([data-role="menu"]), :scope > svg')].some((part) => window.getComputedStyle(part).filter.includes('grayscale'))
}))
