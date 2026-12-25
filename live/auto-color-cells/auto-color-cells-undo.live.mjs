import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { toggleColorsOn, cellColorsOn, deleteProfileRow, r1c3DigitOn, reloadSession, coloredCountOn, EDITOR, GIVEN_COUNT, GIVENS, givensColoredOn, labelOn, MENU, MODE_STORAGE_KEY, savedModeOn, modeTo, openEditorOn, openMenuOn, openSession, pressTo, SAVED_MODE, tools, watch, wrongCountOn } from './auto-color-cells-fixtures.mjs'
import { closeDialogWith, paste, closeDialogsAFailedCaseOpens, closeLeftoverDialog } from '../settings.mjs'
import { setTimeout as sleep } from 'node:timers/promises'
import { POLL_MS, settle } from '../settle.mjs'
import * as textAnywhere from '../text-anywhere/text-anywhere-fixtures.mjs'
import { finishNote, gridPoint, selectCell, undoDepth } from '../board.mjs'
import { flushSave } from '../all-scripts.mjs'
import { reloadWith, scriptSource, useBrowser } from '../session.mjs'

const script = scriptSource('auto-color-cells.user.js')

const browser = useBrowser()

describe('Undo and Redo after a mode change', { concurrency: false }, () => {
  let context, p

  const undo = () => p.click('#control-undo')
  const redo = () => p.click('#control-redo')
  const coloredCount = () => coloredCountOn(p)
  const label = () => labelOn(p)

  before(async () => {
    ({ context, p } = await openSession(browser(), script))
  })
  after(async () => { await context.close() })

  it('Off to On colors the board; one Undo uncolors it and the button follows to Off, one Redo back to On', async () => {
    await pressTo(p, 'On')
    assert.equal(await settle(async () => (await coloredCount()) > 0, true), true)
    const count = await coloredCount()
    await undo()
    assert.equal(await settle(coloredCount, 0), 0)
    assert.equal(await settle(label, 'Off'), 'Off')
    assert.deepEqual(await savedModeOn(p), SAVED_MODE.Off)
    await redo()
    assert.equal(await settle(coloredCount, count), count)
    assert.equal(await settle(label, 'On'), 'On')
    assert.deepEqual(await savedModeOn(p), SAVED_MODE.On)
  })

  it('a press from On to Off clears the board; Undo returns to On, a second Undo to Off, and Redo twice to Off', async () => {
    const count = await coloredCount()
    await pressTo(p, 'Off')
    assert.equal(await settle(coloredCount, 0), 0)
    await undo()
    assert.equal(await settle(coloredCount, count), count)
    assert.equal(await settle(label, 'On'), 'On')
    await undo()
    assert.equal(await settle(coloredCount, 0), 0)
    assert.equal(await settle(label, 'Off'), 'Off')
    await redo()
    assert.equal(await settle(label, 'On'), 'On')
    await redo()
    assert.equal(await settle(coloredCount, 0), 0)
    assert.equal(await settle(label, 'Off'), 'Off')
  })

  it('a Save that turns coloring on fills the board; Undo empties it and puts back Off, and Redo puts back On', async () => {
    const saved = () => savedModeOn(p)
    await modeTo(p, 'On')
    assert.equal(await settle(async () => (await coloredCount()) > 0, true), true)
    const count = await coloredCount()
    await undo()
    assert.equal(await settle(coloredCount, 0), 0)
    assert.equal(await settle(label, 'Off'), 'Off')
    assert.deepEqual(await saved(), SAVED_MODE.Off)
    await redo()
    assert.equal(await settle(coloredCount, count), count)
    assert.equal(await settle(label, 'On'), 'On')
    assert.deepEqual(await saved(), SAVED_MODE.On)
    await undo()
    assert.equal(await settle(label, 'Off'), 'Off')
  })

  it('a new action after an Undo ends the Redo: a later Undo and Redo do not move the mode', async () => {
    await undo()
    assert.equal(await settle(label, 'On'), 'On')
    await undo()
    assert.equal(await settle(label, 'Off'), 'Off')
    await pressTo(p, 'On')
    assert.equal(await settle(async () => (await coloredCount()) > 0, true), true)
    await undo()
    assert.equal(await settle(label, 'Off'), 'Off')
    await p.evaluate(() => {
      const a = Framework.app
      a.deselect()
      a.select(a.grid.getCell(4, 4))
      for (let i = 0; i < 12; i++) a.act({ type: 'value', arg: String(1 + (i % 9)) })
    })
    // The label stays Off whether or not the clicks land, so the Undo and the Redo are witnessed on SudokuPad's undo stack.
    const depth = await undoDepth(p)
    const seen = new Set()
    // Every distinct label read while the page settles: a mode the Undo moved and the Redo moved back still shows here.
    const watch = async () => {
      for (let i = 0; i < 10; i++) { seen.add(await label()); await sleep(POLL_MS) }
    }
    await undo()
    assert.equal(await settle(() => undoDepth(p), depth - 1), depth - 1, 'the Undo landed')
    await watch()
    await redo()
    assert.equal(await settle(() => undoDepth(p), depth), depth, 'the Redo landed')
    await watch()
    assert.deepEqual([...seen], ['Off'])
  })
})

