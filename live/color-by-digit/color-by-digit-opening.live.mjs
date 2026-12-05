// Coloring a newly opened puzzle is not one of the player's moves (#1496).

import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { GIVEN_COUNT, givensColoredOn, labelOn, MODE_STORAGE_KEY, openSession, pressTo, reloadSession, SAVED_MODE, savedProfiles, PLANTED_PROFILES, r1c3DigitOn, savedModeOn } from './color-by-digit-fixtures.mjs'
import { settle } from '../settle.mjs'
import { enter, undoDepth } from '../board.mjs'
import { flushSave } from '../all-scripts.mjs'
import { loadInPlace } from '../puzzles.mjs'
import { reloadWith, scriptSource, useBrowser } from '../session.mjs'
import { PUZZLE_URL } from '../page.mjs'

const script = scriptSource('color-by-digit.user.js')
const browser = useBrowser()

const CELL_ON = { ...savedProfiles(PLANTED_PROFILES), [MODE_STORAGE_KEY]: SAVED_MODE.Cell }
const AT_IDLE = { saved: CELL_ON, mode: 'document-idle' }

const typeDigit = (p, digit) => enter(p, 0, 2, digit)
const savedProgress = (p) => p.evaluate(() => Object.keys(window.localStorage).filter((key) => key.startsWith('progress_')).length)
const undo = (p) => p.click('#control-undo')
const redo = (p) => p.click('#control-redo')

// The label of the opening dialog's button on a reload, read before it is pressed; the script is already registered at document-idle.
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

describe('An unplayed puzzle opened with Cell on', { concurrency: false }, () => {
  it('is colored, has nothing to undo, saves no progress and opens with Start Puzzle again', () => withPage(AT_IDLE, async (p) => {
    assert.equal(await undoDepth(p), 0)
    await flushSave(p)
    assert.equal(await savedProgress(p), 0)
    assert.match(await openingButtonOn(p), /^Start Puzzle/)
    assert.equal(await settle(() => givensColoredOn(p), GIVEN_COUNT), GIVEN_COUNT)
    assert.equal(await undoDepth(p), 0)
  }))

  it('keeps the givens colored when the Undos go back past the first digit, and no digit is lost', () => withPage({ saved: CELL_ON }, async (p) => {
    await typeDigit(p, '4')
    await undo(p)
    assert.equal(await settle(() => r1c3DigitOn(p), null), null)
    await undo(p)
    assert.equal(await givensColoredOn(p), GIVEN_COUNT)
    assert.equal(await labelOn(p), 'Cell')
    assert.equal(await undoDepth(p), 0)
    await redo(p)
    assert.equal(await settle(() => r1c3DigitOn(p), '4'), '4')
    assert.equal(await givensColoredOn(p), GIVEN_COUNT)
  }))

  it('keeps a press as an undo step', () => withPage({ saved: CELL_ON }, async (p) => {
    await pressTo(p, 'Off')
    assert.equal(await settle(() => givensColoredOn(p), 0), 0)
    await undo(p)
    assert.equal(await settle(() => givensColoredOn(p), GIVEN_COUNT), GIVEN_COUNT)
    assert.equal(await labelOn(p), 'Cell')
    await redo(p)
    assert.equal(await settle(() => givensColoredOn(p), 0), 0)
    assert.equal(await labelOn(p), 'Off')
  }))

  it('has nothing to undo after a Restart', () => withPage({ saved: CELL_ON }, async (p) => {
    await p.evaluate(() => Framework.app.restartPuzzle())
    assert.equal(await settle(() => givensColoredOn(p), GIVEN_COUNT), GIVEN_COUNT)
    assert.equal(await undoDepth(p), 0)
  }))

  // SudokuPad's first Undo after a Restart loads the board from before it, the Restart's clears at its end, and the second takes those back.
  it('gets a digit back by Undo after a Restart, and still takes it back after that', () => withPage({ saved: CELL_ON }, async (p) => {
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
    assert.equal(await labelOn(p), 'Cell')
    assert.equal(await givensColoredOn(p), GIVEN_COUNT)
  }))

  it('is cleared, coloring and all, before a replay plays', () => withPage({ saved: CELL_ON }, async (p) => {
    await p.evaluate(() => Framework.app.puzzle.replayPlay({ actions: [] }, { speed: -1 }))
    assert.equal(await givensColoredOn(p), 0)
  }))

  it('leaves its base board behind when another puzzle loads in the tab', () => withPage({ saved: CELL_ON }, async (p) => {
    await loadInPlace(p, 'opening-second', { source: PUZZLE_URL.replace(/^https?:\/\/[^/]+\//, '') })
    assert.equal(await p.evaluate(() => Framework.app.puzzle.stateStack.length), 0)
  }))
})

describe('A played puzzle, resumed with Cell on', { concurrency: false }, () => {
  let context, p
  before(async () => {
    ({ context, p } = await openSession(browser(), script, { saved: CELL_ON }))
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

  it('never reads Cell over bare givens: the Undo that takes their colors turns coloring off, and Redo puts both back', async () => {
    await reloadSession(p, script)
    assert.equal(await settle(() => givensColoredOn(p), GIVEN_COUNT), GIVEN_COUNT)
    await undo(p)
    assert.equal(await settle(() => r1c3DigitOn(p), null), null)
    assert.equal(await labelOn(p), 'Cell')
    await undo(p)
    assert.equal(await settle(() => givensColoredOn(p), 0), 0)
    assert.equal(await settle(() => labelOn(p), 'Off'), 'Off')
    assert.deepEqual(await savedModeOn(p), SAVED_MODE.Cell, 'the next puzzle still opens with Cell on')
    await redo(p)
    assert.equal(await settle(() => givensColoredOn(p), GIVEN_COUNT), GIVEN_COUNT)
    assert.equal(await settle(() => labelOn(p), 'Cell'), 'Cell')
    await redo(p)
    assert.equal(await settle(() => r1c3DigitOn(p), '4'), '4')
  })
})

for (const [on, then] of [['Cell', 'Off'], ['Both', 'Digit']]) {
  describe(`A puzzle played with coloring off, resumed with ${on} on`, { concurrency: false }, () => {
    it(`reads ${then} after the Undo that takes back the load coloring, and keeps ${on} saved for the next puzzle`, async () => {
      const { context, p } = await openSession(browser(), script)
      try {
        await typeDigit(p, '4')
        await flushSave(p)
        await p.evaluate(([key, value]) => window.localStorage.setItem(key, value), [MODE_STORAGE_KEY, JSON.stringify(SAVED_MODE[on])])
        await reloadSession(p, script)
        assert.equal(await settle(async () => (await givensColoredOn(p)) > 0, true), true)
        await undo(p)
        assert.equal(await settle(() => givensColoredOn(p), 0), 0)
        assert.equal(await settle(() => labelOn(p), then), then)
        assert.deepEqual(await savedModeOn(p), SAVED_MODE[on])
        assert.equal(await r1c3DigitOn(p), '4')
      } finally {
        await context.close()
      }
    })
  })
}
