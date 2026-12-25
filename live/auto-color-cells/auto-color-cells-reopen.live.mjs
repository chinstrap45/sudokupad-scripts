import { afterEach, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { cellColorsOn, cellsStateOn, group, GIVEN_COUNT, givensColoredOn, labelOn, MENU, MODE_KEY, MODE_STORAGE_KEY, ODD_EVEN, openMenuOn, openSession, pressTo, PROFILES_KEY, reloadSession, SAVED_MODE, savedModeOn, savedProfiles, tools as pageTools } from './auto-color-cells-fixtures.mjs'
import { colorCell, enter } from '../board.mjs'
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
const iconDigits = (p) => p.$$eval('#control-colorbydigit svg text', (es) => es.map((e) => e.textContent))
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

for (const multicolor of [true, false]) {
  describe(`a puzzle reopened after another profile was picked or coloring turned off, Multi-color ${multicolor ? 'on' : 'off'}`, { concurrency: false }, () => {
    let context, p, errors
    const hand = handCells(multicolor)
    const board = async (groups) => {
      const want = await expectedColors(p, groups, hand)
      assert.deepEqual(await settle(() => sorted(p), want), want)
    }

    // A new page for each case: a color toggled by hand would otherwise be toggled off by the next.
    beforeEach(async () => {
      ;({ context, p, errors } = await openSession(browser(), script, { saved: SAVED_ON }))
      await p.evaluate((on) => Framework.setSetting('multicolour', on), multicolor)
    })
    afterEach(async () => {
      assert.deepEqual(errors, [])
      await context.close()
    })
    // A puzzle colored by the first profile and the colors by hand, coloring on, as a player left it.
    const colored = async () => {
      assert.equal(await settle(() => givensColoredOn(p), GIVEN_COUNT), GIVEN_COUNT)
      await enter(p, 0, 2, '4')
      for (const cell of hand) await colorCell(p, cell, HAND)
      await board(ODD_EVEN)
      await flushSave(p)
    }

    it('item 1: a pick made in another puzzle recolors this one when it opens, and the colors by hand stay', async () => {
      await colored()
      await saveElsewhere(p, { active: 1 })
      await reloadSession(p, script)
      await board(TENS)
      assert.equal(await labelOn(p), 'On')
      assert.equal(await savedActive(p), 1)
    })

    it('item 2: Off pressed in another puzzle takes the profile\'s colors off this one when it opens, and the colors by hand stay', async () => {
      await colored()
      await saveElsewhere(p, { mode: SAVED_MODE.Off })
      await reloadSession(p, script)
      await board([])
      assert.equal(await labelOn(p), 'Off')
    })
  })
}

describe('an Undo after a reload that brings back the colors of another profile, or colors while Off', { concurrency: false }, () => {
  let context, p, errors
  const board = async (groups) => {
    const want = await expectedColors(p, groups, handCells(true))
    assert.deepEqual(await settle(() => sorted(p), want), want)
  }

  beforeEach(async () => {
    ;({ context, p, errors } = await openSession(browser(), script, { saved: SAVED_ON }))
    await p.evaluate(() => Framework.setSetting('multicolour', true))
    assert.equal(await settle(() => givensColoredOn(p), GIVEN_COUNT), GIVEN_COUNT)
    await enter(p, 0, 2, '4')
    for (const cell of handCells(true)) await colorCell(p, cell, HAND)
  })
  afterEach(async () => {
    assert.deepEqual(errors, [])
    await context.close()
  })

  it('item 3: after a pick and a reload, the Undo makes the button and the next digit follow the board, and saves nothing', async () => {
    await board(ODD_EVEN)
    const oddEvenIcon = await iconDigits(p)
    // Opening and closing the menu first takes SudokuPad's own deselect step, so the one Undo below is the pick's.
    await openMenuOn(p)
    await p.keyboard.press('Escape')
    await p.locator(MENU).waitFor({ state: 'detached' })
    await pickIn(p, 1)
    await board(TENS)
    const tensIcon = await iconDigits(p)
    assert.notDeepEqual(tensIcon, oddEvenIcon)
    await flushSave(p)
    await reloadSession(p, script)
    await board(TENS)
    assert.deepEqual(await iconDigits(p), tensIcon)
    await undo(p)
    await board(ODD_EVEN)
    assert.deepEqual(await settle(() => iconDigits(p), oddEvenIcon), oddEvenIcon)
    assert.equal(await labelOn(p), 'On')
    // The next digit takes the board's profile: 6 is even.
    await enter(p, 0, 5, '6')
    assert.deepEqual(await settle(async () => (await sorted(p))[5], ['2']), ['2'])
    assert.equal(await savedActive(p), 1, 'the pick saved for other puzzles stays')
    assert.deepEqual(await savedModeOn(p), SAVED_MODE.On)
    await reloadSession(p, script)
    assert.deepEqual(await settle(() => iconDigits(p), tensIcon), tensIcon)
    await board(TENS)
  })

  it('item 3: after Off and a reload, the Undo that brings the colors back makes the button read On, and saves nothing', async () => {
    await board(ODD_EVEN)
    await openMenuOn(p)
    await p.keyboard.press('Escape')
    await p.locator(MENU).waitFor({ state: 'detached' })
    await pressTo(p, 'Off')
    await settle(() => sorted(p), (await expectedColors(p, [], handCells(true))))
    await flushSave(p)
    await reloadSession(p, script)
    assert.equal(await labelOn(p), 'Off')
    await undo(p)
    await board(ODD_EVEN)
    assert.equal(await settle(() => labelOn(p), 'On'), 'On')
    await enter(p, 0, 5, '6')
    assert.deepEqual(await settle(async () => (await sorted(p))[5], ['2']), ['2'])
    assert.deepEqual(await savedModeOn(p), SAVED_MODE.Off, 'the Off saved for other puzzles stays')
    await reloadSession(p, script)
    assert.equal(await labelOn(p), 'Off')
    await board([])
  })
})

describe('a profile picked in a second tab', { concurrency: false }, () => {
  let context, p, errors

  beforeEach(async () => {
    ;({ context, p, errors } = await openSession(browser(), script, { saved: SAVED_ON }))
    assert.equal(await settle(() => givensColoredOn(p), GIVEN_COUNT), GIVEN_COUNT)
  })
  afterEach(async () => {
    assert.deepEqual(errors, [])
    await context.close()
  })

  it('item 5: leaves this tab with the profile it opened with: its icon, its board and its next digits', async () => {
    const before = { icon: await iconDigits(p), colors: await sorted(p) }
    const second = await addPage(context, [{ code: script }])
    try {
      await second.p.locator('#control-colorbydigit').waitFor({ state: 'visible' })
      await pickIn(second.p, 1)
      assert.equal(await settle(() => savedActive(second.p), 1), 1)
    } finally {
      await second.p.close()
    }
    await enter(p, 0, 5, '6')
    // 6 is even: Odd/Even's key 2, where Tens would give 8.
    assert.deepEqual(await settle(async () => (await sorted(p))[5], ['2']), ['2'])
    const after = await sorted(p)
    assert.deepEqual(after.filter((_, i) => i !== 5), before.colors.filter((_, i) => i !== 5))
    assert.deepEqual(await iconDigits(p), before.icon)
    assert.equal(await labelOn(p), 'On')
    assert.deepEqual(second.errors, [])
  })
})
