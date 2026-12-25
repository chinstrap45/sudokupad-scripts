/* global Framework */
// #2041: SudokuPad's emoji replacement copies every non-empty `text` of the board at each puzzle `start` and puts the copies back by position at the next one, so a
// label drawn after the digits took a gone digit's place. The script draws again at `start`, after that feature's handler. SudokuPad's "Disable Emoji
// Replacement" is off by default, which is the state these cases run in.
import { afterEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { enter, gridPoint, restart } from '../board.mjs'
import { openPage } from '../page.mjs'
import { installAll, openPuzzleId, puzzleIdFor } from '../puzzles.mjs'
import { reloadWith, useBrowser } from '../session.mjs'
import { animationsDone, openSettingsDialog } from '../settings.mjs'
import { settle } from '../settle.mjs'
import { closeClean, expectedLabels, FILE, GROUP_ID, MENU, openMenu, PLAIN, readLabels, sidesOf, SUDOKUPAD_LABELS, plantEarlierInstall } from './adjustable-grid-labels-fixtures.mjs'

const browser = useBrowser()
/** @type {[number, number, string][]} */
const DIGITS = [[0, 2, '1'], [0, 3, '6'], [1, 1, '7']]

// The board's digits and notes: every non-empty `text` but the script's and SudokuPad's own labels.
const boardTexts = (p) => p.evaluate(([groupId, theirs]) => [...Framework.app.svgRenderer.getElem().querySelectorAll('text')]
  .filter((t) => !t.closest(`#${groupId}`) && !t.closest(theirs) && t.textContent !== '')
  .map((t) => t.textContent).sort(), [GROUP_ID, SUDOKUPAD_LABELS])
// The digits the puzzle holds now: PLAIN's givens, and what was entered and not restarted away.
const GIVENS = PLAIN.cells.flat().filter((cell) => cell.value).map((cell) => String(cell.value))
const held = async (p) => [...GIVENS, ...await p.evaluate(() => Framework.app.puzzle.cells.filter((c) => !c.given).map((c) => c.propGet('normal')).filter(Boolean).map(String))].sort()

describe('Adjustable Grid Labels after SudokuPad starts a puzzle again', { concurrency: false }, () => {
  let context, p, errors
  afterEach(() => closeClean({ context, errors }))

  const openPlain = async () => {
    ;({ context, p, errors } = await openPage(browser(), { seed: async (page) => { await plantEarlierInstall(page); await installAll(page) } }))
    await openPuzzleId(p, await puzzleIdFor(p, PLAIN))
    await p.locator(`#${GROUP_ID} text`).first().waitFor({ state: 'attached' })
  }
  const typeDigits = async () => { for (const [row, col, key] of DIGITS) await enter(p, row, col, key) }
  const assertWhole = async (want, why) => {
    const sides = sidesOf(await settle(async () => {
      const read = await readLabels(p)
      return JSON.stringify(sidesOf(read)) === JSON.stringify(want) ? want : read
    }, want))
    assert.deepEqual(sides, want, `${why}: the label group holds exactly the right numbers`)
    assert.equal((await readLabels(p)).shown, true, `${why}: every label shows`)
    const there = await held(p)
    assert.deepEqual(await settle(() => boardTexts(p), there), there, `${why}: the board shows no digit that is not there`)
  }

  const reloaded = async () => {
    await typeDigits()
    await reloadWith(p, [FILE])
    await p.locator(`#${GROUP_ID} text`).first().waitFor({ state: 'attached' })
  }
  const blankScreenshot = async () => {
    await openSettingsDialog(p)
    const shot = p.locator('.dialog button[name=screenshot]')
    const group = p.locator('.dialog .setting-group').filter({ has: p.locator('button[name=screenshot]') })
    if ((await group.getAttribute('class')).includes('closed')) await group.locator('label').first().click()
    await animationsDone(shot)
    await shot.click()
    await p.locator('#ssoption_blank').check()
    await p.locator('.screenshot-dialog button').filter({ hasText: /^Close$/ }).click()
    await p.locator('.screenshot-dialog').waitFor({ state: 'detached' })
  }
  const pickCorner = async () => {
    await openMenu(p)
    await p.locator(`${MENU} [data-act="pick"]`).click()
    await p.locator(MENU).waitFor({ state: 'detached' })
    await p.mouse.click(...await gridPoint(p, [1.5, 1.5]))
    await settle(async () => (await readLabels(p)).top[0], '0')
  }

  for (const { name, r1c1, before, act } of [
    { name: 'a Restart after digits and a reload', r1c1: [0, 0], before: reloaded, act: () => restart(p) },
    { name: 'a Restart with Keep Time after digits and a reload', r1c1: [0, 0], before: reloaded, act: () => restart(p, { keepTime: true }) },
    { name: 'a Restart after the numbers changed since the page loaded, with no reload', r1c1: [1, 1], before: pickCorner, act: () => restart(p) },
    { name: 'a Screenshot with Blank Puzzle ticked, then Close, after digits and a reload', r1c1: [0, 0], before: reloaded, act: blankScreenshot }
  ]) {
    it(`${name}: every number is there and no digit is that is not`, async () => {
      await openPlain()
      await before()
      await act()
      await assertWhole(expectedLabels({ rows: 9, cols: 9, r1c1 }), name)
    })
  }
})
