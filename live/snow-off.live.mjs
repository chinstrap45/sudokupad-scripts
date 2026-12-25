/* global Framework, FeatureSeasonal */
// SudokuPad's snow is off on a page where one of the scripts runs (`turnSnowOff`, lib/boot.js).
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { middleOf } from './input.mjs'
import { SWITCHES_KEY } from '../src/puzzle-megapack/switches.js'
import { addScripts, GM_PREFIX, MEGAPACK, openWith, useBrowser } from './session.mjs'

const browser = useBrowser()
const SNOW_BUTTON = '#seasonal-snowtoggle'
// The mask is drawn as the snow starts, and again 120 ms after a change to the board.
const QUIET_MS = 1500

// Puts the snow button on the page as SudokuPad does in December and January, whatever the month, with the falling flakes (a file the recording lacks) stubbed, and counts the
// masks the snow draws of the board.
async function addSnowButton (p) {
  await p.waitForFunction(() => Framework.features.seasonal)
  await p.evaluate(async () => {
    const page = /** @type {any} */ (window)
    page.SnowFX = class { start () {} stop () {} refresh () {} releaseSnowAt () {} }
    const snow = Framework.features.seasonal
    const stock = Object.getPrototypeOf(snow).renderSnowMask
    page.__snowMasks = 0
    snow.renderSnowMask = function (...args) { page.__snowMasks++; return stock.apply(this, args) }
    // @ts-expect-error SudokuPad's own class, which no script reads.
    FeatureSeasonal.isSnowSeason = () => true
    // A page in season has added the button already: its handler goes too, or one press would toggle twice.
    snow.removeSnow()
    Framework.app.off('control-snowtoggle')
    await snow.handleInitSnow()
    // SudokuPad binds a new button late (`refreshControls` is throttled), and a press before that does nothing.
    ;/** @type {any} */ (Framework.app).___unthrottledRefreshControls()
  })
}
/** @param {import('playwright').Page} p @param {[number, number]} at */
const pressSnowButton = async (p, [x, y]) => {
  await p.mouse.click(x, y)
  await p.mouse.move(0, 0)
}
const buttonMiddle = async (p) => {
  const box = await p.locator(SNOW_BUTTON).boundingBox()
  assert.ok(box, 'the snow button is shown')
  return /** @type {[number, number]} */ (middleOf(box))
}
const masks = (p) => p.evaluate(() => /** @type {any} */ (window).__snowMasks)
const enterDigit = (p) => p.evaluate(() => {
  const { app } = Framework
  app.select(app.puzzle.cells.find((cell) => !cell.given && !cell.value))
  app.act({ type: 'value', arg: '7' })
  app.deselect()
})
const snowing = (p) => p.evaluate(() => document.documentElement.classList.contains('seasonal-snow'))

// Where SudokuPad puts the button, read on a page with no script.
async function placeOfButton () {
  const { context, p } = await openWith(browser(), [])
  await addSnowButton(p)
  const at = await buttonMiddle(p)
  await context.close()
  return at
}

// The Megapack's saved switches; a script on its own reads none.
const seedTextAnywhereOn = (p) => p.addInitScript(([key, value]) => {
  if (window.location.hostname === 'sudokupad.app') window.localStorage.setItem(key, value)
}, [GM_PREFIX + SWITCHES_KEY, JSON.stringify({ 'text-anywhere': true })])

describe('SudokuPad\'s snow with a script on', { concurrency: false }, () => {
  for (const [name, script] of /** @type {[string, import('./session.mjs').Script][]} */ ([['Text Anywhere', 'text-anywhere.user.js'], ['the Megapack with Text Anywhere on', MEGAPACK]])) {
    it(`${name} stops a snow that is on, and takes its button away`, async () => {
      const { context, p, errors } = await openWith(browser(), [], { seed: seedTextAnywhereOn })
      await addSnowButton(p)
      await pressSnowButton(p, await buttonMiddle(p))
      await p.waitForFunction(() => /** @type {any} */ (window).__snowMasks > 0 && Framework.features.seasonal.snow?.fx)
      await addScripts(p, [script])
      const before = await masks(p)
      await enterDigit(p)
      // "Nothing happened in this time".
      await p.waitForTimeout(QUIET_MS)
      assert.equal(await masks(p) - before, 0, 'masks after an entry')
      assert.equal(await snowing(p), false)
      assert.equal(await p.locator(SNOW_BUTTON).isVisible(), false)
      assert.deepEqual(errors, [])
      await context.close()
    })

    it(`${name} hides a snow button that comes after it, and a press where the button would be starts no snow`, async () => {
      const at = await placeOfButton()
      const { context, p, errors } = await openWith(browser(), [script], { seed: seedTextAnywhereOn })
      await addSnowButton(p)
      await pressSnowButton(p, at)
      await enterDigit(p)
      // "Nothing happened in this time".
      await p.waitForTimeout(QUIET_MS)
      assert.equal(await masks(p), 0, 'masks after a press and an entry')
      assert.equal(await p.locator(SNOW_BUTTON).isVisible(), false)
      assert.deepEqual(errors, [])
      await context.close()
    })
  }

  it('the Megapack with every part off leaves the button and the snow', async () => {
    const { context, p, errors } = await openWith(browser(), [])
    await addSnowButton(p)
    await addScripts(p, [MEGAPACK])
    await p.locator('.megapack-welcome-bar').waitFor({ state: 'visible' })
    assert.equal(await p.locator(SNOW_BUTTON).isVisible(), true, 'the snow button is still shown')
    await pressSnowButton(p, await buttonMiddle(p))
    await p.waitForFunction(() => /** @type {any} */ (window).__snowMasks > 0)
    assert.equal(await snowing(p), true)
    assert.deepEqual(errors, [])
    await context.close()
  })
})
