import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { ARROW, AUTO_KEY, AUTO_STORAGE_KEY, BUTTON, buttonPoint, chipLookOn, coloredCountOn, DEFAULT_FILL, EDITOR, GIVEN_COUNT, givensColoredOn, labelOn, LOW_FIVE_HIGH, MENU, MODE_KEY, MODE_STORAGE_KEY, MODE_WORD_STORAGE_KEY, OLD_TICKS, savedModeOn, modeTo, ODD_EVEN, openSession, paletteColorOn, pressTo, PROFILES_KEY, PROFILES_STORAGE_KEY, SAVED_MODE, PLANTED_PROFILES, savedProfiles, watch, cellsStateOn, wrongColorCountOn, reloadSession, openEditorOn, openMenuOn, NOTHING_TO_PASTE } from './auto-color-cells-fixtures.mjs'
import { SWITCH_OFF, SWITCH_ON, switchOn, assertSwitchPlaced } from '../button-switch.mjs'
import { MODES } from '../page.mjs'
import { colorCell, restart, selectCell } from '../board.mjs'
import { closeDialogWith, paste, savedState, closeDialogsAFailedCaseOpens, closeLeftoverDialog } from '../settings.mjs'
import { settle, SETTLE_MS } from '../settle.mjs'
import { scriptSource, useBrowser } from '../session.mjs'

/* global Replay */

const script = scriptSource('auto-color-cells.user.js')

const HOLD_MS = 500
// SudokuPad's color 3 is in no group of Odd/Even, whose keys are 1 and 2.
const NO_GROUP_KEY = '3'

const browser = useBrowser()

