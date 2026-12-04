// Shared by the live checks: input a user gives the page that is not a mouse gesture on the board (a value set on an input, a key pressed, a right click's menu, a hold on a button) and the middle of a box. Not a check itself, so `live/**/*.live.mjs` skips it.

/** @typedef {import('playwright').Page} Page */
/** @typedef {import('playwright').Locator} Locator */

// Sets the input `locator` finds to `value`, with the same `input` event a user's change fires.
/** @type {(locator: Locator, value: string | number) => Promise<void>} */
export const setInputValue = (locator, value) => locator.evaluate((/** @type {HTMLInputElement} */ el, v) => { el.value = String(v); el.dispatchEvent(new Event('input', { bubbles: true })) }, value)

// Presses `key` and returns whether the page's next `keydown` was default-prevented, as an array of one.
/** @param {Page} page @param {string} key */
export async function keydownDefaults (page, key) {
  await page.evaluate(() => {
    window.__keydowns = []
    window.addEventListener('keydown', (e) => window.__keydowns.push(e.defaultPrevented), { once: true })
  })
  await page.keyboard.press(key)
  return page.evaluate(() => window.__keydowns)
}

// Right-clicks the page point `point` and returns whether the page's next `contextmenu` was default-prevented, as an array of one.
// The listener is added last, so it runs after every listener the page and the scripts added.
/** @param {Page} page @param {[number, number]} point */
export async function menuPrevented (page, point) {
  await page.evaluate(() => {
    window.__menuPrevented = []
    window.addEventListener('contextmenu', (e) => window.__menuPrevented.push(e.defaultPrevented), { once: true })
  })
  await page.mouse.click(...point, { button: 'right' })
  return page.evaluate(() => window.__menuPrevented)
}

// The middle of a box Playwright reads (`boundingBox()`), as [x, y] page pixels.
/** @type {(box: { x: number, y: number, width: number, height: number }) => [number, number]} */
export const middleOf = ({ x, y, width, height }) => [x + width / 2, y + height / 2]

// The middle of what `locator` finds once it has stopped moving: a hover waits for a stable box, so a key in a dialog still sliding in is read where it lands.
/** @param {Locator} locator */
export async function restingMiddle (locator) {
  await locator.hover()
  return middleOf(await locator.boundingBox())
}

// Holds `button` down on the middle of what `selector` finds until what `until` finds reaches `state`, and lets go whatever happens:
// the hold that opens the color pickers, or that keeps a picker held until the pickers close. A `selector` with no box on the page throws rather than hold nowhere.
/**
 * @param {Page} page
 * @param {string} selector
 * @param {string} until
 * @param {{ button?: 'left' | 'middle' | 'right', state?: 'attached' | 'detached' | 'visible' | 'hidden', timeout?: number, boxTimeout?: number }} [options]
 */
export async function holdUntil (page, selector, until, { button = 'left', state = 'attached', timeout, boxTimeout } = {}) {
  const box = await page.locator(selector).boundingBox({ timeout: boxTimeout })
  if (!box) throw new Error(`no ${selector} on the page to hold`)
  await page.mouse.move(...middleOf(box))
  await page.mouse.down({ button })
  try {
    await page.locator(until).first().waitFor({ state, timeout })
  } finally {
    await page.mouse.up({ button })
  }
}
