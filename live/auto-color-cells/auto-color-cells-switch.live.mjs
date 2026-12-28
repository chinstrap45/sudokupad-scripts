/* global Framework */
import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { BUTTON, GIVEN_COUNT, givensColoredOn, MENU, MODE_STORAGE_KEY, openMenuOn, openSession, ODD_EVEN, pickProfileOn, SAVED_MODE, savedProfiles } from './auto-color-cells-fixtures.mjs'
import { settle } from '../settle.mjs'
import { AUTO_COLOR_LAYER } from '../scripts.mjs'
import { scriptSource, useBrowser } from '../session.mjs'

const script = scriptSource('auto-color-cells.user.js')
const browser = useBrowser()
const TWINS = { profiles: [{ name: 'Odd/Even', groups: ODD_EVEN }, { name: 'Twin', groups: ODD_EVEN }], active: 0 }

describe('Auto Color Cells\'s button and menu', { concurrency: false }, () => {
  let context, p, errors

  before(async () => {
    ;({ context, p, errors } = await openSession(browser(), script, { saved: { ...savedProfiles(TWINS), [MODE_STORAGE_KEY]: SAVED_MODE.On } }))
  })
  after(async () => { await context.close() })

  it('carries aria-pressed for the mode, and follows a press', async () => {
    assert.equal(await settle(() => p.locator(BUTTON).getAttribute('aria-pressed'), 'true'), 'true')
    await p.locator(BUTTON).click()
    assert.equal(await settle(() => p.locator(BUTTON).getAttribute('aria-pressed'), 'false'), 'false')
    await p.locator(BUTTON).click()
    assert.equal(await settle(() => p.locator(BUTTON).getAttribute('aria-pressed'), 'true'), 'true')
  })

  it('a pick of a profile with the active one\'s groups repaints nothing', async () => {
    assert.equal(await settle(() => givensColoredOn(p), GIVEN_COUNT), GIVEN_COUNT)
    await p.evaluate((layer) => { document.querySelectorAll(`${layer} path`).forEach((path) => { path.setAttribute('data-drawn', 'before') }) }, AUTO_COLOR_LAYER)
    await pickProfileOn(p, 1)
    assert.equal(await p.locator(`${AUTO_COLOR_LAYER} path[data-drawn=before]`).count(), GIVEN_COUNT)
    assert.equal(await givensColoredOn(p), GIVEN_COUNT)
    assert.deepEqual(errors, [])
  })
})

const SKIPS = [/^color-by-digit: cell coloring skipped /]
const breakBoard = (p) => p.evaluate(() => {
  Object.defineProperty(Framework.app.puzzle, 'cells', { get () { throw new Error('board gone') }, configurable: true })
  const puzzle = /** @type {any} */ (Framework.app.puzzle)
  puzzle.trigger('start')
})

describe('Auto Color Cells when a throw turns cell coloring off', { concurrency: false }, () => {
  let context, p

  before(async () => {
    ;({ context, p } = await openSession(browser(), script, { saved: { ...savedProfiles(TWINS), [MODE_STORAGE_KEY]: SAVED_MODE.On }, expectedSkips: SKIPS }))
  })
  after(async () => { await context.close() })

  it('turns cell coloring off, takes its colors off the board and aria-pressed off the grayed button, and draws the open menu again', async () => {
    assert.equal(await settle(() => p.locator(BUTTON).getAttribute('aria-pressed'), 'true'), 'true')
    await openMenuOn(p)
    await p.evaluate((menu) => { /** @type {HTMLElement} */ (document.querySelector(`${menu} [data-act=pick]`)).dataset.drawn = 'before' }, MENU)
    await breakBoard(p)
    assert.equal(await settle(() => p.locator(BUTTON).getAttribute('aria-pressed'), null), null)
    assert.equal(await p.locator(AUTO_COLOR_LAYER).count(), 0)
    assert.equal(await settle(() => p.evaluate((menu) => /** @type {HTMLElement | null} */ (document.querySelector(`${menu} [data-act=pick]`))?.dataset.drawn ?? null, MENU), null), null, 'the menu was drawn again')
  })
})
