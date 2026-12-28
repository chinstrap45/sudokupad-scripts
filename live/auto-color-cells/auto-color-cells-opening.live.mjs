/* global Framework, Replay */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { coloredCountOn, GIVEN_COUNT, givensColoredOn, labelOn, MODE_STORAGE_KEY, openSession, reloadSession, SAVED_MODE, savedProfiles, PLANTED_PROFILES, r1c3DigitOn } from './auto-color-cells-fixtures.mjs'
import { settle } from '../settle.mjs'
import { boardState, colorCell, enter, redoAll, selectCell, undoAll, undoDepth } from '../board.mjs'
import { flushSave } from '../all-scripts.mjs'
import { loadInPlace } from '../puzzles.mjs'
import { scriptSource, useBrowser } from '../session.mjs'
import { PUZZLE_URL } from '../page.mjs'

const script = scriptSource('auto-color-cells.user.js')
const browser = useBrowser()

const SAVED_ON = { ...savedProfiles(PLANTED_PROFILES), [MODE_STORAGE_KEY]: SAVED_MODE.On }
const AT_IDLE = { saved: SAVED_ON, mode: 'document-idle' }

const typeDigit = (p, digit) => enter(p, 0, 2, digit)
const savedProgress = (p) => p.evaluate(() => Object.keys(window.localStorage).filter((key) => key.startsWith('progress_')).length)
const undo = (p) => p.click('#control-undo')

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

  it('has the player\'s own moves alone to undo: the givens stay colored and the button On when they are all undone', () => withPage({ saved: SAVED_ON }, async (p) => {
    await typeDigit(p, '4')
    await undoAll(p)
    assert.equal(await r1c3DigitOn(p), null)
    assert.equal(await givensColoredOn(p), GIVEN_COUNT)
    assert.equal(await labelOn(p), 'On')
    await redoAll(p)
    assert.equal(await r1c3DigitOn(p), '4')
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

  it('has nothing to undo after a Restart with Keep Time', () => withPage({ saved: SAVED_ON }, async (p) => {
    await p.click('#control-restart')
    await p.locator('.dialog button').filter({ hasText: /Keep Time/ }).first().click()
    assert.equal(await settle(() => p.evaluate(() => Framework.app.puzzle.replayStack.some((entry) => entry.startsWith('wt'))), true), true)
    assert.equal(await settle(() => givensColoredOn(p), GIVEN_COUNT), GIVEN_COUNT)
    assert.equal(await undoDepth(p), 0)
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

  it('is colored again as a replay plays its digits', () => withPage({ saved: SAVED_ON }, async (p) => {
    await typeDigit(p, '4')
    await p.evaluate(() => Framework.app.puzzle.replayPlay(Replay.decode(Framework.app.getReplay()), { speed: -1 }))
    assert.equal(await settle(() => r1c3DigitOn(p), '4'), '4')
    assert.equal(await settle(() => coloredCountOn(p), GIVEN_COUNT + 1), GIVEN_COUNT + 1)
  }))

  it('is colored when another puzzle loads in the tab, with nothing to undo in that one', () => withPage({ saved: SAVED_ON }, async (p) => {
    await loadInPlace(p, 'opening-second', { source: PUZZLE_URL.replace(/^https?:\/\/[^/]+\//, '') })
    assert.equal(await settle(() => givensColoredOn(p), GIVEN_COUNT), GIVEN_COUNT)
    assert.equal(await undoDepth(p), 0)
  }))
})

describe('A puzzle played with coloring off, resumed with coloring on', { concurrency: false }, () => {
  it('is colored, with no step added to undo', async () => {
    const { context, p } = await openSession(browser(), script)
    try {
      await typeDigit(p, '4')
      const depth = await undoDepth(p)
      await flushSave(p)
      await p.evaluate(([key, value]) => window.localStorage.setItem(key, value), [MODE_STORAGE_KEY, JSON.stringify(SAVED_MODE.On)])
      await reloadSession(p, script)
      assert.equal(await settle(() => coloredCountOn(p), GIVEN_COUNT + 1), GIVEN_COUNT + 1)
      assert.equal(await undoDepth(p), depth)
    } finally {
      await context.close()
    }
  })
})
