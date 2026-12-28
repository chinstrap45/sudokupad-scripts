/* global Framework */
import { after, afterEach, before, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { closeMenuOn, coloredCountOn, deleteProfileRow, EDITOR, GIVEN_COUNT, givensColoredOn, labelOn, MENU, MODE_STORAGE_KEY, ODD_EVEN, openEditorOn, openMenuOn, openSession, PLANTED_PROFILES, pressTo, r1c3DigitOn, SAVED_MODE, savedModeOn, savedProfiles, tools, wrongCountOn } from './auto-color-cells-fixtures.mjs'
import { closeDialogWith } from '../settings.mjs'
import { settle } from '../settle.mjs'
import * as textAnywhere from '../text-anywhere/text-anywhere-fixtures.mjs'
import { enter, finishNote, gridPoint, redoAll, redoDepth, restart, undoAll, undoDepth } from '../board.mjs'
import { restartPuzzle } from '../page.mjs'
import { scriptSource, useBrowser } from '../session.mjs'

// Coloring follows the digits an Undo or a Redo brings, and neither ever moves the button or the profile (#2283).
const script = scriptSource('auto-color-cells.user.js')
const browser = useBrowser()
const SAVED_ON = { ...savedProfiles(PLANTED_PROFILES), [MODE_STORAGE_KEY]: SAVED_MODE.On }

const undo = (p) => p.click('#control-undo')
const redo = (p) => p.click('#control-redo')
const activeProfile = async (p) => { const state = await tools(p).getState(); return state.profiles[state.active] }

describe('Undo and Redo with coloring on', { concurrency: false }, () => {
  let context, p, errors
  beforeEach(async () => {
    ({ context, p, errors } = await openSession(browser(), script, { saved: SAVED_ON }))
    assert.equal(await settle(() => givensColoredOn(p), GIVEN_COUNT), GIVEN_COUNT)
  })
  afterEach(async () => {
    await context.close()
    assert.deepEqual(errors, [])
  })
  const colored = async (groups, message) => assert.equal(await settle(() => wrongCountOn(p, groups), 0), 0, message)

  it('a press is not a step: the Undo after it takes back the digit before it, and the button stays', async () => {
    await enter(p, 0, 2, '4')
    const depth = await undoDepth(p)
    await pressTo(p, 'Off')
    assert.equal(await undoDepth(p), depth)
    await undo(p)
    assert.equal(await settle(() => r1c3DigitOn(p), null), null)
    assert.deepEqual([await labelOn(p), await coloredCountOn(p), await savedModeOn(p)], ['Off', 0, SAVED_MODE.Off])
    await pressTo(p, 'On')
    assert.notEqual(await redoDepth(p), 0, 'and a press leaves the digit to redo')
    await redo(p)
    assert.equal(await settle(() => r1c3DigitOn(p), '4'), '4')
    assert.equal(await labelOn(p), 'On')
    await colored(ODD_EVEN)
  })

  it('Undo back to the start and Redo to the end leave coloring on, the givens colored all the way', async () => {
    await enter(p, 0, 2, '4')
    await enter(p, 0, 3, '7')
    await undoAll(p)
    assert.equal(await undoDepth(p), 0)
    assert.equal(await r1c3DigitOn(p), null)
    assert.deepEqual([await labelOn(p), await savedModeOn(p)], ['On', SAVED_MODE.On])
    await colored(ODD_EVEN, 'the givens')
    await redoAll(p)
    assert.equal(await r1c3DigitOn(p), '4')
    await colored(ODD_EVEN, 'the givens and the digits')
  })

  it('leave a profile picked in the menu, and the groups a Save changed', async () => {
    await enter(p, 0, 2, '4')
    await openMenuOn(p)
    await p.locator(`${MENU} [data-act=pick]`).filter({ hasText: 'Low/5/High' }).click()
    await p.locator(MENU).waitFor({ state: 'detached' })
    const picked = await activeProfile(p)
    assert.equal(picked.name, 'Low/5/High')
    await colored(picked.groups)
    await undo(p)
    assert.equal(await settle(() => r1c3DigitOn(p), null), null)
    assert.deepEqual(await activeProfile(p), picked)
    await openMenuOn(p)
    assert.match((await p.locator(`${MENU} [data-act=pick][aria-checked=true]`).allInnerTexts()).join(), /Low\/5\/High/)
    await closeMenuOn(p)
    await openEditorOn(p)
    await p.locator(`${EDITOR} button[data-act=digit][data-digit="2"]`).click()
    await closeDialogWith(p, 'Save', EDITOR)
    const saved = await activeProfile(p)
    assert.notDeepEqual(saved, picked)
    await redo(p)
    assert.equal(await settle(() => r1c3DigitOn(p), '4'), '4')
    assert.deepEqual(await activeProfile(p), saved)
    await colored(saved.groups)
  })

  it('show no color of a profile deleted since', async () => {
    await enter(p, 0, 2, '4')
    await openEditorOn(p)
    await deleteProfileRow(p, 1)
    await closeDialogWith(p, 'Save', EDITOR)
    const { name, groups } = await activeProfile(p)
    assert.equal(name, 'Low/5/High')
    await colored(groups)
    await undo(p)
    assert.equal(await settle(() => r1c3DigitOn(p), null), null)
    await colored(groups)
  })
})

describe('Undo after a Restart', { concurrency: false }, () => {
  let context, p
  before(async () => {
    ({ context, p } = await openSession(browser(), script, { saved: SAVED_ON }))
  })
  after(async () => { await context.close() })

  it('the first Undo after a Restart with Keep Time loads the board from before it, colored', async () => {
    await enter(p, 0, 2, '4')
    await restart(p, { keepTime: true })
    assert.equal(await settle(() => givensColoredOn(p), GIVEN_COUNT), GIVEN_COUNT)
    assert.equal(await coloredCountOn(p), GIVEN_COUNT)
    assert.equal(await undoDepth(p), 0)
    assert.equal(await p.evaluate(() => Framework.app.preRestartSavedProgress !== undefined), true, 'SudokuPad kept the board from before the Restart')
    await undo(p)
    assert.equal(await settle(() => p.evaluate(() => Framework.app.preRestartSavedProgress === undefined && Framework.app.puzzle.undoStack.length > 0), true), true)
    assert.equal(await settle(() => givensColoredOn(p), GIVEN_COUNT), GIVEN_COUNT)
    assert.deepEqual([await labelOn(p), await savedModeOn(p)], ['On', SAVED_MODE.On])
  })

  it('the second Undo takes back the Restart, the digit colored again, and the Redo restarts again', async () => {
    await undo(p)
    assert.equal(await settle(() => r1c3DigitOn(p), '4'), '4')
    assert.equal(await settle(() => coloredCountOn(p), GIVEN_COUNT + 1), GIVEN_COUNT + 1)
    await redo(p)
    assert.equal(await settle(() => r1c3DigitOn(p), null), null)
    assert.equal(await settle(() => coloredCountOn(p), GIVEN_COUNT), GIVEN_COUNT)
    assert.equal(await labelOn(p), 'On')
  })
})

describe('The first Undo after a Restart, with Text Anywhere loaded', { concurrency: false }, () => {
  it('brings its note back too', async () => {
    const both = await openSession(browser(), script, { also: [textAnywhere.script] })
    try {
      const q = both.p
      await pressTo(q, 'On')
      await q.locator(textAnywhere.TOOL_BUTTON).waitFor({ state: 'visible' })
      await textAnywhere.pickTextAnywhere(q)
      await q.mouse.click(...await gridPoint(q, [2.5, 2.5]))
      await q.keyboard.type('15')
      await finishNote(q)
      await restartPuzzle(q)
      assert.deepEqual(await settle(() => textAnywhere.texts(q), []), [])
      await q.click('#control-undo')
      assert.deepEqual(await settle(() => textAnywhere.texts(q), ['15']), ['15'])
    } finally {
      await both.context.close()
    }
  })
})

describe('Undo after two Restarts (#1947)', { concurrency: false }, () => {
  let context, p
  const coloredCount = () => coloredCountOn(p)
  const label = () => labelOn(p)
  const depth = () => undoDepth(p)

  before(async () => {
    ({ context, p } = await openSession(browser(), script, { saved: { [MODE_STORAGE_KEY]: SAVED_MODE.On } }))
  })
  after(async () => { await context.close() })

  it('coloring On at load, then Off, Restart, a digit, Restart: every Undo leaves coloring Off, shown and saved', async () => {
    assert.equal(await label(), 'On')
    await enter(p, 0, 3, '7')
    await pressTo(p, 'Off')
    assert.equal(await settle(coloredCount, 0), 0)
    await restartPuzzle(p)
    await enter(p, 0, 2, '4')
    await restartPuzzle(p)
    for (let n = 1; n <= 4; n++) {
      const was = await depth()
      await undo(p)
      assert.equal(await settle(async () => (await depth()) !== was, true), true, `Undo ${n} changed the stack`)
      assert.equal(await label(), 'Off', `after Undo ${n}`)
      assert.equal(await coloredCount(), 0, `after Undo ${n}`)
      assert.deepEqual(await savedModeOn(p), SAVED_MODE.Off, `after Undo ${n}`)
    }
  })
})
