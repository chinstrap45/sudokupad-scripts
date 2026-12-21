// Progress Backup on the recorded SudokuPad: the copy survives a cleared site, the restore bar brings a puzzle back, and Restore all brings
// every puzzle back; and the dialog's puzzle list, with what the script records of each puzzle. Its puzzles carry an id of their own, since SudokuPad saves every puzzle without one under `progress_undefined`.
// Tampermonkey's storage is stood in by `withGmStorage` (live/session.mjs), whose keys these checks leave alone when they clear the site.
/* global Framework */
import { describe, it } from 'node:test'
import { anchor, lmdPage } from '../../test/lmd-page.js'
import assert from 'node:assert/strict'
import { clickCell, placeNote, texts } from '../board.mjs'
import { gotoPuzzle, newPage, PICTURE_CONTEXT, saveSettings, startPuzzle } from '../page.mjs'
import { CLASSIC_SOLUTION, puzzleData, puzzleIdFor, answerTagManager } from '../puzzles.mjs'
import { PROGRESS_BACKUP_DIALOG } from '../scripts.mjs'
import { addScripts, GM_PREFIX, installAtIdle, useBrowser } from '../session.mjs'
import { closeDialogWith, openScriptDialog } from '../settings.mjs'
import { settle } from '../settle.mjs'

/** @typedef {import('playwright').Page} Page */

const BAR = '.progress-backup-restore-bar'
// Every given of the classic puzzle's solution but row 1, column 3.
const CLASSIC_GIVENS_BUT_ONE = [...CLASSIC_SOLUTION].flatMap((digit, i) => i === 2 ? [] : [[Math.floor(i / 9), i % 9, Number(digit)]])
const EMPTY_PAGE = 'https://sudokupad.app/progress-backup-empty'
const LMD_PAGE = 'https://logic-masters.de/Raetselportal/Raetsel/zeigen.php?id=000SYN'
// Not a puzzle page, though served the same content.
const LMD_OTHER_PAGE = 'https://logic-masters.de/Raetselportal/Suche/einfach.php'
const SHORT_ID = 'backupshortid'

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
    const add = async (name, data) => { ids[name] = await puzzleIdFor(p, puzzleData({ id: `backup-${name}`, ...data })) }
    await body({ p, open, add, ids })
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

const ROWS = `${PROGRESS_BACKUP_DIALOG} li a`
const openDialog = (p) => openScriptDialog(p, 'Progress Backup', PROGRESS_BACKUP_DIALOG)
const rowTexts = (p) => p.locator(ROWS).evaluateAll((links) => links.map((link) => [...link.children].map((line) => line.textContent)))
const stateOf = (line) => line.split(' · ').at(-2)
const saveAndCopy = (p) => p.evaluate(() => {
  Framework.app.puzzle.saveProgress(true)
  window.dispatchEvent(new PageTransitionEvent('pagehide'))
})
async function play (p, open, name) {
  await open(name)
  await typeDigit(p, 1, 2, '5')
  await saveAndCopy(p)
}
const NEARLY_SOLVED = {
  givens: CLASSIC_GIVENS_BUT_ONE,
  metadata: { title: 'Nearly solved', author: 'Sol', solution: CLASSIC_SOLUTION }
}
// SudokuPad checks a filled grid itself and shows its solved dialog.
const solve = async (p) => {
  await typeDigit(p, 0, 2, CLASSIC_SOLUTION[2])
  await p.locator('.dialog', { hasText: 'You solved the puzzle!' }).waitFor()
  await closeDialogWith(p, 'OK', '.dialog')
  await saveAndCopy(p)
}

