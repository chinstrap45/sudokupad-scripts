/* global Framework */
import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { BUTTON, GIVEN_COUNT, cellColorsOn, givensColoredOn, toggleColorsOn, GIVENS, MENU, MODE_STORAGE_KEY, openMenuOn, openSession, ODD_EVEN, SAVED_MODE, savedProfiles } from './auto-color-cells-fixtures.mjs'
import { settle } from '../settle.mjs'
import { undoDepth } from '../board.mjs'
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

  it('a pick of a profile with the active one\'s groups adds no undo step and repaints nothing', async () => {
    assert.equal(await settle(() => givensColoredOn(p), GIVEN_COUNT), GIVEN_COUNT)
    // A color taken off by hand is the one thing a repaint would show: the profile's own plan colors the cell again.
    const index = GIVENS.search(/[1-9]/)
    const colors = (await cellColorsOn(p))[index]
    await toggleColorsOn(p, index, colors)
    const bare = await settle(async () => (await cellColorsOn(p))[index], [])
    assert.deepEqual(bare, [])
    const depth = await undoDepth(p)
    await openMenuOn(p)
    await p.locator(`${MENU} [data-act=pick][data-target=cells][data-index="1"]`).click()
    await p.locator(MENU).waitFor({ state: 'detached' })
    assert.equal(await undoDepth(p), depth)
    assert.deepEqual((await cellColorsOn(p))[index], [])
    assert.deepEqual(errors, [])
  })
})

const SKIPS = [/^color-by-digit: cell coloring skipped /]
// A board that throws when read, then a Restart, which makes the script read it.
const breakBoardAndRestart = (p) => p.evaluate(() => {
  Object.defineProperty(Framework.app.puzzle, 'cells', { get () { throw new Error('board gone') }, configurable: true })
  const app = /** @type {any} */ (Framework.app)
  app.trigger('restarted')
})

describe('Auto Color Cells when a throw turns cell coloring off', { concurrency: false }, () => {
  let context, p

  before(async () => {
    ;({ context, p } = await openSession(browser(), script, { saved: { ...savedProfiles(TWINS), [MODE_STORAGE_KEY]: SAVED_MODE.On }, expectedSkips: SKIPS }))
  })
  after(async () => { await context.close() })

  it('turns cell coloring off, takes aria-pressed off the grayed button and draws the open menu again', async () => {
    assert.equal(await settle(() => p.locator(BUTTON).getAttribute('aria-pressed'), 'true'), 'true')
    await openMenuOn(p)
    await p.evaluate((menu) => { /** @type {HTMLElement} */ (document.querySelector(`${menu} [data-act=pick]`)).dataset.drawn = 'before' }, MENU)
    await breakBoardAndRestart(p)
    assert.equal(await settle(() => p.locator(BUTTON).getAttribute('aria-pressed'), null), null)
    assert.equal(await settle(() => p.evaluate((menu) => /** @type {HTMLElement | null} */ (document.querySelector(`${menu} [data-act=pick]`))?.dataset.drawn ?? null, MENU), null), null, 'the menu was drawn again')
  })
})
