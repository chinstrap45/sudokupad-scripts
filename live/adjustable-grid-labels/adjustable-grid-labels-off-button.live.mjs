/* global Framework */
import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { BUTTON, FILE, GROUP_ID, MENU, openMenu, savedKeys, withPlant } from './adjustable-grid-labels-fixtures.mjs'
import { SUDOKUPAD_ORIGIN } from '../cache.mjs'
import { buttonLook, pressMiddle } from '../off-button.mjs'
import { SWITCH_OFF, switchOn } from '../button-switch.mjs'
import { scriptSource, useBrowser } from '../session.mjs'
import { settle } from '../settle.mjs'

const NOTE = 'Adjustable Grid Labels: labels is off because SudokuPad changed.'
const OFF = { title: NOTE, label: NOTE, disabled: 'true', grayed: true }
const press = (p) => pressMiddle(p, BUTTON)

const browser = useBrowser()

describe('Adjustable Grid Labels\' button with the labels off', { concurrency: false }, () => {
  let context, p, errors

  before(async () => {
    const skip = /^adjustable-grid-labels: labels skipped because SudokuPad has no app\.puzzle\.getMinMaxRC$/
    ;({ context, p, errors } = await withPlant(browser(), `Framework.app.puzzle.getMinMaxRC = undefined;\n${scriptSource(FILE)}`, skip))
    await p.locator(BUTTON).waitFor({ state: 'visible' })
  })
  after(async () => { await context.close() })

  it('is grayed, not shown as on, and says why in its tooltip and accessible name', async () => {
    assert.deepEqual(await settle(() => buttonLook(p, BUTTON), OFF), OFF)
    assert.equal(await p.locator(BUTTON).getAttribute('aria-pressed'), null)
    // Show labels is saved on, so only the labels being off keeps the switch off.
    assert.deepEqual(await switchOn(p, BUTTON), SWITCH_OFF)
  })

  it('a press saves nothing and changes nothing', async () => {
    await press(p)
    assert.deepEqual(await savedKeys(p), [])
    assert.deepEqual(await buttonLook(p, BUTTON), OFF)
  })

  it('the icon\'s numbers still follow a dark page', async () => {
    const ink = () => p.locator(`${BUTTON} svg text`).first().evaluate((text) => window.getComputedStyle(text).fill)
    await p.evaluate(() => {
      const style = document.createElement('style')
      style.id = 'planted-dark-page'
      style.textContent = 'body { --dark-page-color: #000000 }'
      document.head.appendChild(style)
    })
    assert.equal(await settle(ink, 'rgb(42, 42, 42)'), 'rgb(42, 42, 42)')
    await p.evaluate(() => document.getElementById('planted-dark-page').remove())
    assert.equal(await settle(ink, 'rgb(255, 255, 255)'), 'rgb(255, 255, 255)')
  })

  it('its menu still opens with Settings…, and Choose r1c1… is off', async () => {
    await openMenu(p)
    assert.equal(await p.locator(`${MENU} [data-act="pick"]`).isDisabled(), true)
    await p.locator(`${MENU} [data-act="more"]`).click()
    await p.locator(MENU).waitFor({ state: 'detached' })
    assert.deepEqual(errors, [])
  })
})

describe('Adjustable Grid Labels\' button when the labels turn off at a press', { concurrency: false }, () => {
  let context, p, errors

  before(async () => {
    ;({ context, p, errors } = await withPlant(browser(), scriptSource(FILE), /^adjustable-grid-labels: labels skipped because SudokuPad changed:/))
    await p.locator(`#${GROUP_ID}`).waitFor({ state: 'attached' })
  })
  after(async () => { await context.close() })

  it('is grayed as soon as the labels are off, with no press or setting change', async () => {
    await p.evaluate((origin) => {
      const renderer = Framework.app.svgRenderer
      const { getElem } = renderer
      // SudokuPad reads `getElem` on the same redraw (fog's `initFog`), so only a caller outside its files gets the error.
      renderer.getElem = function () {
        // This function, then its caller; V8's stack starts with the message, Firefox's does not.
        const stack = new Error().stack.split('\n')
        const caller = stack[stack[0] === 'Error' ? 2 : 1]
        // One of SudokuPad's `.js` files: Firefox names an injected script's frames by the page's own address.
        if (caller.includes(`${origin}/`) && /\.js[?:]/.test(caller)) return getElem.call(this)
        throw new Error('planted')
      }
      // The redraw a loaded puzzle asks for, which changes no setting.
      try {
        Framework.app.puzzle.dispatchEvent(new window.CustomEvent('progressloaded'))
      } finally {
        renderer.getElem = getElem
      }
    }, SUDOKUPAD_ORIGIN)
    assert.deepEqual(await settle(() => buttonLook(p, BUTTON), OFF), OFF)
    assert.deepEqual(errors, [])
  })
})
