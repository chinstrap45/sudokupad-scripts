/* global Framework */
import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import * as textAnywhere from './text-anywhere-fixtures.mjs'
import { buttonLook, pressMiddle } from '../off-button.mjs'
import { chromiumOnly, openWith, useBrowser } from '../session.mjs'
import { settle } from '../settle.mjs'

const { BACKGROUND_BUTTON, CLEAR_BUTTON, DIGIT_BUTTON, SETTINGS_BUTTON, SLIDERS, TOOL_BUTTON, TRAY, pickTextAnywhere, script, tool } = textAnywhere

const NOTE = { kind: 'text', color: 1, size: 20, opacity: 100, text: '15', at: [160, 160] }
const PANEL = [TRAY, CLEAR_BUTTON, BACKGROUND_BUTTON, SETTINGS_BUTTON, SLIDERS].join()
const SAYS = 'Text Anywhere: Text Anywhere tool is off because SudokuPad changed.'
const OFF = { title: SAYS, label: SAYS, disabled: 'true', grayed: true }

const browser = useBrowser()

describe('Text Anywhere\'s button when the tool turns off', { concurrency: false }, () => {
  let context, p, errors

  before(async () => {
    ;({ context, p, errors } = await openWith(browser(), [{ code: script }], {
      expectedSkips: [/^text-anywhere: Text Anywhere tool skipped because SudokuPad changed:/],
      afterStart: (page) => textAnywhere.plantNotes(page, [NOTE])
    }))
    await pickTextAnywhere(p)
    await p.evaluate(() => { Framework.showDialog = () => { throw new Error('planted') } })
    assert.equal(await p.locator(PANEL).count(), 5, 'the whole panel is there first')
    // Clear all asks through SudokuPad's dialog, so its throw is the tool's.
    await p.locator(CLEAR_BUTTON).click()
  })
  after(async () => { await context.close() })

  it('stays, grayed, and says why in its tooltip and accessible name', async () => {
    assert.deepEqual(await settle(() => buttonLook(p, TOOL_BUTTON), OFF), OFF)
  })

  it('its panel goes from the keypad', async () => {
    assert.equal(await settle(() => p.locator(PANEL).count(), 0), 0)
  })

  it('a press, by mouse or touch, leaves the tool in use', chromiumOnly('the touch events are built with TouchEvent, which desktop Firefox does not have'), async () => {
    await p.locator(DIGIT_BUTTON).click()
    assert.equal(await settle(() => tool(p), 'normal'), 'normal')
    await pressMiddle(p, TOOL_BUTTON)
    assert.equal(await tool(p), 'normal')
    await p.locator(TOOL_BUTTON).dispatchEvent('touchstart')
    assert.equal(await tool(p), 'normal')
    assert.deepEqual(errors, [])
  })
})
