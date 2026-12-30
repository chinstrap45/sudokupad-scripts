// SudokuPad's pen tool stores a stroke's color only when it differs from the tool's `stateColor`, which an Undo leaves as it was (#2028).
import { after, before, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import * as extras from './pen-tool-extras-fixtures.mjs'
import { captureConsoleErrors, restartPuzzle } from '../page.mjs'
import { placeNote, redoOnce, texts, UNDO_PRESSES, undoOnce, withoutUndoMarks } from '../board.mjs'
import { drawAcross, penEntries, selectPenOnPage } from '../pen.mjs'
import { settle } from '../settle.mjs'
import { useBrowser } from '../session.mjs'
import * as textAnywhere from '../text-anywhere/text-anywhere-fixtures.mjs'

const browser = useBrowser()

describe('Pen Tool Extras: an Undo leaves an earlier line its color', { concurrency: false }, () => {
  let context, p, errors

  const lines = async () => withoutUndoMarks(await penEntries(p), textAnywhere.UNDO_MARK_PEN)
  const draw = async (page, key, row) => {
    await selectPenOnPage(p, page, key)
    await drawAcross(p, row)
  }

  before(async () => {
    ;({ context, p, errors } = await extras.open(browser(), { seed: captureConsoleErrors, scripts: [extras.SCRIPT_FILE, 'text-anywhere.user.js'] }))
  })
  beforeEach(async () => {
    await restartPuzzle(p)
  })
  after(async () => { await context.close() })

  for (const how of Object.keys(UNDO_PRESSES)) {
    for (const [name, first, second] of [
      ['a page 1 pen', [1, 1], [1, 3]],
      ['a dashed pen', [2, 1], [1, 3]],
      ['a page 3 pen (an arrow line, which carries its own color, so this only checks it still undoes and redoes)', [3, 1], [3, 3]]
    ]) {
      it(`${how}: a line drawn in ${name}, undone and drawn again, keeps its color through the undo of a line elsewhere and the redo`, async () => {
        await draw(...first, 1)
        const redLine = await lines()
        assert.ok(redLine.length > 0)
        await undoOnce(p, how)
        assert.deepEqual(await lines(), [])
        await draw(...first, 1)
        assert.deepEqual(await lines(), redLine)
        await draw(...second, 3)
        const both = await lines()
        assert.ok(both.length > redLine.length)
        await undoOnce(p, how)
        assert.deepEqual(await lines(), redLine, 'the first line is unchanged')
        await redoOnce(p)
        assert.deepEqual(await lines(), both, 'the redo brings back the second line, the first unchanged')
      })
    }

    it(`${how}: a dashed line covered by a solid one comes back dashed`, async () => {
      await draw(2, 1, 1)
      const dashed = await lines()
      await undoOnce(p, how)
      await draw(2, 1, 1)
      await draw(1, 1, 1)
      await undoOnce(p, how)
      assert.deepEqual(await lines(), dashed)
    })
  }

  it('Text Anywhere\'s undo marks still undo and redo a note in one press each, with the pen color unchanged', async () => {
    const count = async () => (await texts(p)).length
    await draw(1, 1, 1)
    const first = await lines()
    await placeNote(p, [4.5, 2.5], 'hi')
    await draw(1, 3, 3)
    const all = await lines()
    await undoOnce(p)
    assert.deepEqual(await lines(), first)
    assert.equal(await count(), 1)
    await undoOnce(p)
    assert.equal(await settle(count, 0), 0, 'the note is gone')
    assert.deepEqual(await lines(), first)
    await redoOnce(p)
    assert.equal(await settle(count, 1), 1, 'the note is back')
    await redoOnce(p)
    assert.deepEqual(await lines(), all)
  })

  it('logs no console errors', () => assert.deepEqual(errors, []))
})
