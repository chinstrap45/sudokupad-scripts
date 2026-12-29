// Puzzle History's restore dialog on the recorded SudokuPad (#2258). Its rules without a browser: test/puzzle-history-restore-dialog.test.js.
/* global Framework */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { clickAt, clickCell, emptyBox, gridPoint, pickTool, placeNote, redoAll, TEXT_BOX, texts, undoAll } from '../board.mjs'
import { gotoPuzzle, newPage, PICTURE_CONTEXT, restartPuzzle, startPuzzle } from '../page.mjs'
import { answerTagManager, loadInPlace, puzzleData, puzzleIdFor } from '../puzzles.mjs'
import { closeList, followPackLink, listDrawn, packLinkFor, pickFromList, puzzleOpened, routePack } from '../puzzle-pack.mjs'
import { GM_PREFIX, installAtIdle, MEGAPACK, SCRIPT_FILES, useBrowser } from '../session.mjs'
import { canvasPixels } from '../pixels.mjs'
import { settle, SETTLE_MS } from '../settle.mjs'
import { reopen } from '../text-anywhere/text-anywhere-fixtures.mjs'
import { NOTE_COLORS_KEY } from '../../src/puzzle-history/copies.js'
import { clearSite, EMPTY_PAGE, leaveAndClear, offersNothing, RESTORE_DIALOG as DIALOG, serveEmptyPage } from './puzzle-history-fixtures.mjs'
import { PARTS } from '../../src/puzzle-megapack/sites.js'
import { SWITCHES_KEY } from '../../src/puzzle-megapack/switches.js'

/** @typedef {import('playwright').Page} Page */
/** @typedef {import('../session.mjs').Script} Script */

const SCRIPTS = ['puzzle-history.user.js', 'text-anywhere.user.js']
const NOTE_AT = [6.5, 2.5]
const OTHER_AT = [4.3, 3.2]
const NOTES_KEY = 'svencodes_TextAnywhere_notes_restore-one'
const COLS = [0, 1, 2]

const browser = useBrowser()

/** @param {import('playwright').BrowserContext} context @param {{ scripts?: Script[], expectedSkips?: RegExp[], before?: string }} options */
async function newWindow (context, { scripts = SCRIPTS, expectedSkips, before }) {
  const { p, errors } = await newPage(context, { expectedSkips })
  await answerTagManager(p)
  await serveEmptyPage(p)
  if (before) await p.addInitScript(before)
  await installAtIdle(p, scripts)
  return { p, errors }
}

/**
 * @param {(tools: { p: Page, url: string, window: (options?: { before?: string }) => Promise<Page> }) => Promise<unknown>} body
 * @param {{ scripts?: Script[], expectedSkips?: RegExp[], before?: string, viewport?: { width: number, height: number }, puzzle?: Parameters<typeof puzzleData>[0] }} [options]
 */
async function withPage (body, { puzzle, viewport = PICTURE_CONTEXT.viewport, ...options } = {}) {
  const context = await browser().newContext({ ...PICTURE_CONTEXT, viewport })
  try {
    const first = await newWindow(context, options)
    const all = [first]
    await gotoPuzzle(first.p)
    const url = `https://sudokupad.app/${await puzzleIdFor(first.p, puzzleData({ id: 'restore-one', ...puzzle }))}`
    await body({ p: first.p, url, window: async (more) => { all.push(await newWindow(context, { ...options, ...more })); return all.at(-1).p } })
    for (const { errors } of all) assert.deepEqual(errors, [])
  } finally {
    await context.close()
  }
}