describe('the mode, saved Off, injected after Start Puzzle', { concurrency: false }, () => {
  let context, p, errors

  const read = (fn, arg) => p.evaluate(fn, arg)
  const cellsState = () => cellsStateOn(p)
  const at = (s, r, c) => s.find((x) => x.r === r && x.c === c)
  const allColors = async () => JSON.stringify((await cellsState()).map((x) => x.colours))
  const coloredCount = () => coloredCountOn(p)
  const givensColored = () => givensColoredOn(p)
  const cellAt = async (r, c) => at(await cellsState(), r, c)
  const colorsAt = async (r, c) => (await cellAt(r, c)).colours
  const sortedColorsAt = async (r, c) => [...await colorsAt(r, c)].sort()
  const marks = (r, c) => read(([r, c]) => Framework.app.grid.getCell(r, c).propGet('centre').join(''), [r, c])
  const valueAt = async (r, c) => String((await cellAt(r, c)).value || '')
  const getMode = () => savedModeOn(p)
  const getGroups = async () => { const d = savedState(await read((key) => Framework.getData(key), PROFILES_KEY)); return d.profiles[d.active].groups }
  const chooseProfile = (index) => p.selectOption(`${EDITOR} select[data-role=cell-profile]`, String(index))
  const label = () => labelOn(p)
  const WHITE = 'rgb(255, 255, 255)'
  const BLACK = 'rgb(0, 0, 0)'
  // Odd/Even's two chips as `mode` should draw them, each [cell fill, digit color].
  const lookOf = async (mode) => {
    const keys = ['1', '2']
    const color = await Promise.all(keys.map((key) => paletteColorOn(p, key)))
    const cells = {
      // A blue digit that falls short of 3:1 on its chip is darkened (rgb(25, 86, 187) is the blue on key 2's color).
      on: keys.map((_, i) => [color[i], i === 1 ? 'rgb(25, 86, 187)' : DEFAULT_FILL]),
      off: keys.map(() => [WHITE, 'rgb(136, 136, 136)'])
    }[mode]
    return { cells, outline: mode === 'off' ? 'rgb(170, 170, 170)' : BLACK, outlineFill: 'none' }
  }
  const chipLook = () => chipLookOn(p)
  const assertLook = async (mode) => { const want = await lookOf(mode); assert.deepEqual(await settle(chipLook, want), want) }
  const paint = (r, c, key) => colorCell(p, [r, c], key)
  const undo = () => p.click('#control-undo')
  const redo = () => p.click('#control-redo')

  before(async () => {
    ({ context, p, errors } = await openSession(browser(), script))
    await read(() => Framework.setSetting('multicolour', true))
  })
  after(async () => { await context.close() })
  closeDialogsAFailedCaseOpens(() => p)

  it('the button names Off in its label and draws its chips white with grey digits and a grey outline, and has no AUTO box', async () => {
    assert.equal(await label(), 'Off')
    assert.equal(await p.locator(BUTTON).getAttribute('title'), 'Auto Color Cells: Off')
    await assertLook('off')
    assert.equal(await p.locator(`${BUTTON} [data-role="auto"]`).count(), 0)
    assert.equal(/AUTO/.test(await p.locator(BUTTON).textContent()), false)
  })

  it('setup: two entered digits land in Off and color nothing; the replay is kept', async () => {
    await selectCell(p, 0, 2); await p.keyboard.press('4')
    await selectCell(p, 0, 3); await p.keyboard.press('7')
    const typed = await settle(async () => [await valueAt(0, 2), await valueAt(0, 3)], ['4', '7'])
    assert.deepEqual(typed, ['4', '7'])
    assert.equal(await coloredCount(), 0)
    await read(() => { window.__replay = Framework.app.getReplay() })
  })

  it('a press turns coloring on, showing the chips filled with blue digits, saves it, and colors the givens, the entered digits and centre marks', async () => {
    await selectCell(p, 8, 5); await p.click('#control-centre'); await p.keyboard.press('1'); await p.keyboard.press('3'); await p.click('#control-normal')
    assert.equal(await settle(() => marks(8, 5), '13'), '13')
    assert.equal(await coloredCount(), 0)
    await pressTo(p, 'On')
    await assertLook('on')
    assert.deepEqual(await settle(getMode, SAVED_MODE.On), SAVED_MODE.On)
    assert.equal(await settle(givensColored, GIVEN_COUNT), GIVEN_COUNT)
    assert.deepEqual(await settle(() => colorsAt(0, 2), ['2']), ['2'])
    assert.deepEqual(await settle(() => colorsAt(0, 3), ['1']), ['1'])
    assert.deepEqual(await settle(() => colorsAt(8, 5), ['1']), ['1'])
    assert.deepEqual(await watch(coloredCount), [GIVEN_COUNT + 3])
  })

  it('turning coloring on is one undo step, and undo and redo do not color: an entered digit recorded without a color comes back without one', async () => {
    await undo() // the colors, all at once
    assert.equal(await settle(coloredCount, 0), 0)
    await undo() // the centre mark 3 at r9c6
    await undo() // the centre mark 1
    await undo() // the 7 at r1c4
    assert.equal(await settle(() => valueAt(0, 3), ''), '')
    await redo() // the 7 comes back first
    await redo() // the centre mark 1
    await redo() // the centre mark 3
    assert.equal(await settle(() => valueAt(0, 3), '7'), '7')
    assert.deepEqual(await watch(coloredCount), [0])
    await redo() // then the colors
    assert.equal(await settle(coloredCount, GIVEN_COUNT + 3), GIVEN_COUNT + 3)
  })

  it('a press turns coloring off, showing the chips white and grey, and takes every group color off in one undo step, keeping a hand color in no group with Multi-color off', async () => {
    await paint(0, 0, NO_GROUP_KEY) // beside the given's group color, while Multi-color is on
    assert.deepEqual(await settle(() => sortedColorsAt(0, 0), ['1', NO_GROUP_KEY]), ['1', NO_GROUP_KEY])
    await read(() => Framework.setSetting('multicolour', false))
    try {
      await pressTo(p, 'Off')
      await assertLook('off')
      assert.equal(await settle(coloredCount, 1), 1)
      assert.deepEqual(await colorsAt(0, 0), [NO_GROUP_KEY])
    } finally {
      await read(() => Framework.setSetting('multicolour', true))
    }
    // With Multi-color back on, so SudokuPad's undo, which runs the earlier steps again, can rebuild a cell of two colors.
    await undo()
    assert.equal(await settle(givensColored, GIVEN_COUNT), GIVEN_COUNT)
    assert.deepEqual(await settle(() => sortedColorsAt(0, 0), ['1', NO_GROUP_KEY]), ['1', NO_GROUP_KEY])
    await redo()
    assert.equal(await settle(coloredCount, 1), 1)
    assert.deepEqual(await colorsAt(0, 0), [NO_GROUP_KEY])
    await paint(0, 0, NO_GROUP_KEY)
    assert.equal(await settle(coloredCount, 0), 0)
  })

  it('while off, Save with On unticked changes nothing on the board', async () => {
    const before = await allColors()
    await modeTo(p, 'Off')
    assert.deepEqual(await settle(getMode, SAVED_MODE.Off), SAVED_MODE.Off)
    assert.deepEqual(await watch(allColors), [before])
  })

  it('the keyboard stays with the puzzle right after a press: a digit typed next lands and takes its color', async () => {
    await selectCell(p, 0, 5)
    await pressTo(p, 'On')
    await p.keyboard.press('3')
    assert.equal(await settle(() => valueAt(0, 5), '3'), '3')
    assert.deepEqual(await settle(() => colorsAt(0, 5), ['1']), ['1'])
  })

  it('a digit and its color are one undo step, and one redo brings both back', async () => {
    await undo()
    assert.deepEqual(await settle(async () => [await valueAt(0, 5), await colorsAt(0, 5)], ['', []]), ['', []])
    assert.equal(await givensColored(), GIVEN_COUNT)
    await redo()
    assert.deepEqual(await settle(async () => [await valueAt(0, 5), await colorsAt(0, 5)], ['3', ['1']]), ['3', ['1']])
  })

  it('a multi-cell entry and its colors are one undo step', async () => {
    await read(() => { const a = Framework.app; a.deselect(); a.select([a.grid.getCell(8, 1), a.grid.getCell(8, 2)]) })
    await p.keyboard.press('1')
    const both = async () => [await valueAt(8, 1), await colorsAt(8, 1), await valueAt(8, 2), await colorsAt(8, 2)]
    assert.deepEqual(await settle(both, ['1', ['1'], '1', ['1']]), ['1', ['1'], '1', ['1']])
    await undo()
    assert.deepEqual(await settle(both, ['', [], '', []]), ['', [], '', []])
    await redo()
    assert.deepEqual(await settle(both, ['1', ['1'], '1', ['1']]), ['1', ['1'], '1', ['1']])
    await undo()
    assert.deepEqual(await settle(both, ['', [], '', []]), ['', [], '', []])
  })

  it('a Delete that changes nothing leaves the redo stack alone', async () => {
    await selectCell(p, 8, 6)
    await p.keyboard.press('Delete')
    assert.equal(await read(() => Framework.app.puzzle.redoStack.length) > 0, true)
    await selectCell(p, 0, 5)
    await redo()
    assert.deepEqual(await settle(async () => [await valueAt(8, 1), await valueAt(8, 2)], ['1', '1']), ['1', '1'])
    await undo()
  })

  it('a change to a digit moves the color: 3 to 4 swaps the odd color for the even one, in one step', async () => {
    await selectCell(p, 0, 5); await p.keyboard.press('4')
    assert.deepEqual(await settle(async () => [await valueAt(0, 5), await colorsAt(0, 5)], ['4', ['2']]), ['4', ['2']])
    await undo()
    assert.deepEqual(await settle(async () => [await valueAt(0, 5), await colorsAt(0, 5)], ['3', ['1']]), ['3', ['1']])
  })

  it('a cell that is not pure loses its color when its digit goes', async () => {
    await selectCell(p, 0, 5); await p.keyboard.press('Delete')
    assert.deepEqual(await settle(async () => [await valueAt(0, 5), await colorsAt(0, 5)], ['', []]), ['', []])
    await undo()
    assert.deepEqual(await settle(async () => [await valueAt(0, 5), await colorsAt(0, 5)], ['3', ['1']]), ['3', ['1']])
  })

  it('with Multi-color off, a Delete takes the group color off a cell that holds two colors', async () => {
    await selectCell(p, 8, 6); await p.keyboard.press('4')
    assert.deepEqual(await settle(() => colorsAt(8, 6), ['2']), ['2'])
    await paint(8, 6, NO_GROUP_KEY)
    assert.deepEqual(await settle(() => sortedColorsAt(8, 6), ['2', NO_GROUP_KEY]), ['2', NO_GROUP_KEY])
    await read(() => Framework.setSetting('multicolour', false))
    await selectCell(p, 8, 6); await p.keyboard.press('Delete')
    assert.equal(await settle(() => valueAt(8, 6), ''), '')
    assert.equal((await colorsAt(8, 6)).includes('2'), false)
    await read(() => Framework.setSetting('multicolour', true))
  })

  it('centre marks of one group color an empty cell, marks of two groups take it away, and corner marks are ignored', async () => {
    await selectCell(p, 8, 0); await p.click('#control-centre'); await p.keyboard.press('1'); await p.keyboard.press('3')
    assert.equal(await settle(() => marks(8, 0), '13'), '13')
    assert.deepEqual(await settle(() => colorsAt(8, 0), ['1']), ['1'])
    await p.keyboard.press('2')
    assert.deepEqual(await settle(() => colorsAt(8, 0), []), [])
    await p.click('#control-normal')
    await selectCell(p, 8, 1); await p.click('#control-corner'); await p.keyboard.press('1'); await p.click('#control-normal')
    const corner = () => read(() => Framework.app.grid.getCell(8, 1).propGet('corner').join(''))
    assert.equal(await settle(corner, '1'), '1')
    assert.deepEqual(await watch(() => colorsAt(8, 1)), [[]])
  })

  it('a hand-removed group color stays off until the cell\'s digit next changes', async () => {
    await paint(0, 5, '1')
    assert.deepEqual(await settle(() => colorsAt(0, 5), []), [])
    assert.deepEqual(await watch(() => colorsAt(0, 5)), [[]])
    await selectCell(p, 0, 5); await p.keyboard.press('5')
    assert.deepEqual(await settle(() => colorsAt(0, 5), ['1']), ['1'])
  })

  it('an entry SudokuPad runs inside its own group, as a paste does, is colored and undone with it', async () => {
    const state = async () => [await valueAt(8, 3), await colorsAt(8, 3)]
    await selectCell(p, 8, 3); await p.keyboard.press('7')
    assert.deepEqual(await settle(state, ['7', ['1']]), ['7', ['1']])
    await read(() => {
      const a = Framework.app
      a.act({ type: 'groupstart' }); a.act({ type: 'clear', arg: 'normal' }); a.act({ type: 'value', arg: '6' }); a.act({ type: 'groupend' })
    })
    assert.deepEqual(await settle(state, ['6', ['2']]), ['6', ['2']])
    await undo() // the clear, the 6 and the colors together: back to the 7 in its odd color
    assert.deepEqual(await settle(state, ['7', ['1']]), ['7', ['1']])
    await undo()
    assert.deepEqual(await settle(state, ['', []]), ['', []])
  })

  it('loadReplay and replay playback while on change no colors', async () => {
    const colorsBefore = await allColors()
    assert.notEqual(colorsBefore, JSON.stringify((await cellsState()).map(() => [])))
    await read(() => Framework.app.loadReplay(window.__replay))
    // The replay holds two entered digits and no color; coloring must add none.
    assert.deepEqual(await settle(async () => [await valueAt(0, 2), await valueAt(0, 3), await valueAt(0, 5)], ['4', '7', '']), ['4', '7', ''])
    assert.deepEqual(await watch(coloredCount), [0])
    await read(() => Framework.app.puzzle.replayPlay(Replay.decode(window.__replay)))
    assert.deepEqual(await watch(coloredCount), [0])
  })

  it('a restart colors the givens again', async () => {
    await restart(p)
    assert.equal(await settle(givensColored, GIVEN_COUNT), GIVEN_COUNT)
    assert.equal(await valueAt(0, 2), '')
  })

  it('a hold, a right click and the arrow box open the profile menu, and none of them steps the mode', async () => {
    const { x, y } = await buttonPoint(p)
    const closeMenu = async () => {
      await p.keyboard.press('Escape')
      await p.locator(MENU).waitFor({ state: 'detached' })
    }
    await p.mouse.move(x, y)
    await p.mouse.down()
    // Opens on a timer after HOLD_MS; waits on the menu, not on the clock.
    await p.locator(MENU).waitFor({ state: 'visible', timeout: HOLD_MS + SETTLE_MS })
    await p.mouse.up()
    await closeMenu()
    await p.mouse.click(x, y, { button: 'right' })
    await p.locator(MENU).waitFor({ state: 'visible' })
    await closeMenu()
    await p.click(ARROW)
    await p.locator(MENU).waitFor({ state: 'visible' })
    await closeMenu()
    assert.deepEqual(await watch(label), ['On'])
    assert.equal(await givensColored(), GIVEN_COUNT)
  })

  it('the dialog has the Profile pulldown and no On box, and a Save that changes the profile leaves coloring on', async () => {
    await openEditorOn(p)
    const select = p.locator(`${EDITOR} select[data-role=cell-profile]`)
    const active = Number(await select.inputValue())
    assert.deepEqual(await p.locator(`${EDITOR} .cbd-pulldowns select`).evaluateAll((es) => es.map((e) => e.dataset.role)), ['cell-profile'])
    assert.equal(await p.locator(`${EDITOR} input[type=checkbox]`).count(), 0)
    await chooseProfile(1 - active)
    await closeDialogWith(p, 'Save', EDITOR)
    assert.equal(await label(), 'On')
    assert.deepEqual(await getMode(), SAVED_MODE.On)
    await openEditorOn(p)
    await chooseProfile(active)
    await closeDialogWith(p, 'Save', EDITOR)
    assert.equal(await label(), 'On')
  })

  it('in Off, Save with changed groups colors nothing and leaves coloring off', async () => {
    await pressTo(p, 'Off')
    await openEditorOn(p)
    await chooseProfile(1)
    await closeDialogWith(p, 'Save', EDITOR)
    assert.deepEqual(await settle(getGroups, LOW_FIVE_HIGH), LOW_FIVE_HIGH)
    assert.deepEqual(await watch(coloredCount), [0])
    assert.equal(await label(), 'Off')
  })

  it('while on, Save with changed groups recolors every cell in one undo step', async () => {
    await pressTo(p, 'On')
    const before = await allColors()
    await openEditorOn(p)
    await chooseProfile(0)
    await closeDialogWith(p, 'Save', EDITOR)
    const oddEven = (x) => {
      const digit = x.given || x.value
      return digit ? [Number(digit) % 2 ? '1' : '2'] : []
    }
    const wrong = () => wrongColorCountOn(p, oddEven)
    assert.equal(await settle(wrong, 0), 0)
    await undo()
    assert.equal(await settle(allColors, before), before)
    assert.deepEqual(await settle(getGroups, LOW_FIVE_HIGH), LOW_FIVE_HIGH, 'the undo brings the old active profile back too')
    await redo()
    assert.equal(await settle(wrong, 0), 0)
    assert.deepEqual(await settle(getGroups, ODD_EVEN), ODD_EVEN, 'and the redo the new one')
  })

  it('no uncaught page errors', () => {
    assert.deepEqual(errors, [])
  })
})

