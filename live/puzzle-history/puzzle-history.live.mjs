// Puzzle History on the recorded SudokuPad: the copy survives a cleared site and the restore bar brings a puzzle back; and the dialog's
// puzzle list, its tabs, search and sorts, with what the script records of each puzzle. Its puzzles carry an id of their own, since SudokuPad saves every puzzle without one under `progress_undefined`.
// Tampermonkey's storage is stood in by `withGmStorage` (live/session.mjs), whose keys these checks leave alone when they clear the site.
/* global Framework, PuzzleTools, requestAnimationFrame */
import { describe, it } from 'node:test'
import { anchor, estimate, lmdPage } from '../../test/lmd-page.js'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { clickCell, pickTool, placeNote, texts } from '../board.mjs'
import { ERROR_LOG_KEY, gotoPuzzle, newPage, PICTURE_CONTEXT, saveSettings, startPuzzle } from '../page.mjs'
import { CLASSIC_SOLUTION, puzzleData, puzzleIdFor, answerTagManager } from '../puzzles.mjs'
import { PUZZLE_HISTORY_DIALOG, UI_TWEAKS_DIALOG } from '../scripts.mjs'
import { addScripts, GM_PREFIX, installAtIdle, openFresh, openWith, reloadWith, scriptSource, useBrowser } from '../session.mjs'
import { actButton, closeDialogWith, openScriptDialog } from '../settings.mjs'
import { setInputValue } from '../input.mjs'
import { settle, stable } from '../settle.mjs'
import { closeRouted } from '../cache.mjs'
import { decode } from '../pixels.mjs'
import { assertNoBar, WELCOME_BAR } from '../welcome-bar.mjs'

/** @typedef {import('playwright').Page} Page */

const BAR = '.puzzle-history-restore-bar'
// Every given of the classic puzzle's solution but row 1, column 3.
const CLASSIC_GIVENS_BUT_ONE = [...CLASSIC_SOLUTION].flatMap((digit, i) => i === 2 ? [] : [[Math.floor(i / 9), i % 9, Number(digit)]])
const EMPTY_PAGE = 'https://sudokupad.app/puzzle-history-empty'
const LMD_PAGE = 'https://logic-masters.de/Raetselportal/Raetsel/zeigen.php?id=000SYN'
// Not a puzzle page, though served the same content.
const LMD_OTHER_PAGE = 'https://logic-masters.de/Raetselportal/Suche/einfach.php'
const SHORT_ID = 'backupshortid'

const browser = useBrowser()

