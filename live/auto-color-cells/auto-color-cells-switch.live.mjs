import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
/* global Framework */
import { BUTTON, GIVEN_COUNT, cellColorsOn, givensColoredOn, GIVENS, MENU, MODE_STORAGE_KEY, openMenuOn, openSession, ODD_EVEN, SAVED_MODE, savedProfiles } from './auto-color-cells-fixtures.mjs'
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
    await p.evaluate(([i, keys]) => {
      const a = Framework.app
      a.deselect()
      a.select([[].concat(a.puzzle.cells).flat(Infinity)[i]])
      keys.forEach((key) => a.act({ type: 'colour', arg: key }))
      a.deselect()
    }, [index, colors])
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