describe('the switch on the button, injected after Start Puzzle (#1544)', { concurrency: false }, () => {
  let context, p
  before(async () => { ({ context, p } = await openSession(browser(), script, { saved: savedProfiles(PLANTED_PROFILES) })) })
  after(async () => { await context.close() })

  it('is on while coloring is on and off while it is off, with no state word beside the chips', async () => {
    const seen = [await switchOn(p, BUTTON)]
    await pressTo(p, 'Off')
    seen.push(await switchOn(p, BUTTON))
    await pressTo(p, 'On')
    seen.push(await switchOn(p, BUTTON))
    assert.deepEqual(seen, [SWITCH_ON, SWITCH_OFF, SWITCH_ON])
    assert.equal(await p.locator(`${BUTTON} [data-role="mode"]`).count(), 0)
    assert.equal(/\b(ON|OFF)\b/.test(await p.locator(BUTTON).textContent()), false)
  })
})

describe('the switch on the button at 1024x450 (#1544)', () => {
  for (const [page, also] of /** @type {[string, string[]][]} */ ([['the light page', []], ['Dark Page', [scriptSource('dark-page.user.js')]]])) {
    it(`on ${page}, sits at the top left, clear of the chips and the arrow box, on and off`, async () => {
      const { context, p } = await openSession(browser(), script, { saved: savedProfiles(PLANTED_PROFILES), also, contextOptions: { viewport: { width: 1024, height: 450 } } })
      try {
        for (const [label, want] of /** @type {[string, boolean[]][]} */ ([['Off', SWITCH_OFF], ['On', SWITCH_ON]])) {
          await modeTo(p, label)
          assert.deepEqual(await switchOn(p, BUTTON), want)
          // The chips themselves: Firefox measures their nested `svg` with what overflows it.
          await assertSwitchPlaced(p, BUTTON, ['svg[data-role="chips"] [data-role="chip"]', '[data-role="menu"]'])
        }
      } finally { await context.close() }
    })
  }
})