// A page with the two scripts on every load, and `open(id)`, which opens a built puzzle and gets it past Start Puzzle.
/** @param {(tools: any) => Promise<unknown>} body @param {{ scripts?: import('../session.mjs').Script[], expectedSkips?: RegExp[] }} [options] */
async function withPage (body, { scripts = ['puzzle-history.user.js', 'text-anywhere.user.js'], expectedSkips } = {}) {
  const context = await browser().newContext(PICTURE_CONTEXT)
  try {
    const { p, errors } = await newPage(context, { expectedSkips })
    await answerTagManager(p)
    await p.route(EMPTY_PAGE, (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<!DOCTYPE html>' }))
    await installAtIdle(p, scripts)
    await gotoPuzzle(p)
    const ids = {}
    for (const name of ['first', 'second']) ids[name] = await puzzleIdFor(p, puzzleData({ id: `history-${name}` }))
    const open = async (name) => {
      await p.goto(`https://sudokupad.app/${ids[name]}`, { waitUntil: 'load' })
      await startPuzzle(p)
    }
    const add = async (name, data) => { ids[name] = await puzzleIdFor(p, puzzleData({ id: `history-${name}`, ...data })) }
    await body({ p, open, add, ids })
    assert.deepEqual(errors, [])
  } finally {
    await context.close()
  }
}

const saved = (p, key) => p.evaluate((k) => window.localStorage.getItem(k), key)
const replayOf = async (p, name) => JSON.parse(await saved(p, `progress_history-${name}`) ?? 'null')?.replay
const copiedReplay = async (p, name) => {
  const held = await saved(p, `${GM_PREFIX}progress_history-${name}`)
  return held === null ? undefined : JSON.parse(JSON.parse(held).data.text).replay
}
const digitAt = (p, row, col) => p.evaluate(([r, c]) => Framework.app.puzzle.cells.find((cell) => cell.row === r && cell.col === c).propGet('normal'), [row, col])

// Leaves the puzzle, which SudokuPad saves and Puzzle History copies on the way out, then clears the site's data.
async function leaveAndClear (p) {
  await p.goto(EMPTY_PAGE)
  await p.evaluate((prefix) => Object.keys(window.localStorage).filter((key) => !key.startsWith(prefix)).forEach((key) => window.localStorage.removeItem(key)), GM_PREFIX)
}

async function typeDigit (p, row, col, digit) {
  await clickCell(p, row, col)
  await p.keyboard.press(digit)
}

// A digit whose move a reload or a reopened page keeps. When SudokuPad's timer was paused (a page that lost focus beside the others in Firefox) its replay starts with an
// unpause, and SudokuPad's `Replay.fixReplay` drops a replay's last action when everything before it is an unpause or a selection, so a reload loses a single move. The
// selection that follows the move is the last action instead. A check of the board's picture that never reloads uses `typeDigit`: a selection after the move changes what is drawn.
async function typeDigitKept (p, row, col, digit) {
  await typeDigit(p, row, col, digit)
  await clickCell(p, row, (col + 1) % 9)
}

const ROWS = `${PUZZLE_HISTORY_DIALOG} li a`
const fileButton = (p, name) => p.locator(`${PUZZLE_HISTORY_DIALOG} .puzzle-history-search-row`).getByRole('button', { name })
const openDialog = (p) => openScriptDialog(p, 'Puzzle History', PUZZLE_HISTORY_DIALOG)
// Each row as [title, setter line, state, difficulty, date], an absent part being null. The difficulty is stars, so it reads by its accessible name.
const rowTexts = (p) => p.locator(ROWS).evaluateAll((links) => links.map((link) =>
  ['title', 'setter', 'chip', 'difficulty', 'date'].map((part) => {
    const node = link.querySelector(`.puzzle-history-${part}`)
    return node ? node.getAttribute('aria-label') ?? node.textContent : null
  })))
const titlesOf = async (p) => (await rowTexts(p)).map(([title]) => title)
const statesOf = async (p) => (await rowTexts(p)).map(([, , state]) => state)
const TAB = `${PUZZLE_HISTORY_DIALOG} .puzzle-history-tab`
const tab = (p, name) => p.locator(TAB).filter({ hasText: new RegExp(`^${name}\\d`) })
// Every tab's text, its count included.
const tabTexts = (p) => p.locator(TAB).allTextContents()
const search = (p) => p.locator(`${PUZZLE_HISTORY_DIALOG} input[type=search]`)
const sortBy = (p, by) => p.locator(`${PUZZLE_HISTORY_DIALOG} select`).selectOption(by)
const DAY_MS = 24 * 60 * 60 * 1000
// Backdates a puzzle's saved progress and its copy by whole days.
const backdate = (p, name, days) => p.evaluate(([prefix, id, ms]) => {
  const time = Date.now() - ms
  const progress = JSON.stringify({ ...JSON.parse(window.localStorage.getItem(`progress_${id}`)), time })
  window.localStorage.setItem(`progress_${id}`, progress)
  const key = `${prefix}progress_${id}`
  const held = JSON.parse(window.localStorage.getItem(key))
  held.data = { text: progress, time }
  window.localStorage.setItem(key, JSON.stringify(held))
}, [GM_PREFIX, `history-${name}`, days * DAY_MS])
const saveAndCopy = (p) => p.evaluate(() => {
  Framework.app.puzzle.saveProgress(true)
  window.dispatchEvent(new PageTransitionEvent('pagehide'))
})
async function play (p, open, name) {
  await open(name)
  await typeDigitKept(p, 1, 2, '5')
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
  // A selection after the move, as `typeDigitKept` makes: the solving move waits for its dialog, which a click would meet.
  await clickCell(p, 0, 3)
  await saveAndCopy(p)
}

describe('Puzzle History', { concurrency: 3 }, () => {
  it('lists three puzzles newest last played first, with title, setter, state and date, and filters them by setter', () => withPage(async ({ p, open, add }) => {
    await add('ann', { metadata: { title: 'Ann\'s <b>killer</b>', author: 'Annika' } })
    await add('bob', { metadata: { title: 'Thermo', author: 'Bob' } })
    await add('old', { metadata: { title: 'Old one', author: 'Cy' } })
    await play(p, open, 'old')
    await play(p, open, 'ann')
    await play(p, open, 'bob')
    // As for a copy made before the script recorded puzzles.
    await p.evaluate((prefix) => window.localStorage.removeItem(`${prefix}record_history-old`), GM_PREFIX)
    await openDialog(p)
    const date = await p.evaluate(() => new Date().toLocaleDateString())
    const oldLink = await p.locator(ROWS).nth(2).getAttribute('href')
    assert.equal(oldLink, 'https://sudokupad.app/history-old')
    assert.deepEqual(await rowTexts(p), [
      ['Thermo', 'by Bob', 'In progress', null, 'Today'],
      ['Ann\'s <b>killer</b>', 'by Annika', 'In progress', null, 'Today'],
      ['Unknown puzzle', oldLink, 'Not known', null, 'Today']
    ])
    assert.equal(await p.locator(`${ROWS} .puzzle-history-date`).first().getAttribute('title'), date)
    await search(p).pressSequentially('NIK')
    assert.deepEqual(await titlesOf(p), ['Ann\'s <b>killer</b>'])
    assert.deepEqual(await tabTexts(p), ['Recent1', 'In progress1', 'Solved0', 'Not known0', 'Older0'])
  }))

  it('a puzzle not played for more than 90 days is only in Older, and playing it brings it back', () => withPage(async ({ p, open, add }) => {
    await add('ann', { metadata: { title: 'Arrows', author: 'Ann' } })
    await add('old', { metadata: { title: 'Old one', author: 'Cy' } })
    await play(p, open, 'old')
    await play(p, open, 'ann')
    await p.goto(EMPTY_PAGE)
    await backdate(p, 'old', 91)
    await open('ann')
    await openDialog(p)
    assert.deepEqual(await titlesOf(p), ['Arrows'])
    assert.deepEqual(await tabTexts(p), ['Recent1', 'In progress1', 'Solved0', 'Not known0', 'Older1'])
    await tab(p, 'Older').click()
    assert.deepEqual(await titlesOf(p), ['Old one'])
    assert.equal(await tab(p, 'Older').getAttribute('aria-pressed'), 'true')

    // A search whose only match is in another tab says where, and the link opens it.
    await tab(p, 'Recent').click()
    await search(p).fill('old')
    const empty = p.locator(`${PUZZLE_HISTORY_DIALOG} li p`)
    assert.equal(await empty.textContent(), 'No match in Recent. 1 in Older.')
    await empty.getByRole('button', { name: 'Older' }).click()
    assert.deepEqual(await titlesOf(p), ['Old one'])
    assert.equal(await p.evaluate(() => document.activeElement.textContent), 'Older1')
    await closeDialogWith(p, 'Close', PUZZLE_HISTORY_DIALOG)

    await p.locator('.dialog').waitFor({ state: 'detached' })
    await play(p, open, 'old')
    await openDialog(p)
    assert.deepEqual(await titlesOf(p), ['Old one', 'Arrows'])
    assert.deepEqual(await tabTexts(p), ['Recent2', 'In progress2', 'Solved0', 'Not known0', 'Older0'])
  }))

  it('the list opens sorted by last played, and sorts by title and by difficulty', () => withPage(async ({ p, open, add }) => {
    for (const title of ['beta', 'Alpha', 'Gamma']) {
      await add(title, { metadata: { title, author: 'Ann' } })
      await play(p, open, title)
    }
    await p.evaluate((prefix) => {
      for (const [id, level] of [['history-beta', 5], ['history-Gamma', 2]]) window.localStorage.setItem(`${prefix}difficulty_${id}`, JSON.stringify({ v: 0, data: level }))
    }, GM_PREFIX)
    await openDialog(p)
    assert.deepEqual(await titlesOf(p), ['Gamma', 'Alpha', 'beta'])
    await sortBy(p, 'Title')
    assert.deepEqual(await titlesOf(p), ['Alpha', 'beta', 'Gamma'])
    await sortBy(p, 'Difficulty')
    assert.deepEqual((await rowTexts(p)).map(([title, , , difficulty]) => [title, difficulty]),
      [['beta', 'Logic Masters difficulty 5 of 5'], ['Gamma', 'Logic Masters difficulty 2 of 5'], ['Alpha', null]])
  }))

  it('a row\'s difficulty is five stars, red when rated and blue when only the setter\'s estimate, named in its tooltip and the link\'s name; an unrated row has none', () => withPage(async ({ p, open, add }) => {
    for (const title of ['unrated', 'legacy', 'guessed', 'rated']) {
      await add(title, { metadata: { title, author: 'Ann' } })
      await play(p, open, title)
    }
    await p.evaluate((prefix) => {
      const saved = { 'history-rated': { level: 4, estimated: false }, 'history-guessed': { level: 3, estimated: true }, 'history-legacy': 1 }
      for (const [id, data] of Object.entries(saved)) window.localStorage.setItem(`${prefix}difficulty_${id}`, JSON.stringify({ v: 0, data }))
    }, GM_PREFIX)
    await openDialog(p)
    // Each row's stars as [accessible name, tooltip, [stars, color] of each run], null for none.
    const stars = await p.locator(ROWS).evaluateAll((links) => links.map((link) => {
      const node = link.querySelector('.puzzle-history-difficulty')
      return node && [node.getAttribute('aria-label'), node.title, [...node.children].map((run) => [run.textContent, window.getComputedStyle(run).color])]
    }))
    const red = 'rgb(204, 51, 51)'
    const grey = 'rgb(204, 204, 204)'
    const rated = (level) => `Logic Masters difficulty ${level} of 5`
    assert.deepEqual(stars, [
      [rated(4), rated(4), [['★★★★', red], ['★', grey]]],
      ['Setter\'s estimate: 3 of 5', 'Setter\'s estimate: 3 of 5', [['★★★', 'rgb(65, 138, 175)'], ['★★', 'rgb(179, 211, 228)']]],
      [rated(1), rated(1), [['★', red], ['★★★★', grey]]],
      null
    ])
    assert.equal(await p.locator(ROWS).and(p.getByRole('link', { name: /Logic Masters difficulty 4 of 5/ })).count(), 1)
  }))

  it('on a page Dark Page has darkened, the list keeps its dark text on the dialog\'s white', () => withPage(async ({ p, open }) => {
    await play(p, open, 'first')
    await addScripts(p, ['dark-page.user.js'])
    assert.equal(await p.locator('style[id^=dark-page]').count() > 0, true, 'Dark Page is on')
    await openDialog(p)
    const styleOf = (selector, property) => p.locator(selector).first().evaluate((el, name) => window.getComputedStyle(el)[name], property)
    assert.equal(await styleOf('.dialog', 'backgroundColor'), 'rgb(255, 255, 255)')
    assert.equal(await styleOf(`${PUZZLE_HISTORY_DIALOG} .puzzle-history-title`, 'color'), 'rgb(0, 0, 0)')
    // The file buttons are the link buttons of the rest of the list, on the same white.
    assert.deepEqual(await fileButton(p, 'Save all').evaluate((el) => { const style = window.getComputedStyle(el); return [style.color, style.backgroundColor, style.borderTopWidth] }), ['rgb(106, 27, 154)', 'rgba(0, 0, 0, 0)', '0px'])
  }))

  it('by keyboard alone, the search, the tabs, the sort, a row, Help and Close are all reached and used', () => withPage(async ({ p, open, ids }) => {
    await play(p, open, 'first')
    await openDialog(p)
    const focused = () => p.evaluate(() => document.activeElement.getAttribute('aria-label') ?? document.activeElement.textContent)
    const stops = []
    for (let i = 0; i < 13; i++) {
      await p.keyboard.press('Tab')
      stops.push(await focused())
    }
    const [searchStop, saveAll, loadFile, recent, inProgress, solved, notKnown, older, sort, pick, row, help, close] = stops
    assert.match(pick, /^Select .*live attack/)
    assert.deepEqual([searchStop, saveAll, loadFile, recent, inProgress, solved, notKnown, older, sort, help, close.trim()],
      ['Search title or setter', 'Save all', 'Load a file', 'Recent1', 'In progress1', 'Solved0', 'Not known0', 'Older0', 'Sort by', 'Help', 'Close'])
    assert.match(row, /live attack/)
    await p.locator(`${TAB}`).nth(4).focus()
    await p.keyboard.press('Enter')
    assert.equal(await tab(p, 'Older').getAttribute('aria-pressed'), 'true')
    await p.locator(`${TAB}`).nth(0).focus()
    await p.keyboard.press('Space')
    await p.locator(ROWS).focus()
    await Promise.all([p.waitForURL(`https://sudokupad.app/${ids.first}`), p.keyboard.press('Enter')])
  }))

  it('Help goes to the script\'s old address on the homepage, and an error log takes a line above the bottom row', () => withPage(async ({ p, open }) => {
    await open('first')
    await p.evaluate((key) => window.localStorage.setItem(key, JSON.stringify([{ time: '2026-12-03T00:00:00.000Z', script: 'puzzle-history', version: '1.0.0', sudokupad: '0.616.0', feature: 'planted', url: 'https://sudokupad.app/', message: 'planted', stack: '' }])), ERROR_LOG_KEY)
    await openDialog(p)
    const dialog = p.locator('.dialog')
    const help = dialog.locator('a', { hasText: /^Help$/ })
    assert.equal(await help.getAttribute('href'), 'https://chinstrap45.github.io/sudokupad-scripts/#puzzle-history')
    const close = dialog.locator('.dialog-options button[data-role="save"]')
    const version = dialog.locator('.puzzle-history-version')
    const copyLog = actButton(p, 'copy-error-log')
    const [link, number, button, log] = await Promise.all([help, version, close, copyLog].map((each) => each.boundingBox()))
    assert.match(await version.textContent(), /^v\d+\.\d+\.\d+$/)
    assert.ok(log.y + log.height <= button.y, `the error log is above the bottom row: ${JSON.stringify([log, button])}`)
    assert.ok(link.x + link.width <= number.x && number.x + number.width < button.x, 'Help, the version, then Close')
    assert.ok(link.y < button.y + button.height && button.y < link.y + link.height, 'on one row')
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
    // Its progress went with the site's data, so the puzzle offers it back.
    await startPuzzle(p)
    await p.locator(BAR).waitFor()
    await leaveAndClear(p)
    await open('second')
    await openDialog(p)
    assert.deepEqual(await rowTexts(p), before)
  }))

  it('after its Logic Masters page opens, a puzzle played from its short link shows that difficulty on its row, and another puzzle none', () => withPage(async ({ p, open, ids }) => {
    // Nothing reaches logic-masters.de: the page is synthetic, and every other request to that host is aborted.
    const asked = []
    // The setter's estimate on the first visit of the puzzle page, the players' rating from the next.
    let level = estimate(2)
    await p.route('https://logic-masters.de/**', (route) => {
      asked.push(route.request().url())
      const body = lmdPage({ text: anchor(`https://sudokupad.app/${SHORT_ID}`), ...(level && { level }) })
      return [LMD_PAGE, LMD_OTHER_PAGE].includes(route.request().url()) ? route.fulfill({ contentType: 'text/html; charset=utf-8', body }) : route.abort()
    })
    await p.route(`https://sudokupad.app/api/puzzle/${SHORT_ID}`, (route) => route.fulfill({ contentType: 'text/plain', body: ids.first }))
    await p.goto(LMD_OTHER_PAGE)
    assert.deepEqual(await p.evaluate((prefix) => Object.keys(window.localStorage).filter((key) => key.startsWith(prefix)), GM_PREFIX), [])
    await p.goto(LMD_PAGE)
    // A saved progress on that site is not SudokuPad's, so the script copies nothing there.
    await p.evaluate(() => window.localStorage.setItem('progress_elsewhere', JSON.stringify({ time: 1 })))
    const heldDifficulty = () => p.evaluate((key) => JSON.parse(window.localStorage.getItem(key)).data, `${GM_PREFIX}difficulty_${SHORT_ID}`)
    assert.deepEqual(await heldDifficulty(), { level: 2, estimated: true })
    level = null
    await p.reload({ waitUntil: 'load' })
    assert.deepEqual(await heldDifficulty(), { level: 4, estimated: false })
    // Tampermonkey shares a script's storage across the sites it matches; `withGmStorage` stands in with each site's own localStorage, so carry it over.
    const stored = await p.evaluate((prefix) => Object.entries(window.localStorage).filter(([key]) => key.startsWith(prefix)), GM_PREFIX)
    assert.deepEqual(stored.map(([key]) => key), [`${GM_PREFIX}difficulty_${SHORT_ID}`])
    assert.equal(await p.locator('.dialog, [id^=puzzle-history], [class^=puzzle-history]').count(), 0)
    assert.deepEqual(asked.filter((url) => !url.endsWith('.png') && !url.endsWith('favicon.ico')), [LMD_OTHER_PAGE, LMD_PAGE, LMD_PAGE])
    await p.goto(EMPTY_PAGE)
    await p.evaluate((entries) => entries.forEach(([key, value]) => window.localStorage.setItem(key, value)), stored)

    await play(p, open, 'second')
    await p.goto(`https://sudokupad.app/${SHORT_ID}`, { waitUntil: 'load' })
    await startPuzzle(p)
    await typeDigitKept(p, 1, 2, '5')
    await saveAndCopy(p)
    await openDialog(p)
    assert.deepEqual((await rowTexts(p)).map(([, , state, difficulty]) => [state, difficulty]), [
      ['In progress', 'Logic Masters difficulty 4 of 5'],
      ['In progress', null]
    ])
  }))

  it('a fresh puzzle played and listed within the minute has its row, with no tab switch or page leave', () => withPage(async ({ p, open }) => {
    await open('first')
    await typeDigitKept(p, 1, 2, '5')
    await p.evaluate(() => Framework.app.puzzle.saveProgress(true))
    await openDialog(p)
    assert.deepEqual(await titlesOf(p), ['live attack'])
  }))

  it('opening the list while the bar is up after a move keeps the held copy', () => withPage(async ({ p, open }) => {
    await open('first')
    await typeDigitKept(p, 1, 2, '5')
    await p.evaluate(() => Framework.app.puzzle.saveProgress(true))
    const replay = await replayOf(p, 'first')
    await leaveAndClear(p)
    await open('first')
    await p.locator(BAR).waitFor()
    await typeDigitKept(p, 3, 3, '7')
    await p.evaluate(() => Framework.app.puzzle.saveProgress(true))
    await openDialog(p)
    assert.equal(await copiedReplay(p, 'first'), replay)
  }))

  it('Find missing titles asks SudokuPad only on a press, one request at a time for the rows on screen, and each puzzle once ever', () => withPage(async ({ p, open, add, ids }) => {
    // Eight untitled rows with a short id, newest first: more than the list shows at once.
    const shortids = Array.from({ length: 8 }, (_, i) => `short${i}`)
    await add('gate', { metadata: { title: 'Opened', author: 'Ann' } })
    await add('answer', { metadata: { title: 'Linked rows', author: 'Ravi' } })
    await add('untitled', { metadata: {} })
    const asked = []
    let open1 = 0
    let most = 0
    let failing = true
    await p.route('https://sudokupad.app/api/puzzle/**', async (route) => {
      const shortid = route.request().url().split('/').pop()
      asked.push(shortid)
      most = Math.max(most, ++open1)
      await new Promise((resolve) => setTimeout(resolve, 50))
      open1--
      // short1 has no title, and short2's first request fails.
      if (shortid === 'short2' && failing) {
        failing = false
        return route.fulfill({ status: 500, body: 'no' })
      }
      return route.fulfill({ contentType: 'text/plain', body: shortid === 'short1' ? ids.untitled : ids.answer })
    })
    // The older addresses SudokuPad tries after a failed first one have nothing (#1910).
    await p.route(/^https:\/\/(sudokupad\.svencodes\.com\/ctclegacy|firebasestorage\.googleapis\.com)\//, (route) => route.fulfill({ status: 404, body: 'no' }))
    await play(p, open, 'gate')
    await putShortids(p, shortids)
    await openDialog(p)
    const find = p.locator('.dialog button', { hasText: 'Find missing titles' })
    await find.waitFor()
    // A "nothing happened" window, the one a sleep is for: opening the list asks for nothing.
    await p.waitForTimeout(500)
    assert.deepEqual(asked, [])
    const onScreen = await p.locator(ROWS).evaluateAll((links) => {
      const box = links[0].closest('ul').getBoundingClientRect()
      return links.map((link, i) => ({ i, box: link.getBoundingClientRect() })).filter((row) => row.box.top < box.bottom - 1 && row.box.bottom > box.top + 1).map((row) => row.i)
    })
    // The first row is the opened puzzle, which has its title.
    const due = onScreen.filter((i) => i > 0).map((i) => `short${i - 1}`)
    assert.ok(due.length >= 3 && due.length < shortids.length, `some rows are off screen: ${due}`)
    await find.click()
    assert.deepEqual(await settle(() => asked.length, due.length), due.length)
    // A "nothing happened" window, the one a sleep is for: no row off screen is asked.
    await p.waitForTimeout(500)
    assert.deepEqual(asked, due)
    assert.equal(most, 1)
    const rows = await rowTexts(p)
    assert.deepEqual(rows.slice(1, 4).map(([title, setter, state]) => [title, setter, state]), [
      ['Linked rows', 'by Ravi', 'Not known'],
      ['Unknown puzzle', 'short1', 'Not known'],
      ['Unknown puzzle', 'short2 (title not found)', 'Not known']
    ])

    // Closing the list and opening it again tries the failed one again, among the rows asked before, and the next press goes on to those not on screen then.
    await closeDialogWith(p, 'Close', PUZZLE_HISTORY_DIALOG)
    await p.locator('.dialog').waitFor({ state: 'detached' })
    await openDialog(p)
    asked.length = 0
    await find.click()
    assert.deepEqual(await settle(() => asked.join(), 'short2'), 'short2')
    for (let i = 0; i < 4 && await find.isVisible(); i++) {
      const before = asked.length
      await find.click()
      // The press has asked, and then nothing more is asked or in flight.
      await settle(() => asked.length > before, true)
      await stable(() => [asked.length, open1])
    }
    const expected = ['short2', ...shortids.filter((shortid) => !due.includes(shortid))]
    assert.deepEqual(await settle(() => asked.join(), expected.join()), expected.join())
    assert.equal(await settle(() => find.isVisible(), false), false)
  }))

  // The three addresses SudokuPad's own loader tries, answered here so nothing reaches the network (#1910). Each table maps a short id to a puzzle's text; an id it lacks gets a 404.
  // Returns the short ids asked at each address, in order.
  async function answerEveryAddress (p, { api = {}, proxy = {}, firebase = {} }) {
    const asked = { api: [], proxy: [], firebase: [] }
    const answer = (name, table) => (route) => {
      const shortid = decodeURIComponent(route.request().url().split('/').pop().split('?')[0])
      asked[name].push(shortid)
      return table[shortid] === undefined ? route.fulfill({ status: 404, body: 'no' }) : route.fulfill({ contentType: 'text/plain', body: table[shortid] })
    }
    await p.route('https://sudokupad.app/api/puzzle/**', answer('api', api))
    await p.route('https://sudokupad.svencodes.com/ctclegacy/**', answer('proxy', proxy))
    await p.route('https://firebasestorage.googleapis.com/**', answer('firebase', firebase))
    return asked
  }
  // Gives each short id a saved progress of its own, newest first, so the list has a row for it.
  const putShortids = (p, shortids) => p.evaluate(([prefix, list]) => list.forEach((shortid, i) => {
    const time = Date.now() - (i + 1) * 1000
    window.localStorage.setItem(`${prefix}progress_long-${i}`, JSON.stringify({ v: 0, data: { text: JSON.stringify({ time, shortid }), time } }))
  }), [GM_PREFIX, shortids])
  const NOT_FOUND_NOTE = 'title not found'

  it('Find missing titles names a puzzle whose title is only in its cages, and one only an older address answers; the older addresses are asked only after the first failed (#1910)', () => withPage(async ({ p, open, add, ids }) => {
    await add('gate', { metadata: { title: 'Opened', author: 'Ann' } })
    await add('caged', { metadata: {}, cages: [{ value: 'title: Caged title' }, { value: 'author: Cora' }] })
    await add('metadata', { metadata: { title: 'From metadata', author: 'Meta' } })
    const asked = await answerEveryAddress(p, { api: { cage1: ids.caged, plain1: ids.metadata }, proxy: { older1: ids.metadata } })
    await play(p, open, 'gate')
    await putShortids(p, ['cage1', 'older1', 'plain1'])
    await openDialog(p)
    await p.locator('.dialog button', { hasText: 'Find missing titles' }).click()
    assert.equal(await settle(async () => (await titlesOf(p)).includes('Unknown puzzle'), false), false)
    assert.deepEqual((await rowTexts(p)).slice(1).map(([title, setter]) => [title, setter]), [['Caged title', 'by Cora'], ['From metadata', 'by Meta'], ['From metadata', 'by Meta']])
    assert.deepEqual(asked, { api: ['cage1', 'older1', 'plain1'], proxy: ['older1'], firebase: [] })
  }))

  it('Find missing titles says in the row that a puzzle could not be named, skips it at later presses and goes on to the rows not tried yet; closing the list and opening it tries it again (#1910)', () => withPage(async ({ p, open, add, ids }) => {
    await add('gate', { metadata: { title: 'Opened', author: 'Ann' } })
    const shortids = Array.from({ length: 10 }, (_, i) => `miss${i}`)
    const asked = await answerEveryAddress(p, {})
    await play(p, open, 'gate')
    await putShortids(p, shortids)
    await openDialog(p)
    const find = p.locator('.dialog button', { hasText: 'Find missing titles' })
    await find.waitFor()
    const onScreen = await p.locator(ROWS).evaluateAll((links) => {
      const box = links[0].closest('ul').getBoundingClientRect()
      return links.map((link, i) => ({ i, box: link.getBoundingClientRect() })).filter((row) => row.box.top < box.bottom - 1 && row.box.bottom > box.top + 1).map((row) => row.i)
    })
    const due = onScreen.filter((i) => i > 0).map((i) => `miss${i - 1}`)
    assert.ok(due.length >= 3 && due.length < shortids.length, `some rows are off screen: ${due}`)
    const texts = async () => (await rowTexts(p)).slice(1).map(([title, setter]) => [title, setter])
    let presses = 0
    for (; presses < 10 && await find.isVisible(); presses++) {
      const before = asked.api.length
      await find.click()
      // The press has asked, and then nothing more is asked.
      await settle(() => asked.api.length > before, true)
      await stable(() => asked.api.length)
      if (presses === 0) {
        assert.deepEqual(asked.api, due, 'the first press asks the rows on screen')
        assert.deepEqual((await texts()).slice(0, due.length), due.map((shortid) => ['Unknown puzzle', `${shortid} (${NOT_FOUND_NOTE})`]), 'each says so')
        assert.deepEqual((await texts()).slice(due.length).map(([, setter]) => setter), shortids.slice(due.length), 'the rows not asked say nothing')
      }
    }
    assert.deepEqual(asked.api, shortids, 'every row is asked once, in the list\'s order')
    assert.equal(await find.isVisible(), false)
    assert.deepEqual((await texts()).map(([, setter]) => setter), shortids.map((shortid) => `${shortid} (${NOT_FOUND_NOTE})`))
    // Each failed row was tried at the three addresses.
    assert.deepEqual([asked.proxy.length, asked.firebase.length], [10, 10])
    // The rows are read again after a removal and its Undo, and the failed ones stay failed.
    await p.locator(PICKS).nth(0).click()
    await barButton(p, 'Remove 1').click()
    await p.locator(REMOVED_TEXT).getByRole('button', { name: 'Undo' }).click()
    assert.deepEqual((await texts()).map(([, setter]) => setter), shortids.map((shortid) => `${shortid} (${NOT_FOUND_NOTE})`))
    assert.equal(await find.isVisible(), false)
    await closeDialogWith(p, 'Close', PUZZLE_HISTORY_DIALOG)
    await p.locator('.dialog').waitFor({ state: 'detached' })
    await openDialog(p)
    assert.deepEqual((await texts()).map(([, setter]) => setter), shortids)
    asked.api.length = 0
    await find.click()
    assert.deepEqual(await settle(() => asked.api.join(), due.join()), due.join())
  }))

  it('solving a puzzle marks its row solved', () => withPage(async ({ p, open, add }) => {
    await add('solve', NEARLY_SOLVED)
    await open('solve')
    await solve(p)
    await openDialog(p)
    assert.equal((await statesOf(p))[0], 'Solved')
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
    assert.equal((await statesOf(p))[0], 'Solved')
  }))

  it('a dialog that does not claim a solve does not mark the row solved', () => withPage(async ({ p, open, add }) => {
    // No solution, no regions and two givens of one digit in the first row, so SudokuPad passes the full grid without calling it solved.
    await add('clash', { regions: [], givens: CLASSIC_GIVENS_BUT_ONE.map(([r, c, v]) => [r, c, r === 0 && c === 0 ? Number(CLASSIC_SOLUTION[1]) : v]) })
    await open('clash')
    await typeDigit(p, 0, 2, CLASSIC_SOLUTION[2])
    await p.locator('.dialog', { hasText: 'let you do that' }).waitFor()
    await closeDialogWith(p, 'OK', '.dialog')
    await saveAndCopy(p)
    await openDialog(p)
    assert.equal((await statesOf(p))[0], 'In progress')
  }))

  it('added to a page whose solved puzzle is already up, it records the title and the solved mark', () => withPage(async ({ p, open, add }) => {
    await add('solve', NEARLY_SOLVED)
    await open('solve')
    await solve(p)
    await p.evaluate((prefix) => window.localStorage.removeItem(`${prefix}record_history-solve`), GM_PREFIX)
    // A second page of the same site has no script at load, so it is added once the "already solved" dialog is up.
    const { p: late, errors } = await newPage(p.context())
    await answerTagManager(late)
    await late.goto(p.url(), { waitUntil: 'load' })
    await late.locator('.dialog', { hasText: 'already solved this puzzle' }).waitFor()
    await addScripts(late, ['puzzle-history.user.js'])
    await closeDialogWith(late, 'View Solution', '.dialog')
    await openDialog(late)
    assert.deepEqual((await rowTexts(late)).map(([title, setter, state]) => [title, setter, state]), [['Nearly solved', 'by Sol', 'Solved']])
    assert.deepEqual(errors, [])
  }))

  it('reloading a solved puzzle that shows "already solved" marks its row solved', () => withPage(async ({ p, open, add }) => {
    await add('solve', NEARLY_SOLVED)
    await open('solve')
    await solve(p)
    // The solve's own mark is dropped, as for a puzzle solved before the script recorded any, so only the reload's dialog can mark it.
    await p.evaluate((prefix) => {
      window.localStorage.removeItem(`${prefix}record_history-solve`)
      Framework.setSetting('hidesolved', true)
    }, GM_PREFIX)
    await p.reload({ waitUntil: 'load' })
    const solved = p.locator('.dialog', { hasText: 'already solved this puzzle' })
    await solved.waitFor()
    await closeDialogWith(p, 'View Solution', '.dialog')
    await openDialog(p)
    assert.equal((await statesOf(p))[0], 'Solved')
  }))

  it('after a move, leaving and clearing the site, the puzzle offers the bar and Restore brings back the replay and the note', () => withPage(async ({ p, open }) => {
    await open('first')
    await typeDigitKept(p, 1, 2, '5')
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
    await typeDigitKept(p, 1, 2, '5')
    await p.evaluate(() => Framework.app.puzzle.saveProgress(true))
    const replay = await replayOf(p, 'first')
    await leaveAndClear(p)
    await open('first')
    await p.locator(BAR).waitFor()
    const moveAndHide = async (digit) => {
      await typeDigitKept(p, 3, 3, digit)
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
    await typeDigitKept(p, 1, 2, '5')
    await p.evaluate(() => Framework.app.puzzle.saveProgress(true))
    const replay = await replayOf(p, 'first')
    await leaveAndClear(p)
    await open('first')
    await p.locator(BAR).waitFor()
    await typeDigitKept(p, 3, 3, '7')
    await p.evaluate(() => Framework.app.puzzle.saveProgress(true))
    await Promise.all([p.waitForEvent('load'), p.locator(BAR).getByRole('button', { name: 'Restore' }).click()])
    await startPuzzle(p)
    assert.equal(await settle(() => digitAt(p, 1, 2), '5'), '5')
    assert.equal(await digitAt(p, 3, 3), undefined)
    assert.equal(await copiedReplay(p, 'first'), replay)
  }))

  it('a dismissed offer does not come back for the same copy', () => withPage(async ({ p, open }) => {
    await open('first')
    await typeDigitKept(p, 1, 2, '5')
    await leaveAndClear(p)
    await open('first')
    await p.locator(BAR).getByRole('button', { name: 'Dismiss' }).click()
    await p.reload({ waitUntil: 'load' })
    await startPuzzle(p)
    // A "nothing happened" window, as below.
    await p.waitForTimeout(500)
    assert.equal(await p.locator(BAR).count(), 0)
  }))

  it('a puzzle that has its progress is offered nothing', () => withPage(async ({ p, open }) => {
    await open('first')
    await typeDigitKept(p, 1, 2, '5')
    // The digit is on the board and saved before the reload: Firefox does not always run SudokuPad's save on leaving when it is loaded.
    assert.equal(await settle(() => digitAt(p, 1, 2), '5'), '5')
    await saveAndCopy(p)
    await p.reload({ waitUntil: 'load' })
    await startPuzzle(p)
    assert.equal(await settle(() => digitAt(p, 1, 2), '5'), '5')
    // The offer is made as the script starts, so by now it would be up: a "nothing happened" window.
    await p.waitForTimeout(500)
    assert.equal(await p.locator(BAR).count(), 0)
  }))
})

const TOP_BUTTON = '.topbar .puzzle-history-top-button'
const WIDE = { width: 1280, height: 800 }
// Narrower than the menu, the "Play in SudokuPad" link, the words and the timer need together.
const NARROW = { width: 480, height: 800 }

// What the top bar shows of the button: whether its words are out, its tooltip and name, and whatever of the bar lies over another part of it.
const topBar = (p) => p.evaluate((selector) => {
  const button = document.querySelector(selector)
  const bar = button.parentElement
  const box = (el) => el.getBoundingClientRect()
  const mine = box(button)
  const others = [...bar.querySelectorAll('*')].filter((el) => !button.contains(el) && !el.contains(button) && box(el).width > 0)
  return {
    words: button.querySelector('span').getBoundingClientRect().width > 0,
    title: button.title,
    name: button.getAttribute('aria-label'),
    overlaps: others.filter((el) => box(el).right > mine.left + 0.5 && box(el).left < mine.right - 0.5).map((el) => el.outerHTML.slice(0, 60)),
    inside: mine.left >= 0 && mine.right <= window.innerWidth && mine.top >= box(bar).top && mine.bottom <= box(bar).bottom
  }
}, TOP_BUTTON)

// A page past Start Puzzle with Puzzle History alone, `before` run ahead of it.
/** @param {(p: Page) => unknown} body @param {import('../session.mjs').OpenOptions & { before?: Array<string | { code: string }> }} [options] */
async function withButton (body, { before = [], ...options } = {}) {
  const { context, p, errors } = await openWith(browser(), [...before, 'puzzle-history.user.js'], options)
  try {
    await body(p)
    assert.deepEqual(errors, [])
  } finally {
    await context.close()
  }
}

describe('Puzzle History: the button by the timer', { concurrency: 3 }, () => {
  it('sits directly left of the timer, outside it, and a press opens the list without pausing the timer', () => withButton(async (p) => {
    const place = await p.locator(TOP_BUTTON).evaluate((button) => ({
      next: button.nextElementSibling?.className,
      gap: button.nextElementSibling.getBoundingClientRect().left - button.getBoundingClientRect().right,
      // SudokuPad fills every SVG path in its top bar.
      fills: [...new Set([...button.querySelectorAll('svg, svg *')].map((el) => window.getComputedStyle(el).fill))]
    }))
    assert.deepEqual([place.next, place.gap >= 0 && place.gap <= 20, place.fills], ['game-clock', true, ['none']], `gap ${place.gap}`)
    const paused = () => p.evaluate(() => Boolean(document.querySelector('.game-clock').closest('.paused')) || document.querySelector('.dialog-overlay')?.textContent.includes('paused'))
    await p.locator(TOP_BUTTON).click()
    await p.locator(PUZZLE_HISTORY_DIALOG).waitFor()
    assert.equal(await paused(), false)
    await closeDialogWith(p, 'Close', PUZZLE_HISTORY_DIALOG)
    await p.locator('.dialog').waitFor({ state: 'detached' })
    // The press that does pause, so the check above can fail.
    await p.locator('.game-clock').click()
    assert.equal(await settle(async () => Boolean(await paused()), true), true)
  }))

  it('Enter on the focused button opens the list and does not check the puzzle', () => withButton(async (p) => {
    await p.locator(TOP_BUTTON).focus()
    await p.keyboard.press('Enter')
    await p.locator(PUZZLE_HISTORY_DIALOG).waitFor()
    assert.equal(await p.locator('.dialog').count(), 1)
  }))

  it('stays with SudokuPad\'s Hide Timer on', () => withButton(async (p) => {
    await p.evaluate(() => Framework.setSetting('hidetimer', true))
    await p.locator('.game-clock').waitFor({ state: 'hidden' })
    assert.equal(await p.locator(TOP_BUTTON).isVisible(), true)
    const { inside, overlaps } = await topBar(p)
    assert.deepEqual([inside, overlaps], [true, []])
    await p.locator(TOP_BUTTON).click()
    await p.locator(PUZZLE_HISTORY_DIALOG).waitFor()
  }))

  it('shows its words where there is room, and only the icon, named, where there is none', () => withButton(async (p) => {
    const wide = { words: true, title: '', name: 'Puzzle History', overlaps: [], inside: true }
    const narrow = { words: false, title: 'Puzzle History', name: 'Puzzle History', overlaps: [], inside: true }
    assert.deepEqual(await topBar(p), wide)
    await p.setViewportSize(NARROW)
    assert.deepEqual(await settle(() => topBar(p), narrow), narrow)
    await p.setViewportSize(WIDE)
    assert.deepEqual(await settle(() => topBar(p), wide), wide)
  }, { contextOptions: { viewport: WIDE } }))

  it('turned off by the guard, leaves the copies running', () => withButton(async (p) => {
    await p.locator('#sudokupad-scripts-notices [data-script]').filter({ hasText: 'top bar button is off' }).waitFor()
    assert.equal(await p.locator('.puzzle-history-top-button').count(), 0)
    await typeDigitKept(p, 1, 2, '5')
    await saveAndCopy(p)
    assert.equal(await p.evaluate((prefix) => Object.keys(window.localStorage).some((key) => key.startsWith(`${prefix}progress_`)), GM_PREFIX), true)
  }, {
    before: [{ code: 'document.querySelector(\'.game-clock\').classList.replace(\'game-clock\', \'moved-clock\')' }],
    expectedSkips: [/^puzzle-history: top bar button skipped/]
  }))

  for (const [answer, dialogs] of /** @type {const} */ ([['Open Puzzle History', 1], ['Dismiss', 0]])) {
    it(`a first run shows a bar pointing at the button, and after ${answer} it never returns`, async () => {
      const { context, p, errors } = await openFresh(browser(), ['puzzle-history.user.js'])
      try {
        const bar = p.locator(WELCOME_BAR)
        await bar.waitFor({ state: 'visible' })
        assert.equal(await bar.locator('span').textContent(), 'Puzzle History is on. The Puzzle History button by the timer lists your puzzles.')
        await bar.getByRole('button', { name: answer }).click()
        await bar.waitFor({ state: 'detached' })
        await p.locator(PUZZLE_HISTORY_DIALOG).waitFor({ state: dialogs ? 'visible' : 'detached' })
        await reloadWith(p, [])
        await assertNoBar(p)
        assert.deepEqual(errors, [])
      } finally {
        await closeRouted(context)
      }
    })
  }
})

// Puzzle History with its warning and limit, in bytes, made small.
const smallLimits = (warn, limit) => {
  const code = scriptSource('puzzle-history.user.js')
  const small = code.replace('WARN_BYTES = 40 * 1e3 * 1e3', `WARN_BYTES = ${warn}`).replace('LIMIT_BYTES = 50 * 1e3 * 1e3', `LIMIT_BYTES = ${limit}`)
  assert.equal(small.includes(`WARN_BYTES = ${warn};`) && small.includes(`LIMIT_BYTES = ${limit};`), true, 'both numbers are replaced')
  return { code: small }
}
// A tab switch away and back: the copy run a hidden page makes, which draws the picture too, with SudokuPad's progress saved first.
const hideAndShow = (p) => p.evaluate(() => {
  Framework.app.puzzle.saveProgress(true)
  for (const hidden of [true, false]) {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden })
    document.dispatchEvent(new Event('visibilitychange'))
  }
})
const pictureKey = (name) => `${GM_PREFIX}picture_history-${name}`
const pictureUrl = async (p, name) => JSON.parse(await saved(p, pictureKey(name)) ?? 'null')?.data.url
// Draws now and waits for the picture, which replaces `before` when one is named.
async function drawn (p, name, before) {
  await hideAndShow(p)
  const fresh = async () => { const url = await pictureUrl(p, name); return url !== undefined && url !== before }
  assert.equal(await settle(fresh, true), true, `a picture of ${name} is drawn`)
  return pictureUrl(p, name)
}
// A "nothing happened" window for a draw that must not save.
async function drawAttempt (p) {
  await hideAndShow(p)
  await p.waitForTimeout(700)
}
const pixelsOf = (p, url) => decode(p, Buffer.from(url.split(',')[1], 'base64'))
// How many pixels of the middle of a cell are darker than `under` in red, in a picture whose frame is the grid. A given is black; a digit
// typed is blue and, this small, pale, so it is asked for with a higher `under`, above the fog's gray.
function ink ({ width, data }, row, col, { rows = 9, cols = 9, under = 140 } = {}) {
  const cell = width / Math.max(rows, cols)
  const [left, top] = [(width - cols * cell) / 2, (width - rows * cell) / 2]
  let dark = 0
  for (let y = Math.ceil(top + (row + 0.2) * cell); y < top + (row + 0.8) * cell; y++) {
    for (let x = Math.ceil(left + (col + 0.2) * cell); x < left + (col + 0.8) * cell; x++) if (data[(y * width + x) * 4] < under) dark++
  }
  return dark
}

// Two fog puzzles with a tenth column outside the sudoku, alike in all but what the fog hides: given digits, a line, a cage with its sum
// and a clue outside the sudoku.
const FOG_SHARED = {
  rows: 9,
  cols: 10,
  regions: puzzleData().regions,
  foglight: [[0, 0], [0, 1], [1, 0], [1, 1]]
}
const SHARED_GIVENS = [[0, 0, 5], [2, 2, 8]]
const fogTwin = ({ givens, line, cage, sum, clueRow, clue }) => ({
  ...FOG_SHARED,
  givens: [...SHARED_GIVENS, ...givens],
  lines: [{ wayPoints: line, color: '#d22', thickness: 12 }],
  cages: [{ cells: cage, value: sum }],
  overlays: [{ center: [clueRow, 9.5], text: clue, width: 0.9, height: 0.9, fontSize: 36 }]
})
const TWINS = {
  one: fogTwin({ givens: [[5, 5, 1], [8, 8, 2]], line: [[6.5, 0.5], [8.5, 2.5]], cage: [[6, 4], [6, 5]], sum: '13', clueRow: 6.5, clue: '17' }),
  two: fogTwin({ givens: [[5, 6, 9], [7, 7, 3]], line: [[5.5, 8.5], [8.5, 5.5]], cage: [[8, 0], [8, 1]], sum: '9', clueRow: 7.5, clue: '22' })
}
// The fog fades for a moment after a digit, and no picture is drawn while it does: waits until it has not been fading for two frames.
const fogSettled = (p) => p.waitForFunction(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(Framework.features.fog.rafId === undefined)))))
// The pixels of two pictures, which a mismatch is told by their count: `assert.deepEqual` of two buffers this size hangs on a difference.
function assertSamePixels (a, b, what) {
  assert.deepEqual([a.width, a.height], [b.width, b.height], `${what}: the pictures have the same size`)
  let differing = 0
  for (let i = 0; i < a.data.length; i++) if (a.data[i] !== b.data[i]) differing++
  assert.equal(differing, 0, `${what}: ${differing} of ${a.data.length} bytes differ`)
}
// Each twin opened with a center mark, which lifts no fog, then a digit, which lights the cells around it.
async function twinPictures (p, open, add) {
  const pictures = {}
  for (const [name, data] of Object.entries(TWINS)) {
    await add(name, data)
    await open(name)
    await clickCell(p, 1, 1)
    await pickTool(p, 'centre')
    await p.keyboard.press('4')
    const before = await drawn(p, name)
    await pickTool(p, 'normal')
    await typeDigit(p, 3, 3, '7')
    await fogSettled(p)
    const after = await drawn(p, name, before)
    pictures[name] = { before: await pixelsOf(p, before), after: await pixelsOf(p, after) }
  }
  return pictures
}

