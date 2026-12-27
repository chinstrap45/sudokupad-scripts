/* global Framework */
import { afterEach, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { coloredCountOn, GIVEN_COUNT, givensColoredOn, labelOn, MODE_STORAGE_KEY, openSession, PLANTED_PROFILES, pressTo, SAVED_MODE, savedModeOn, savedProfiles } from './auto-color-cells-fixtures.mjs'
import { flushSave } from '../all-scripts.mjs'
import { enter, redoAll, redoDepth, undoAll, undoDepth } from '../board.mjs'
import { saveSettings } from '../page.mjs'
import { answerTagManager, CLASSIC_GIVENS, CLASSIC_SOLUTION } from '../puzzles.mjs'
import { closeList, followPackLink, listDrawn, packLinkFor, pickFromList, puzzleOpened, routePack } from '../puzzle-pack.mjs'
import { scriptSource, useBrowser } from '../session.mjs'
import { settle } from '../settle.mjs'

// A pack's puzzles are loaded in the same page (#2225).
const script = scriptSource('auto-color-cells.user.js')
const browser = useBrowser()
const SAVED_ON = { ...savedProfiles(PLANTED_PROFILES), [MODE_STORAGE_KEY]: SAVED_MODE.On }

/** @typedef {import('playwright').Page} Page */

// Another 20 digits of the same made-up solution, so the two boards differ in every count.
const SECOND_GIVENS = [...CLASSIC_SOLUTION].flatMap((digit, i) => i % 4 === 1 ? [[Math.floor(i / 9), i % 9, Number(digit)]] : [])
const PUZZLES = [{ id: 'live-pack-one', givens: CLASSIC_GIVENS, metadata: { title: 'Pack one' } }, { id: 'live-pack-two', givens: SECOND_GIVENS, metadata: { title: 'Pack two' } }]
const IDS = PUZZLES.map(({ id }) => id)
const COLORED = [GIVEN_COUNT, SECOND_GIVENS.length]
// Empty in both puzzles.
/** @type {[number, number]} */
const CELL = [0, 2]

const digitOn = (/** @type {Page} */ p) => p.evaluate(([row, col]) => String(Framework.app.grid.getCell(row, col).value ?? ''), CELL)
const assertColored = async (/** @type {Page} */ p, /** @type {number} */ index, entered = 0) => {
  assert.equal(await settle(() => givensColoredOn(p), COLORED[index]), COLORED[index])
  assert.equal(await coloredCountOn(p), COLORED[index] + entered)
  assert.equal(await labelOn(p), 'On')
}

async function openPack (/** @type {Page} */ p) {
  await answerTagManager(p)
  const link = await packLinkFor(p, PUZZLES)
  await routePack(p, link)
  await saveSettings(p)
  await p.goto(link, { waitUntil: 'load' })
  await listDrawn(p, IDS[0])
}
const pickSecond = (/** @type {Page} */ p) => pickFromList(p, 1, IDS[1])
const linkToSecond = (/** @type {Page} */ p) => followPackLink(p, 1, IDS[1])
// The browser's Back and Forward.
const goTo = async (/** @type {Page} */ p, /** @type {number} */ index) => {
  await (index === 0 ? p.goBack() : p.goForward())
  await puzzleOpened(p, IDS[index])
}

describe('a puzzle pack with coloring on', { concurrency: false }, () => {
  /** @type {Awaited<ReturnType<typeof openSession>>} */
  let session
  beforeEach(async () => {
    session = await openSession(browser(), script, { saved: SAVED_ON, mode: 'document-idle' })
    await openPack(session.p)
  })
  afterEach(async () => {
    const { errors, context } = session
    await context.close()
    assert.deepEqual(errors, [])
  })

  it('opens every puzzle colored with nothing to undo, the first one again after the list\'s pictures', async () => {
    const { p } = session
    await assertColored(p, 0)
    assert.equal(await undoDepth(p), 0)
    await pickSecond(p)
    await assertColored(p, 1)
    assert.equal(await undoDepth(p), 0)
    await goTo(p, 0)
    await assertColored(p, 0)
  })

  it('keeps the digits saved in each puzzle, through the other puzzle and through the list\'s pictures', async () => {
    const { p } = session
    await closeList(p)
    await enter(p, ...CELL, '4')
    await flushSave(p)
    await linkToSecond(p)
    await assertColored(p, 1)
    await enter(p, ...CELL, '8')
    await flushSave(p)
    await goTo(p, 0)
    await assertColored(p, 0, 1)
    assert.equal(await digitOn(p), '4')
    await p.reload({ waitUntil: 'load' })
    await listDrawn(p, IDS[0])
    await assertColored(p, 0, 1)
    assert.equal(await digitOn(p), '4')
    await pickSecond(p)
    await assertColored(p, 1, 1)
    assert.equal(await digitOn(p), '8')
  })

  it('keeps every move for Redo in a puzzle left with all of them undone, and the button reads Off over its bare givens', async () => {
    const { p } = session
    await closeList(p)
    await enter(p, ...CELL, '4')
    await undoAll(p)
    const moves = await redoDepth(p)
    assert.notEqual(moves, 0)
    await flushSave(p)
    await linkToSecond(p)
    await assertColored(p, 1)
    await goTo(p, 0)
    assert.equal(await settle(() => redoDepth(p), moves), moves)
    assert.equal(await settle(() => labelOn(p), 'Off'), 'Off')
    assert.equal(await givensColoredOn(p), 0)
    assert.deepEqual(await savedModeOn(p), SAVED_MODE.On, 'the next puzzle opens with coloring on')
    await redoAll(p)
    assert.equal(await digitOn(p), '4')
    await assertColored(p, 0, 1)
  })

  it('an Undo takes back no press made in the puzzle before', async () => {
    const { p } = session
    await closeList(p)
    await enter(p, ...CELL, '4')
    await pressTo(p, 'Off')
    await flushSave(p)
    await linkToSecond(p)
    await enter(p, ...CELL, '8')
    await p.click('#control-undo')
    assert.equal(await settle(() => digitOn(p), ''), '')
    assert.equal(await labelOn(p), 'Off')
    assert.deepEqual(await savedModeOn(p), SAVED_MODE.Off)
  })

  it('opens the next puzzle with the Off or On last pressed', async () => {
    const { p } = session
    await pickSecond(p)
    await assertColored(p, 1)
    await pressTo(p, 'Off')
    await goTo(p, 0)
    assert.equal(await settle(() => givensColoredOn(p), 0), 0)
    assert.equal(await labelOn(p), 'Off')
    await pressTo(p, 'On')
    await goTo(p, 1)
    await assertColored(p, 1)
  })
})