describe('the Off chips under Dark Page (#1744)', () => {
  it('have a dark fill and light gray digits, and take their groups\' colors again when on', async () => {
    const { context, p } = await openSession(browser(), script, { saved: savedProfiles(PLANTED_PROFILES), also: [scriptSource('dark-page.user.js')] })
    try {
      const off = { cells: [['rgb(42, 42, 42)', 'rgb(187, 187, 187)'], ['rgb(42, 42, 42)', 'rgb(187, 187, 187)']], outline: 'rgb(170, 170, 170)', outlineFill: 'none' }
      const color = await Promise.all(['1', '2'].map((key) => paletteColorOn(p, key)))
      const on = { cells: [[color[0], DEFAULT_FILL], [color[1], 'rgb(25, 86, 187)']], outline: 'rgb(0, 0, 0)', outlineFill: 'none' }
      await modeTo(p, 'Off')
      assert.deepEqual(await settle(() => chipLookOn(p), off), off)
      await modeTo(p, 'On')
      assert.deepEqual(await settle(() => chipLookOn(p), on), on)
    } finally { await context.close() }
  })
})

// The starting mode: with no mode saved, the mode word saved before the ticks, else on unless auto mode was saved off; the ticks saved
// while the script also colored digits read Cell and Both as on, Digit and Off as off (#1619). Digit colors saved off (the old Digit
// pulldown's None) changed a saved Digit to Off, which is off either way. Each old shape is saved over as on or off at load.
for (const [what, force, label, colored] of /** @type {[what: string, force: Record<string, unknown>, label: string, colored: number][]} */ ([
  ['nothing saved', {}, 'On', GIVEN_COUNT],
  ['auto mode saved off', { [AUTO_STORAGE_KEY]: false }, 'Off', 0],
  ['the mode word Cell saved', { [MODE_WORD_STORAGE_KEY]: 'cell' }, 'On', GIVEN_COUNT],
  ['the mode word Both saved', { [MODE_WORD_STORAGE_KEY]: 'both' }, 'On', GIVEN_COUNT],
  ['the mode word Digit saved', { [MODE_WORD_STORAGE_KEY]: 'digit' }, 'Off', 0],
  ['the mode word Digit saved with digit colors off', { [MODE_WORD_STORAGE_KEY]: 'digit', [PROFILES_STORAGE_KEY]: { ...PLANTED_PROFILES, useDigitColors: false } }, 'Off', 0],
  ...Object.entries(OLD_TICKS).map(([word, ticks]) => /** @type {[string, Record<string, unknown>, string, number]} */ ([`the ticks of ${word} saved`, { [MODE_STORAGE_KEY]: ticks }, word === 'Cell' || word === 'Both' ? 'On' : 'Off', word === 'Cell' || word === 'Both' ? GIVEN_COUNT : 0]))
])) {
  describe(`the starting mode with ${what}, injected after Start Puzzle`, { concurrency: false }, () => {
    let context, p, errors

    before(async () => {
      ({ context, p, errors } = await openSession(browser(), script, { saved: savedProfiles(PLANTED_PROFILES), force }))
    })
    after(async () => { await context.close() })

    it(`starts in ${label}`, async () => {
      assert.equal(await labelOn(p), label)
      assert.equal(await settle(() => givensColoredOn(p), colored), colored)
      assert.deepEqual(await watch(() => givensColoredOn(p)), [colored])
      if (Object.keys(force).length) assert.deepEqual(await savedModeOn(p), SAVED_MODE[label], 'the old mode is saved over as on or off')
    })

    it('no uncaught page errors', () => {
      assert.deepEqual(errors, [])
    })
  })
}