describe('Puzzle History: board pictures', { concurrency: 3 }, () => {
  it('after a move the open puzzle\'s row shows its board with that digit, drawn and shown with no request', () => withPage(async ({ p, open }) => {
    await open('first')
    await typeDigit(p, 4, 4, '5')
    await p.evaluate(() => Framework.app.puzzle.saveProgress(true))
    const asked = []
    // SudokuPad's own analytics load whenever they like, and the harness answers them.
    p.on('request', (request) => { if (/^https?:/.test(request.url()) && !/googletagmanager|cookiebot|plausible/.test(request.url())) asked.push(request.url()) })
    await openDialog(p)
    const picture = p.locator(`${ROWS} .puzzle-history-picture img`)
    await picture.waitFor()
    const pixels = await pixelsOf(p, await picture.getAttribute('src'))
    assert.deepEqual([pixels.width, pixels.height, ink(pixels, 4, 4, { under: 210 }) > 3, ink(pixels, 4, 5, { under: 210 })], [96, 96, true, 0])
    assert.deepEqual(asked, [])
    const values = await p.evaluate((prefix) => Object.entries(window.localStorage).filter(([key]) => key.startsWith(prefix)).map(([, value]) => value), GM_PREFIX)
    assert.equal(values.some((value) => value.includes('<svg')), false, 'no SVG is stored')
    assert.match(await pictureUrl(p, 'first'), /^data:image\/(webp|png);base64,/)
  }))

  it('fog: twins that differ only in what the fog hides have the same picture, before and after a digit lifts some fog', () => withPage(async ({ p, open, add }) => {
    const { one, two } = await twinPictures(p, open, add)
    assertSamePixels(one.before, two.before, 'before')
    assertSamePixels(one.after, two.after, 'after')
    const size = { cols: 10 }
    // The lit given is drawn, and the given at row 3, column 3 only once the digit lights it.
    // A digit this small is pale, and a lit cell is white, so anything under 230 there is drawn. The fogged cell is read for black alone.
    const lit = { ...size, under: 230 }
    assert.deepEqual([ink(one.before, 0, 0, lit) > 3, ink(one.before, 2, 2, size), ink(one.after, 2, 2, lit) > 3, ink(one.after, 3, 3, lit) > 3], [true, 0, true, true])
  }))

  it('fog: a board with part of the fog missing, or one still fading, gets no picture', () => withPage(async ({ p, open, add }) => {
    await add('one', TWINS.one)
    await open('one')
    await typeDigit(p, 3, 3, '7')
    await fogSettled(p)
    // Each leaves the fog short of one part, and returns what puts it back.
    const breaks = [
      () => { const layer = document.querySelector('#svgrenderer #arrows'); layer.removeAttribute('mask'); window.__mend = () => layer.setAttribute('mask', 'url(#fog-mask-fog)') },
      () => { const cover = document.querySelector('#svgrenderer #fog-fogcover'); const parts = [...cover.children]; cover.replaceChildren(); window.__mend = () => cover.append(...parts) },
      () => { const cell = Framework.app.puzzle.cells[80]; delete cell.hideclue; window.__mend = () => { cell.hideclue = true } },
      () => { Framework.features.fog.rafId = 1; window.__mend = () => { Framework.features.fog.rafId = undefined } }
    ]
    for (const broken of breaks) {
      await p.evaluate(broken)
      await drawAttempt(p)
      assert.equal(await pictureUrl(p, 'one'), undefined, String(broken))
      await p.evaluate(() => window.__mend())
    }
    await drawn(p, 'one')
  }))

  it('the solution stored with a puzzle changes nothing in its picture', () => withPage(async ({ p, open, add }) => {
    const pictures = []
    for (const [name, metadata] of [['plain', {}], ['solved', { solution: CLASSIC_SOLUTION }]]) {
      await add(name, { givens: CLASSIC_GIVENS_BUT_ONE.slice(0, 30), metadata })
      await open(name)
      await typeDigit(p, 8, 8, '9')
      pictures.push(await pixelsOf(p, await drawn(p, name)))
    }
    assertSamePixels(pictures[0], pictures[1], 'plain and solved')
  }))

  it('drawing a picture leaves the board as it was, and draws again only when the progress changed', () => withPage(async ({ p, open }) => {
    await open('first')
    await typeDigit(p, 4, 4, '5')
    await p.evaluate(() => {
      const draw = PuzzleTools.puzzleToSvg
      window.__draws = 0
      PuzzleTools.puzzleToSvg = (options) => { window.__draws++; return draw(options) }
    })
    const board = async () => [await p.locator('#svgrenderer').evaluate((svg) => [[...svg.attributes].map((a) => `${a.name}=${a.value}`).sort(), svg.innerHTML]), (await p.locator('#svgrenderer').screenshot()).toString('base64')]
    const before = await board()
    const picture = await drawn(p, 'first')
    assert.deepEqual(await board(), before)
    await drawAttempt(p)
    assert.equal(await p.evaluate(() => window.__draws), 1)
    await typeDigit(p, 4, 5, '6')
    await drawn(p, 'first', picture)
    assert.equal(await p.evaluate(() => window.__draws), 2)
  }))

  it('a fog that starts to fade while the board is being serialized gets no picture', () => withPage(async ({ p, open, add }) => {
    await add('one', TWINS.one)
    await open('one')
    await typeDigit(p, 3, 3, '7')
    await fogSettled(p)
    await p.evaluate(() => {
      const draw = PuzzleTools.puzzleToSvg
      window.__restore = () => { PuzzleTools.puzzleToSvg = draw }
      PuzzleTools.puzzleToSvg = async (options) => {
        const text = await draw(options)
        Framework.features.fog.rafId = 1
        return text
      }
    })
    await drawAttempt(p)
    assert.equal(await pictureUrl(p, 'one'), undefined)
    await p.evaluate(() => { window.__restore(); Framework.features.fog.rafId = undefined })
    await drawn(p, 'one')
  }))

  it('a copy made as the page is left does not wait for a picture', () => withPage(async ({ p, open }) => {
    await open('first')
    await p.evaluate(() => {
      window.__draws = 0
      PuzzleTools.puzzleToSvg = () => { window.__draws++; return new Promise(() => {}) }
    })
    await typeDigit(p, 4, 4, '5')
    await saveAndCopy(p)
    assert.deepEqual([await copiedReplay(p, 'first'), await p.evaluate(() => window.__draws)], [await replayOf(p, 'first'), 0])
  }))

  // A decode the page's leaving aborts fails as Chrome fails it: an EncodingError.
  const failDecodes = (p) => p.evaluate(() => {
    window.Image.prototype.decode = () => Promise.reject(new DOMException('The source image cannot be decoded.', 'EncodingError'))
  })
  const errorLogOf = async (p) => JSON.parse(await saved(p, ERROR_LOG_KEY) ?? '[]')

  it('a picture whose decode is aborted as the page is left logs nothing', () => withPage(async ({ p, open }) => {
    await open('first')
    await typeDigitKept(p, 1, 2, '5')
    await failDecodes(p)
    // The page is hidden for good, as one being left is.
    await p.evaluate(() => {
      Framework.app.puzzle.saveProgress(true)
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })
      document.dispatchEvent(new Event('visibilitychange'))
    })
    // A "nothing happened" window, as drawAttempt's: a draw that fails logs within it.
    await p.waitForTimeout(700)
    assert.deepEqual(await errorLogOf(p), [])
    assert.equal(await pictureUrl(p, 'first'), undefined)
  }))

  it('a picture that cannot be decoded on a page that stays open is logged, and the pictures turn off', () => withPage(async ({ p, open }) => {
    await open('first')
    await typeDigitKept(p, 1, 2, '5')
    await failDecodes(p)
    await hideAndShow(p)
    assert.equal(await settle(async () => (await errorLogOf(p)).length, 1), 1)
    assert.deepEqual((await errorLogOf(p)).map(({ feature, message }) => [feature, message]), [['board pictures', 'The source image cannot be decoded.']])
  }, { expectedSkips: [/board pictures skipped because SudokuPad changed: EncodingError/] }))

  it('a puzzle in Older has its picture deleted, and opening it draws a new one', () => withPage(async ({ p, open }) => {
    await open('first')
    await typeDigitKept(p, 4, 4, '5')
    await drawn(p, 'first')
    await p.goto(EMPTY_PAGE)
    await backdate(p, 'first', 91)
    await open('second')
    assert.equal(await settle(() => pictureUrl(p, 'first'), undefined), undefined)
    await open('first')
    await drawn(p, 'first')
  }))

  it('past the warning size the list says so and no picture is saved, while copies are', () => withPage(async ({ p, open }) => {
    await open('first')
    await p.evaluate((prefix) => window.localStorage.setItem(`${prefix}filler`, JSON.stringify('x'.repeat(30000))), GM_PREFIX)
    await p.reload({ waitUntil: 'load' })
    await startPuzzle(p)
    await typeDigit(p, 4, 4, '5')
    await drawAttempt(p)
    assert.deepEqual([await pictureUrl(p, 'first'), await copiedReplay(p, 'first')], [undefined, await replayOf(p, 'first')])
    await openDialog(p)
    assert.match(await p.locator(`${PUZZLE_HISTORY_DIALOG} .puzzle-history-storage`).textContent(), /^Puzzle History holds \d+ MB\. All your Tampermonkey scripts share about 64 MB in Chrome.*save older puzzles to a file, then remove them\.$/)
  }, { scripts: [smallLimits(20000, 1000000)] }))

  it('at the limit a copy is refused and said once, nothing held changes, and once there is room the next run takes it', () => withPage(async ({ p, open }) => {
    await open('first')
    await p.evaluate((prefix) => window.localStorage.setItem(`${prefix}filler`, JSON.stringify('x'.repeat(30000))), GM_PREFIX)
    await p.reload({ waitUntil: 'load' })
    await startPuzzle(p)
    const held = () => p.evaluate((prefix) => Object.keys(window.localStorage).filter((key) => key.startsWith(prefix)).sort().map((key) => [key, window.localStorage.getItem(key)]), GM_PREFIX)
    const before = await held()
    await typeDigit(p, 4, 4, '5')
    await hideAndShow(p)
    await hideAndShow(p)
    const bar = p.locator('.puzzle-history-full-bar')
    await bar.waitFor()
    assert.equal(await bar.count(), 1)
    assert.match(await bar.textContent(), /no longer being backed up.*Remove old puzzles in Puzzle History/)
    assert.deepEqual(await held(), before)
    await bar.getByRole('button', { name: 'Open Puzzle History' }).click()
    assert.match(await p.locator(`${PUZZLE_HISTORY_DIALOG} .puzzle-history-storage`).textContent(), /no longer being backed up/)
    await closeDialogWith(p, 'Close', PUZZLE_HISTORY_DIALOG)
    // Room is made as another tab would make it: this one adds up again when it is next looked at.
    await p.evaluate((prefix) => { window.localStorage.removeItem(`${prefix}filler`); window.dispatchEvent(new Event('focus')) }, GM_PREFIX)
    // A copy run with nothing newly saved: what was refused is taken for that alone.
    await p.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide')))
    assert.equal(await copiedReplay(p, 'first'), await replayOf(p, 'first'))
  }, { scripts: [smallLimits(20000, 20000)] }))
})