describe('Undo after a Restart', { concurrency: false }, () => {
  let context, p

  const undo = () => p.click('#control-undo')
  const coloredCount = () => coloredCountOn(p)
  const label = () => labelOn(p)

  before(async () => {
    ({ context, p } = await openSession(browser(), script))
  })
  after(async () => { await context.close() })

  it('every Undo leaves the button and the board agreeing, down to the Off before the On step', async () => {
    await p.evaluate(() => { const a = Framework.app; a.deselect(); a.select(a.grid.getCell(0, 2)); a.act({ type: 'value', arg: '4' }); a.deselect() })
    await pressTo(p, 'On')
    assert.equal(await settle(async () => (await coloredCount()) > 0, true), true)
    await p.evaluate(() => Framework.app.restartPuzzle())
    assert.equal(await settle(async () => (await coloredCount()) > 0, true), true, 'the Restart leaves the board colored')
    assert.equal(await label(), 'On')
    const agree = async () => (await label()) === ((await coloredCount()) > 0 ? 'On' : 'Off')
    let undos = 0
    while (!(await label() === 'Off' && (await coloredCount()) === 0) && undos < 8) {
      await undo()
      undos++
      assert.equal(await settle(agree, true), true, `after Undo ${undos}: ${await label()}, ${await coloredCount()} colored`)
    }
    assert.equal(undos > 0, true, 'at least one Undo was checked')
    assert.deepEqual([await label(), await coloredCount()], ['Off', 0])
  })
})

describe('The first Undo after a Restart', { concurrency: false }, () => {
  let context, p, givens

  const undo = () => p.click('#control-undo')
  const coloredCount = () => coloredCountOn(p)
  const label = () => labelOn(p)

  before(async () => {
    ({ context, p } = await openSession(browser(), script))
  })
  after(async () => { await context.close() })

  it('the first Undo after a Restart loads the board from before it, leaves the mode On and saves it, the givens colored', async () => {
    await p.evaluate(() => { const a = Framework.app; a.deselect(); a.select(a.grid.getCell(0, 2)); a.act({ type: 'value', arg: '4' }); a.deselect() })
    await pressTo(p, 'On')
    assert.equal(await settle(async () => (await coloredCount()) > 0, true), true)
    givens = await givensColoredOn(p)
    assert.equal(givens > 0, true)
    await p.evaluate(() => Framework.app.restartPuzzle(true))
    assert.equal(await settle(() => givensColoredOn(p), givens), givens)
    assert.equal(await p.evaluate(() => Framework.app.preRestartSavedProgress !== undefined), true, 'SudokuPad kept the board from before the Restart')
    await undo()
    assert.equal(await settle(() => p.evaluate(() => Framework.app.preRestartSavedProgress === undefined && Framework.app.puzzle.undoStack.length > 0), true), true)
    assert.equal(await settle(label, 'On'), 'On')
    assert.equal(await settle(() => givensColoredOn(p), givens), givens)
    assert.deepEqual(await savedModeOn(p), SAVED_MODE.On)
  })

  it('the replay holds as many groups as the undo stack after the first Undo (#1032), and the time a Keep Time Restart kept', async () => {
    const groups = (entries) => entries.filter((entry) => /^gs[/]|^gs$/.test(entry)).length
    const { stack, replay } = await p.evaluate(() => ({ stack: Framework.app.puzzle.undoStack.slice(), replay: Framework.app.puzzle.replayStack.slice() }))
    assert.equal(groups(replay), groups(stack))
    assert.equal(replay.filter((entry) => entry.startsWith('wt')).length, 1, JSON.stringify(replay.map((e) => e.slice(0, 30))))
  })

  it('the second Undo takes back the Restart and the mode stays On with the board colored', async () => {
    await undo()
    assert.equal(await settle(() => p.evaluate(() => Framework.app.grid.getCell(0, 2).propGet('normal') ?? null), '4'), '4', 'the digit is back')
    assert.equal(await label(), 'On')
    assert.equal(await settle(async () => (await coloredCount()) > givens, true), true, 'the digit cell is colored again')
  })
})