// These two depend on the injection time: at document-idle the script waits for SudokuPad's progress to load before it colors the grid.
for (const mode of MODES) {
  describe(`auto mode saved on and no mode saved, injected ${mode}`, { concurrency: false }, () => {
    let context, p, errors

    before(async () => {
      ({ context, p, errors } = await openSession(browser(), script, { saved: savedProfiles(PLANTED_PROFILES), force: { [AUTO_STORAGE_KEY]: true }, mode }))
    })
    after(async () => { await context.close() })

    it('starts on, and the givens are colored at puzzle start, with no press', async () => {
      assert.equal(await labelOn(p), 'On')
      assert.equal(await settle(() => givensColoredOn(p), GIVEN_COUNT), GIVEN_COUNT)
    })

    it('no uncaught page errors', () => {
      assert.deepEqual(errors, [])
    })
  })

  describe(`auto mode saved on and no mode saved, with saved progress, injected ${mode}`, { concurrency: false }, () => {
    let context, p, errors

    before(async () => {
      ({ context, p, errors } = await openSession(browser(), script, { saved: { ...savedProfiles(PLANTED_PROFILES), [AUTO_STORAGE_KEY]: false }, mode }))
      await selectCell(p, 0, 2)
      await p.keyboard.press('4')
      // SudokuPad saves progress a moment after a change.
      await p.waitForFunction(() => Object.keys(window.localStorage).some((k) => /progress/i.test(k)), null, { timeout: SETTLE_MS })
      // The first load saved the ticks; without them, the reload reads auto mode again.
      await p.evaluate(([key, ticks]) => { Framework.setData(key, true); Framework.removeData(ticks) }, [AUTO_KEY, MODE_KEY])
      await reloadSession(p, script, mode)
    })
    after(async () => { await context.close() })

    it('the saved digit is back and colored with the givens, since loading progress resets the board', async () => {
      assert.equal(await p.evaluate(() => String(Framework.app.grid.getCell(0, 2).value)), '4')
      assert.equal(await settle(() => givensColoredOn(p), GIVEN_COUNT), GIVEN_COUNT)
      assert.deepEqual(await settle(() => p.evaluate(() => [...Framework.app.grid.getCell(0, 2).colours]), ['2']), ['2'])
    })

    it('no uncaught page errors', () => {
      assert.deepEqual(errors, [])
    })
  })
}