const PICKS = `${PUZZLE_HISTORY_DIALOG} .puzzle-history-pick`
const BAR_SELECTOR = `${PUZZLE_HISTORY_DIALOG} .puzzle-history-bar`
const bar = (p) => p.locator(BAR_SELECTOR)
const listTop = (p) => p.locator(`${PUZZLE_HISTORY_DIALOG} ul`).evaluate((list) => list.getBoundingClientRect().top)
const ticked = (p) => p.locator(PICKS).evaluateAll((boxes) => boxes.flatMap((box, i) => (box.checked ? [i] : [])))
const barButton = (p, name) => bar(p).getByRole('button', { name })
// The open puzzle's record is made again as it loads, whenever that is, so a check of what a reload brings back leaves it out.
const withoutRecord = (keys) => keys.filter((key) => !key.startsWith('record_'))
const gmKeysOf = (p, name) => p.evaluate(([prefix, id]) => Object.keys(window.localStorage).filter((key) => key.startsWith(prefix) && key.includes(id)).map((key) => key.slice(prefix.length)).sort(), [GM_PREFIX, `history-${name}`])
const siteKeysOf = (p, name) => p.evaluate((id) => Object.keys(window.localStorage).filter((key) => !key.startsWith('__gm__:') && key.includes(id)).sort(), `history-${name}`)
const REMOVED_TEXT = '.puzzle-history-removed'
// A solved puzzle with a note and a drawn picture, played and copied.
async function playSolvedWithNote (p, open, add) {
  await add('solve', NEARLY_SOLVED)
  await open('solve')
  await placeNote(p, [2.5, 2.5], '15')
  await pickTool(p, 'normal')
  await solve(p)
  await drawn(p, 'solve')
}

