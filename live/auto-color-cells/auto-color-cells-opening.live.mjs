import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { EDITOR, GIVEN_COUNT, givensColoredOn, labelOn, MENU, MODE_STORAGE_KEY, openEditorOn, openMenuOn, tools, openSession, pressTo, reloadSession, SAVED_MODE, savedProfiles, PLANTED_PROFILES, r1c3DigitOn, savedModeOn } from './auto-color-cells-fixtures.mjs'
import { settle } from '../settle.mjs'
import { boardState, colorCell, enter, redoAll, selectCell, undoAll, undoDepth } from '../board.mjs'
import { flushSave } from '../all-scripts.mjs'
import { closeDialogWith } from '../settings.mjs'
import { loadInPlace } from '../puzzles.mjs'
import { reloadWith, scriptSource, useBrowser } from '../session.mjs'
import { PUZZLE_URL } from '../page.mjs'

const script = scriptSource('auto-color-cells.user.js')
const browser = useBrowser()

const SAVED_ON = { ...savedProfiles(PLANTED_PROFILES), [MODE_STORAGE_KEY]: SAVED_MODE.On }
const AT_IDLE = { saved: SAVED_ON, mode: 'document-idle' }

const typeDigit = (p, digit) => enter(p, 0, 2, digit)
const savedProgress = (p) => p.evaluate(() => Object.keys(window.localStorage).filter((key) => key.startsWith('progress_')).length)
const undo = (p) => p.click('#control-undo')
const redo = (p) => p.click('#control-redo')

async function openingButtonOn (p) {
  await p.evaluate(() => Framework.saveSettings())
  await p.reload({ waitUntil: 'load' })
  const button = p.locator('.dialog button', { hasText: /Puzzle/ })
  await button.waitFor({ state: 'visible' })
  const text = (await button.textContent()).trim()
  await button.click()
  return text
}

async function withPage (options, run) {
  const { context, p } = await openSession(browser(), script, options)
  try {
    assert.equal(await settle(() => givensColoredOn(p), options.colored ?? GIVEN_COUNT), options.colored ?? GIVEN_COUNT)
    await run(p)
  } finally {
    await context.close()
  }
}

