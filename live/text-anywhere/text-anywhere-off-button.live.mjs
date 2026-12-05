/* global Framework */
import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import * as textAnywhere from './text-anywhere-fixtures.mjs'
import { middleOf } from '../input.mjs'
import { buttonLook } from '../off-button.mjs'
import { openWith, useBrowser } from '../session.mjs'
import { settle } from '../settle.mjs'

const { CLEAR_BUTTON, DIGIT_BUTTON, TOOL_BUTTON, pickTextAnywhere, script, tool } = textAnywhere

const NOTE = { kind: 'text', color: 1, size: 20, opacity: 100, text: '15', at: [160, 160] }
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
    // Clear all asks through SudokuPad's dialog, so its throw is the tool's.
    await p.locator(CLEAR_BUTTON).click()
  })
  after(async () => { await context.close() })

  it('stays, grayed, and says why in its tooltip and accessible name', async () => {
    assert.deepEqual(await settle(() => buttonLook(p, TOOL_BUTTON), OFF), OFF)
  })

  it('a press, or a bare click such as assistive technology sends, leaves the tool in use', async () => {
    await p.locator(DIGIT_BUTTON).click()
    assert.equal(await settle(() => tool(p), 'normal'), 'normal')
    await p.mouse.click(...middleOf(await p.locator(TOOL_BUTTON).boundingBox()))
    assert.equal(await tool(p), 'normal')
    await p.locator(TOOL_BUTTON).evaluate((/** @type {HTMLElement} */ button) => button.click())
    assert.equal(await tool(p), 'normal')
    assert.deepEqual(errors, [])
  })
})
