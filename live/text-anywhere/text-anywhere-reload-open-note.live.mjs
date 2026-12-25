// A reload with a note open keeps the typed text and the undo steps made before it (#1980).
import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import * as textAnywhere from './text-anywhere-fixtures.mjs'
import { flushSave } from '../all-scripts.mjs'
import { settle } from '../settle.mjs'
import { useBrowser } from '../session.mjs'
import { clickAt, restart, typeText } from '../board.mjs'

const { TEXT_BOX } = textAnywhere
const FIRST_AT = [2.5, 2.5]
const SECOND_AT = [5.5, 2.5]
const THIRD_AT = [7.5, 6.5]

const browser = useBrowser()

describe('Text Anywhere: a reload with a note open (#1980)', { concurrency: false }, () => {
  let context, p, errors

  const reload = () => textAnywhere.reloadOnTextAnywhere(p)
  const undo = async () => { await p.click('#control-undo'); await textAnywhere.frames(p) }
  const redo = async () => { await p.click('#control-redo'); await textAnywhere.frames(p) }
  const shown = (want) => settle(() => textAnywhere.texts(p), want)

  before(async () => {
    ;({ context, p, errors } = await textAnywhere.open(browser()))
    await textAnywhere.forgetNotes(p)
    await reload()
  })
  after(async () => { await context.close() })

  it('a third note open and typed in, a reload: the text is there and the earlier steps undo and redo in order', async () => {
    await typeText(p, FIRST_AT, 'one')
    await typeText(p, SECOND_AT, 'two')
    await clickAt(p, THIRD_AT)
    await p.locator(TEXT_BOX).waitFor({ state: 'attached' })
    await p.keyboard.type('three')
    // The open note is saved with the rest once typing pauses; SudokuPad has saved its stack too.
    await settle(() => textAnywhere.saved(p).then((notes) => notes.length), 3)
    await flushSave(p)
    assert.equal((await textAnywhere.saved(p)).length, 3, 'a save of SudokuPad\'s progress leaves the open note saved')
    await reload()
    assert.deepEqual(await textAnywhere.texts(p), ['one', 'two', 'three'], 'the typed text is still there')
    await undo()
    assert.deepEqual(await shown(['one', 'three']), ['one', 'three'], 'Undo takes the second note back and leaves the one being typed')
    await undo()
    assert.deepEqual(await shown(['three']), ['three'], 'a second Undo takes the first note back')
    await redo()
    assert.deepEqual(await shown(['one', 'three']), ['one', 'three'], 'Redo brings the first back')
    await redo()
    assert.deepEqual(await shown(['one', 'two', 'three']), ['one', 'two', 'three'], 'and the second')
  })

  for (const delay of [0, 120, 400]) {
    it(`a reload ${delay} ms after a note is placed keeps it, and Undo takes it back (#2024)`, async () => {
      await restart(p)
      await textAnywhere.forgetNotes(p)
      await reload()
      await typeText(p, FIRST_AT, 'quick')
      await p.waitForTimeout(delay)
      await reload()
      assert.deepEqual(await textAnywhere.texts(p), ['quick'])
      await undo()
      assert.deepEqual(await shown([]), [], 'Undo takes it back')
    })
  }

  it('leaves no page error', () => assert.deepEqual(errors, []))
})
