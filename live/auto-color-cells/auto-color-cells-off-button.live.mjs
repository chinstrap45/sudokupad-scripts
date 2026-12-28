/* global Framework */
import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { BUTTON, coloredCountOn, MENU, MODE_STORAGE_KEY, openMenuOn, openSession, PLANTED_OFF, SAVED_MODE } from './auto-color-cells-fixtures.mjs'
import { settle } from '../settle.mjs'
import { missingBefore, scriptSource, useBrowser } from '../session.mjs'
import { buttonLook, pressMiddle } from '../off-button.mjs'
import { SWITCH_OFF, switchOn } from '../button-switch.mjs'

const script = scriptSource('auto-color-cells.user.js')
const SKIPS = [/^color-by-digit: cell coloring skipped /]
const NOTE = 'Auto Color Cells: cell coloring is off because SudokuPad changed.'
const savedMode = (p) => p.evaluate((key) => window.localStorage.getItem(key), MODE_STORAGE_KEY)
const press = (p) => pressMiddle(p, BUTTON)

const browser = useBrowser()

describe('Auto Color Cells\'s button with cell coloring off and saved on', { concurrency: false }, () => {
  let context, p, errors

  before(async () => {
    ;({ context, p, errors } = await openSession(browser(), `${missingBefore('Framework.app.svgRenderer', 'renderCellWedge')}${script}`, {
      saved: { ...PLANTED_OFF, [MODE_STORAGE_KEY]: SAVED_MODE.On }, expectedSkips: SKIPS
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

  it('its menu still opens and lists the profiles', async () => {
    await openMenuOn(p)
    assert.equal(await p.locator(`${MENU} [data-act="pick"]`).count(), 2)
    await p.keyboard.press('Escape')
    await p.locator(MENU).waitFor({ state: 'detached' })
    assert.equal((await buttonLook(p, BUTTON)).label, NOTE)
    assert.deepEqual(errors, [])
  })
})

describe('Auto Color Cells\'s button when cell coloring turns off at a press', { concurrency: false }, () => {
  let context, p, errors

  before(async () => {
    ;({ context, p, errors } = await openSession(browser(), script, { saved: PLANTED_OFF, expectedSkips: SKIPS }))
    await p.evaluate(() => { Framework.app.svgRenderer.renderCellWedge = () => { throw new Error('planted') } })
  })
  after(async () => { await context.close() })

  it('is grayed as soon as the coloring is off', async () => {
    await press(p)
    assert.equal(await settle(async () => (await buttonLook(p, BUTTON)).label, NOTE), NOTE)
    assert.equal((await buttonLook(p, BUTTON)).grayed, true)
    assert.deepEqual(errors, [])
  })
})
