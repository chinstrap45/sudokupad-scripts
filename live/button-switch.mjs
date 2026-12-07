// A bottom-row button's on/off switch as drawn (lib/button-switch.js), for the suites of the two scripts that show one.
// Not a check itself, so `live/**/*.live.mjs` skips it.
import assert from 'node:assert/strict'

// Whether the switch's three spots along its middle (under a knob on the left, the center, under a knob on the right) are painted in the button's own color:
// a filled switch with its knob right paints the first two, an outlined one with its knob left only the first.
export const SWITCH_ON = [true, true, false]
export const SWITCH_OFF = [true, false, false]

/** @param {import('playwright').Page} p @param {string} button */
export const switchOn = (p, button) => p.locator(`${button} [data-role="switch"] svg`).evaluate((/** @type {SVGSVGElement} */ svg) => {
  const ink = window.getComputedStyle(svg.closest('button')).color
  const shapes = /** @type {SVGGeometryElement[]} */ ([...svg.querySelectorAll('path, rect, circle')])
  const { width, height } = svg.viewBox.baseVal
  return [0.28, 0.5, 0.72].map((x) => shapes.some((shape) => window.getComputedStyle(shape).fill === ink && shape.isPointInFill(new window.DOMPoint(x * width, height / 2))))
})

// Fails unless the switch sits whole at the button's top left, over none of `others` (selectors inside the button) and wide enough to read.
/** @param {import('playwright').Page} p @param {string} button @param {string[]} others */
export async function assertSwitchPlaced (p, button, others) {
  const { width, ...place } = await p.locator(button).evaluate((element, selectors) => {
    const box = (/** @type {Element} */ el) => el.getBoundingClientRect()
    const own = box(element)
    const mine = box(element.querySelector('[data-role="switch"] svg'))
    return {
      width: mine.width,
      inside: mine.left >= own.left && mine.top >= own.top && mine.right <= own.right && mine.bottom <= own.bottom,
      topLeft: mine.left - own.left < own.width / 4 && mine.top - own.top < own.height / 4,
      over: selectors.filter((selector) => [...element.querySelectorAll(selector)].some((el) => {
        const r = box(el)
        return !(mine.right <= r.left || r.right <= mine.left || mine.bottom <= r.top || r.bottom <= mine.top)
      }))
    }
  }, others)
  assert.deepEqual(place, { inside: true, topLeft: true, over: [] })
  assert.equal(width >= 9, true, `the switch is ${width} px wide`)
}