describe('a fresh install\'s mode, saved by the button and left alone by a paste, survives a reload (#1465)', { concurrency: false }, () => {
  const ways = {
    'the button': (p, word) => pressTo(p, word),
    'Paste settings': async (p, word) => {
      try {
        await openEditorOn(p)
        const other = SAVED_MODE[word === 'On' ? 'Off' : 'On']
        assert.equal(await paste(p, JSON.stringify({ [MODE_KEY]: other })), NOTHING_TO_PASTE)
        await closeDialogWith(p, 'Cancel', EDITOR)
      } finally {
        await closeLeftoverDialog(p)
      }
    },
    // Text copied before #1619, with the ticks of Both or Digit, is a mode too.
    'Paste settings of old ticks': async (p, word) => {
      try {
        await openEditorOn(p)
        assert.equal(await paste(p, JSON.stringify({ [MODE_KEY]: OLD_TICKS[word === 'On' ? 'Digit' : 'Both'] })), NOTHING_TO_PASTE)
        await closeDialogWith(p, 'Save', EDITOR)
      } finally {
        await closeLeftoverDialog(p)
      }
    }
  }
  // Each run goes from `start`, saved by a press, to `word` by `way`; a paste of the other mode changes nothing.
  const runs = [
    ['the button', 'Off', 'On'], ['the button', 'On', 'Off'],
    // A fresh install has no mode saved, and a paste saves none.
    ['Paste settings', 'Off', 'Off', null], ['Paste settings', 'On', 'On'],
    ['Paste settings of old ticks', 'Off', 'Off', null], ['Paste settings of old ticks', 'On', 'On']
  ]

  for (const [way, start, word, saved = SAVED_MODE[word]] of runs) {
    it(`${way}: from ${start} to ${JSON.stringify(saved)}`, async () => {
      const { context, p, errors } = await openSession(browser(), script, { saved: {}, contextOptions: { permissions: ['clipboard-read', 'clipboard-write'] } })
      try {
        assert.equal(await labelOn(p), 'Off', 'a fresh install starts off')
        if (start === 'On') await pressTo(p, 'On')
        await ways[way](p, word)
        assert.deepEqual(await settle(() => savedModeOn(p), saved), saved)
        await reloadSession(p, script)
        assert.equal(await settle(() => labelOn(p), word), word)
        assert.deepEqual(await savedModeOn(p), saved)
        if (saved?.on) assert.equal(await settle(() => givensColoredOn(p), GIVEN_COUNT), GIVEN_COUNT)
        else assert.deepEqual(await watch(() => coloredCountOn(p)), [0])
        assert.deepEqual(errors, [])
      } finally { await context.close() }
    })
  }

  it('a profile pick with no mode saved leaves the install off after a reload', async () => {
    const { context, p, errors } = await openSession(browser(), script, { saved: {} })
    try {
      await openMenuOn(p)
      await p.locator(`${MENU} [data-act=pick]`).filter({ hasText: 'Odd/Even' }).click()
      assert.deepEqual(await settle(() => savedModeOn(p), SAVED_MODE.Off), SAVED_MODE.Off)
      await reloadSession(p, script)
      assert.equal(await labelOn(p), 'Off')
      assert.deepEqual(await watch(() => coloredCountOn(p)), [0])
      assert.deepEqual(errors, [])
    } finally { await context.close() }
  })
})

describe('the mode on a touch screen, injected after Start Puzzle', { concurrency: false }, () => {
  let context, p, errors

  before(async () => {
    ({ context, p, errors } = await openSession(browser(), script, { contextOptions: { hasTouch: true } }))
  })
  after(async () => { await context.close() })

  it('a tap on the button turns coloring on and colors the givens, and a second tap turns it off and takes them off', async () => {
    const { x, y } = await buttonPoint(p)
    const tap = () => p.touchscreen.tap(x, y)
    await tap()
    assert.equal(await settle(() => labelOn(p), 'On'), 'On')
    assert.equal(await settle(() => givensColoredOn(p), GIVEN_COUNT), GIVEN_COUNT)
    await tap()
    assert.equal(await settle(() => labelOn(p), 'Off'), 'Off')
    assert.equal(await settle(() => coloredCountOn(p), 0), 0)
  })

  it('no uncaught page errors', () => {
    assert.deepEqual(errors, [])
  })
})
