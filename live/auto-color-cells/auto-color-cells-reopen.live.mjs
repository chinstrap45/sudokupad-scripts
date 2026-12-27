/* global Framework, FeatureReplaySave, getPuzzleId */
import { afterEach, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { BUTTON, cellColorsOn, cellsStateOn, group, GIVEN_COUNT, givensColoredOn, labelOn, MENU, MODE_KEY, MODE_STORAGE_KEY, ODD_EVEN, openMenuOn, openSession, pressTo, PROFILES_KEY, reloadSession, SAVED_MODE, savedModeOn, savedProfiles, tools as pageTools } from './auto-color-cells-fixtures.mjs'
import { colorCell, enter, redoAll, redoDepth, undoAll } from '../board.mjs'
import { flushSave } from '../all-scripts.mjs'
import { addPage, scriptSource, useBrowser } from '../session.mjs'
import { settle } from '../settle.mjs'

// A puzzle colored with one profile and opened again after another was picked, or coloring turned off, in another puzzle or tab (#2029, rulings of Q33).
const script = scriptSource('auto-color-cells.user.js')
const browser = useBrowser()

// Tens leaves 9 in no group, so a 9 the first profile colored holds that color until the reopened puzzle takes it off, with Multi-color off as on.
const TENS = [group('7', ['1', '2', '3']), group('8', ['4', '5', '6']), group('9', ['7', '8'])]
const TWO = [{ name: 'Odd/Even', groups: ODD_EVEN }, { name: 'Tens', groups: TENS }]
const SAVED_ON = { ...savedProfiles({ profiles: TWO, active: 0 }), [MODE_STORAGE_KEY]: SAVED_MODE.On }
// A color in no group of either profile.
const HAND = '3'
// (0,0) is a given 5, (0,3) is empty, (0,2) and (0,5) are empty and take a digit. With Multi-color off a color by hand on a digit is replaced by its group color.
const handCells = (multicolor) => multicolor ? [[0, 0], [0, 3]] : [[0, 3]]

const keyOf = (groups, digit) => groups.find((g) => g.digits.includes(String(digit)))?.key
// The colors each cell holds when `groups` color the digits and the cells painted by hand keep theirs: a clean board's.
const expectedColors = async (p, groups, hand) => (await cellsStateOn(p)).map(({ r, c, given, value }) => {
  const digit = String(given || value || '')
  return [...(keyOf(groups, digit) === undefined ? [] : [keyOf(groups, digit)]), ...(hand.some(([hr, hc]) => hr === r && hc === c) ? [HAND] : [])].sort()
})
const sorted = async (p) => (await cellColorsOn(p)).map((colours) => [...colours].sort())
const iconDigits = (p) => p.$$eval(`${BUTTON} svg text`, (es) => es.map((e) => e.textContent))
const savedActive = (p) => pageTools(p).getState().then((state) => state.active)
// What picking a profile, or pressing Off, in another puzzle or tab saves.
/** @type {(p: import('playwright').Page, change: { active?: number, mode?: { on: boolean } }) => Promise<void>} */
const saveElsewhere = (p, { active, mode }) => p.evaluate(({ key, modeKey, active, mode, profiles }) => {
  if (active !== undefined) Framework.setData(key, { v: 0, data: { profiles, active } })
  if (mode) Framework.setData(modeKey, mode)
}, { key: PROFILES_KEY, modeKey: MODE_KEY, active, mode, profiles: TWO })
const pickIn = async (p, index) => {
  await openMenuOn(p)
  await p.click(`${MENU} [data-act=pick][data-index="${index}"]`)
  await p.locator(MENU).waitFor({ state: 'detached' })
}
const undo = (p) => p.click('#control-undo')
const redo = (p) => p.click('#control-redo')
const board = async (p, groups, hand) => {
  const want = await expectedColors(p, groups, hand)
  assert.deepEqual(await settle(() => sorted(p), want), want)
}
// SudokuPad takes its own deselect step on opening and closing the menu, so the one Undo after it is the pick's or the press's.
const openAndCloseMenu = async (p) => {
  await openMenuOn(p)
  await p.keyboard.press('Escape')
  await p.locator(MENU).waitFor({ state: 'detached' })
}
// A new page for each case: a color toggled by hand would otherwise be toggled off by the next.
const useSession = (afterOpen) => {
  const session = {}
  beforeEach(async () => {
    Object.assign(session, await openSession(browser(), script, { saved: SAVED_ON }))
    await afterOpen(session.p)
  })
  afterEach(async () => {
    assert.deepEqual(session.errors, [])
    await session.context.close()
  })
  return session
}
// A puzzle colored by the first profile with the colors by hand, coloring on, as a player left it.
const colorBoard = async (p, hand) => {
  assert.equal(await settle(() => givensColoredOn(p), GIVEN_COUNT), GIVEN_COUNT)
  await enter(p, 0, 2, '4')
  for (const cell of hand) await colorCell(p, cell, HAND)
  await board(p, ODD_EVEN, hand)
}

for (const multicolor of [true, false]) {
  describe(`a puzzle reopened after another profile was picked or coloring turned off, Multi-color ${multicolor ? 'on' : 'off'}`, { concurrency: false }, () => {
    const hand = handCells(multicolor)
    const session = useSession((p) => p.evaluate((on) => Framework.setSetting('multicolour', on), multicolor))

    it('a pick made in another puzzle recolors this one when it opens, and the colors by hand stay', async () => {
      const { p } = session
      await colorBoard(p, hand)
      await flushSave(p)
      await saveElsewhere(p, { active: 1 })
      await reloadSession(p, script)
      await board(p, TENS, hand)
      assert.equal(await labelOn(p), 'On')
      assert.equal(await savedActive(p), 1)
    })

    it('Off pressed in another puzzle takes the profile\'s colors off this one when it opens, and the colors by hand stay', async () => {
      const { p } = session
      await colorBoard(p, hand)
      await flushSave(p)
      await saveElsewhere(p, { mode: SAVED_MODE.Off })
      await reloadSession(p, script)
      await board(p, [], hand)
      assert.equal(await labelOn(p), 'Off')
    })
  })
}

describe('an Undo or Redo after a reload that brings back the colors of another profile, or colors while Off', { concurrency: false }, () => {
  const hand = handCells(true)
  const session = useSession(async (p) => {
    await p.evaluate(() => Framework.setSetting('multicolour', true))
    await colorBoard(p, hand)
  })

  it('after a pick and a reload, the Undo makes the button and the next digit follow the board, and saves nothing', async () => {
    const { p } = session
    const oddEvenIcon = await iconDigits(p)
    await openAndCloseMenu(p)
    await pickIn(p, 1)
    await board(p, TENS, hand)
    const tensIcon = await iconDigits(p)
    assert.notDeepEqual(tensIcon, oddEvenIcon)
    await flushSave(p)
    await reloadSession(p, script)
    await board(p, TENS, hand)
    assert.deepEqual(await iconDigits(p), tensIcon)
    await undo(p)
    await board(p, ODD_EVEN, hand)
    assert.deepEqual(await settle(() => iconDigits(p), oddEvenIcon), oddEvenIcon)
    assert.equal(await labelOn(p), 'On')
    // The next digit takes the board's profile: 6 is even.
    await enter(p, 0, 5, '6')
    assert.deepEqual(await settle(async () => (await sorted(p))[5], ['2']), ['2'])
    assert.equal(await savedActive(p), 1, 'the pick saved for other puzzles stays')
    assert.deepEqual(await savedModeOn(p), SAVED_MODE.On)
    // A press that moves no profile saves none either.
    await pressTo(p, 'Off')
    await undo(p)
    assert.equal(await savedActive(p), 1, 'an Off and its Undo do not save the page\'s profile')
    // The next puzzle opens with the pick saved. A digit first: with the Off still to redo, this one would keep its colors.
    await enter(p, 1, 1, '2')
    await flushSave(p)
    await reloadSession(p, script)
    assert.deepEqual(await settle(() => iconDigits(p), tensIcon), tensIcon)
    await board(p, TENS, hand)
  })

  it('after Off and a reload, the Undo that brings the colors back makes the button read On, the Redo Off again, and saves nothing', async () => {
    const { p } = session
    await openAndCloseMenu(p)
    await pressTo(p, 'Off')
    await board(p, [], hand)
    await flushSave(p)
    await reloadSession(p, script)
    assert.equal(await labelOn(p), 'Off')
    await undo(p)
    await board(p, ODD_EVEN, hand)
    assert.equal(await settle(() => labelOn(p), 'On'), 'On')
    await redo(p)
    await board(p, [], hand)
    assert.equal(await settle(() => labelOn(p), 'Off'), 'Off')
    await undo(p)
    await board(p, ODD_EVEN, hand)
    assert.equal(await settle(() => labelOn(p), 'On'), 'On')
    await enter(p, 0, 5, '6')
    assert.deepEqual(await settle(async () => (await sorted(p))[5], ['2']), ['2'])
    assert.deepEqual(await savedModeOn(p), SAVED_MODE.Off, 'the Off saved for other puzzles stays')
    await flushSave(p)
    await reloadSession(p, script)
    assert.equal(await labelOn(p), 'Off')
  })
})

// SudokuPad empties the redo stack at any new action, and a recoloring is one (#2225).
describe('a puzzle reopened with moves to redo', { concurrency: false }, () => {
  const session = useSession((p) => colorBoard(p, []))

  it('after everything was undone, keeps every Redo, reads Off over the bare givens for this page only, and Redo brings every move back', async () => {
    const { p } = session
    const played = await sorted(p)
    await undoAll(p)
    const moves = await redoDepth(p)
    assert.notEqual(moves, 0)
    await flushSave(p)
    await reloadSession(p, script)
    assert.equal(await settle(() => redoDepth(p), moves), moves)
    assert.equal(await givensColoredOn(p), 0)
    assert.equal(await settle(() => labelOn(p), 'Off'), 'Off')
    assert.deepEqual(await savedModeOn(p), SAVED_MODE.On)
    await redoAll(p)
    assert.deepEqual(await settle(() => sorted(p), played), played)
    assert.equal(await settle(() => labelOn(p), 'On'), 'On')
  })

  it('after a pick made in another puzzle, keeps the old profile\'s colors with their Redos, and the button and the next digit follow them', async () => {
    const { p } = session
    const oddEvenIcon = await iconDigits(p)
    await enter(p, 0, 5, '6')
    await undo(p)
    const moves = await redoDepth(p)
    assert.notEqual(moves, 0)
    await flushSave(p)
    await saveElsewhere(p, { active: 1 })
    await reloadSession(p, script)
    assert.equal(await settle(() => redoDepth(p), moves), moves)
    await board(p, ODD_EVEN, [])
    assert.deepEqual(await settle(() => iconDigits(p), oddEvenIcon), oddEvenIcon)
    assert.equal(await savedActive(p), 1, 'the pick saved for other puzzles stays')
    await redoAll(p)
    // 6 is even: Odd/Even's key 2, where Tens would give 8.
    assert.deepEqual(await settle(async () => (await sorted(p))[5], ['2']), ['2'])
    await enter(p, 0, 3, '6')
    assert.deepEqual(await settle(async () => (await sorted(p))[3], ['2']), ['2'])
  })

  it('after Off pressed in another puzzle, keeps the colors with their Redos and reads On', async () => {
    const { p } = session
    await enter(p, 0, 5, '6')
    await undo(p)
    const moves = await redoDepth(p)
    await flushSave(p)
    await saveElsewhere(p, { mode: SAVED_MODE.Off })
    await reloadSession(p, script)
    assert.equal(await settle(() => redoDepth(p), moves), moves)
    await board(p, ODD_EVEN, [])
    assert.equal(await settle(() => labelOn(p), 'On'), 'On')
    assert.deepEqual(await savedModeOn(p), SAVED_MODE.Off)
  })
})

describe('a replay file loaded with coloring on', { concurrency: false }, () => {
  const session = useSession(async () => {})

  it('shows the file\'s digits colored by the current choice', async () => {
    const { p } = session
    await pressTo(p, 'Off')
    await enter(p, 0, 2, '4')
    const file = await p.evaluate(() => FeatureReplaySave.createPayload(getPuzzleId(), Framework.app.getReplay()))
    await pressTo(p, 'On')
    // Left with moves to redo, so the load of the puzzle's own progress, which comes before the file's, reads Off.
    await undoAll(p)
    await flushSave(p)
    assert.deepEqual(await savedModeOn(p), SAVED_MODE.On)
    await p.evaluate((payload) => Framework.features.replaysave.loadPayload(payload), file)
    await board(p, ODD_EVEN, [])
    assert.equal(await p.evaluate(() => String(Framework.app.grid.getCell(0, 2).value)), '4')
    assert.equal(await labelOn(p), 'On')
  })
})

describe('a profile picked in a second tab', { concurrency: false }, () => {
  const session = useSession(async (p) => {
    assert.equal(await settle(() => givensColoredOn(p), GIVEN_COUNT), GIVEN_COUNT)
  })

  it('leaves this tab with the profile it opened with: its icon, its board and its next digits', async () => {
    const { p, context } = session
    const before = { icon: await iconDigits(p), colors: await sorted(p) }
    const second = await addPage(context, [{ code: script }])
    try {
      await second.p.locator(BUTTON).waitFor({ state: 'visible' })
      await pickIn(second.p, 1)
      assert.equal(await settle(() => savedActive(second.p), 1), 1)
    } finally {
      await second.p.close()
    }
    await enter(p, 0, 5, '6')
    // 6 is even: Odd/Even's key 2, where Tens would give 8.
    assert.deepEqual(await settle(async () => (await sorted(p))[5], ['2']), ['2'])
    assert.deepEqual((await sorted(p)).filter((_, i) => i !== 5), before.colors.filter((_, i) => i !== 5))
    assert.deepEqual(await iconDigits(p), before.icon)
    assert.equal(await labelOn(p), 'On')
    assert.deepEqual(second.errors, [])
  })
})