describe('Puzzle History: removing', { concurrency: 3 }, () => {
  it('ticking a row turns the search row into the bar with no jump in the list; Select all takes the rows a search shows; Shift-click ticks between; a tab change clears', () => withPage(async ({ p, open, add }) => {
    await add('ann', { metadata: { title: 'Ann\'s', author: 'Annika' } })
    await add('bob', { metadata: { title: 'Thermo', author: 'Bob' } })
    await add('cy', { metadata: { title: 'Cy', author: 'Cy' } })
    for (const name of ['cy', 'ann', 'bob']) await play(p, open, name)
    await openDialog(p)
    const top = await listTop(p)
    assert.equal(await bar(p).isHidden(), true)
    await p.locator(PICKS).nth(0).click()
    assert.deepEqual([await bar(p).isVisible(), await search(p).isHidden(), await listTop(p)], [true, true, top])
    assert.deepEqual(await bar(p).locator('> *').allTextContents(), ['1 selected', 'Select all 3', 'Save 1 to a file', 'Remove 1', 'Cancel'])
    await p.locator(PICKS).nth(2).click({ modifiers: ['Shift'] })
    assert.deepEqual(await ticked(p), [0, 1, 2])
    await barButton(p, 'Cancel').click()
    assert.deepEqual([await ticked(p), await bar(p).isHidden(), await search(p).isVisible()], [[], true, true])
    await search(p).fill('Annika')
    await p.locator(PICKS).nth(0).click()
    await barButton(p, 'Select all 1').click()
    // The count is of every row ticked, one a search hides included.
    assert.deepEqual([await ticked(p), await bar(p).locator('.puzzle-history-count').textContent()], [[0], '1 selected'])
    await barButton(p, 'Cancel').click()
    await search(p).fill('')
    await p.locator(PICKS).nth(1).click()
    await tab(p, 'Solved').click()
    assert.deepEqual([await bar(p).isHidden(), await search(p).isVisible()], [true, true])
    await tab(p, 'Recent').click()
    assert.deepEqual(await ticked(p), [])
  }))

  it('Remove deletes the puzzle\'s copies, record and picture, keeps the site\'s save and notes, stays removed after a reload, and a move brings it back', () => withPage(async ({ p, open, add }) => {
    await add('second', { metadata: { title: 'Second one', author: 'Sec' } })
    await open('second')
    await placeNote(p, [2.5, 2.5], '15')
    await pickTool(p, 'normal')
    await typeDigitKept(p, 4, 4, '5')
    await saveAndCopy(p)
    await drawn(p, 'second')
    const siteBefore = await siteKeysOf(p, 'second')
    assert.equal(siteBefore.some((key) => key.includes('notes')), true)
    assert.equal((await gmKeysOf(p, 'second')).some((key) => key.startsWith('picture_')), true)
    // The open puzzle is the one removed: the reload's own save, which SudokuPad makes as the page is left, is newer but holds no move.
    await openDialog(p)
    assert.deepEqual(await titlesOf(p), ['Second one'])
    await p.locator(PICKS).nth(0).click()
    await barButton(p, 'Remove 1').click()
    assert.equal(await p.locator(ROWS).count(), 0)
    assert.match(await p.locator(REMOVED_TEXT).textContent(), /^Removed 1 puzzle\. Undo/)
    assert.deepEqual(await gmKeysOf(p, 'second'), ['removed_history-second'])
    assert.deepEqual(await siteKeysOf(p, 'second'), siteBefore)
    // The reload's own save, and the copy run at the page's load and as it is left, bring nothing back. The page is not started: Start Puzzle
    // saves again with the undo marks of Text Anywhere's notes left out, which is another replay.
    await p.reload({ waitUntil: 'load' })
    await p.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide')))
    const kept = async () => withoutRecord(await gmKeysOf(p, 'second'))
    assert.deepEqual(await kept(), ['removed_history-second'])
    // A note changed with no move does not bring the progress back, nor copy the notes.
    const notesKey = siteBefore.find((key) => key.includes('notes'))
    await p.evaluate((key) => window.localStorage.setItem(key, `${window.localStorage.getItem(key)} `), notesKey)
    await p.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide')))
    assert.deepEqual(await kept(), ['removed_history-second'])
    // A move does.
    await open('second')
    await typeDigitKept(p, 4, 5, '6')
    await saveAndCopy(p)
    assert.deepEqual(await gmKeysOf(p, 'second'), ['progress_history-second', 'record_history-second', 'svencodes_TextAnywhere_changes_history-second', 'svencodes_TextAnywhere_notes_history-second'])
    await openDialog(p)
    assert.equal(await p.locator(ROWS).count(), 1)
  }))

  it('the open puzzle, removed and then moved on with no reload, comes back with its title and setter, and is found by a search (#1945)', () => withPage(async ({ p, open, add }) => {
    await add('second', { metadata: { title: 'Second one', author: 'Sec' } })
    await open('second')
    await typeDigitKept(p, 4, 4, '5')
    await saveAndCopy(p)
    await openDialog(p)
    await p.locator(PICKS).nth(0).click()
    await barButton(p, 'Remove 1').click()
    assert.equal(await p.locator(ROWS).count(), 0)
    await closeDialogWith(p, 'Close', PUZZLE_HISTORY_DIALOG)
    // Closing the list copies and moves nothing: the puzzle stays out of it.
    await openDialog(p)
    assert.equal(await p.locator(ROWS).count(), 0)
    await closeDialogWith(p, 'Close', PUZZLE_HISTORY_DIALOG)
    await typeDigitKept(p, 4, 5, '6')
    await saveAndCopy(p)
    await openDialog(p)
    assert.deepEqual((await rowTexts(p)).map(([title, setter, state]) => [title, setter, state]), [['Second one', 'by Sec', 'In progress']])
    await search(p).fill('second one')
    assert.equal(await p.locator(ROWS).count(), 1)
  }))

  it('the open puzzle, removed and then solved on the same page, shows its title and the solved tick (#1945)', () => withPage(async ({ p, open, add }) => {
    await add('solve', NEARLY_SOLVED)
    await open('solve')
    await typeDigitKept(p, 4, 4, CLASSIC_SOLUTION[4 * 9 + 4])
    await saveAndCopy(p)
    await openDialog(p)
    await p.locator(PICKS).nth(0).click()
    await barButton(p, 'Remove 1').click()
    await closeDialogWith(p, 'Close', PUZZLE_HISTORY_DIALOG)
    await solve(p)
    await openDialog(p)
    assert.deepEqual((await rowTexts(p)).map(([title, , state]) => [title, state]), [['Nearly solved', 'Solved']])
  }))

  it('loading a file offers the restore bar again for a copy that was dismissed, and a dismissed copy stays dismissed with no load (#1949)', () => withPage(async ({ p, open }) => {
    await play(p, open, 'first')
    await openDialog(p)
    const { text } = await saveAll(p)
    await closeDialogWith(p, 'Close', PUZZLE_HISTORY_DIALOG)
    await leaveAndClear(p)
    await open('first')
    await p.locator(BAR).getByRole('button', { name: 'Dismiss' }).click()
    await p.reload({ waitUntil: 'load' })
    await startPuzzle(p)
    assert.equal(await p.locator(BAR).count(), 0)
    await openDialog(p)
    await loadFile(p, text)
    await p.locator(ROWS).first().waitFor()
    await closeDialogWith(p, 'Close', PUZZLE_HISTORY_DIALOG)
    await p.reload({ waitUntil: 'load' })
    await startPuzzle(p)
    const bar = p.locator(BAR)
    await bar.filter({ hasText: /^Restore your progress/ }).waitFor()
    await Promise.all([p.waitForEvent('load'), bar.getByRole('button', { name: 'Restore' }).click()])
    await startPuzzle(p)
    assert.equal(await settle(() => digitAt(p, 1, 2), '5'), '5')
  }))

  it('the open puzzle, removed, stays removed through a reload, Start Puzzle and the save on leaving, until a move', () => withPage(async ({ p, open }) => {
    await play(p, open, 'first')
    await openDialog(p)
    await p.locator(PICKS).nth(0).click()
    await barButton(p, 'Remove 1').click()
    await p.reload({ waitUntil: 'load' })
    await startPuzzle(p)
    await saveAndCopy(p)
    assert.deepEqual(withoutRecord(await gmKeysOf(p, 'first')), ['removed_history-first'])
    await typeDigitKept(p, 4, 4, '6')
    await saveAndCopy(p)
    assert.equal((await gmKeysOf(p, 'first')).includes('progress_history-first'), true)
  }))

  it('the open puzzle, removed, stays removed when Start Puzzle is pressed after a pause of 1.5 s, and a move still brings it back (#1908)', () => withPage(async ({ p, open }) => {
    await play(p, open, 'first')
    await openDialog(p)
    await p.locator(PICKS).nth(0).click()
    await barButton(p, 'Remove 1').click()
    await p.reload({ waitUntil: 'load' })
    // SudokuPad's timer logs an unpause entry in the replay when Start Puzzle comes 1000 ms or more after the page loaded.
    await startPuzzle(p, { beforeStart: () => p.waitForTimeout(1500) })
    await saveAndCopy(p)
    assert.deepEqual(withoutRecord(await gmKeysOf(p, 'first')), ['removed_history-first'])
    await typeDigitKept(p, 4, 4, '6')
    await saveAndCopy(p)
    assert.equal((await gmKeysOf(p, 'first')).includes('progress_history-first'), true)
  }))

  it('Undo brings back everything as it was, picture and solved mark included', () => withPage(async ({ p, open, add }) => {
    await playSolvedWithNote(p, open, add)
    const keysBefore = await gmKeysOf(p, 'solve')
    const values = () => p.evaluate((prefix) => Object.entries(window.localStorage).filter(([key]) => key.startsWith(prefix)).sort(), GM_PREFIX)
    const before = await values()
    await openDialog(p)
    await p.locator(PICKS).nth(0).click()
    await barButton(p, 'Remove 1').click()
    await p.locator(REMOVED_TEXT).getByRole('button', { name: 'Undo' }).click()
    assert.deepEqual([await statesOf(p), await p.locator(`${ROWS} .puzzle-history-picture img`).count(), await p.locator(`${ROWS} .puzzle-history-tick`).count()], [['Solved'], 1, 1])
    assert.deepEqual(await gmKeysOf(p, 'solve'), keysBefore)
    assert.deepEqual(await values(), before)
    assert.equal(await p.locator(REMOVED_TEXT).textContent(), '')
  }))

  it('Undo after a removal is drawn as a link: no border and no background', () => withPage(async ({ p, open }) => {
    await play(p, open, 'first')
    await openDialog(p)
    await p.locator(PICKS).nth(0).click()
    await barButton(p, 'Remove 1').click()
    const look = (locator) => locator.evaluate((node) => { const style = window.getComputedStyle(node); return [style.borderTopWidth, style.backgroundColor, style.backgroundImage] })
    const none = ['0px', 'rgba(0, 0, 0, 0)', 'none']
    assert.deepEqual(await look(p.locator(REMOVED_TEXT).getByRole('button', { name: 'Undo' })), none)
  }))

  it('Undo at the limit leaves a puzzle whose values do not fit removed, with its marker, and says so', () => withPage(async ({ p, open }) => {
    await play(p, open, 'first')
    await openDialog(p)
    await p.locator(PICKS).nth(0).click()
    await barButton(p, 'Remove 1').click()
    // Another tab takes the room the removal made, all but a few bytes.
    await p.evaluate((prefix) => {
      const used = Object.keys(window.localStorage).filter((key) => key.startsWith(prefix))
        .reduce((bytes, key) => bytes + key.length - prefix.length + JSON.stringify(window.localStorage.getItem(key)).length, 0)
      window.localStorage.setItem(`${prefix}filler`, JSON.stringify('x'.repeat(20000 - used - 72)))
      window.dispatchEvent(new Event('focus'))
    }, GM_PREFIX)
    await p.locator(REMOVED_TEXT).getByRole('button', { name: 'Undo' }).click()
    assert.match(await p.locator(REMOVED_TEXT).textContent(), /^1 could not come back: Puzzle History is full\./)
    assert.deepEqual(await gmKeysOf(p, 'first'), ['removed_history-first'])
    assert.equal(await p.locator(ROWS).count(), 0)
  }, { scripts: [smallLimits(1000000, 20000)] }))

  it('by keyboard, a tick box takes Space, the bar\'s buttons are reached in turn, and Remove and Undo work with Enter', () => withPage(async ({ p, open }) => {
    await play(p, open, 'first')
    await openDialog(p)
    await p.locator(PICKS).nth(0).focus()
    await p.keyboard.press('Space')
    assert.deepEqual(await ticked(p), [0])
    await p.locator(PICKS).nth(0).focus()
    await p.keyboard.press('Shift+Tab')
    const names = []
    // From the tick box back to the bar's buttons, in the other direction, then forward.
    await barButton(p, 'Select all 1').focus()
    for (let i = 0; i < 3; i++) {
      await p.keyboard.press('Tab')
      names.push(await p.evaluate(() => document.activeElement.textContent.trim()))
    }
    assert.deepEqual(names, ['Save 1 to a file', 'Remove 1', 'Cancel'])
    await barButton(p, 'Remove 1').focus()
    await p.keyboard.press('Enter')
    assert.equal(await p.locator(ROWS).count(), 0)
    assert.equal(await p.locator(PUZZLE_HISTORY_DIALOG).isVisible(), true)
    await p.locator(REMOVED_TEXT).getByRole('button', { name: 'Undo' }).focus()
    await p.keyboard.press('Enter')
    assert.equal(await p.locator(ROWS).count(), 1)
  }))
})