/** @param {Page} p @param {string} url */
const goto = (p, url) => p.goto(url, { waitUntil: 'load' })
const typeRow = async (p, row, cols) => {
  for (const col of cols) {
    await clickCell(p, row, col)
    await p.keyboard.press(String(col + 1))
  }
}
const save = (p) => p.evaluate(() => Framework.app.puzzle.saveProgress(true))
// SudokuPad's own save, and Puzzle History's copy of it.
const progressOf = (p, id = 'restore-one') => p.evaluate(([prefix, key]) => {
  const held = window.localStorage.getItem(prefix + key)
  return { site: window.localStorage.getItem(key), copy: held && JSON.parse(held).data.text }
}, [GM_PREFIX, `progress_${id}`])
// What Tampermonkey holds for a saved value of the site, as stored, and the texts of the notes in it.
const backupOf = (p, key) => p.evaluate((name) => window.localStorage.getItem(name), GM_PREFIX + key)
const noteTexts = (text) => text && JSON.parse(text).data.map((note) => note.text)
const notesIn = (stored) => stored && noteTexts(JSON.parse(stored).data.text)
// Without the blank-board mark of an offer (#2266), which a visit sets and drops with the saved board it was made over.
const siteData = (p) => p.evaluate(() => Object.fromEntries(Object.entries(window.localStorage).filter(([key]) => /restore-one/.test(key) && !/loaded_copy_blank/.test(key))))
async function loseSave (p) {
  await save(p)
  await leaveAndClear(p)
}
// Three digits and a note, lost.
async function playAndLose (p, url, { note = true } = {}) {
  await goto(p, url)
  await startPuzzle(p)
  await typeRow(p, 0, COLS)
  if (note) {
    await placeNote(p, NOTE_AT, 'kept')
    await p.click('#control-normal')
  }
  await loseSave(p)
}
const offered = (p) => p.locator(DIALOG).evaluateAll((dialogs) => dialogs.map((dialog) => dialog.getAttribute('data-puzzle')))
// Text Anywhere saves the notes it loaded in the page's first frame, which on a slow machine can come after the dialog: over those another window's Restore has just written.
const openOffer = async (p, url) => {
  await goto(p, url)
  await p.locator(DIALOG).waitFor()
  await p.evaluate(() => new Promise((resolve) => window.requestAnimationFrame(resolve)))
}
const button = (p, name) => p.locator(DIALOG).getByRole('button', { name })
const counts = (p) => p.locator(`${DIALOG} .puzzle-history-restore-counts`).allTextContents()
const drawn = (p) => p.locator(`${DIALOG} canvas`).nth(1).waitFor()
const pressRestore = async (p) => {
  await Promise.all([p.waitForEvent('load'), button(p, 'Restore backup').click()])
  await startPuzzle(p)
}
const pressKeep = async (p) => {
  await button(p, 'Keep current').click()
  await startPuzzle(p)
}
const digitCount = (p) => p.evaluate(() => Framework.app.puzzle.cells.filter((cell) => cell.propGet('normal')).length)
const shows = async (p, digits, notes) => {
  assert.equal(await settle(() => digitCount(p), digits), digits)
  assert.deepEqual(await settle(() => texts(p), notes), notes)
}
const opensWith = async (p, url, digits, notes) => {
  await goto(p, url)
  await startPuzzle(p)
  await offersNothing(p)
  await shows(p, digits, notes)
}
// A picture's pixels, and how many of them in one of its cells are near a color.
/** @param {Page} p @param {number} picture */
const pixelsOf = (p, picture) => canvasPixels(p, `${DIALOG} .puzzle-history-restore-board:nth-child(${picture + 1}) canvas`)
/** @param {{ width: number, height: number, data: ArrayLike<number> }} pixels @param {number[]} cell @param {number[]} color */
const inkNear = ({ width, height, data }, [row, col], color) => {
  const [w, h] = [width / 9, height / 9]
  let near = 0
  for (let y = Math.round(row * h); y < Math.round((row + 1) * h); y++) {
    for (let x = Math.round(col * w); x < Math.round((col + 1) * w); x++) {
      if (color.every((want, j) => Math.abs(data[(y * width + x) * 4 + j] - want) < 40)) near++
    }
  }
  return near
}
/** @param {Page} p @param {number} picture @param {number[]} cell @param {number[]} color */
const inkIn = async (p, picture, cell, color) => inkNear(await pixelsOf(p, picture), cell, color)
const DIGIT_BLUE = [29, 106, 229]

