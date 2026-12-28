/* global Framework */
import { after, afterEach, before, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { BUTTON, GIVEN_COUNT, cellColorsOn, givensColoredOn, toggleColorsOn, GIVENS, MENU, MODE_KEY, MODE_STORAGE_KEY, openMenuOn, openSession, ODD_EVEN, PLANTED_PROFILES, pressTo, reloadSession, SAVED_MODE, savedProfiles } from './auto-color-cells-fixtures.mjs'
import { settle } from '../settle.mjs'
import { colorCell, enter, undoDepth } from '../board.mjs'
import { scriptSource, useBrowser } from '../session.mjs'
import { flushSave } from '../all-scripts.mjs'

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

describe('Colors given by hand in a group\'s color while coloring is on (#2282)', { concurrency: false }, () => {
  let context, p, errors
  // Row 1: a given 5 (Odd/Even's color 1) also given color 2, an entered 4 (color 2), and two empty cells given a color of each group.
  const ROW = 9
  const shaded = async () => {
    const colors = await cellColorsOn(p)
    return [0, 2, 3, 5].map((index) => [...colors[index]].sort().join())
  }
  const becomes = async (want, message) => assert.deepEqual(await settle(shaded, want), want, message)
  const elsewhere = async () => (await cellColorsOn(p)).slice(ROW).filter((colours) => colours.length > 0).length

  beforeEach(async () => {
    ;({ context, p, errors } = await openSession(browser(), script, { saved: { ...savedProfiles(PLANTED_PROFILES), [MODE_STORAGE_KEY]: SAVED_MODE.On } }))
    await p.evaluate(() => Framework.setSetting('multicolour', true))
    assert.equal(await settle(() => givensColoredOn(p), GIVEN_COUNT), GIVEN_COUNT)
    await enter(p, 0, 2, '4')
    await colorCell(p, [0, 0], '2')
    await colorCell(p, [0, 3], '1')
    await colorCell(p, [0, 5], '2')
    await becomes(['1,2', '2', '1', '2'], 'as shaded')
  })
  afterEach(async () => {
    assert.deepEqual(errors, [])
    await context.close()
  })

  it('stay when the button turns coloring off, and one Undo and Redo go back and forth', async () => {
    const off = ['2', '', '1', '2']
    await pressTo(p, 'Off')
    await becomes(off, 'off')
    assert.equal(await elsewhere(), 0)
    await p.click('#control-undo')
    await becomes(['1,2', '2', '1', '2'], 'undone')
    await p.click('#control-redo')
    await becomes(off, 'redone')
  })

  it('stay when another profile is picked, which shares color 1', async () => {
    await openMenuOn(p)
    await p.locator(`${MENU} [data-act=pick][data-index="1"]`).click()
    await becomes(['2,5', '1', '1', '2'], 'Low/5/High')
  })

  it('on a cell with a digit goes when the puzzle is opened again with the same profile, as turning on takes it off; the empty cells keep theirs', async () => {
    await flushSave(p)
    await reloadSession(p, script)
    await becomes(['1', '2', '1', '2'], 'reopened')
  })

  it('stay when the puzzle is opened again after Off was pressed in another', async () => {
    await flushSave(p)
    await p.evaluate(([key, mode]) => Framework.setData(key, mode), /** @type {[string, unknown]} */ ([MODE_KEY, SAVED_MODE.Off]))
    await reloadSession(p, script)
    await becomes(['2', '', '1', '2'], 'reopened')
    assert.equal(await elsewhere(), 0)
  })
})