const FILE_INPUT = `${PUZZLE_HISTORY_DIALOG} input[type=file]`
const BOTTOM_NOTE = '.puzzle-history-removed'
// Presses a button that saves a file, and returns the file's name and text.
async function downloaded (p, press) {
  const [download] = await Promise.all([p.waitForEvent('download'), press()])
  return { name: download.suggestedFilename(), text: readFileSync(await download.path(), 'utf8') }
}
const saveAll = (p) => downloaded(p, () => fileButton(p, 'Save all').click())
const loadFile = (p, text) => p.locator(FILE_INPUT).setInputFiles({ name: 'puzzle-history.json', mimeType: 'application/json', buffer: Buffer.from(text) })
const said = (p) => p.locator(BOTTOM_NOTE).textContent()
const idsIn = (text) => JSON.parse(text).puzzles.map(({ id }) => id).sort()
// What the script holds, as every key and value, and what SudokuPad's own storage holds.
const gmEntries = (p) => p.evaluate((prefix) => Object.entries(window.localStorage).filter(([key]) => key.startsWith(prefix)).sort(), GM_PREFIX)
const siteEntries = (p) => p.evaluate((prefix) => Object.entries(window.localStorage).filter(([key]) => !key.startsWith(prefix)).sort(), GM_PREFIX)
// The bytes the script counts itself as holding, which are those of each key and of each value as JSON inside JSON, of the keys that hold `include` and do not start `exclude`.
const gmBytes = (p, include = '', exclude = '\0') => p.evaluate(([prefix, wanted, left]) => {
  const size = (text) => new TextEncoder().encode(text).length
  return Object.entries(window.localStorage)
    .filter(([key]) => key.startsWith(prefix) && key.includes(wanted) && !key.slice(prefix.length).startsWith(left))
    .reduce((sum, [key, value]) => sum + size(key.slice(prefix.length)) + size(JSON.stringify(value)), 0)
}, [GM_PREFIX, include, exclude])
const setDifficulty = (p, name, difficulty) => p.evaluate(([prefix, id, saved]) => window.localStorage.setItem(`${prefix}difficulty_${id}`, JSON.stringify({ v: 0, data: saved })), [GM_PREFIX, `history-${name}`, difficulty])

