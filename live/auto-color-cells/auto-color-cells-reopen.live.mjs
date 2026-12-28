/* global Framework, FeatureReplaySave, getPuzzleId */
import { afterEach, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { BUTTON, cellColorsOn, cellsStateOn, group, GIVEN_COUNT, givensColoredOn, labelOn, MODE_KEY, MODE_STORAGE_KEY, ODD_EVEN, openSession, pickProfileOn, pressTo, PROFILES_KEY, reloadSession, SAVED_MODE, savedModeOn, savedProfiles, tools as pageTools } from './auto-color-cells-fixtures.mjs'
import { colorCell, enter, redoAll, redoDepth, undoAll, undoDepth } from '../board.mjs'
import { flushSave } from '../all-scripts.mjs'
import { addPage, scriptSource, useBrowser } from '../session.mjs'
import { settle } from '../settle.mjs'

// A puzzle colored with one profile and opened again after another was picked, or coloring turned off, in another puzzle or tab (#2029, rulings of Q33).
const script = scriptSource('auto-color-cells.user.js')
const browser = useBrowser()

// Tens leaves 9 in no group.
const TENS = [group('7', ['1', '2', '3']), group('8', ['4', '5', '6']), group('9', ['7', '8'])]
const TWO = [{ name: 'Odd/Even', groups: ODD_EVEN }, { name: 'Tens', groups: TENS }]
const SAVED_ON = { ...savedProfiles({ profiles: TWO, active: 0 }), [MODE_STORAGE_KEY]: SAVED_MODE.On }
// A group's color of the first profile, given by hand to (0,0), a given 5, and (0,3), which is empty. (0,2) and (0,5) are empty and take a digit.
const HAND = '2'
const HAND_CELLS = [[0, 0], [0, 3]]

const keyOf = (groups, digit) => groups.find((g) => g.digits.includes(String(digit)))?.key
// The colors each cell shows when `groups` color the digits and the cells in `hand` have theirs.
const expectedColors = async (p, groups, hand) => (await cellsStateOn(p)).map(({ r, c, given, value }) => {
  if (hand.some(([hr, hc]) => hr === r && hc === c)) return [HAND]
  const key = keyOf(groups, String(given || value || ''))
  return key === undefined ? [] : [key]
})
const iconDigits = (p) => p.$$eval(`${BUTTON} svg text`, (es) => es.map((e) => e.textContent))
const savedActive = (p) => pageTools(p).getState().then((state) => state.active)
// What picking a profile, or pressing Off, in another puzzle or tab saves.
/** @type {(p: import('playwright').Page, change: { active?: number, mode?: { on: boolean } }) => Promise<void>} */
const saveElsewhere = (p, { active, mode }) => p.evaluate(({ key, modeKey, active, mode, profiles }) => {
  if (active !== undefined) Framework.setData(key, { v: 0, data: { profiles, active } })
  if (mode) Framework.setData(modeKey, mode)
}, { key: PROFILES_KEY, modeKey: MODE_KEY, active, mode, profiles: TWO })
const board = async (p, groups, hand) => {
  const want = await expectedColors(p, groups, hand)
  assert.deepEqual(await settle(() => cellColorsOn(p), want), want)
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

describe('a puzzle reopened after another profile was picked or coloring turned off', { concurrency: false }, () => {
  const session = useSession(async () => {})

  it('shows a pick made in another puzzle, and the colors by hand stay', async () => {
    const { p } = session
    await colorBoard(p, HAND_CELLS)
    await flushSave(p)
    await saveElsewhere(p, { active: 1 })
    const depth = await undoDepth(p)
    await reloadSession(p, script)
    await board(p, TENS, HAND_CELLS)
    assert.equal(await labelOn(p), 'On')
    assert.equal(await savedActive(p), 1)
    assert.equal(await undoDepth(p), depth)
  })

  it('shows Off pressed in another puzzle, and the colors by hand stay', async () => {
    const { p } = session
    await colorBoard(p, HAND_CELLS)
    await flushSave(p)
    await saveElsewhere(p, { mode: SAVED_MODE.Off })
    await reloadSession(p, script)
    await board(p, [], HAND_CELLS)
    assert.equal(await labelOn(p), 'Off')
  })
})

// SudokuPad empties the redo stack at any new action (#2225).
describe('a puzzle reopened with moves to redo', { concurrency: false }, () => {
  const session = useSession((p) => colorBoard(p, []))
  const CHOICES = /** @type {[string, { active?: number, mode?: { on: boolean } }, { key: string, digits: string[] }[], string][]} */ ([
    ['shows the current choice', {}, ODD_EVEN, 'On'],
    ['after a pick made in another puzzle, shows the pick', { active: 1 }, TENS, 'On'],
    ['after Off pressed in another puzzle, shows no color', { mode: SAVED_MODE.Off }, [], 'Off']
  ])

  for (const [name, change, groups, label] of CHOICES) {
    it(`${name}, and keeps every Redo, which brings every move back`, async () => {
      const { p } = session
      await undoAll(p)
      const moves = await redoDepth(p)
      assert.notEqual(moves, 0)
      await flushSave(p)
      await saveElsewhere(p, change)
      await reloadSession(p, script)
      assert.equal(await settle(() => redoDepth(p), moves), moves)
      await board(p, groups, [])
      assert.equal(await labelOn(p), label)
      await redoAll(p)
      assert.equal(await p.evaluate(() => String(Framework.app.grid.getCell(0, 2).value)), '4')
      await board(p, groups, [])
      assert.equal(await labelOn(p), label)
    })
  }
})

describe('a replay file loaded with coloring on', { concurrency: false }, () => {
  const session = useSession(async () => {})

  it('shows the file\'s digits colored by the current choice', async () => {
    const { p } = session
    await pressTo(p, 'Off')
    await enter(p, 0, 2, '4')
    const file = await p.evaluate(() => FeatureReplaySave.createPayload(getPuzzleId(), Framework.app.getReplay()))
    await pressTo(p, 'On')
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
    const before = { icon: await iconDigits(p), colors: await cellColorsOn(p) }
    const second = await addPage(context, [{ code: script }])
    try {
      await second.p.locator(BUTTON).waitFor({ state: 'visible' })
      await pickProfileOn(second.p, 1)
      assert.equal(await settle(() => savedActive(second.p), 1), 1)
    } finally {
      await second.p.close()
    }
    await enter(p, 0, 5, '6')
    // 6 is even: Odd/Even's key 2, where Tens would give 8.
    assert.deepEqual(await settle(async () => (await cellColorsOn(p))[5], ['2']), ['2'])
    assert.deepEqual((await cellColorsOn(p)).filter((_, i) => i !== 5), before.colors.filter((_, i) => i !== 5))
    assert.deepEqual(await iconDigits(p), before.icon)
    assert.equal(await labelOn(p), 'On')
    assert.deepEqual(second.errors, [])
  })
})