describe('Redo after the Undos that took back a Restart', { concurrency: false }, () => {
  it('Restart, Undo, Undo, Redo leaves the mode On with the givens colored, as a plain Restart does', async () => {
    const { context, p } = await openSession(browser(), script)
    const undo = () => p.click('#control-undo')
    const redo = () => p.click('#control-redo')
    const digitAt = () => r1c3DigitOn(p)
    try {
      await selectCell(p, 0, 2)
      await p.evaluate(() => { const a = Framework.app; a.act({ type: 'value', arg: '4' }); a.deselect() })
      await pressTo(p, 'On')
      await p.evaluate(() => Framework.app.restartPuzzle())
      assert.equal(await settle(() => givensColoredOn(p), GIVEN_COUNT), GIVEN_COUNT)
      await undo()
      assert.equal(await settle(() => p.evaluate(() => Framework.app.preRestartSavedProgress === undefined), true), true)
      await undo()
      assert.equal(await settle(digitAt, '4'), '4')
      await redo()
      assert.equal(await settle(() => p.evaluate(() => Framework.app.puzzle.redoStack.length), 0), 0, 'the Redo put back the last step')
      assert.equal(await settle(digitAt, null), null, 'the Restart is back')
      assert.equal(await labelOn(p), 'On')
      assert.equal(await settle(() => givensColoredOn(p), GIVEN_COUNT), GIVEN_COUNT)
    } finally {
      await context.close()
    }
  })
})

describe('The first Undo after a Restart, saved', { concurrency: false }, () => {
  // Auto Color Cells colors again when the page loads, so the saved actions are read by a page without the script: SudokuPad's color tool toggles, and a coloring saved twice reads as none.
  it('saves the givens colored once: a reload without the script shows them colored', async () => {
    const { context, p } = await openSession(browser(), script)
    try {
      await p.evaluate(() => { const a = Framework.app; a.deselect(); a.select(a.grid.getCell(0, 2)); a.act({ type: 'value', arg: '4' }); a.deselect() })
      await pressTo(p, 'On')
      await p.evaluate(() => Framework.app.restartPuzzle())
      assert.equal(await settle(() => givensColoredOn(p), GIVEN_COUNT), GIVEN_COUNT)
      await p.click('#control-undo')
      assert.equal(await settle(() => givensColoredOn(p), GIVEN_COUNT), GIVEN_COUNT, 'the givens are colored after the Undo')
      assert.equal(await settle(() => p.evaluate(() => Framework.app.preRestartSavedProgress === undefined), true), true)
      await flushSave(p)
      await reloadWith(p, [])
      assert.equal(await settle(() => givensColoredOn(p), GIVEN_COUNT), GIVEN_COUNT, 'a reload without the script shows them colored')
    } finally {
      await context.close()
    }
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
      await q.evaluate(() => Framework.app.restartPuzzle())
      assert.deepEqual(await settle(() => textAnywhere.texts(q), []), [])
      await q.click('#control-undo')
      assert.deepEqual(await settle(() => textAnywhere.texts(q), ['15']), ['15'])
    } finally {
      await both.context.close()
    }
  })
})