describe('Progress Backup', { concurrency: 3 }, () => {
  it('lists three puzzles newest last played first, with title, setter, state and date, and filters them by setter', () => withPage(async ({ p, open, add }) => {
    await add('ann', { metadata: { title: 'Ann\'s <b>killer</b>', author: 'Annika' } })
    await add('bob', { metadata: { title: 'Thermo', author: 'Bob' } })
    await add('old', { metadata: { title: 'Old one', author: 'Cy' } })
    await play(p, open, 'old')
    await play(p, open, 'ann')
    await play(p, open, 'bob')
    // As for a copy made before the script recorded puzzles.
    await p.evaluate((prefix) => window.localStorage.removeItem(`${prefix}record_backup-old`), GM_PREFIX)
    await openDialog(p)
    const date = await p.evaluate(() => new Date().toLocaleDateString())
    const rows = await rowTexts(p)
    const oldLink = await p.locator(ROWS).nth(2).getAttribute('href')
    assert.deepEqual(rows, [
      ['Thermo', `by Bob · In progress · ${date}`],
      ['Ann\'s <b>killer</b>', `by Annika · In progress · ${date}`],
      [oldLink, `Not known · ${date}`]
    ])
    assert.equal(oldLink, 'https://sudokupad.app/backup-old')
    await p.locator(`${PROGRESS_BACKUP_DIALOG} input[type=search]`).pressSequentially('NIK')
    assert.deepEqual((await rowTexts(p)).map(([title]) => title), ['Ann\'s <b>killer</b>'])
  }))

  it('a row opens its puzzle in this tab, and the list is the same after the site\'s data is cleared', () => withPage(async ({ p, open, ids }) => {
    await play(p, open, 'first')
    await leaveAndClear(p)
    await open('second')
    await openDialog(p)
    const before = await rowTexts(p)
    assert.equal(before.length, 1)
    assert.equal(before[0][0], 'live attack')
    await Promise.all([p.waitForURL(`https://sudokupad.app/${ids.first}`), p.locator(ROWS).click()])
    assert.equal(p.context().pages().length, 1)
    await leaveAndClear(p)
    await open('second')
    await openDialog(p)
    assert.deepEqual(await rowTexts(p), before)
  }))

  it('after its Logic Masters page opens, a puzzle played from its short link shows that difficulty on its row, and another puzzle none', () => withPage(async ({ p, open, ids }) => {
    // Nothing reaches logic-masters.de: the page is synthetic, and every other request to that host is aborted.
    const asked = []
    await p.route('https://logic-masters.de/**', (route) => {
      asked.push(route.request().url())
      const body = lmdPage({ text: anchor(`https://sudokupad.app/${SHORT_ID}`) })
      return [LMD_PAGE, LMD_OTHER_PAGE].includes(route.request().url()) ? route.fulfill({ contentType: 'text/html; charset=utf-8', body }) : route.abort()
    })
    await p.route(`https://sudokupad.app/api/puzzle/${SHORT_ID}`, (route) => route.fulfill({ contentType: 'text/plain', body: ids.first }))
    await p.goto(LMD_OTHER_PAGE)
    assert.deepEqual(await p.evaluate((prefix) => Object.keys(window.localStorage).filter((key) => key.startsWith(prefix)), GM_PREFIX), [])
    await p.goto(LMD_PAGE)
    // A saved progress on that site is not SudokuPad's, so the script copies nothing there.
    await p.evaluate(() => window.localStorage.setItem('progress_elsewhere', JSON.stringify({ time: 1 })))
    await p.reload({ waitUntil: 'load' })
    // Tampermonkey shares a script's storage across the sites it matches; `withGmStorage` stands in with each site's own localStorage, so carry it over.
    const stored = await p.evaluate((prefix) => Object.entries(window.localStorage).filter(([key]) => key.startsWith(prefix)), GM_PREFIX)
    assert.deepEqual(stored.map(([key]) => key), [`${GM_PREFIX}difficulty_${SHORT_ID}`])
    assert.equal(await p.locator('.dialog, [id^=progress-backup], [class^=progress-backup]').count(), 0)
    assert.deepEqual(asked.filter((url) => !url.endsWith('.png') && !url.endsWith('favicon.ico')), [LMD_OTHER_PAGE, LMD_PAGE, LMD_PAGE])
    await p.goto(EMPTY_PAGE)
    await p.evaluate((entries) => entries.forEach(([key, value]) => window.localStorage.setItem(key, value)), stored)

    await play(p, open, 'second')
    await p.goto(`https://sudokupad.app/${SHORT_ID}`, { waitUntil: 'load' })
    await startPuzzle(p)
    await typeDigit(p, 1, 2, '5')
    await saveAndCopy(p)
    await openDialog(p)
    const date = await p.evaluate(() => new Date().toLocaleDateString())
    assert.deepEqual((await rowTexts(p)).map(([, line]) => line), [
      `Logic Masters difficulty 4 · In progress · ${date}`,
      `In progress · ${date}`
    ])
  }))

  it('a fresh puzzle played and listed within the minute has its row, with no tab switch or page leave', () => withPage(async ({ p, open }) => {
    await open('first')
    await typeDigit(p, 1, 2, '5')
    await p.evaluate(() => Framework.app.puzzle.saveProgress(true))
    await openDialog(p)
    assert.deepEqual((await rowTexts(p)).map(([title]) => title), ['live attack'])
  }))

  it('opening the list while the bar is up after a move keeps the held copy', () => withPage(async ({ p, open }) => {
    await open('first')
    await typeDigit(p, 1, 2, '5')
    await p.evaluate(() => Framework.app.puzzle.saveProgress(true))
    const replay = await replayOf(p, 'first')
    await leaveAndClear(p)
    await open('first')
    await p.locator(BAR).waitFor()
    await typeDigit(p, 3, 3, '7')
    await p.evaluate(() => Framework.app.puzzle.saveProgress(true))
    await openDialog(p)
    assert.equal(await copiedReplay(p, 'first'), replay)
  }))

  it('solving a puzzle marks its row solved', () => withPage(async ({ p, open, add }) => {
    await add('solve', NEARLY_SOLVED)
    await open('solve')
    await solve(p)
    await openDialog(p)
    assert.equal(stateOf((await rowTexts(p))[0][1]), 'Solved')
  }))

  it('a solved puzzle opened again keeps its solved mark', () => withPage(async ({ p, open, add }) => {
    await add('solve', NEARLY_SOLVED)
    await open('solve')
    await solve(p)
    // With no "already solved" dialog on the reload, only the kept record can say solved.
    await p.evaluate(() => Framework.setSetting('hidesolved', false))
    await saveSettings(p)
    await p.reload({ waitUntil: 'load' })
    // A solved puzzle shows no Start button.
    await p.waitForFunction(() => Framework.app.puzzle.isCompleted())
    assert.equal(await p.locator('.dialog', { hasText: 'already solved' }).count(), 0)
    await openDialog(p)
    assert.equal(stateOf((await rowTexts(p))[0][1]), 'Solved')
  }))

  it('a dialog that does not claim a solve does not mark the row solved', () => withPage(async ({ p, open, add }) => {
    // No solution, no regions and two givens of 3 in the first row, so SudokuPad passes the full grid without calling it solved.
    await add('clash', { regions: [], givens: CLASSIC_GIVENS_BUT_ONE.map(([r, c, v]) => [r, c, r === 0 && c === 0 ? 3 : v]) })
    await open('clash')
    await typeDigit(p, 0, 2, CLASSIC_SOLUTION[2])
    await p.locator('.dialog', { hasText: 'let you do that' }).waitFor()
    await closeDialogWith(p, 'OK', '.dialog')
    await saveAndCopy(p)
    await openDialog(p)
    assert.equal(stateOf((await rowTexts(p))[0][1]), 'In progress')
  }))

  it('added to a page whose solved puzzle is already up, it records the title and the solved mark', () => withPage(async ({ p, open, add }) => {
    await add('solve', NEARLY_SOLVED)
    await open('solve')
    await solve(p)
    await p.evaluate((prefix) => window.localStorage.removeItem(`${prefix}record_backup-solve`), GM_PREFIX)
    // A second page of the same site has no script at load, so it is added once the "already solved" dialog is up.
    const { p: late, errors } = await newPage(p.context())
    await answerTagManager(late)
    await late.goto(p.url(), { waitUntil: 'load' })
    await late.locator('.dialog', { hasText: 'already solved this puzzle' }).waitFor()
    await addScripts(late, ['progress-backup.user.js'])
    await closeDialogWith(late, 'View Solution', '.dialog')
    await openDialog(late)
    assert.deepEqual((await rowTexts(late)).map(([title, line]) => [title, stateOf(line)]), [['Nearly solved', 'Solved']])
    assert.deepEqual(errors, [])
  }))

  it('reloading a solved puzzle that shows "already solved" marks its row solved', () => withPage(async ({ p, open, add }) => {
    await add('solve', NEARLY_SOLVED)
    await open('solve')
    await solve(p)
    // The solve's own mark is dropped, as for a puzzle solved before the script recorded any, so only the reload's dialog can mark it.
    await p.evaluate((prefix) => {
      window.localStorage.removeItem(`${prefix}record_backup-solve`)
      Framework.setSetting('hidesolved', true)
    }, GM_PREFIX)
    await p.reload({ waitUntil: 'load' })
    const solved = p.locator('.dialog', { hasText: 'already solved this puzzle' })
    await solved.waitFor()
    await closeDialogWith(p, 'View Solution', '.dialog')
    await openDialog(p)
    assert.equal(stateOf((await rowTexts(p))[0][1]), 'Solved')
  }))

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
      await saveAndCopy(p)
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
  it('a Restore all cut short by a full browser keeps its error up, and reloads when the dialog closes', () => withPage(async ({ p, open }) => {
    // The second puzzle first, so the open puzzle's copy is the newer one and is written before the browser refuses the other.
    await open('second')
    await typeDigit(p, 4, 4, '6')
    await saveAndCopy(p)
    await open('first')
    await typeDigit(p, 1, 2, '5')
    await saveAndCopy(p)
    await leaveAndClear(p)
    await open('first')
    await openScriptDialog(p, 'Progress Backup', PROGRESS_BACKUP_DIALOG)
    await p.evaluate(() => {
      const { Storage } = window
      const setItem = Storage.prototype.setItem
      Storage.prototype.setItem = function (key, text) {
        if (/^progress_backup-second$/.test(key)) throw new DOMException('full', 'QuotaExceededError')
        return setItem.call(this, key, text)
      }
      window.addEventListener('pagehide', () => window.sessionStorage.setItem('progress-backup-test-unloaded', '1'))
    })
    await p.locator('.dialog button').filter({ hasText: /^\s*Restore all\s*$/ }).click()
    await p.locator('.dialog [data-role="settings-status"]').filter({ hasText: 'the browser has no room' }).waitFor()
    assert.equal(await p.evaluate(() => window.sessionStorage.getItem('progress-backup-test-unloaded')), null)
    await Promise.all([p.waitForEvent('load'), p.keyboard.press('Escape')])
    await startPuzzle(p)
    assert.equal(await settle(() => digitAt(p, 1, 2), '5'), '5')
  }))
})