describe('An unplayed puzzle opened with coloring on', { concurrency: false }, () => {
  it('is colored, has nothing to undo, saves no progress and opens with Start Puzzle again', () => withPage(AT_IDLE, async (p) => {
    assert.equal(await undoDepth(p), 0)
    await flushSave(p)
    assert.equal(await savedProgress(p), 0)
    assert.match(await openingButtonOn(p), /^Start Puzzle/)
    assert.equal(await settle(() => givensColoredOn(p), GIVEN_COUNT), GIVEN_COUNT)
    assert.equal(await undoDepth(p), 0)
  }))

  // As after a reload: the opening coloring is the step under the first move (Chris, 2026-12-24, #2031).
  it('takes the givens\' colors off and reads Off when the Undos go back past the first digit, and Redo puts it all back', () => withPage({ saved: SAVED_ON }, async (p) => {
    await typeDigit(p, '4')
    await undo(p)
    assert.equal(await settle(() => r1c3DigitOn(p), null), null)
    assert.equal(await givensColoredOn(p), GIVEN_COUNT)
    assert.equal(await labelOn(p), 'On')
    await undo(p)
    assert.equal(await settle(() => givensColoredOn(p), 0), 0)
    assert.equal(await settle(() => labelOn(p), 'Off'), 'Off')
    assert.equal(await undoDepth(p), 0)
    await redo(p)
    assert.equal(await settle(() => givensColoredOn(p), GIVEN_COUNT), GIVEN_COUNT)
    assert.equal(await settle(() => labelOn(p), 'On'), 'On')
    await redo(p)
    assert.equal(await settle(() => r1c3DigitOn(p), '4'), '4')
  }))

  // No saved profile has the colors the Redo brings back, so the board alone cannot tell the button.
  it('reads On again when a Redo brings the colors back after a Save cleared the profile\'s groups', () => withPage({ saved: SAVED_ON }, async (p) => {
    await typeDigit(p, '4')
    await undo(p)
    await undo(p)
    assert.equal(await settle(() => labelOn(p), 'Off'), 'Off')
    await openEditorOn(p)
    await p.click(`${EDITOR} button[data-act=clear]`)
    await closeDialogWith(p, 'Save', EDITOR)
    await redo(p)
    assert.equal(await settle(() => givensColoredOn(p), GIVEN_COUNT), GIVEN_COUNT)
    assert.equal(await settle(() => labelOn(p), 'On'), 'On')
  }))

  // Undo and Redo of this kind move the button on this page only: the player never turned coloring off (#2128).
  it('Undo, Undo, Redo, Undo leaves the saved setting On', () => withPage({ saved: SAVED_ON }, async (p) => {
    await typeDigit(p, '4')
    await undo(p)
    await undo(p)
    assert.equal(await settle(() => labelOn(p), 'Off'), 'Off')
    await redo(p)
    assert.equal(await settle(() => labelOn(p), 'On'), 'On')
    await undo(p)
    assert.equal(await settle(() => labelOn(p), 'Off'), 'Off')
    assert.deepEqual(await savedModeOn(p), SAVED_MODE.On)
  }))

  it('a profile picked while the button reads Off stays picked after a Redo', () => withPage({ saved: SAVED_ON }, async (p) => {
    await typeDigit(p, '4')
    await undo(p)
    await undo(p)
    assert.equal(await settle(() => labelOn(p), 'Off'), 'Off')
    await openMenuOn(p)
    await p.locator(`${MENU} [data-act=pick][aria-checked=false]`).first().click()
    const picked = (await tools(p).getState()).active
    assert.notEqual(picked, 0)
    await redo(p)
    assert.equal((await tools(p).getState()).active, picked)
  }))

  // The saved game replays the player's Undos and Redos, so it must find the steps they were pressed on (#2031).
  /** @type {[number, number][]} */
  const EMPTY = [[0, 2], [0, 3], [0, 5]]
  const entriesOn = (p) => p.evaluate((cells) => cells.map(([row, col]) => { const cell = Framework.app.puzzle.cells.find((c) => c.row === row && c.col === col); return String(cell.value || [...cell.colours][0] || '') }), EMPTY)
  const boardOn = async (p) => ({ board: await boardState(p), undo: await undoDepth(p), redo: await p.evaluate(() => Framework.app.puzzle.redoStack.length) })
  const type = (digits) => async (p) => { for (const [i, digit] of digits) await enter(p, ...EMPTY[i], digit) }
  /** @type {[string, (p: import('playwright').Page) => Promise<void>, (p: import('playwright').Page) => Promise<void>, string[]][]} */
  const RELOADS = [
    ['two digits', type([[0, '4'], [1, '6']]), async () => {}, ['4', '6', '']],
    ['two digits and a third after the redo', type([[0, '4'], [1, '6']]), type([[2, '8']]), ['4', '6', '8']],
    ['two cells colored by hand and a third after the redo', async (p) => { await colorCell(p, EMPTY[0], 3); await colorCell(p, EMPTY[1], 3) }, (p) => colorCell(p, EMPTY[2], 3), ['3', '3', '3']]
  ]
  for (const [name, first, later, entries] of RELOADS) {
    it(`shows the same board after a reload when everything was undone and redone: ${name}`, () => withPage({ saved: SAVED_ON }, async (p) => {
      await first(p)
      await undoAll(p)
      await redoAll(p)
      await later(p)
      const live = await boardOn(p)
      assert.deepEqual(await entriesOn(p), entries)
      await flushSave(p)
      await reloadSession(p, script)
      assert.deepEqual(await settle(() => boardOn(p), live), live)
    }))
  }

  it('keeps the board through a reload when a selection was undone before the first move', () => withPage({ saved: SAVED_ON }, async (p) => {
    await selectCell(p, 0, 3)
    await undo(p)
    assert.equal(await givensColoredOn(p), GIVEN_COUNT, 'an Undo of a selection leaves the coloring')
    assert.equal(await labelOn(p), 'On')
    await typeDigit(p, '4')
    const live = await boardOn(p)
    await flushSave(p)
    await reloadSession(p, script)
    assert.deepEqual(await settle(() => boardOn(p), live), live)
  }))

  // SudokuPad keeps a selection and its Undo in the saved progress, so the puzzle comes back with a replay but no move (#2031).
  it('still has nothing to undo after a selection, its Undo and a reload', () => withPage({ saved: SAVED_ON }, async (p) => {
    await selectCell(p, 0, 3)
    await undo(p)
    await flushSave(p)
    await reloadSession(p, script)
    assert.equal(await settle(() => givensColoredOn(p), GIVEN_COUNT), GIVEN_COUNT)
    assert.equal(await undoDepth(p), 0)
  }))

  it('keeps the time before the first move through a reload when the selection made in it was undone', () => withPage({ saved: SAVED_ON }, async (p) => {
    const minutes = () => p.evaluate(() => Math.floor(Framework.app.puzzle.replayStack.reduce((sum, entry) => sum + Number(entry.split('/')[1]), 0) / 60000 * Framework.app.puzzle.constructor.logTimeResolutionMs))
    await p.evaluate(() => { Framework.app.puzzle.lastActTime -= 5 * 60000 })
    await selectCell(p, 0, 3)
    await undo(p)
    await pressTo(p, 'Off')
    assert.equal(await minutes(), 5)
    await flushSave(p)
    await reloadSession(p, script)
    assert.equal(await settle(async () => /^0?5:/.test(await p.locator('.timer').innerText()), true), true, `the timer reads ${await p.locator('.timer').innerText()}`)
  }))

  it('has nothing to undo after a Restart with Keep Time', () => withPage({ saved: SAVED_ON }, async (p) => {
    await p.click('#control-restart')
    await p.locator('.dialog button').filter({ hasText: /Keep Time/ }).first().click()
    assert.equal(await settle(() => p.evaluate(() => Framework.app.puzzle.replayStack.some((entry) => entry.startsWith('wt'))), true), true)
    assert.equal(await settle(() => givensColoredOn(p), GIVEN_COUNT), GIVEN_COUNT)
    assert.equal(await undoDepth(p), 0)
  }))

  // The default profile: its opening coloring is a longer step than Off's, so a count that leaves it out is a whole step wrong.
  it('stays off, with no given colored, at each Undo after a digit, Off and a Restart', () => withPage({ saved: { [MODE_STORAGE_KEY]: SAVED_MODE.On } }, async (p) => {
    await typeDigit(p, '4')
    await pressTo(p, 'Off')
    await flushSave(p)
    await p.evaluate(() => Framework.app.restartPuzzle())
    for (let press = 1; press <= 3; press++) {
      await undo(p)
      if (press === 1) assert.equal(await settle(() => p.evaluate(() => Framework.app.preRestartSavedProgress === undefined && Framework.app.puzzle.undoStack.length > 0), true), true, 'the board from before the Restart is back')
      assert.deepEqual([await labelOn(p), await givensColoredOn(p)], ['Off', 0], `Undo ${press}`)
    }
    assert.equal(await r1c3DigitOn(p), null, 'the last Undo took the digit')
  }))

  it('keeps a press that turns coloring on as an undo step, and one that turns it off as none', () => withPage({ saved: SAVED_ON }, async (p) => {
    await pressTo(p, 'Off')
    assert.equal(await settle(() => givensColoredOn(p), 0), 0)
    assert.equal(await undoDepth(p), 0)
    await pressTo(p, 'On')
    assert.equal(await settle(() => givensColoredOn(p), GIVEN_COUNT), GIVEN_COUNT)
    await undo(p)
    assert.equal(await settle(() => givensColoredOn(p), 0), 0)
    assert.equal(await settle(() => labelOn(p), 'Off'), 'Off')
    await redo(p)
    assert.equal(await settle(() => givensColoredOn(p), GIVEN_COUNT), GIVEN_COUNT)
    assert.equal(await settle(() => labelOn(p), 'On'), 'On')
  }))

  // SudokuPad's first Undo after a Restart loads the board from before it, the Restart's clears at its end, and the second takes those back.
  it('gets a digit back by Undo after a Restart, and still takes it back after that', () => withPage({ saved: SAVED_ON }, async (p) => {
    await typeDigit(p, '4')
    await flushSave(p)
    await p.evaluate(() => Framework.app.restartPuzzle())
    assert.equal(await settle(() => r1c3DigitOn(p), null), null)
    await undo(p)
    assert.equal(await settle(() => p.evaluate(() => Framework.app.preRestartSavedProgress === undefined && Framework.app.puzzle.undoStack.length > 0), true), true)
    await undo(p)
    assert.equal(await settle(() => r1c3DigitOn(p), '4'), '4')
    assert.equal(await givensColoredOn(p), GIVEN_COUNT)
    await undo(p)
    assert.equal(await settle(() => r1c3DigitOn(p), null), null)
    assert.equal(await labelOn(p), 'On')
    assert.equal(await givensColoredOn(p), GIVEN_COUNT)
  }))

  it('is cleared, coloring and all, before a replay plays', () => withPage({ saved: SAVED_ON }, async (p) => {
    await p.evaluate(() => Framework.app.puzzle.replayPlay({ actions: [] }, { speed: -1 }))
    assert.equal(await givensColoredOn(p), 0)
  }))

  it('leaves its coloring behind when another puzzle loads in the tab: that one\'s first move goes on its own coloring alone', () => withPage({ saved: SAVED_ON }, async (p) => {
    await loadInPlace(p, 'opening-second', { source: PUZZLE_URL.replace(/^https?:\/\/[^/]+\//, '') })
    assert.equal(await settle(() => givensColoredOn(p), GIVEN_COUNT), GIVEN_COUNT)
    await typeDigit(p, '4')
    await undo(p)
    await undo(p)
    assert.equal(await settle(() => givensColoredOn(p), 0), 0)
    assert.equal(await undoDepth(p), 0)
  }))
})

describe('A played puzzle, resumed with coloring on', { concurrency: false }, () => {
  let context, p
  before(async () => {
    ({ context, p } = await openSession(browser(), script, { saved: SAVED_ON }))
    assert.equal(await settle(() => givensColoredOn(p), GIVEN_COUNT), GIVEN_COUNT)
    await typeDigit(p, '4')
    await flushSave(p)
  })
  after(async () => { await context.close() })

  it('saves the opening coloring with the first move, so a reload without the script shows it', async () => {
    await reloadWith(p, [])
    assert.equal(await settle(() => r1c3DigitOn(p), '4'), '4')
    assert.equal(await settle(() => givensColoredOn(p), GIVEN_COUNT), GIVEN_COUNT)
  })

  it('never reads On over bare givens: the Undo that takes their colors turns coloring off, and Redo puts both back', async () => {
    await reloadSession(p, script)
    assert.equal(await settle(() => givensColoredOn(p), GIVEN_COUNT), GIVEN_COUNT)
    await undo(p)
    assert.equal(await settle(() => r1c3DigitOn(p), null), null)
    assert.equal(await labelOn(p), 'On')
    await undo(p)
    assert.equal(await settle(() => givensColoredOn(p), 0), 0)
    assert.equal(await settle(() => labelOn(p), 'Off'), 'Off')
    assert.deepEqual(await savedModeOn(p), SAVED_MODE.On, 'the next puzzle still opens with coloring on')
    await redo(p)
    assert.equal(await settle(() => givensColoredOn(p), GIVEN_COUNT), GIVEN_COUNT)
    assert.equal(await settle(() => labelOn(p), 'On'), 'On')
    await redo(p)
    assert.equal(await settle(() => r1c3DigitOn(p), '4'), '4')
  })
})

describe('A puzzle played with coloring off, resumed with coloring on', { concurrency: false }, () => {
  it('reads Off after the Undo that takes back the load coloring, and keeps On saved for the next puzzle', async () => {
    const { context, p } = await openSession(browser(), script)
    try {
      await typeDigit(p, '4')
      await flushSave(p)
      await p.evaluate(([key, value]) => window.localStorage.setItem(key, value), [MODE_STORAGE_KEY, JSON.stringify(SAVED_MODE.On)])
      await reloadSession(p, script)
      assert.equal(await settle(async () => (await givensColoredOn(p)) > 0, true), true)
      await undo(p)
      assert.equal(await settle(() => givensColoredOn(p), 0), 0)
      assert.equal(await settle(() => labelOn(p), 'Off'), 'Off')
      assert.deepEqual(await savedModeOn(p), SAVED_MODE.On)
      assert.equal(await r1c3DigitOn(p), '4')
    } finally {
      await context.close()
    }
  })
})
