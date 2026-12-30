// Two tabs of one puzzle: the notes follow the digits, the last tab to save wins, and no tab's notes are merged with another's (#2024).
import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import * as textAnywhere from './text-anywhere-fixtures.mjs'
import { flushSave } from '../all-scripts.mjs'
import { settle } from '../settle.mjs'
import { addPage, useBrowser } from '../session.mjs'
import { closeDialogsAFailedCaseOpens, closeDialogWith, savedValue } from '../settings.mjs'
import { boardState, enter, placeNote, restart } from '../board.mjs'

const { CHANGES_PREFIX, SCRIPT_FILE, texts } = textAnywhere

const browser = useBrowser()

describe('Text Anywhere with two tabs of one puzzle (#2024)', { concurrency: false }, () => {
  let context, a, b, errorsA, errorsB

  const shown = (page, want) => settle(() => texts(page), want)
  const savedChanges = async (page) => JSON.stringify(await page.evaluate((key) => Framework.getData(key), CHANGES_PREFIX + await textAnywhere.puzzleKey(page)))

  before(async () => {
    ;({ context, p: a, errors: errorsA } = await textAnywhere.open(browser()))
    await restart(a)
    await textAnywhere.forgetNotes(a)
    await textAnywhere.reloadOnTextAnywhere(a)
  })
  after(async () => { await context.close() })

  it('a tab that reloads after an older tab added a note shows its own notes with its digits, and Undo and Redo step through them', async () => {
    await placeNote(a, [1.5, 1.5], 'start')
    ;({ p: b, errors: errorsB } = await addPage(context, [SCRIPT_FILE]))
    await b.locator(textAnywhere.TOOL_BUTTON).waitFor({ state: 'visible' })
    await b.bringToFront()
    assert.deepEqual(await texts(b), ['start'], 'tab B opens with the first note')
    await placeNote(b, [3.5, 1.5], 'B1')
    await placeNote(b, [5.5, 1.5], 'B2')
    await b.click('#control-normal')
    await enter(b, 0, 2, '4')
    await a.bringToFront()
    await placeNote(a, [7.5, 1.5], 'A2')
    assert.deepEqual(await texts(a), ['start', 'A2'])
    // SudokuPad saves a move's progress after a delay; the older tab's has landed, so the reloading tab's save at unload differs from what is stored and is a save.
    await flushSave(a)
    await b.bringToFront()
    const digits = await boardState(b)
    await textAnywhere.reloadOnTextAnywhere(b)
    assert.equal(await boardState(b), digits, 'tab B keeps its digit')
    assert.deepEqual(await texts(b), ['start', 'B1', 'B2'], 'and its notes')
    // The older tab's progress save can come late, over the reloaded tab's.
    await flushSave(a)
    await b.click('#control-undo')
    await b.click('#control-undo')
    assert.deepEqual(await shown(b, ['start', 'B1']), ['start', 'B1'], 'two Undos take the digit and B2 back')
    const record = await savedChanges(b)
    assert.equal(record.includes('B1') && !record.includes('A2'), true, 'the saved note history is the reloaded tab\'s, not the older tab\'s')
    await b.click('#control-undo')
    assert.deepEqual(await shown(b, ['start']), ['start'], 'and B1')
    await b.click('#control-redo')
    await b.click('#control-redo')
    assert.deepEqual(await shown(b, ['start', 'B1', 'B2']), ['start', 'B1', 'B2'], 'Redo brings them back in order')
  })

  it('SudokuPad saving its progress after a digit writes no notes when the store already holds them', async () => {
    await flushSave(b)
    await b.evaluate(() => {
      const w = /** @type {any} */ (window)
      w.writesOfNotes = 0
      const setItem = window.Storage.prototype.setItem
      w.restoreSetItem = () => { window.Storage.prototype.setItem = setItem }
      window.Storage.prototype.setItem = function (key, value) {
        if (/TextAnywhere_(notes|changes)_/.test(String(key))) w.writesOfNotes++
        return setItem.call(this, key, value)
      }
    })
    try {
      await enter(b, 0, 3, '6')
      await flushSave(b)
      await textAnywhere.frames(b)
      assert.equal(await b.evaluate(() => /** @type {any} */ (window).writesOfNotes), 0, 'a digit and a save of the progress wrote no note data')
    } finally {
      await b.evaluate(() => /** @type {any} */ (window).restoreSetItem())
    }
  })

  it('leaves no page error', () => {
    assert.deepEqual(errorsA, [])
    assert.deepEqual(errorsB, [])
  })
})

describe('Text Anywhere\'s text colors in two tabs', { concurrency: false }, () => {
  let context, older, newer

  before(async () => {
    ;({ context, p: older } = await textAnywhere.open(browser()))
    ;({ p: newer } = await addPage(context, [SCRIPT_FILE]))
    await newer.bringToFront()
    await newer.locator(textAnywhere.TOOL_BUTTON).waitFor({ state: 'visible' })
  })
  after(async () => { await context.close() })
  closeDialogsAFailedCaseOpens(() => older)
  closeDialogsAFailedCaseOpens(() => newer)

  const saveColor = async (page, n, value) => {
    await page.bringToFront()
    await page.click(textAnywhere.SETTINGS_BUTTON)
    await page.locator(`${textAnywhere.SETTINGS_EDITOR} input[data-role="swatch"][data-key="${n}"]`).fill(value)
    await closeDialogWith(page, 'Save', textAnywhere.SETTINGS_EDITOR)
  }

  it('a tab opened before any color was saved, then used first after another tab saved one, takes that color and puts none back', async () => {
    assert.equal(await savedValue(older, textAnywhere.COLORS_KEY), null, 'nothing is saved while neither tab has used the tool')
    await textAnywhere.pickTextAnywhere(newer)
    await saveColor(newer, 1, '#ab12cd')
    const saved = await savedValue(newer, textAnywhere.COLORS_KEY)
    assert.equal(saved[1], '#ab12cd')
    await older.bringToFront()
    await textAnywhere.pickTextAnywhere(older)
    assert.deepEqual(await savedValue(older, textAnywhere.COLORS_KEY), saved)
  })

  it('a color edited in each tab is kept, by Save and by hold to edit', async () => {
    const start = await savedValue(older, textAnywhere.COLORS_KEY)
    const colors = Object.fromEntries(textAnywhere.NINE.map((n) => [n, start[n]]))
    await saveColor(newer, 2, '#ff00aa')
    await saveColor(older, 5, '#00aaff')
    assert.deepEqual(await savedValue(older, textAnywhere.COLORS_KEY), { ...colors, 2: '#ff00aa', 5: '#00aaff' })
    await saveColor(newer, 3, '#123456')
    await older.bringToFront()
    await textAnywhere.holdForPickers(older, `${textAnywhere.KEYPAD} button[data-key="7"]`, 'left', 'visible')
    await older.locator(`${textAnywhere.PICKER}[data-key="7"]`).fill('#654321')
    assert.deepEqual(await savedValue(older, textAnywhere.COLORS_KEY), { ...colors, 2: '#ff00aa', 3: '#123456', 5: '#00aaff', 7: '#654321' })
  })

  it('a progress save in one tab leaves the colors the other tab has saved since', async () => {
    await saveColor(newer, 6, '#0a0b0c')
    const saved = await savedValue(newer, textAnywhere.COLORS_KEY)
    assert.equal(saved[6], '#0a0b0c')
    await flushSave(older)
    assert.deepEqual(await savedValue(older, textAnywhere.COLORS_KEY), saved)
  })
})
