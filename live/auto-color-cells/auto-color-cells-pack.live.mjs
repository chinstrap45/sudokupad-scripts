/* global FeaturePuzzlePack, Framework, loadFPuzzle */
import { afterEach, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { coloredCountOn, GIVEN_COUNT, givensColoredOn, labelOn, MODE_STORAGE_KEY, openSession, PLANTED_PROFILES, pressTo, SAVED_MODE, savedModeOn, savedProfiles } from './auto-color-cells-fixtures.mjs'
import { flushSave } from '../all-scripts.mjs'
import { enter, redoAll, redoDepth, undoAll, undoDepth } from '../board.mjs'
import { saveSettings } from '../page.mjs'
import { answerTagManager, CLASSIC_GIVENS, CLASSIC_SOLUTION, puzzleData, puzzleIdFor } from '../puzzles.mjs'
import { scriptSource, useBrowser } from '../session.mjs'
import { settle } from '../settle.mjs'

// SudokuPad opens a pack's next puzzle in the same page, and draws the pack list's pictures by loading every puzzle there and the current one again (feature-puzzlepack.js, #2225).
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

const openId = (/** @type {Page} */ p) => p.evaluate(() => Framework.app.puzzle.puzzleId)
const digitOn = (/** @type {Page} */ p) => p.evaluate(([row, col]) => String(Framework.app.grid.getCell(row, col).value ?? ''), CELL)
// The list loads the puzzle in play again only after its last picture, so by then that puzzle's id is back.
const listDrawn = async (/** @type {Page} */ p, /** @type {string} */ current) => {
  await p.locator('#puzzle1 img').waitFor({ state: 'visible' })
  await p.waitForFunction((id) => {
    const pictures = [...document.querySelectorAll('.packpuzzle img')].map((/** @type {HTMLImageElement} */ img) => img.src)
    return pictures.length === 2 && pictures[0] !== pictures[1] && !pictures.includes(FeaturePuzzlePack.LoadingThumb) && Framework.app.puzzle.puzzleId === id
  }, current)
}
const closeList = async (/** @type {Page} */ p) => {
  await p.locator('.dialog-options button', { hasText: 'Close' }).click()
  await p.locator('.dialog').waitFor({ state: 'detached' })
}
const assertColored = async (/** @type {Page} */ p, /** @type {number} */ index, entered = 0) => {
  assert.equal(await settle(() => givensColoredOn(p), COLORED[index]), COLORED[index])
  assert.equal(await coloredCountOn(p), COLORED[index] + entered)
  assert.equal(await labelOn(p), 'On')
}

async function openPack (/** @type {Page} */ p) {
  await answerTagManager(p)
  await p.route(/cdnjs\.cloudflare\.com.*showdown/, (route) => route.fulfill({ contentType: 'application/javascript', headers: { 'access-control-allow-origin': '*' }, body: 'window.showdown={Converter:function(){this.makeHtml=(t)=>t}}' }))
  const puzzles = []
  for (const puzzle of PUZZLES) puzzles.push({ puzzle: await puzzleIdFor(p, puzzleData(puzzle)), title: puzzle.metadata.title })
  const pack = await p.evaluate((json) => 'pack' + loadFPuzzle.compressPuzzle(json), JSON.stringify({ title: 'Live pack', puzzles }))
  // A script in SudokuPad's page asks the server for the pack's link when it runs before the pack feature is up.
  await p.route(/\/api\/puzzle\/pack/, (route) => route.fulfill({ contentType: 'text/plain', body: pack }))
  await saveSettings(p)
  await p.goto('https://sudokupad.app/' + pack, { waitUntil: 'load' })
  await listDrawn(p, IDS[0])
}
// A picture of the list opens its puzzle, and the browser's Back goes to the one before it.
const pickSecond = async (/** @type {Page} */ p) => {
  await p.locator('#puzzle1 img').click()
  await p.locator('.dialog').waitFor({ state: 'detached' })
  assert.equal(await settle(() => openId(p), IDS[1]), IDS[1])
}
const goTo = async (/** @type {Page} */ p, /** @type {number} */ index) => {
  await (index === 0 ? p.goBack() : p.goForward())
  assert.equal(await settle(() => openId(p), IDS[index]), IDS[index])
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
    await p.evaluate(() => { window.location.hash = '#puzzle1' })
    assert.equal(await settle(() => openId(p), IDS[1]), IDS[1])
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
    await p.evaluate(() => { window.location.hash = '#puzzle1' })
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
    await pressTo(p, 'Off')
    // Two digits, so the press lies further up the stack than the other puzzle's stack goes once its one digit is undone.
    await enter(p, ...CELL, '4')
    await enter(p, 0, 3, '6')
    await pressTo(p, 'On')
    await flushSave(p)
    await p.evaluate(() => { window.location.hash = '#puzzle1' })
    await assertColored(p, 1)
    await enter(p, ...CELL, '8')
    await p.click('#control-undo')
    assert.equal(await settle(() => digitOn(p), ''), '')
    await assertColored(p, 1)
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