describe('Puzzle History: the restore dialog', { concurrency: 3 }, () => {
  it('shows the empty board beside the backup, takes every key and press, and Restore brings back the digits and the note', () => withPage(async ({ p, url }) => {
    await playAndLose(p, url)
    const { copy } = await progressOf(p)
    await goto(p, url)
    await drawn(p)
    assert.deepEqual(await counts(p), ['Empty board', '3 digits · 1 note'])
    assert.deepEqual((await p.locator(`${DIALOG} h2 + p`).allTextContents()).map((text) => text.split(' ')[0]), ['Nothing', 'Saved'])
    assert.deepEqual([await inkIn(p, 0, [0, 1], DIGIT_BLUE), await inkIn(p, 1, [1, 1], DIGIT_BLUE)], [0, 0])
    assert.ok(await inkIn(p, 1, [0, 1], DIGIT_BLUE) > 20, 'the digit is in the backup\'s picture')
    const focused = () => p.evaluate(() => document.activeElement.matches('dialog') ? 'the dialog' : document.activeElement.textContent)
    assert.equal(await focused(), 'the dialog')
    const order = []
    for (const key of ['Tab', 'Tab', 'Shift+Tab', 'Shift+Tab']) {
      await p.keyboard.press(key)
      order.push(await focused())
    }
    assert.deepEqual(order, ['Restore backup', 'Keep current', 'Restore backup', 'Keep current'])

    const before = await siteData(p)
    for (const key of ['Escape', 'Escape', '5', 'Control+z', 'ArrowDown', 'Escape']) await p.keyboard.press(key)
    await p.mouse.click(5, 450)
    await clickCell(p, 8, 0)
    await p.keyboard.press('5')
    await p.mouse.wheel(0, 400)
    assert.deepEqual([await offered(p), await digitCount(p), await p.evaluate(() => Framework.app.puzzle.replayStack.length)], [['restore-one'], 0, 0])
    // Left unanswered, it changes nothing and asks again.
    await goto(p, EMPTY_PAGE)
    assert.deepEqual(await siteData(p), before)
    await goto(p, url)
    await pressRestore(p)
    await shows(p, 3, ['kept'])
    assert.equal(JSON.parse((await progressOf(p)).site).replay, JSON.parse(copy).replay)
    await opensWith(p, url, 3, ['kept'])
  }))

  it('a stray Enter or Space answers nothing, and Enter after Tab restores', () => withPage(async ({ p, url }) => {
    await playAndLose(p, url, { note: false })
    await goto(p, url)
    await drawn(p)
    const before = await siteData(p)
    for (const key of ['Enter', 'Space', 'Enter']) await p.keyboard.press(key)
    // A "nothing happened" window.
    await p.waitForTimeout(500)
    assert.deepEqual([await offered(p), await siteData(p)], [['restore-one'], before])
    await p.keyboard.press('Tab')
    await Promise.all([p.waitForEvent('load'), p.keyboard.press('Enter')])
    await startPuzzle(p)
    await shows(p, 3, [])
  }))

  // `stale`: the backup an earlier version made, which kept the notes.
  for (const stale of [false, true]) {
    it(`undone notes are in neither the backup's count nor the restored board${stale ? ', though the backup still holds them' : ''}, and Redo shows each once (#2261)`, () => withPage(async ({ p, url }) => {
      await goto(p, url)
      await startPuzzle(p)
      await typeRow(p, 0, COLS)
      await placeNote(p, NOTE_AT, 'one')
      await placeNote(p, OTHER_AT, 'two')
      await p.click('#control-normal')
      await save(p)
      await goto(p, EMPTY_PAGE)
      const held = await backupOf(p, NOTES_KEY)
      assert.deepEqual(notesIn(held), ['one', 'two'])
      await opensWith(p, url, 3, ['one', 'two'])
      await undoAll(p)
      await loseSave(p)
      assert.equal(await backupOf(p, NOTES_KEY), null)
      if (stale) await p.evaluate(([key, value]) => window.localStorage.setItem(key, value), [GM_PREFIX + NOTES_KEY, held])
      await goto(p, url)
      await drawn(p)
      assert.deepEqual(await counts(p), ['Empty board', 'Empty board'])
      await pressRestore(p)
      await shows(p, 0, [])
      await redoAll(p)
      await shows(p, 3, ['one', 'two'])
      await save(p)
      await opensWith(p, url, 3, ['one', 'two'])
    }))
  }

  // Closing the note, or leaving, would save it again, so the copy is made by a window on another puzzle.
  for (const [what, before, typed, kept] of /** @type {[string, (p: Page) => Promise<unknown>, string, string[]][]} */ ([
    ['beside another', async () => {}, 'two', ['one', 'two']],
    ['on a puzzle whose earlier notes were all deleted', (p) => undoAll(p), 'solo', ['solo']]
  ])) {
    it(`a note still open ${what} when the browser loses the site's data stays in the backup once SudokuPad saves (#2261)`, () => withPage(async ({ p, url, window: open }) => {
      const other = await open()
      await gotoPuzzle(other)
      const siteValues = (page) => page.evaluate((keys) => keys.map((key) => window.localStorage.getItem(key)), ['progress_restore-one', NOTES_KEY, NOTES_KEY.replace('notes', 'changes')])
      // One window's saves reach another a moment later.
      const copiedNotes = async () => {
        const values = await siteValues(p)
        assert.deepEqual(await settle(() => siteValues(other), values), values)
        await other.evaluate(() => { window.dispatchEvent(new PageTransitionEvent('pagehide')) })
        return notesIn(await backupOf(other, NOTES_KEY))
      }
      await goto(p, url)
      await startPuzzle(p)
      await placeNote(p, NOTE_AT, 'one')
      await before(p)
      await pickTool(p, 'textanywhere')
      await clickAt(p, OTHER_AT)
      await p.locator(TEXT_BOX).waitFor({ state: 'attached' })
      await p.keyboard.type(typed)
      const saved = async () => noteTexts(await p.evaluate((key) => window.localStorage.getItem(key), NOTES_KEY))
      // The note is saved half a second after the last key by the page's own timer, which a slow machine runs later than `settle` waits for a value that stands still.
      assert.deepEqual(await settle(saved, kept, SETTLE_MS, Infinity), kept)
      await save(p)
      assert.deepEqual(await copiedNotes(), kept)
      await clearSite(p)
      await save(p)
      assert.deepEqual(await copiedNotes(), kept)
      assert.equal(await p.locator(TEXT_BOX).count(), 1)
    }))
  }

  // `other`: another note beside it, so the notes saved are not none.
  for (const other of [false, true]) {
    it(`a note emptied and left open at a reload is in neither the notes nor the backup${other ? ', and the one beside it is' : ''} (#2312)`, () => withPage(async ({ p, url }) => {
      const kept = other ? ['two'] : []
      await goto(p, url)
      await startPuzzle(p)
      await typeRow(p, 0, COLS)
      await placeNote(p, NOTE_AT, 'one')
      if (other) await placeNote(p, OTHER_AT, 'two')
      await save(p)
      await goto(p, EMPTY_PAGE)
      assert.deepEqual(notesIn(await backupOf(p, NOTES_KEY)), ['one', ...kept])
      await opensWith(p, url, 3, ['one', ...kept])
      await reopen(p, await gridPoint(p, NOTE_AT))
      await p.locator(TEXT_BOX).waitFor({ state: 'attached' })
      await emptyBox(p)
      await opensWith(p, url, 3, kept)
      await goto(p, EMPTY_PAGE)
      assert.deepEqual(notesIn(await backupOf(p, NOTES_KEY)), other ? kept : null)
    }))
  }

  it('after Keep that copy is not offered again, and new play is backed up and offered when it is lost, without the dismissed note', () => withPage(async ({ p, url }) => {
    await playAndLose(p, url)
    await goto(p, url)
    await pressKeep(p)
    await opensWith(p, url, 0, [])
    await typeRow(p, 4, [0])
    await loseSave(p)
    await goto(p, url)
    await drawn(p)
    assert.deepEqual(await counts(p), ['Empty board', '1 digit'])
  }))

  it('an offer left unanswered in a second window does not stop the first from backing up its new play (#2266)', () => withPage(async ({ p, url, window: open }) => {
    await goto(p, url)
    await startPuzzle(p)
    await typeRow(p, 0, COLS)
    await save(p)
    await p.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide')))
    // The player restarts the puzzle here: its save is gone, and the backup of the play before stays.
    await restartPuzzle(p)
    await p.evaluate(() => window.localStorage.removeItem('progress_restore-one'))
    const other = await open()
    await goto(other, url)
    await other.locator(DIALOG).waitFor()
    await goto(other, EMPTY_PAGE)
    await typeRow(p, 1, [0, 1, 2, 3, 4, 5])
    await placeNote(p, NOTE_AT, 'kept')
    await p.click('#control-normal')
    await loseSave(p)
    await goto(p, url)
    await drawn(p)
    assert.deepEqual(await counts(p), ['Empty board', '6 digits · 1 note'])
  }))

  it('after Keep on a copy dated ahead of the clock, new play is backed up and offered when it is lost (#2266)', () => withPage(async ({ p, url }) => {
    await playAndLose(p, url)
    await p.evaluate((prefix) => {
      const key = `${prefix}progress_restore-one`
      const held = JSON.parse(window.localStorage.getItem(key))
      const time = Date.now() + 24 * 60 * 60 * 1000
      held.data = { text: JSON.stringify({ ...JSON.parse(held.data.text), time }), time }
      window.localStorage.setItem(key, JSON.stringify(held))
    }, GM_PREFIX)
    await goto(p, url)
    await pressKeep(p)
    await typeRow(p, 4, [0, 1])
    await loseSave(p)
    await goto(p, url)
    await drawn(p)
    assert.deepEqual(await counts(p), ['Empty board', '2 digits'])
  }))

  // What an older version left where moves were made under its bar: a save, and the waiting copy.
  for (const [answer, press, digits, notes] of /** @type {[string, (p: Page) => Promise<void>, number, string[]][]} */ ([['Restore', pressRestore, 3, ['kept']], ['Keep', pressKeep, 1, ['mine']]])) {
    it(`over a save, both boards are shown, leaving changes neither, and ${answer} gives the one it names`, () => withPage(async ({ p, url }) => {
      await goto(p, url)
      await startPuzzle(p)
      await typeRow(p, 4, [0])
      await placeNote(p, NOTE_AT, 'mine')
      await p.click('#control-normal')
      await save(p)
      const mine = Object.entries(await siteData(p)).filter(([key]) => !key.startsWith(GM_PREFIX))
      await goto(p, EMPTY_PAGE)
      await p.evaluate(() => window.localStorage.clear())
      await playAndLose(p, url)
      await goto(p, url)
      await p.locator(DIALOG).waitFor()
      await goto(p, EMPTY_PAGE)
      await p.evaluate((entries) => entries.forEach(([key, value]) => window.localStorage.setItem(key, value)), mine)
      const before = await siteData(p)
      for (let visit = 0; visit < 2; visit++) {
        await goto(p, url)
        await drawn(p)
        assert.deepEqual(await counts(p), ['1 digit · 1 note', '3 digits · 1 note'])
        // Each picture has its own board's digits and not the other's, nor those of the board under the dialog.
        const inked = async (picture) => Promise.all([[4, 0], [0, 1]].map(async (cell) => await inkIn(p, picture, cell, DIGIT_BLUE) > 20))
        assert.deepEqual([await inked(0), await inked(1)], [[true, false], [false, true]])
        if (visit > 0) break
        await goto(p, EMPTY_PAGE)
        assert.deepEqual(await siteData(p), before)
      }
      await press(p)
      await shows(p, digits, notes)
      await opensWith(p, url, digits, notes)
    }))
  }

  for (const [answer, press, digits, notes] of /** @type {[string, (p: Page) => Promise<void>, number, string[]][]} */ ([['Restore', pressRestore, 3, ['kept']], ['Keep', pressKeep, 0, []]])) {
    it(`${answer} in one of two windows closes the dialog in the other, which loads what is saved`, () => withPage(async ({ p, url, window }) => {
      await playAndLose(p, url)
      const other = await window()
      for (const each of [p, other]) await openOffer(each, url)
      const [loaded] = await Promise.all([other.waitForEvent('load'), press(p)])
      assert.ok(loaded)
      await startPuzzle(other)
      await offersNothing(other)
      await shows(other, digits, notes)
    }))
  }

  // A window behind another: what the first has played since is there after it, whatever is done in it and whichever is left last.
  /** @type {Record<string, (other: Page) => Promise<unknown>>} */
  const behind = {
    'is left': async () => {},
    'is come back to': async (other) => {
      await Promise.all([other.waitForEvent('load'), other.evaluate(() => { window.dispatchEvent(new window.Event('focus')) })])
      await startPuzzle(other)
    },
    'presses Restore': pressRestore,
    // The press answers nothing: the page loads what the other has played.
    'presses Keep': async (other) => {
      await Promise.all([other.waitForEvent('load'), button(other, 'Keep current').click()])
      await startPuzzle(other)
    }
  }
  for (const [what, act] of Object.entries(behind)) {
    for (const lastLeft of [0, 1]) {
      it(`the first window's play is whole when a second one behind it ${what}, the ${lastLeft === 0 ? 'first' : 'second'} left last`, () => withPage(async ({ p, url, window }) => {
        await playAndLose(p, url)
        const other = await window({ before: 'document.hasFocus = () => false' })
        for (const each of [p, other]) await openOffer(each, url)
        await pressRestore(p)
        await shows(p, 3, ['kept'])
        await typeRow(p, 0, [3, 4, 5])
        await save(p)
        assert.deepEqual(await offered(other), ['restore-one'], 'it waits for the player')
        await act(other)
        if (what !== 'is left') await shows(other, 6, ['kept'])
        const windows = [p, other]
        await goto(windows[1 - lastLeft], EMPTY_PAGE)
        await goto(windows[lastLeft], EMPTY_PAGE)
        await opensWith(p, url, 6, ['kept'])
        assert.equal(JSON.parse((await progressOf(p)).copy).replay, JSON.parse((await progressOf(p)).site).replay)
      }))
    }
  }

  // The browser gives a tab behind no frame until the player comes to it, and Text Anywhere shows and saves its notes in one.
  const NO_FRAMES = `{
    const frame = window.requestAnimationFrame.bind(window)
    const waiting = []
    document.hasFocus = () => Boolean(window.shown)
    window.requestAnimationFrame = (run) => window.shown ? frame(run) : waiting.push(run) + 1e6
    window.comeTo = () => { window.shown = true; window.dispatchEvent(new Event('focus')); waiting.splice(0).forEach((run) => run(performance.now())) }
  }`
  for (const [told, deaf] of [['told', ''], ['not told', ';delete window.BroadcastChannel']]) {
    it(`a tab opened behind, ${told} of the answer, loses no note of the first window's when the player comes to it`, () => withPage(async ({ p, url, window: open }) => {
      await playAndLose(p, url)
      const other = await open({ before: NO_FRAMES + deaf })
      for (const each of [p, other]) {
        await goto(each, url)
        await each.locator(DIALOG).waitFor()
      }
      await pressRestore(p)
      await typeRow(p, 4, [0])
      await goto(p, EMPTY_PAGE)
      await Promise.all([other.waitForEvent('load'), other.evaluate(() => /** @type {any} */ (window).comeTo())])
      await opensWith(p, url, 4, ['kept'])
    }))
  }

  it('with the drawing broken the dates, the counts and both answers are there', () => withPage(async ({ p, url }) => {
    await playAndLose(p, url)
    await p.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { new Function('PuzzleTools.getSvgCSS = () => { throw new Error("planted") }')() })) // eslint-disable-line no-new-func
    await goto(p, url)
    const pictures = p.locator(`${DIALOG} .puzzle-history-restore-picture`)
    await pictures.last().filter({ hasText: 'No picture of this board' }).waitFor()
    assert.deepEqual([await pictures.allTextContents(), await counts(p)], [Array(2).fill('No picture of this board'), ['Empty board', '3 digits · 1 note']])
    await pressRestore(p)
    await shows(p, 3, ['kept'])
  }, { expectedSkips: [/pictures in the restore dialog/] }))

  it('with the browser\'s storage full Restore says so and changes nothing, and works once there is room', () => withPage(async ({ p, url }) => {
    await playAndLose(p, url)
    await goto(p, url)
    await p.locator(DIALOG).waitFor()
    const before = await siteData(p)
    await p.evaluate(() => {
      // SudokuPad's own late save of its settings would fail too.
      Framework.setData = () => {}
      let filler = ''
      for (let size = 2 ** 22; size >= 1; size /= 2) {
        try {
          window.localStorage.setItem('filler', filler + 'x'.repeat(size))
          filler += 'x'.repeat(size)
        } catch {}
      }
    })
    await button(p, 'Restore backup').click()
    await p.locator(`${DIALOG} [role="alert"]`, { hasText: 'Not restored: the browser has no room.' }).waitFor()
    await p.evaluate(() => window.localStorage.removeItem('filler'))
    assert.deepEqual(await siteData(p), before)
    await pressRestore(p)
    await shows(p, 3, ['kept'])
  }))

  const RED = [221, 34, 34]
  it('a picture shows what the fog of its own board has lifted from, and nothing under it', () => withPage(async ({ p, url }) => {
    await goto(p, url)
    await startPuzzle(p)
    await clickCell(p, 1, 1)
    await p.keyboard.press('7')
    // A given the fog hides takes the solver's marks.
    await pickTool(p, 'centre')
    await clickCell(p, 7, 1)
    await p.keyboard.press('5')
    await loseSave(p)
    await goto(p, url)
    await drawn(p)
    // The red line crosses the three cells: the start's light has the first, the digit's the second, neither the third.
    const cells = [[1, 1], [2, 2], [6, 6]]
    const seen = async (picture) => Promise.all(cells.map(async (cell) => await inkIn(p, picture, cell, RED) > 20))
    assert.deepEqual([await seen(0), await seen(1)], [[true, false, false], [true, true, false]])
    assert.deepEqual(await counts(p), ['Empty board', '1 digit · 1 cell with pencil marks'])
  }, { puzzle: { givens: [[7, 1, 9]], foglight: [[0, 0], [0, 1], [1, 0], [1, 1]], lines: [{ wayPoints: [[0.5, 0.5], [7.5, 7.5]], color: '#d22', thickness: 12 }] } }))

  // The color a note on the page is drawn in, as [r, g, b].
  const noteInk = (p, text) => p.evaluate((want) => {
    const note = [...document.querySelectorAll('.text-anywhere-text')].find((each) => each.textContent === want)
    return window.getComputedStyle(note).color.match(/\d+/g).slice(0, 3).map(Number)
  }, text)
  // Two notes in two colors are lost with the board, and the pictures are taken before they are restored: the colors they show on the restored board are the ones the pictures must hold.
  // `savedSince`: settings another window saves once the offer is made, too late for this one's copier to have them.
  const lostNotes = async (p, url, notes, savedSince = {}) => {
    await goto(p, url)
    await startPuzzle(p)
    await pickTool(p, 'textanywhere')
    for (const [key, at, text] of notes) {
      await p.click(`.controls-input button[data-key="${key}"]`)
      await placeNote(p, at, text)
    }
    await p.click('#control-normal')
    const inksOf = () => Promise.all(notes.map(([, , text]) => noteInk(p, text)))
    const played = await inksOf()
    await loseSave(p)
    await p.addInitScript((entries) => {
      const { showModal } = window.HTMLDialogElement.prototype
      window.HTMLDialogElement.prototype.showModal = function () {
        Object.entries(entries).forEach(([key, value]) => window.localStorage.setItem(`svencodes_${key}`, JSON.stringify(value)))
        return showModal.call(this)
      }
    }, savedSince)
    await goto(p, url)
    await drawn(p)
    const pictures = [await pixelsOf(p, 0), await pixelsOf(p, 1)]
    await pressRestore(p)
    return { pictures, played, inks: await inksOf() }
  }
  it('the notes are in the backup\'s picture where they were put, in the color they had before the loss and have on the restored board, and not in the picture of the empty board', () => withPage(async ({ p, url }) => {
    const { pictures: [empty, backup], played, inks } = await lostNotes(p, url, [[6, [1.2, 0.2], 'plain'], [4, [4.2, 0.2], 'tinted']])
    assert.notDeepEqual(inks[0], inks[1], 'the two notes differ in color')
    assert.deepEqual(inks, played, 'Text Anywhere\'s note colors came back')
    const rows = [1, 4]
    const sum = (pixels, row, color) => [0, 1, 2].reduce((total, col) => total + inkNear(pixels, [row, col], color), 0)
    assert.deepEqual(rows.map((row, i) => sum(empty, row, inks[i])), [0, 0], 'no note in the empty board\'s picture')
    assert.deepEqual(rows.map((row, i) => sum(backup, row, inks[i]) > 20), [true, true], 'each note is in the backup\'s picture, in its color')
  }))

  it('note colors saved since the loss are the ones in the backup\'s picture and on the restored board', () => withPage(async ({ p, url }) => {
    const purple = '#aa22cc'
    const { pictures: [empty, backup], inks } = await lostNotes(p, url, [[4, [1.2, 0.2], 'plain']], { TextAnywhere_colors: Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => [n, purple])) })
    const sum = (pixels) => [0, 1, 2].reduce((total, col) => total + inkNear(pixels, [1, col], [170, 34, 204]), 0)
    assert.deepEqual([sum(empty), sum(backup) > 20, inks], [0, true, [[170, 34, 204]]])
  }))

  // The second set is none the script would start with, so the open tab's own colors are what must come back.
  const PURPLE = { hex: '#aa22cc', ink: [170, 34, 204] }
  for (const [what, key, want] of /** @type {[string, string | null, number[]][]} */ ([['the default color', null, [82, 82, 82]], ['a picked color the solver has changed', '4', PURPLE.ink]])) {
    it(`a note in ${what} keeps it, and the backup its note colors, when the site's data is cleared with the tab open (#2315)`, () => withPage(async ({ p, url }) => {
      if (key) await p.evaluate(([name, hex]) => window.localStorage.setItem(name, JSON.stringify(Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => [n, hex])))), [NOTE_COLORS_KEY, PURPLE.hex])
      await goto(p, url)
      await startPuzzle(p)
      await pickTool(p, 'textanywhere')
      if (key) await p.click(`.controls-input button[data-key="${key}"]`)
      await placeNote(p, NOTE_AT, 'kept')
      await p.click('#control-normal')
      await save(p)
      const reload = async () => {
        await p.reload({ waitUntil: 'load' })
        await startPuzzle(p)
        await offersNothing(p)
      }
      await reload()
      assert.deepEqual(await noteInk(p, 'kept'), want)
      const backup = await backupOf(p, NOTE_COLORS_KEY)
      assert.notEqual(backup, null)
      await clearSite(p)
      await reload()
      assert.deepEqual(await noteInk(p, 'kept'), want)
      // The Text tool's first use saves the note colors where none are saved.
      await pickTool(p, 'textanywhere')
      await reload()
      assert.deepEqual([await noteInk(p, 'kept'), await backupOf(p, NOTE_COLORS_KEY)], [want, backup])
    }))
  }

  it('a note the fog hides is not in the picture, and one over what the fog has lifted from is', () => withPage(async ({ p, url }) => {
    const { pictures: [, backup], inks: [ink] } = await lostNotes(p, url, [[4, [0.2, 0.2], 'seen'], [4, [6.2, 6.2], 'gone'], [4, [0.4, 1.2], 'wide wide wide']])
    assert.deepEqual([inkNear(backup, [0, 0], ink) > 20, inkNear(backup, [6, 6], ink), inkNear(backup, [6, 7], ink)], [true, 0, 0])
    // Its corner is over the lit cell and its middle over one that is not: the middle counts.
    assert.equal(inkNear(backup, [0, 1], ink), 0)
  }, { puzzle: { foglight: [[0, 0], [0, 1], [1, 0], [1, 1]] } }))

  it('the marks Pen Tool Extras draws are in the backup\'s picture and not on the board under it', () => withPage(async ({ p, url }) => {
    await goto(p, url)
    await startPuzzle(p)
    // The dot in a cell's middle, in green.
    await p.evaluate(() => { for (const act of ['sl:r5c5', 'pe:z4', 'ds', 'sl:r1c1', 'vl:1', 'ds']) Framework.app.puzzle.act(act) })
    await loseSave(p)
    await goto(p, url)
    await drawn(p)
    assert.equal(await p.locator('#board #cell-pen path').count(), 0)
    const white = (picture) => inkIn(p, picture, [4, 4], [255, 255, 255])
    assert.ok(await white(1) < await white(0) - 10, 'the dot is in the backup\'s picture alone')
  }, { scripts: ['pen-tool-extras.user.js', ...SCRIPTS] }))

  const EVERY_PART_ON = `window.localStorage.setItem('${GM_PREFIX}${SWITCHES_KEY}', '${JSON.stringify(Object.fromEntries(PARTS.map(({ id }) => [id, true])))}')`
  const SEPARATE = SCRIPT_FILES.filter((file) => !/^(puzzle-megapack|logic-masters|penpa|color-by-digit)/.test(file))
  for (const [what, scripts, before] of /** @type {[string, Script[], string?][]} */ ([['every script', SEPARATE], ['the Megapack', [MEGAPACK], EVERY_PART_ON]])) {
    for (const viewport of [{ width: 1200, height: 900 }, { width: 860, height: 520 }]) {
      it(`with ${what} on, at ${viewport.width}x${viewport.height}, the whole dialog is in the window over everything else, and Restore works`, () => withPage(async ({ p, url }) => {
        await playAndLose(p, url)
        await goto(p, url)
        await drawn(p)
        const { inside, onTop } = await p.locator(DIALOG).evaluate((dialog) => ({
          inside: dialog.scrollHeight <= dialog.clientHeight + 1 && [...dialog.querySelectorAll('canvas, button')].every((el) => { const { top, bottom, left, right } = el.getBoundingClientRect(); return top >= 0 && left >= 0 && bottom <= window.innerHeight && right <= window.innerWidth }),
          onTop: [...dialog.querySelectorAll('button')].every((el) => { const { x, y, width, height } = el.getBoundingClientRect(); return el.contains(document.elementFromPoint(x + width / 2, y + height / 2)) })
        }))
        assert.deepEqual([inside, onTop], [true, true])
        await pressRestore(p)
        await shows(p, 3, ['kept'])
      }, { scripts, before, viewport }))
    }
  }

  // SudokuPad loads another puzzle in the same page (#2245). Three digits in each puzzle of `played`, then its data is lost.
  const PACK = ['one', 'two'].map((name, i) => ({ id: `restore-pack-${name}`, givens: [[8, 8 - i, 9 - i]], metadata: { title: `Pack ${name}` } }))
  const [ONE, TWO] = PACK.map(({ id }) => id)
  // The dialog opens a while after its puzzle on purpose, on a slow machine later than any quiet time.
  const offers = async (p, ...ids) => assert.deepEqual(await settle(() => offered(p), ids, SETTLE_MS, Infinity), ids)
  const lostPack = (played, body) => withPage(async ({ p }) => {
    const link = await packLinkFor(p, PACK)
    await routePack(p, link)
    await goto(p, link)
    await listDrawn(p, ONE)
    await closeList(p)
    for (const index of played) {
      if (index > 0) await followPackLink(p, index, PACK[index].id)
      await typeRow(p, index, COLS)
      await save(p)
    }
    await loseSave(p)
    await goto(p, link)
    await listDrawn(p, ONE)
    await body(p)
  })

  it('each puzzle of a pack has its own offer, and Restore gives each its progress', () => lostPack([0, 1], async (p) => {
    await offers(p, ONE)
    await followPackLink(p, 1, TWO)
    await offers(p, TWO)
    // Text Anywhere's key, whose listener was there before this offer.
    await p.keyboard.press('t')
    assert.equal(await p.evaluate(() => Framework.app.tool), 'normal')
    await p.goBack()
    await puzzleOpened(p, ONE)
    await offers(p, ONE)
    for (const [index, id] of [ONE, TWO].entries()) {
      await Promise.all([p.waitForEvent('load'), button(p, 'Restore backup').click()])
      await listDrawn(p, id)
      await offersNothing(p)
      assert.equal(await settle(() => digitCount(p), 3), 3)
      if (index > 0) break
      await pickFromList(p, 1, TWO)
      await offers(p, TWO)
    }
  }))

  it('Keep in a pack answers for the puzzle on screen, and a puzzle with no copy is offered nothing', () => lostPack([0], async (p) => {
    await offers(p, ONE)
    await button(p, 'Keep current').click()
    await pickFromList(p, 1, TWO)
    await offersNothing(p)
    await typeRow(p, 1, [0])
    await save(p)
    await followPackLink(p, 0, ONE)
    await offersNothing(p)
    assert.equal(await digitCount(p), 0)
    assert.equal(JSON.parse((await progressOf(p, TWO)).site).replay.length > 0, true)
  }))

  it('the pictures of Endless Puzzles\' list, drawn by loading its puzzles in place, leave the offer and every copy', () => withPage(async ({ p, url }) => {
    const second = await puzzleIdFor(p, puzzleData({ id: 'restore-two' }))
    for (const each of [`https://sudokupad.app/${second}`, url]) {
      await goto(p, each)
      await startPuzzle(p)
      await typeRow(p, 0, COLS)
      await loseSave(p)
    }
    await goto(p, url)
    await offers(p, 'restore-one')
    const copies = async () => (await Promise.all(['restore-one', 'restore-two'].map((id) => progressOf(p, id)))).map(({ copy }) => copy)
    const before = await copies()
    // The list's own saved puzzles, so it asks SudokuPad's server for none.
    await p.evaluate((id) => Framework.setData('endlesspuzzles', { version: '1.0.0', puzzles: [id], sets: [{ title: 'Live set', start: id, current: [0], archive: [] }] }), second)
    await p.evaluate(() => {
      const shown = []
      Object.assign(window, { loadedInPlace: shown })
      Framework.app.puzzle.on('loaded', () => shown.push(Framework.app.puzzle.puzzleId))
    })
    await p.evaluate(() => Framework.features.endless.handleShowDialog())
    const loads = ['restore-two', 'restore-one']
    // SudokuPad loads the player's own puzzle back once the list is drawn, which on a slow machine is later than any quiet time.
    assert.deepEqual(await settle(() => p.evaluate(() => /** @type {any} */ (window).loadedInPlace), loads, SETTLE_MS, Infinity), loads)
    await offers(p, 'restore-one')
    await loadInPlace(p)
    await offers(p, 'restore-one')
    assert.deepEqual(await copies(), before)
    await pressRestore(p)
    await shows(p, 3, [])
  }))
})