describe('Undo into On after a profile pick with coloring off', { concurrency: false }, () => {
  let context, p, t

  const activeGroups = async () => { const state = await t.getState(); return state.profiles[state.active].groups }
  const activeName = async () => { const state = await t.getState(); return state.profiles[state.active].name }
  const offProfile = async () => wrongCountOn(p, await activeGroups())

  before(async () => {
    ({ context, p } = await openSession(browser(), script))
    t = tools(p)
  })
  after(async () => { await context.close() })

  // The pick with coloring off colors no cell and leaves no undo step, so the board the Undo brings back is colored by the profile before it.
  it('the Undo of a press from On to Off brings back the profile the board was colored by, and the Redo the one picked', async () => {
    await pressTo(p, 'On')
    assert.equal(await activeName(), 'Odd/Even')
    assert.equal(await settle(offProfile, 0), 0, 'coloring on colors the board by Odd/Even')
    await pressTo(p, 'Off')
    await openMenuOn(p)
    await p.locator(`${MENU} [data-act=pick]`).filter({ hasText: 'Low/5/High' }).click()
    assert.equal(await settle(activeName, 'Low/5/High'), 'Low/5/High')
    await p.keyboard.press('Control+z')
    assert.equal(await settle(t.label, 'On'), 'On')
    assert.equal(await settle(offProfile, 0), 0, `the cells follow the active profile, ${await activeName()}`)
    assert.equal(await activeName(), 'Odd/Even')
    await p.click('#control-redo')
    assert.equal(await settle(t.label, 'Off'), 'Off')
    assert.equal(await settle(activeName, 'Low/5/High'), 'Low/5/High', 'the Redo keeps the pick')
    assert.equal(await coloredCountOn(p), 0)
  })
})

describe('Undo of a pick and of a Save with coloring on', { concurrency: false }, () => {
  let context, p, t

  const activeGroups = async () => { const state = await t.getState(); return state.profiles[state.active].groups }

  before(async () => {
    ({ context, p } = await openSession(browser(), script))
    t = tools(p)
  })
  after(async () => { await context.close() })
  closeDialogsAFailedCaseOpens(() => p)

  it('the open menu marks the profile an Undo put back', async () => {
    await pressTo(p, 'On')
    await openMenuOn(p)
    await p.locator(`${MENU} [data-act=pick]`).filter({ hasText: 'Low/5/High' }).click()
    await p.locator(MENU).waitFor({ state: 'detached' })
    await openMenuOn(p)
    const marked = () => p.locator(`${MENU} [data-act=pick][aria-checked=true]`).allInnerTexts()
    assert.match((await marked()).join(), /Low\/5\/High/)
    await p.keyboard.press('Control+z')
    assert.equal(await settle(async () => /Odd\/Even/.test((await marked()).join()), true), true)
    await p.keyboard.press('Escape')
  })

  it('the Undo of a Save puts back the saved groups the Save changed, and the Redo the new ones', async () => {
    await modeTo(p, 'On')
    const before = await activeGroups()
    await openEditorOn(p)
    await p.locator(`${EDITOR} button[data-act=digit][data-digit="2"]`).click()
    await closeDialogWith(p, 'Save', EDITOR)
    const saved = await activeGroups()
    assert.notDeepEqual(saved, before, 'the Save changed the active profile\'s groups')
    await p.click('#control-undo')
    assert.deepEqual(await settle(activeGroups, before), before)
    await p.click('#control-redo')
    assert.deepEqual(await settle(activeGroups, saved), saved)
  })
})

describe('Undo into On after a Save with coloring off', { concurrency: false }, () => {
  let context, p, t

  const activeGroups = async () => { const state = await t.getState(); return state.profiles[state.active].groups }

  before(async () => {
    ({ context, p } = await openSession(browser(), script))
    t = tools(p)
  })
  after(async () => { await context.close() })
  closeDialogsAFailedCaseOpens(() => p)

  // The Save with coloring off colors no cell and leaves no undo step, so no Undo may take back what it saved.
  it('the Undo of a press from On to Off keeps the groups the Save gave the active profile', async () => {
    await pressTo(p, 'On')
    await pressTo(p, 'Off')
    const before = await activeGroups()
    await openEditorOn(p)
    await p.locator(`${EDITOR} button[data-act=digit][data-digit="2"]`).click()
    await closeDialogWith(p, 'Save', EDITOR)
    const saved = await activeGroups()
    assert.notDeepEqual(saved, before, 'the Save changed the active profile\'s groups')
    await p.keyboard.press('Control+z')
    assert.equal(await settle(t.label, 'On'), 'On')
    assert.deepEqual(await activeGroups(), saved)
  })
})

