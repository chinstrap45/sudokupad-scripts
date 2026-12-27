// Not a check itself, so `live/**/*.live.mjs` skips it.

import assert from 'node:assert/strict'
import { savedState, savedValue } from './settings.mjs'
import { stable } from './settle.mjs'
import { OTHER_TOOL, OTHER_TOOL_KEY } from './all-scripts.mjs'

import { SLIDER_THUMB_REM } from '../lib/slider-row.js'

// The thumb's centre runs from half a thumb in from each end of the track. A press on the thumb drags it by the offset it was pressed at
// and does not jump, so when the thumb is under the target the track is first pressed at its other end.
/** @param {import('playwright').Page} p @param {string} slider @param {number} value */
export async function slideTo (p, slider, value) {
  const { box, min, max, thumb, now } = await p.evaluate(([selector, rem]) => {
    const input = /** @type {HTMLInputElement} */ (document.querySelector(selector))
    const { x, y, width, height } = input.getBoundingClientRect()
    return { box: { x, y, width, height }, min: Number(input.min), max: Number(input.max), now: Number(input.value), thumb: rem * parseFloat(window.getComputedStyle(document.documentElement).fontSize) }
  }, /** @type {[string, number]} */ ([slider, SLIDER_THUMB_REM]))
  const xOf = (v) => box.x + thumb / 2 + (box.width - thumb) * (v - min) / (max - min)
  const y = box.y + box.height / 2
  if (Math.abs(xOf(now) - xOf(value)) < thumb && now !== value) await p.mouse.click(xOf(value <= (min + max) / 2 ? max : min), y)
  await p.mouse.click(xOf(value), y)
}

// Presses `slider` at fraction `from` of its width and drags to fraction `to`. Leaves the mouse button down, so the caller can read the value mid-drag.
/** @param {import('playwright').Page} p @param {string} slider @param {number} from @param {number} to */
export async function dragTrack (p, slider, from, to) {
  const { x, y, width, height } = await p.locator(slider).boundingBox()
  await p.mouse.move(x + width * from, y + height / 2)
  await p.mouse.down()
  await p.mouse.move(x + width * to, y + height / 2, { steps: 12 })
}

// Attack 17: drags `slider`, presses a tool hotkey mid-drag and releases elsewhere; the drag must end. `key` is the slider's saved setting.
/**
 * @param {import('playwright').Page} p
 * @param {{ slider: string, key: string, tool: () => unknown, returnToTool: () => unknown, errors: string[], sliders: string }} options
 */
export async function assertSliderDragEndsOnHotkey (p, { slider, key, tool, returnToTool, errors, sliders }) {
  const valueOf = () => p.evaluate((s) => Number(/** @type {HTMLInputElement} */ (document.querySelector(s)).value), slider)
  const before = await valueOf()
  const box = await p.locator(slider).boundingBox()
  const y = box.y + box.height / 2
  await p.mouse.move(box.x + box.width * 0.1, y)
  await p.mouse.down()
  await p.mouse.move(box.x + box.width * 0.9, y, { steps: 12 })
  assert.notEqual(await stable(valueOf), before, 'the drag moved the slider')
  await p.keyboard.press(OTHER_TOOL_KEY)
  assert.equal(await tool(), OTHER_TOOL, 'the hotkey switched the tool')
  await p.mouse.move(box.x + box.width * 0.3, y, { steps: 4 })
  await p.mouse.up()
  assert.equal(await tool(), OTHER_TOOL, 'the release kept the new tool')
  await returnToTool()
  const saved = await savedValue(p, key)
  assert.notEqual(saved, null, `${key} is saved`)
  assert.equal(Number(savedState(saved)), await valueOf(), 'the saved value is the one the slider shows')
  const resting = await valueOf()
  const { min, max } = await p.evaluate((s) => ({ min: Number(/** @type {HTMLInputElement} */ (document.querySelector(s)).min), max: Number(/** @type {HTMLInputElement} */ (document.querySelector(s)).max) }), slider)
  // The end of the track farther from the resting value, so a click cannot land on the value the drag left.
  await slideTo(p, slider, resting - min > max - resting ? min : max)
  assert.notEqual(await stable(valueOf), resting, 'the slider answers a click again')
  assert.equal(await p.evaluate((s) => document.activeElement?.matches(`${s} input`) === true, sliders), false, 'no slider keeps the focus')
  assert.deepEqual(errors, [], 'the page shows no error')
}
