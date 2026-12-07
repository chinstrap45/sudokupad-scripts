/* global Framework */
import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { BUTTON, coloredCountOn, labelOn, menuTick, MENU, MODE_STORAGE_KEY, openMenuOn, openSession, PLANTED_OFF, SAVED_MODE, tickMenuOn } from './color-by-digit-fixtures.mjs'
import { settle } from '../settle.mjs'
import { missingBefore, scriptSource, useBrowser } from '../session.mjs'
import { buttonLook, pressMiddle } from '../off-button.mjs'
import { SWITCH_OFF, SWITCH_ON, switchOn } from '../button-switch.mjs'

const script = scriptSource('color-by-digit.user.js')
const SKIPS = [/^color-by-digit: cell coloring skipped /]
const NOTE = 'Color by Digit: cell coloring is off because SudokuPad changed.'
const savedMode = (p) => p.evaluate((key) => window.localStorage.getItem(key), MODE_STORAGE_KEY)
const press = (p) => pressMiddle(p, BUTTON)

const browser = useBrowser()

describe('Color by Digit\'s button with cell coloring off and only Cell ticked', { concurrency: false }, () => {
  let context, p, errors

  before(async () => {
    ;({ context, p, errors } = await openSession(browser(), `${missingBefore('Framework.app', 'act')}${script}`, {
      saved: { ...PLANTED_OFF, [MODE_STORAGE_KEY]: SAVED_MODE.Cell }, expectedSkips: SKIPS
    }))
  })
  after(async () => { await context.close() })

  it('is grayed and says why in its tooltip and accessible name, in the bar\'s words', async () => {
    assert.deepEqual(await settle(() => buttonLook(p, BUTTON), { title: NOTE, label: NOTE, disabled: 'true', grayed: true }), { title: NOTE, label: NOTE, disabled: 'true', grayed: true })
  })

  it('shows its switch off, though coloring is saved on', async () => {
    assert.deepEqual(await switchOn(p, BUTTON), SWITCH_OFF)
  })

  it('a press changes nothing', async () => {
    const saved = await savedMode(p)
    await press(p)
    assert.equal(await savedMode(p), saved)
    assert.equal((await buttonLook(p, BUTTON)).label, NOTE)
    assert.equal(await coloredCountOn(p), 0)
  })

  it('its menu still opens, and ticking Digit brings the button back', async () => {
    await openMenuOn(p)
    await tickMenuOn(p, 'digit', { cell: true, digit: true })
    assert.deepEqual(await settle(() => buttonLook(p, BUTTON), { title: 'Color by Digit: Both', label: 'Color by Digit: Both', disabled: null, grayed: false }),
      { title: 'Color by Digit: Both', label: 'Color by Digit: Both', disabled: null, grayed: false })
    assert.deepEqual(await switchOn(p, BUTTON), SWITCH_ON, 'the switch is on again with the button')
    await p.keyboard.press('Escape')
    await p.locator(MENU).waitFor({ state: 'detached' })
    await press(p)
    assert.equal(await settle(() => labelOn(p), 'Off'), 'Off')
  })

  it('unticking Digit grays it again', async () => {
    await openMenuOn(p)
    await p.click(menuTick('digit'))
    assert.equal(await settle(async () => (await buttonLook(p, BUTTON)).label, NOTE), NOTE)
    assert.deepEqual(errors, [])
  })
})

describe('Color by Digit\'s button when cell coloring turns off at a press', { concurrency: false }, () => {
  let context, p, errors

  before(async () => {
    ;({ context, p, errors } = await openSession(browser(), script, { saved: PLANTED_OFF, expectedSkips: SKIPS }))
    await p.evaluate(() => { Framework.app.act = () => { throw new Error('planted') } })
  })
  after(async () => { await context.close() })

  it('is grayed as soon as the coloring is off', async () => {
    await press(p)
    assert.equal(await settle(async () => (await buttonLook(p, BUTTON)).label, NOTE), NOTE)
    assert.equal((await buttonLook(p, BUTTON)).grayed, true)
    assert.deepEqual(errors, [])
  })
})