// The opening coloring is the undo step under the first move, so the Undo of a Save or a paste that replaced the profile brings back the old profile's colors.
describe('Undo after the cell profile that colored the givens is gone', { concurrency: false }, () => {
  const ways = {
    'deleting profile 0 and pressing Save (#1545)': async (p) => {
      try {
        await openEditorOn(p)
        await deleteProfileRow(p, 1)
        await closeDialogWith(p, 'Save', EDITOR)
      } finally {
        await closeLeftoverDialog(p)
      }
    },
    'pasting another profile and pressing Cancel (#1551)': async (p) => {
      try {
        await openEditorOn(p)
        const mine = { name: 'Mine', groups: [{ key: '1', digits: ['1', '3', '5', '7', '9'] }, { key: '2', digits: ['0', '2', '4', '6', '8'] }] }
        assert.equal(await paste(p, JSON.stringify({ ColorByDigit_profiles: { profiles: [mine], active: 0 } })), 'Pasted 1 setting.')
        await closeDialogWith(p, 'Cancel', EDITOR)
      } finally {
        await closeLeftoverDialog(p)
      }
    }
  }

  for (const [way, replace] of Object.entries(ways)) {
    for (const reload of [false, true]) {
      it(`${way}${reload ? ', a reload' : ''} and one Undo: the givens are as the puzzle opened, the button still reads On, and Redo works`, async () => {
        const { context, p, errors } = await openSession(browser(), script, { saved: { [MODE_STORAGE_KEY]: SAVED_MODE.On }, contextOptions: { permissions: ['clipboard-read', 'clipboard-write'] } })
        try {
          assert.equal(await settle(() => givensColoredOn(p), GIVEN_COUNT), GIVEN_COUNT)
          const opened = await cellColorsOn(p)
          await replace(p)
          const replaced = await settle(async () => JSON.stringify(await cellColorsOn(p)) !== JSON.stringify(opened), true)
          assert.equal(replaced, true, 'the new profile recolored the givens')
          const recolored = await cellColorsOn(p)
          if (reload) {
            await flushSave(p)
            await reloadSession(p, script)
            assert.deepEqual(await settle(() => cellColorsOn(p), recolored), recolored)
          }
          await p.click('#control-undo')
          assert.deepEqual(await settle(() => cellColorsOn(p), opened), opened)
          assert.deepEqual(await watch(() => labelOn(p)), ['On'])
          await p.click('#control-redo')
          assert.deepEqual(await settle(() => cellColorsOn(p), recolored), recolored)
          assert.equal(await labelOn(p), 'On')
          await p.click('#control-undo')
          assert.deepEqual(await settle(() => cellColorsOn(p), opened), opened)
          await pressTo(p, 'Off')
          assert.equal(await settle(() => coloredCountOn(p), 0), 0, 'Off takes off the replaced profile\'s colors')
          await pressTo(p, 'On')
          assert.deepEqual(await settle(() => cellColorsOn(p), recolored), recolored, 'and coloring on puts on the new profile\'s alone')
          assert.deepEqual(errors, [])
        } finally { await context.close() }
      })
    }

    it(`${way}, one Undo and picking another profile: no cell holds the replaced profile's color too`, async () => {
      const { context, p, errors } = await openSession(browser(), script, { saved: { [MODE_STORAGE_KEY]: SAVED_MODE.On }, contextOptions: { permissions: ['clipboard-read', 'clipboard-write'] } })
      try {
        assert.equal(await settle(() => givensColoredOn(p), GIVEN_COUNT), GIVEN_COUNT)
        const opened = await cellColorsOn(p)
        await replace(p)
        await p.click('#control-undo')
        assert.deepEqual(await settle(() => cellColorsOn(p), opened), opened)
        await openEditorOn(p)
        await p.click(`${EDITOR} button[data-act=new-profile]`)
        await p.locator(`${EDITOR} button[data-act=clear]`).click()
        await p.locator(`${EDITOR} button[data-act=digit][data-digit="5"]`).click()
        await p.locator(`${EDITOR} select[data-role=cell-profile]`).selectOption({ index: await p.locator(`${EDITOR} [data-role=profile-row]`).count() - 1 })
        await closeDialogWith(p, 'Save', EDITOR)
        const fives = [...GIVENS].filter((d) => d === '5').length
        assert.equal(await settle(() => givensColoredOn(p), fives), fives, 'only the 5s are colored by the new profile')
        assert.deepEqual(errors, [])
      } finally { await context.close() }
    })
  }
})

