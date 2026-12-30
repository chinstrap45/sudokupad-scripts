/* global Framework */
import { after, afterEach, before, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { BUTTON, cellColorsOn, GIVEN_COUNT, givensColoredOn, MENU, MODE_KEY, MODE_STORAGE_KEY, openMenuOn, openSession, ODD_EVEN, pickProfileOn, PLANTED_PROFILES, pressTo, reloadSession, SAVED_MODE, savedProfiles } from './auto-color-cells-fixtures.mjs'
import { settle } from '../settle.mjs'
import { flushSave } from '../all-scripts.mjs'
import { colorCell, enter } from '../board.mjs'
import { AUTO_COLOR_LAYER } from '../scripts.mjs'
import { scriptSource, useBrowser } from '../session.mjs'
import { closeClean } from '../page.mjs'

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
  puzzle.trigger('replaydone')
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
    assert.equal(await p.locator(`${MENU} [data-act=pick]`).count(), 1, 'and it still has its pick row, so a menu that is gone is not a menu drawn again')
  })
})

describe('Colors given by hand in a group\'s color while coloring is on (#2282)', { concurrency: false }, () => {
  let context, p, errors
  // Row 1: a given 5 (Odd/Even's color 1) also given color 2, an entered 4 (color 2), and two empty cells given a color of each group.
  const SHADED = ['2', '2', '1', '2']
  const ROW = 9
  const shaded = async () => {
    const colors = await cellColorsOn(p)
    return [0, 2, 3, 5].map((index) => colors[index].join())
  }
  const becomes = async (want, message) => assert.deepEqual(await settle(shaded, want), want, message)
  const elsewhere = async () => (await cellColorsOn(p)).slice(ROW).filter((colours) => colours.length > 0).length

  beforeEach(async () => {
    ;({ context, p, errors } = await openSession(browser(), script, { saved: { ...savedProfiles(PLANTED_PROFILES), [MODE_STORAGE_KEY]: SAVED_MODE.On } }))
    assert.equal(await settle(() => givensColoredOn(p), GIVEN_COUNT), GIVEN_COUNT)
    await enter(p, 0, 2, '4')
    await colorCell(p, [0, 0], '2')
    await colorCell(p, [0, 3], '1')
    await colorCell(p, [0, 5], '2')
    await becomes(SHADED, 'as shaded')
  })
  afterEach(() => closeClean({ context, errors }))

  it('stay when the button turns coloring off, and when it turns it on again', async () => {
    await pressTo(p, 'Off')
    await becomes(['2', '', '1', '2'], 'off')
    assert.equal(await elsewhere(), 0)
    await pressTo(p, 'On')
    await becomes(SHADED, 'on')
  })

  it('stay when another profile is picked, which shares color 1', async () => {
    await pickProfileOn(p, 1)
    await becomes(['2', '1', '1', '2'], 'Low/5/High')
  })

  it('stay when the puzzle is opened again, on a cell with a digit too', async () => {
    await flushSave(p)
    await reloadSession(p, script)
    await becomes(SHADED, 'reopened')
  })

  it('stay when the puzzle is opened again after Off was pressed in another', async () => {
    await flushSave(p)
    await p.evaluate(([key, mode]) => Framework.setData(key, mode), /** @type {[string, unknown]} */ ([MODE_KEY, SAVED_MODE.Off]))
    await reloadSession(p, script)
    await becomes(['2', '', '1', '2'], 'reopened')
    assert.equal(await elsewhere(), 0)
  })
})