describe('Puzzle History: files', { concurrency: 3 }, () => {
  it('Save all and Load a file are there with an empty list, and Save all says it has nothing to save', () => withPage(async ({ p, open }) => {
    await open('first')
    await p.evaluate((prefix) => Object.keys(window.localStorage).filter((key) => key.startsWith(prefix) && /(progress|record)_/.test(key)).forEach((key) => window.localStorage.removeItem(key)), GM_PREFIX)
    await openDialog(p)
    assert.equal(await p.locator(ROWS).count(), 0)
    assert.deepEqual(await p.locator(`${PUZZLE_HISTORY_DIALOG} .puzzle-history-search-row`).locator('input[type=search], button').evaluateAll((nodes) => nodes.map((node) => node.getAttribute('aria-label') ?? node.textContent)), ['Search title or setter', 'Save all', 'Load a file'])
    // At the right of the search box, on its row.
    const [box, saveBox] = await Promise.all([search(p).boundingBox(), fileButton(p, 'Save all').boundingBox()])
    assert.equal(saveBox.x >= box.x + box.width - 1 && Math.abs(saveBox.y + saveBox.height / 2 - box.y - box.height / 2) < box.height, true)
    await fileButton(p, 'Save all').click()
    assert.match(await said(p), /^No puzzle to save/)
  }))

  it('Save all writes every puzzle of every tab whatever the search says, with no picture and nothing removed; saving the ticked ones writes only those', () => withPage(async ({ p, open, add }) => {
    await add('ann', { metadata: { title: 'Ann\'s', author: 'Annika' } })
    await add('old', { metadata: { title: 'Old one', author: 'Cy' } })
    await play(p, open, 'old')
    await play(p, open, 'ann')
    await placeNote(p, [2.5, 2.5], '15')
    await saveAndCopy(p)
    await drawn(p, 'ann')
    await p.goto(EMPTY_PAGE)
    await backdate(p, 'old', 100)
    await setDifficulty(p, 'ann', { level: 4, estimated: true })
    await open('first')
    await openDialog(p)
    assert.deepEqual(await tabTexts(p), ['Recent1', 'In progress1', 'Solved0', 'Not known0', 'Older1'])
    await search(p).fill('zzz')
    const before = await gmEntries(p)
    const { name, text } = await saveAll(p)
    assert.match(name, /^puzzle-history-\d{4}-\d\d-\d\d\.json$/)
    assert.deepEqual(idsIn(text), ['history-ann', 'history-old'])
    assert.equal(/data:image|picture/.test(text), false, 'no picture is in the file')
    const ann = JSON.parse(text).puzzles.find(({ id }) => id === 'history-ann')
    assert.deepEqual([ann.record.title, ann.record.setter, ann.difficulty, typeof ann.progress.text, typeof ann.notes.text], ['Ann\'s', 'Annika', { level: 4, estimated: true }, 'string', 'string'])
    assert.match(await said(p), /^Saved 2 puzzles/)
    assert.deepEqual(await gmEntries(p), before)
    // The ticked ones: a file of one, and the list as it was.
    await search(p).fill('')
    await p.locator(PICKS).nth(0).click()
    assert.deepEqual(await bar(p).locator('> *').allTextContents(), ['1 selected', 'Select all 1', 'Save 1 to a file', 'Remove 1', 'Cancel'])
    const ticked1 = await downloaded(p, () => barButton(p, 'Save 1 to a file').click())
    assert.deepEqual(idsIn(ticked1.text), ['history-ann'])
    assert.deepEqual([await tabTexts(p), await titlesOf(p)], [['Recent1', 'In progress1', 'Solved0', 'Not known0', 'Older1'], ['Ann\'s']])
    assert.deepEqual(await gmEntries(p), before)
  }))

  it('a file saved in one profile and loaded in an empty one gives the same list, less the pictures, and writes nothing to SudokuPad\'s storage', () => withPage(async ({ p, open, add }) => {
    await add('first', { metadata: { title: 'First <i>one</i>', author: 'Fay' } })
    await playSolvedWithNote(p, open, add)
    await play(p, open, 'first')
    await setDifficulty(p, 'first', { level: 2, estimated: false })
    await openDialog(p)
    const rows = await rowTexts(p)
    const tabs = await tabTexts(p)
    assert.deepEqual(rows.map(([, , state]) => state), ['In progress', 'Solved'])
    const { text } = await saveAll(p)
    await withPage(async ({ p: other, open: openOther }) => {
      await openOther('second')
      await openDialog(other)
      assert.equal(await other.locator(ROWS).count(), 0)
      const site = await siteEntries(other)
      await loadFile(other, text)
      await other.locator(ROWS).first().waitFor()
      assert.deepEqual([await rowTexts(other), await tabTexts(other)], [rows, tabs])
      assert.equal(await said(other), 'Loaded 2 puzzles \u00b7 ')
      assert.equal(await other.locator('.dialog').count(), 1)
      assert.equal(await other.locator(`${ROWS} img`).count(), 0)
      assert.equal(await other.locator(`${ROWS} .puzzle-history-tick`).count(), 1)
      assert.deepEqual(await siteEntries(other), site)
      // Kept: the list is the same after a reload.
      await other.reload({ waitUntil: 'load' })
      await startPuzzle(other)
      await openDialog(other)
      assert.deepEqual(await rowTexts(other), rows)
    })
  }))

  it('for a puzzle in both places the newer progress and its notes stay, solved in either stays solved, and what one lacks comes from the other', () => withPage(async ({ p, open, add }) => {
    await playSolvedWithNote(p, open, add)
    await openDialog(p)
    const { text } = await saveAll(p)
    await withPage(async ({ p: other, open: openOther, add: addOther }) => {
      await addOther('solve', NEARLY_SOLVED)
      await openOther('solve')
      await placeNote(other, [4.5, 4.5], '29')
      await pickTool(other, 'normal')
      // A wrong digit in the one cell that is no given.
      await typeDigitKept(other, 0, 2, CLASSIC_SOLUTION[2] === '1' ? '2' : '1')
      await saveAndCopy(other)
      // The harness keeps the script's values in the page's own storage, so a pass that adds a copy can skip the next key: one more.
      await other.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide')))
      const replay = await copiedReplay(other, 'solve')
      assert.equal(typeof replay, 'string')
      const notes = await other.evaluate((prefix) => Object.entries(window.localStorage).filter(([key]) => key.startsWith(`${prefix}svencodes_TextAnywhere_notes_`)), GM_PREFIX)
      assert.equal(notes.length, 1)
      await other.goto(EMPTY_PAGE)
      // As for a copy made before the script recorded the title.
      await other.evaluate((prefix) => window.localStorage.removeItem(`${prefix}record_history-solve`), GM_PREFIX)
      await openOther('first')
      await openDialog(other)
      assert.deepEqual(await statesOf(other), ['Not known'])
      await loadFile(other, text)
      await other.locator(BOTTOM_NOTE).filter({ hasText: /^Loaded 1 puzzle \u00b7/ }).waitFor()
      assert.deepEqual(await rowTexts(other), [['Nearly solved', 'by Sol', 'Solved', null, 'Today']])
      assert.equal(await copiedReplay(other, 'solve'), replay)
      assert.deepEqual(await other.evaluate((prefix) => Object.entries(window.localStorage).filter(([key]) => key.startsWith(`${prefix}svencodes_TextAnywhere_notes_`)), GM_PREFIX), notes)
    })
  }))

  it('a removed puzzle comes back when a file holding it is loaded, and is still there after a reload', () => withPage(async ({ p, open }) => {
    await play(p, open, 'first')
    await openDialog(p)
    const { text } = await saveAll(p)
    await p.locator(PICKS).nth(0).click()
    await barButton(p, 'Remove 1').click()
    assert.equal(await p.locator(ROWS).count(), 0)
    assert.deepEqual(withoutRecord(await gmKeysOf(p, 'first')), ['removed_history-first'])
    await loadFile(p, text)
    await p.locator(ROWS).first().waitFor()
    // The loaded copy waits for the restore bar's answer, which the marker says.
    assert.deepEqual(withoutRecord(await gmKeysOf(p, 'first')), ['loaded_copy_history-first', 'progress_history-first'])
    await p.reload({ waitUntil: 'load' })
    await startPuzzle(p)
    await p.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide')))
    await openDialog(p)
    assert.equal(await p.locator(ROWS).count(), 1)
  }))

  it('a file that is not ours, is cut short, is damaged or has a later version changes nothing and says so', () => withPage(async ({ p, open }) => {
    await play(p, open, 'first')
    await openDialog(p)
    const { text } = await saveAll(p)
    const before = [await gmEntries(p), await siteEntries(p)]
    const later = JSON.stringify({ ...JSON.parse(text), v: 99 })
    const damaged = JSON.stringify({ ...JSON.parse(text), puzzles: [{ id: 'x', progress: 'no' }] })
    for (const [file, words] of [['not a file of ours', /^That is not a Puzzle History file/], [text.slice(0, text.length / 2), /^That is not a Puzzle History file, or it was cut short/], ['{"app":"other","v":0,"puzzles":[]}', /^That is not a Puzzle History file/], [later, /later version of Puzzle History/], [damaged, /damaged/]]) {
      await loadFile(p, file)
      await p.locator(BOTTOM_NOTE).filter({ hasText: words }).waitFor()
      assert.match(await said(p), /Nothing was loaded\./)
      assert.deepEqual([await gmEntries(p), await siteEntries(p)], before)
      assert.equal(await p.locator('.dialog').count(), 1)
    }
  }))

  it('text in a file is shown as text, and a link to another site or a javascript: link is not used', () => withPage(async ({ p, open }) => {
    await play(p, open, 'first')
    await openDialog(p)
    const { text } = await saveAll(p)
    await p.locator(PICKS).nth(0).click()
    await barButton(p, 'Remove 1').click()
    const file = JSON.parse(text)
    const title = '<img src=x onerror="window.pwned=1"> and <b>bold</b>'
    for (const link of ['javascript:window.pwned=1', 'https://example.com/first']) {
      file.puzzles[0].record = { ...file.puzzles[0].record, title, setter: '<u>S</u>', link }
      await loadFile(p, JSON.stringify(file))
      await p.locator(ROWS).first().waitFor()
      assert.deepEqual(await rowTexts(p), [[title, 'by <u>S</u>', 'In progress', null, 'Today']])
      assert.equal(await p.locator(`${ROWS} img, ${PUZZLE_HISTORY_DIALOG} li b, ${PUZZLE_HISTORY_DIALOG} li u`).count(), 0)
      assert.equal(await p.locator(ROWS).first().getAttribute('href'), 'https://sudokupad.app/history-first')
      assert.equal(await p.evaluate(() => /** @type {any} */ (window).pwned), undefined)
      await p.locator(PICKS).nth(0).click()
      await barButton(p, 'Remove 1').click()
    }
  }))

  it('a file bigger than the room loads the newest played puzzles, never passes the warning size, and says how many did not fit', () => withPage(async ({ p, open, add }) => {
    for (const name of ['one', 'two', 'three']) await add(name, { metadata: { title: `Puzzle ${name}`, author: 'Sam' } })
    // Played oldest first, so `three` is the newest.
    for (const name of ['one', 'two', 'three']) await play(p, open, name)
    await openDialog(p)
    const { text } = await saveAll(p)
    const stored = (name) => gmBytes(p, `history-${name}`, 'picture_')
    const sizes = [await stored('one'), await stored('two'), await stored('three')]
    const warn = 60000
    await withPage(async ({ p: other, open: openOther }) => {
      await openOther('second')
      await openDialog(other)
      // Room for the two newest and about half of the third: a filler takes up the rest, where the script counts it.
      const room = sizes[1] + sizes[2] + Math.floor(sizes[0] / 2)
      const filler = (n) => other.evaluate(([prefix, size]) => window.localStorage.setItem(`${prefix}filler`, JSON.stringify('x'.repeat(size))), [GM_PREFIX, n])
      await filler(0)
      const base = await gmBytes(other)
      await filler(warn - base - room - 20)
      const used = await gmBytes(other)
      assert.equal(used < warn - room && used > warn - room - 40, true, `${used} of ${warn}`)
      await other.evaluate(() => window.dispatchEvent(new Event('focus')))
      await loadFile(other, text)
      const dialog = other.locator('.dialog', { hasText: 'Not all puzzles were loaded' })
      await dialog.waitFor()
      assert.match(await dialog.textContent(), /Loaded 2 of 3 puzzles\. There was no room for the other 1, the ones played longest ago\. They are still in your file\. To load them, remove some puzzles from the list, then load the file again\./)
      assert.equal(await gmBytes(other) <= warn, true)
      assert.deepEqual(await dialog.locator('button').allTextContents(), ['OK'])
      await dialog.getByRole('button', { name: 'OK' }).click()
      await other.locator(PUZZLE_HISTORY_DIALOG).waitFor()
      assert.deepEqual(await titlesOf(other), ['Puzzle three', 'Puzzle two'])
      // With room made, the same file loads the rest.
      await other.evaluate((prefix) => { window.localStorage.removeItem(`${prefix}filler`); window.dispatchEvent(new Event('focus')) }, GM_PREFIX)
      await loadFile(other, text)
      await other.locator(BOTTOM_NOTE).filter({ hasText: /^Loaded 3 puzzles/ }).waitFor()
      assert.deepEqual(await titlesOf(other), ['Puzzle three', 'Puzzle two', 'Puzzle one'])
    }, { scripts: [smallLimits(warn, 1000000), 'text-anywhere.user.js'] })
  }))

  it('opening a loaded puzzle over an older SudokuPad save offers the bar, a move made while it is up leaves the copy, and Restore brings back the loaded progress and notes', () => withPage(async ({ p, open }) => {
    await open('first')
    await typeDigitKept(p, 1, 2, '5')
    await placeNote(p, [2.5, 2.5], '15')
    await p.keyboard.press('Escape')
    await saveAndCopy(p)
    const replay = await copiedReplay(p, 'first')
    await openDialog(p)
    const { text } = await saveAll(p)
    await withPage(async ({ p: other, open: openOther }) => {
      await openOther('first')
      await typeDigitKept(other, 3, 3, '7')
      await placeNote(other, [4.5, 4.5], '29')
      await other.keyboard.press('Escape')
      await saveAndCopy(other)
      await other.goto(EMPTY_PAGE)
      await backdate(other, 'first', 1)
      await openOther('second')
      await openDialog(other)
      await loadFile(other, text)
      await other.locator(BOTTOM_NOTE).filter({ hasText: /^Loaded 1 puzzle/ }).waitFor()
      assert.equal(await copiedReplay(other, 'first'), replay)
      await closeDialogWith(other, 'Close', PUZZLE_HISTORY_DIALOG)
      await openOther('first')
      await other.locator(BAR).filter({ hasText: /^Restore your progress \(saved .+\)/ }).waitFor()
      assert.equal(await digitAt(other, 3, 3), '7')
      // Leaving stamps SudokuPad's save with a newer time: the copy still waits for its answer, and so does the offer.
      await other.goto(EMPTY_PAGE)
      assert.equal(await copiedReplay(other, 'first'), replay)
      await openOther('first')
      await other.locator(BAR).waitFor()
      assert.equal(await copiedReplay(other, 'first'), replay)
      await typeDigitKept(other, 5, 5, '3')
      await saveAndCopy(other)
      assert.equal(await copiedReplay(other, 'first'), replay)
      await Promise.all([other.waitForEvent('load'), other.locator(BAR).getByRole('button', { name: 'Restore' }).click()])
      await startPuzzle(other)
      assert.equal(await settle(() => digitAt(other, 1, 2), '5'), '5')
      assert.equal(await digitAt(other, 3, 3), undefined)
      assert.equal(await digitAt(other, 5, 5), undefined)
      assert.deepEqual(await settle(() => texts(other), ['15']), ['15'])
      assert.equal(await replayOf(other, 'first'), replay)
    })
  }))

  it('by keyboard, Save all downloads, and Load a file presses the file input', () => withPage(async ({ p, open }) => {
    await play(p, open, 'first')
    await openDialog(p)
    await search(p).focus()
    await p.keyboard.press('Tab')
    const { text } = await downloaded(p, () => p.keyboard.press('Enter'))
    assert.deepEqual(idsIn(text), ['history-first'])
    await fileButton(p, 'Load a file').focus()
    // The file input is pressed, which the browser answers with its file chooser; under load that chooser is flaky, so the press is counted and refused.
    await p.locator(FILE_INPUT).evaluate((input) => { input.dataset.presses = '0'; input.addEventListener('click', (event) => { input.dataset.presses = String(Number(input.dataset.presses) + 1); event.preventDefault() }) })
    await p.keyboard.press('Enter')
    assert.equal(await p.locator(FILE_INPUT).getAttribute('data-presses'), '1')
    await loadFile(p, text)
    await p.locator(BOTTOM_NOTE).filter({ hasText: /^Loaded 1 puzzle/ }).waitFor()
    assert.equal(await p.locator('.dialog').count(), 1)
  }))
})