describe('A menu pick after Undo brought back a deleted profile\'s coloring', { concurrency: false }, () => {
  it('leaves no cell holding the deleted profile\'s color too', async () => {
    const { context, p, errors } = await openSession(browser(), script, { saved: { [MODE_STORAGE_KEY]: SAVED_MODE.On } })
    try {
      assert.equal(await settle(() => givensColoredOn(p), GIVEN_COUNT), GIVEN_COUNT)
      await openEditorOn(p)
      await deleteProfileRow(p, 1)
      await closeDialogWith(p, 'Save', EDITOR)
      const replaced = await cellColorsOn(p)
      await p.click('#control-undo')
      assert.equal(await settle(async () => JSON.stringify(await cellColorsOn(p)) !== JSON.stringify(replaced), true), true)
      const undone = await cellColorsOn(p)
      assert.ok(undone.some((colours) => colours.length > 0), 'the deleted profile\'s colors are back')
      await openMenuOn(p)
      await p.locator(`${MENU} [data-act=pick][data-target=cells][aria-checked=false]`).first().click()
      assert.equal(await settle(async () => JSON.stringify(await cellColorsOn(p)) !== JSON.stringify(undone), true), true)
      assert.deepEqual(await settle(async () => (await cellColorsOn(p)).filter((colours) => colours.length > 1), []), [])
      assert.deepEqual(errors, [])
    } finally { await context.close() }
  })
})

describe('Off after Undo brought back a deleted profile\'s coloring', { concurrency: false }, () => {
  it('keeps a color of the deleted profile\'s that was given by hand to a cell with no digit', async () => {
    const { context, p, errors } = await openSession(browser(), script, { saved: { [MODE_STORAGE_KEY]: SAVED_MODE.On } })
    try {
      assert.equal(await settle(() => givensColoredOn(p), GIVEN_COUNT), GIVEN_COUNT)
      const opened = await cellColorsOn(p)
      await openEditorOn(p)
      await deleteProfileRow(p, 1)
      await closeDialogWith(p, 'Save', EDITOR)
      await p.click('#control-undo')
      assert.deepEqual(await settle(() => cellColorsOn(p), opened), opened)
      const empty = GIVENS.indexOf('0')
      const hand = opened.find((colours) => colours.length > 0)
      await toggleColorsOn(p, empty, [hand[0]])
      await pressTo(p, 'Off')
      assert.deepEqual(await settle(async () => (await cellColorsOn(p)).flatMap((colours, i) => (colours.length ? [[i, colours]] : [])), [[empty, hand]]), [[empty, hand]])
      assert.deepEqual(errors, [])
    } finally { await context.close() }
  })
})

describe('Undo after two Restarts (#1947)', { concurrency: false }, () => {
  let context, p

  const undo = () => p.click('#control-undo')
  const coloredCount = () => coloredCountOn(p)
  const label = () => labelOn(p)
  const depth = () => p.evaluate(() => Framework.app.puzzle.undoStack.length)

  before(async () => {
    ({ context, p } = await openSession(browser(), script, { saved: { [MODE_STORAGE_KEY]: SAVED_MODE.On } }))
  })
  after(async () => { await context.close() })

  it('coloring On at load, then Off, Restart, a digit, Restart: every Undo leaves coloring Off, shown and saved', async () => {
    assert.equal(await label(), 'On')
    await pressTo(p, 'Off')
    assert.equal(await settle(coloredCount, 0), 0)
    await p.evaluate(() => Framework.app.restartPuzzle())
    await p.evaluate(() => { const a = Framework.app; a.deselect(); a.select(a.grid.getCell(0, 2)); a.act({ type: 'value', arg: '4' }); a.deselect() })
    await p.evaluate(() => Framework.app.restartPuzzle())
    for (let n = 1; n <= 4; n++) {
      const was = await depth()
      await undo()
      assert.equal(await settle(async () => (await depth()) !== was, true), true, `Undo ${n} changed the stack`)
      assert.equal(await label(), 'Off', `after Undo ${n}`)
      assert.equal(await coloredCount(), 0, `after Undo ${n}`)
      assert.deepEqual(await savedModeOn(p), SAVED_MODE.Off, `after Undo ${n}`)
    }
  })
})
