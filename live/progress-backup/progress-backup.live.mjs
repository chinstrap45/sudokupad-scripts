// Progress Backup on the recorded SudokuPad: the copy survives a cleared site, the restore bar brings a puzzle back, and Restore all brings
// every puzzle back. Its puzzles carry an id of their own, since SudokuPad saves every puzzle without one under `progress_undefined`.
// Tampermonkey's storage is stood in by `withGmStorage` (live/session.mjs), whose keys these checks leave alone when they clear the site.
/* global Framework */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { clickCell, placeNote, texts } from '../board.mjs'
import { gotoPuzzle, newPage, PICTURE_CONTEXT, startPuzzle } from '../page.mjs'
import { puzzleData, puzzleIdFor, answerTagManager } from '../puzzles.mjs'
import { PROGRESS_BACKUP_DIALOG } from '../scripts.mjs'
import { GM_PREFIX, installAtIdle, useBrowser } from '../session.mjs'
import { closeDialogWith, openScriptDialog } from '../settings.mjs'
import { settle } from '../settle.mjs'

/** @typedef {import('playwright').Page} Page */

const BAR = '.progress-backup-restore-bar'
const EMPTY_PAGE = 'https://sudokupad.app/progress-backup-empty'

const browser = useBrowser()

// A page with the two scripts on every load, and `open(id)`, which opens a built puzzle and gets it past Start Puzzle.
async function withPage (body) {
  const context = await browser().newContext(PICTURE_CONTEXT)
  try {
    const { p, errors } = await newPage(context)
    await answerTagManager(p)
    await p.route(EMPTY_PAGE, (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<!DOCTYPE html>' }))
    await installAtIdle(p, ['progress-backup.user.js', 'text-anywhere.user.js'])
    await gotoPuzzle(p)
    const ids = {}
    for (const name of ['first', 'second']) ids[name] = await puzzleIdFor(p, puzzleData({ id: `backup-${name}` }))
    const open = async (name) => {
      await p.goto(`https://sudokupad.app/${ids[name]}`, { waitUntil: 'load' })
      await startPuzzle(p)
    }
    await body({ p, open })
    assert.deepEqual(errors, [])
  } finally {
    await context.close()
  }
}

const saved = (p, key) => p.evaluate((k) => window.localStorage.getItem(k), key)
const replayOf = async (p, name) => JSON.parse(await saved(p, `progress_backup-${name}`) ?? 'null')?.replay
const copiedReplay = async (p, name) => {
  const held = await saved(p, `${GM_PREFIX}progress_backup-${name}`)
  return held === null ? undefined : JSON.parse(JSON.parse(held).data.text).replay
}
const digitAt = (p, row, col) => p.evaluate(([r, c]) => Framework.app.puzzle.cells.find((cell) => cell.row === r && cell.col === c).propGet('normal'), [row, col])

// Leaves the puzzle, which SudokuPad saves and Progress Backup copies on the way out, then clears the site's data.
async function leaveAndClear (p) {
  await p.goto(EMPTY_PAGE)
  await p.evaluate((prefix) => Object.keys(window.localStorage).filter((key) => !key.startsWith(prefix)).forEach((key) => window.localStorage.removeItem(key)), GM_PREFIX)
}

async function typeDigit (p, row, col, digit) {
  await clickCell(p, row, col)
  await p.keyboard.press(digit)
}

describe('Progress Backup', { concurrency: 3 }, () => {
  it('after a move, leaving and clearing the site, the puzzle offers the bar and Restore brings back the replay and the note', () => withPage(async ({ p, open }) => {
    await open('first')
    await typeDigit(p, 1, 2, '5')
    await placeNote(p, [2.5, 2.5], '15')
    await p.keyboard.press('Escape')
    await p.evaluate(() => Framework.app.puzzle.saveProgress(true))
    const replay = await replayOf(p, 'first')
    assert.equal(typeof replay, 'string')
    await leaveAndClear(p)
    assert.equal(await copiedReplay(p, 'first'), replay)

    await open('first')
    const bar = p.locator(BAR)
    await bar.filter({ hasText: /^Restore your progress \(saved .+\)/ }).waitFor()
    assert.equal(await digitAt(p, 1, 2), undefined)
    await Promise.all([p.waitForEvent('load'), bar.getByRole('button', { name: 'Restore' }).click()])
    await startPuzzle(p)
    assert.equal(await settle(() => digitAt(p, 1, 2), '5'), '5')
    assert.equal(await replayOf(p, 'first'), replay)
    assert.deepEqual(await settle(() => texts(p), ['15']), ['15'])
    assert.equal(await p.locator(BAR).count(), 0)
  }))

  it('a move made while the bar is up does not replace the copy, and after × it does', () => withPage(async ({ p, open }) => {
    await open('first')
    await typeDigit(p, 1, 2, '5')
    await p.evaluate(() => Framework.app.puzzle.saveProgress(true))
    const replay = await replayOf(p, 'first')
    await leaveAndClear(p)
    await open('first')
    await p.locator(BAR).waitFor()
    const moveAndHide = async (digit) => {
      await typeDigit(p, 3, 3, digit)
      await p.evaluate(() => {
        Framework.app.puzzle.saveProgress(true)
        window.dispatchEvent(new PageTransitionEvent('pagehide'))
      })
    }
    await moveAndHide('7')
    assert.equal(await copiedReplay(p, 'first'), replay)
    await p.locator(BAR).getByRole('button', { name: 'Dismiss' }).click()
    await moveAndHide('8')
    assert.equal(await copiedReplay(p, 'first'), await replayOf(p, 'first'))
  }))

  it('Restore after a move made while the bar was up brings back the copy, not the move', () => withPage(async ({ p, open }) => {
    await open('first')
    await typeDigit(p, 1, 2, '5')
    await p.evaluate(() => Framework.app.puzzle.saveProgress(true))
    const replay = await replayOf(p, 'first')
    await leaveAndClear(p)
    await open('first')
    await p.locator(BAR).waitFor()
    await typeDigit(p, 3, 3, '7')
    await p.evaluate(() => Framework.app.puzzle.saveProgress(true))
    await Promise.all([p.waitForEvent('load'), p.locator(BAR).getByRole('button', { name: 'Restore' }).click()])
    await startPuzzle(p)
    assert.equal(await settle(() => digitAt(p, 1, 2), '5'), '5')
    assert.equal(await digitAt(p, 3, 3), undefined)
    assert.equal(await copiedReplay(p, 'first'), replay)
  }))

  it('a dismissed offer does not come back for the same copy', () => withPage(async ({ p, open }) => {
    await open('first')
    await typeDigit(p, 1, 2, '5')
    await leaveAndClear(p)
    await open('first')
    await p.locator(BAR).getByRole('button', { name: 'Dismiss' }).click()
    await p.reload({ waitUntil: 'load' })
    await startPuzzle(p)
    // A "nothing happened" window, as below.
    await p.waitForTimeout(500)
    assert.equal(await p.locator(BAR).count(), 0)
  }))

  it('Restore all on the puzzle that lost its progress reloads it, and the copy stays the restored one', () => withPage(async ({ p, open }) => {
    await open('first')
    await typeDigit(p, 1, 2, '5')
    await p.evaluate(() => Framework.app.puzzle.saveProgress(true))
    const replay = await replayOf(p, 'first')
    await leaveAndClear(p)
    await open('first')
    await p.locator(BAR).waitFor()
    await openScriptDialog(p, 'Progress Backup', PROGRESS_BACKUP_DIALOG)
    await Promise.all([p.waitForEvent('load'), p.locator('.dialog button').filter({ hasText: /^\s*Restore all\s*$/ }).click()])
    await startPuzzle(p)
    assert.equal(await settle(() => digitAt(p, 1, 2), '5'), '5')
    assert.equal(await replayOf(p, 'first'), replay)
    assert.equal(await copiedReplay(p, 'first'), replay)
  }))

  it('Restore all over an older saved board keeps the newer copy through the reload', () => withPage(async ({ p, open }) => {
    await open('first')
    await typeDigit(p, 1, 2, '5')
    await p.evaluate(() => Framework.app.puzzle.saveProgress(true))
    const older = await saved(p, 'progress_backup-first')
    await typeDigit(p, 3, 3, '7')
    await p.evaluate(() => Framework.app.puzzle.saveProgress(true))
    const replay = await replayOf(p, 'first')
    await p.goto(EMPTY_PAGE)
    await p.evaluate((text) => window.localStorage.setItem('progress_backup-first', text), older)
    await open('first')
    await openScriptDialog(p, 'Progress Backup', PROGRESS_BACKUP_DIALOG)
    await Promise.all([p.waitForEvent('load'), p.locator('.dialog button').filter({ hasText: /^\s*Restore all\s*$/ }).click()])
    await startPuzzle(p)
    assert.equal(await settle(() => digitAt(p, 3, 3), '7'), '7')
    assert.equal(await copiedReplay(p, 'first'), replay)
  }))

  it('a puzzle that has its progress is offered nothing', () => withPage(async ({ p, open }) => {
    await open('first')
    await typeDigit(p, 1, 2, '5')
    await p.reload({ waitUntil: 'load' })
    await startPuzzle(p)
    assert.equal(await settle(() => digitAt(p, 1, 2), '5'), '5')
    // The offer is made as the script starts, so by now it would be up: a "nothing happened" window.
    await p.waitForTimeout(500)
    assert.equal(await p.locator(BAR).count(), 0)
  }))

  it('Restore all on a cleared site brings back every puzzle\'s progress and the notes', () => withPage(async ({ p, open }) => {
    // The second puzzle first: the note leaves the Text tool picked, which would swallow a digit typed after it.
    await open('second')
    await typeDigit(p, 4, 4, '6')
    await open('first')
    await typeDigit(p, 1, 2, '5')
    await placeNote(p, [2.5, 2.5], '15')
    await p.keyboard.press('Escape')
    await p.goto(EMPTY_PAGE)
    const keys = ['progress_backup-first', 'progress_backup-second', 'svencodes_TextAnywhere_notes_backup-first', 'svencodes_TextAnywhere_index']
    const values = () => Promise.all(keys.map((key) => saved(p, key)))
    const before = await values()
    assert.deepEqual(keys.filter((key, i) => before[i] === null), [])
    await leaveAndClear(p)

    await gotoPuzzle(p)
    await startPuzzle(p)
    await openScriptDialog(p, 'Progress Backup', PROGRESS_BACKUP_DIALOG)
    await p.locator(PROGRESS_BACKUP_DIALOG).filter({ hasText: '2 puzzles backed up' }).waitFor()
    await p.locator('.dialog button').filter({ hasText: /^\s*Restore all\s*$/ }).click()
    await p.locator('.dialog [data-role="settings-status"]').filter({ hasText: 'Restored 2 puzzles.' }).waitFor()
    const [row, status] = await Promise.all(['[class$="title-row"]', '[data-role="settings-status"]'].map((each) => p.locator(`.dialog ${each}`).boundingBox()))
    assert.equal(status.y >= row.y + row.height, true, `the status is under the title row: ${JSON.stringify([row, status])}`)
    const replays = (texts) => texts.slice(0, 2).map((text) => JSON.parse(text).replay)
    const after = await values()
    assert.deepEqual(replays(after), replays(before))
    assert.deepEqual(after.slice(2), before.slice(2))
    await closeDialogWith(p, 'Close', PROGRESS_BACKUP_DIALOG)
  }))
})