// A color page UI Tweaks added (#1911): SudokuPad's puzzleToSvg copies only the color variables a `:root` rule names, and the added pages' are set inline.
describe('Puzzle History: pictures of cells colored from a UI Tweaks color page', { concurrency: 3 }, () => {
  const scripts = ['puzzle-history.user.js', 'ui-tweaks.user.js']
  // The middle pixel of cell (0, 0) in a picture whose frame is the grid.
  const middleOfFirstCell = ({ width, data }) => {
    const at = (Math.floor(width / 18) * width + Math.floor(width / 18)) * 4
    return [data[at], data[at + 1], data[at + 2]]
  }
  // Adds a page in UI Tweaks' dialog, then paints the first cell with the page's `u1`.
  async function paintFromAddedPage (p) {
    await openScriptDialog(p, 'UI Tweaks', UI_TWEAKS_DIALOG)
    await p.locator(`${UI_TWEAKS_DIALOG} [data-color-page="add"]`).click()
    await closeDialogWith(p, 'Save', UI_TWEAKS_DIALOG)
    await clickCell(p, 0, 0)
    await pickTool(p, 'colour')
    for (let step = 0; step < 8 && await p.evaluate(() => Framework.app.tools.colour.currentPage) !== 3; step++) await p.locator('button[data-control="selectpalette"]').click()
    await p.locator('.controls-input button.digit[data-value="u1"]').click()
    await clickCell(p, 0, 1)
  }

  it('the picture holds the added color, a color changed in the picker shows in the next picture, and so does the svg Screenshot uses', () => withPage(async ({ p, open }) => {
    await open('first')
    await paintFromAddedPage(p)
    const svg = await p.evaluate(() => PuzzleTools.puzzleToSvg({ width: 200, height: 200, background: '#fff', showselection: false }))
    assert.match(svg, /--cell-color-u1:\s*rgb\(255, 179, 186\)/, 'the svg names the added color')
    const first = await drawn(p, 'first')
    const [red, green, blue] = middleOfFirstCell(await pixelsOf(p, first))
    assert.equal(red > 200 && red - green > 15 && red - blue > 10, true, `pink, not gray: rgb(${red}, ${green}, ${blue})`)
    await p.keyboard.down('AltLeft')
    await setInputValue(p.locator('.controls-input input[type="color"][data-val="u1"]'), '#102030')
    await p.keyboard.up('AltLeft')
    await typeDigit(p, 4, 4, '7')
    const [r, g, b] = middleOfFirstCell(await pixelsOf(p, await drawn(p, 'first', first)))
    assert.equal(b > r + 5 && r < 200, true, `the picked blue: rgb(${r}, ${g}, ${b})`)
  }, { scripts }))

  it('a picture saved under the old mark is drawn again when its puzzle is opened, with no move made', () => withPage(async ({ p, open }) => {
    await open('first')
    await paintFromAddedPage(p)
    await drawn(p, 'first')
    // The mark as it was before #1911: the replay's length and a hash of it.
    await p.evaluate(([key]) => {
      const replay = String(JSON.parse(window.localStorage.getItem('progress_history-first')).replay)
      let hash = 0
      for (let i = 0; i < replay.length; i++) hash = (Math.imul(hash, 31) + replay.charCodeAt(i)) | 0
      const picture = JSON.parse(window.localStorage.getItem(key))
      picture.data = { url: 'data:image/png;base64,AAAA', of: `${replay.length}.${hash}` }
      window.localStorage.setItem(key, JSON.stringify(picture))
    }, [pictureKey('first')])
    await open('first')
    assert.notEqual(await drawn(p, 'first', 'data:image/png;base64,AAAA'), 'data:image/png;base64,AAAA', 'the picture is drawn again')
  }, { scripts }))
})
