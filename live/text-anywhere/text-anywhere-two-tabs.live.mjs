// Two tabs of one puzzle: the notes follow the digits, the last tab to save wins, and no tab's notes are merged with another's (#2024).
import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import * as textAnywhere from './text-anywhere-fixtures.mjs'
import { settle } from '../settle.mjs'
import { addPage, useBrowser } from '../session.mjs'
import { boardState, enter, placeNote, restart } from '../board.mjs'

const { SCRIPT_FILE } = textAnywhere

const browser = useBrowser()

describe('Text Anywhere with two tabs of one puzzle (#2024)', { concurrency: false }, () => {
  let context, a, b, errorsA, errorsB

  const texts = (page) => textAnywhere.texts(page)
  const shown = (page, want) => settle(() => texts(page), want)
  const reloadB = async () => {
    await textAnywhere.reloadOnTextAnywhere(b)
  }

  before(async () => {
    ;({ context, p: a, errors: errorsA } = await textAnywhere.open(browser()))
    await restart(a)
    await textAnywhere.forgetNotes(a)
    await textAnywhere.reloadOnTextAnywhere(a)
  })
  after(async () => { await context.close() })

  it('a note an older tab adds does not take the notes of the tab that saved last: its reload shows its own notes and digits, and Undo and Redo step through them', async () => {
    await placeNote(a, [1.5, 1.5], 'start')
    ;({ p: b, errors: errorsB } = await addPage(context, [SCRIPT_FILE]))
    await b.locator(textAnywhere.TOOL_BUTTON).waitFor({ state: 'visible' })
    await b.bringToFront()
    assert.deepEqual(await texts(b), ['start'], 'tab B opens with the first note')
    await placeNote(b, [3.5, 1.5], 'B1')
    await placeNote(b, [5.5, 1.5], 'B2')
    await b.click('#control-normal')
    await enter(b, 0, 0, '5')
    await a.bringToFront()
    await placeNote(a, [7.5, 1.5], 'A2')
    assert.deepEqual(await texts(a), ['start', 'A2'])
    await b.bringToFront()
    const digits = await boardState(b)
    await reloadB()
    assert.equal(await boardState(b), digits, 'tab B keeps its digit')
    assert.deepEqual(await texts(b), ['start', 'B1', 'B2'], 'and its notes')
    await b.click('#control-undo')
    await b.click('#control-undo')
    assert.deepEqual(await shown(b, ['start', 'B1']), ['start', 'B1'], 'Undo takes B2 back')
    await b.click('#control-undo')
    assert.deepEqual(await shown(b, ['start']), ['start'], 'and B1')
    await b.click('#control-redo')
    await b.click('#control-redo')
    assert.deepEqual(await shown(b, ['start', 'B1', 'B2']), ['start', 'B1', 'B2'], 'Redo brings them back in order')
  })

  it('SudokuPad saving its progress writes no notes when the store already holds them', async () => {
    const writes = await b.evaluate(async () => {
      let count = 0
      const setItem = window.Storage.prototype.setItem
      window.Storage.prototype.setItem = function (key, value) {
        if (String(key).includes('TextAnywhere_')) count++
        return setItem.call(this, key, value)
      }
      for (let i = 0; i < 3; i++) {
        Framework.app.puzzle.saveProgress(true)
        await new Promise((resolve) => window.requestAnimationFrame(() => window.requestAnimationFrame(resolve)))
      }
      window.Storage.prototype.setItem = setItem
      return count
    })
    assert.equal(writes, 0, 'three saves of the progress wrote no note data')
  })

  it('leaves no page error', () => {
    assert.deepEqual(errorsA, [])
    assert.deepEqual(errorsB, [])
  })
})
