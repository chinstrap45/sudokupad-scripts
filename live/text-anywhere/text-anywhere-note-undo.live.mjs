import { after, before, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import * as textAnywhere from './text-anywhere-fixtures.mjs'
import { useBrowser } from '../session.mjs'
import { holdTimer } from '../page.mjs'
import { boxOpen, emptyCell, finishNote, gridPoint, undoDepth } from '../board.mjs'

const SPOT = [3.5, 3.5]

const browser = useBrowser()

describe('Text Anywhere\'s undo inside an open note', { concurrency: false }, () => {
  let context, p, errors, boxText

  const openNote = async () => p.mouse.click(...await gridPoint(p, SPOT))

  before(async () => {
    ;({ context, p, errors } = await textAnywhere.open(browser(), { contextOptions: { permissions: ['clipboard-read', 'clipboard-write'] } }))
    ;({ boxText } = textAnywhere.tools(p))
  })
  after(async () => { await context.close() })
  beforeEach(async () => {
    // A failed test leaves its note open, and the reload would save it for the next test.
    if (await boxOpen(p)) await finishNote(p)
    await textAnywhere.forgetNotes(p)
    await textAnywhere.reloadOnTextAnywhere(p)
    // Chromium ends the undo step being typed when any element of the page has its children replaced, as each redraw of the timer does (#2302).
    await holdTimer(p)
  })

  it('Ctrl+Z twice after typing abc leaves a, Ctrl+Y gives ab, and SudokuPad\'s undo stack', async () => {
    await p.click(textAnywhere.DIGIT_BUTTON)
    const [row, col] = await emptyCell(p) // the recording's r1c1 is a given, which takes no digit
    await p.mouse.click(...await gridPoint(p, [row + 0.5, col + 0.5]))
    await p.keyboard.press('5')
    await textAnywhere.pickTextAnywhere(p)
    const before = await undoDepth(p)
    assert.equal(before > 0, true, 'SudokuPad has a step to lose')
    // SudokuPad's key listeners are on the document and window; none may see an undo or redo key.
    await p.evaluate(() => {
      window.__undoKeys = 0
      for (const target of [document, window]) target.addEventListener('keydown', (/** @type {KeyboardEvent} */ e) => { if ((e.ctrlKey || e.metaKey) && /^[zy]$/i.test(e.key)) window.__undoKeys++ })
    })
    await openNote()
    await p.keyboard.type('abc')
    await p.keyboard.press('Control+z')
    await p.keyboard.press('Control+z')
    assert.equal(await boxText(), 'a')
    await p.keyboard.press('Control+y')
    assert.equal(await boxText(), 'ab')
    assert.equal(await undoDepth(p), before, 'SudokuPad\'s undo stack is unchanged')
    assert.equal(await p.evaluate(() => window.__undoKeys), 0, 'no undo or redo key reached the page')
    await finishNote(p)
  })

  it('Ctrl+Shift+Z redoes as Ctrl+Y does', async () => {
    await openNote()
    await p.keyboard.type('abc')
    await p.keyboard.press('Control+z')
    await p.keyboard.press('Control+Shift+z')
    assert.equal(await boxText(), 'abc')
    await finishNote(p)
  })

  it('Redo makes a symbol again after its swap is undone', async () => {
    await openNote()
    await p.keyboard.type('->')
    await p.keyboard.press('Control+z')
    assert.equal(await boxText(), '->')
    await p.keyboard.press('Control+y')
    assert.equal(await boxText(), '→')
    await finishNote(p)
  })

  it('the first Backspace right after each symbol swap undoes it', async () => {
    await openNote()
    for (const [typed, swapped, undone] of [['->', '→', '->'], ['a<-', 'a←', 'a<-'], ['!=', '≠', '!='], ['<=', '≤', '<='], ['>=', '≥', '>='], ['sum ', 'Σ ', 'sum ']]) {
      await p.keyboard.type(typed)
      assert.equal(await boxText(), swapped)
      await p.keyboard.press('Backspace')
      assert.equal(await boxText(), undone, `Backspace after ${typed}`)
      await p.keyboard.press('Control+a')
      await p.keyboard.press('Delete')
    }
    await finishNote(p)
  })

  it('after the undo the caret is collapsed, so the next Backspace deletes one character and typing keeps the restored text', async () => {
    await openNote()
    await p.keyboard.type('ab->')
    await p.keyboard.press('Backspace')
    await p.keyboard.type('x')
    assert.equal(await boxText(), 'ab->x')
    await p.keyboard.press('Control+a')
    await p.keyboard.press('Delete')
    await p.keyboard.type('ab->')
    await p.keyboard.press('Backspace')
    await p.keyboard.press('Backspace')
    assert.equal(await boxText(), 'ab-')
    await finishNote(p)
  })

  it('a character typed after the swap, an arrow key or Ctrl+Backspace makes Backspace an ordinary delete', async () => {
    await openNote()
    const cases = /** @type {[name: string, keys: string[], expected: string][]} */ ([
      ['a typed character', ['x', 'Backspace'], '→'],
      ['an arrow key', ['ArrowLeft', 'ArrowRight', 'Backspace'], ''],
      ['Ctrl+Backspace', ['Control+Backspace'], '']
    ])
    for (const [name, keys, expected] of cases) {
      await p.keyboard.type('->')
      for (const key of keys) await (key.length === 1 ? p.keyboard.type(key) : p.keyboard.press(key))
      assert.equal(await boxText(), expected, name)
      await p.keyboard.press('Control+a')
      await p.keyboard.press('Delete')
    }
    await finishNote(p)
  })

  it('a click that moves the caret makes Backspace an ordinary delete', async () => {
    await openNote()
    await p.keyboard.type('->')
    const box = await p.locator('#text-anywhere-layer .text-anywhere-textbox').boundingBox()
    await p.mouse.click(box.x + 2, box.y + box.height / 2)
    await p.keyboard.press('Backspace')
    assert.equal(await boxText(), '→', 'Backspace at the start of the note deletes nothing, and does not undo')
    await finishNote(p)
  })

  it('a character typed right after a symbol is its own undo step', async () => {
    await openNote()
    await p.keyboard.type('->x')
    await p.keyboard.press('Control+z')
    assert.equal(await boxText(), '→')
    await p.keyboard.press('Control+z')
    assert.equal(await boxText(), '->')
    await finishNote(p)
  })

  it('Ctrl+Z after a paste removes the whole paste', async () => {
    await openNote()
    await p.keyboard.type('x')
    await p.evaluate(() => navigator.clipboard.writeText('pasted\ntext'))
    await p.keyboard.press('Control+v')
    assert.equal(await boxText(), 'xpasted\ntext')
    await p.keyboard.press('Control+z')
    assert.equal(await boxText(), 'x')
    await finishNote(p)
  })

  it('Ctrl+Z brings back a deletion and takes out typing after a line break', async () => {
    await openNote()
    await p.keyboard.type('ab')
    await p.keyboard.press('Enter')
    await p.keyboard.type('cd')
    await p.keyboard.press('Backspace')
    await p.keyboard.press('Control+z')
    assert.equal(await boxText(), 'ab\ncd')
    await p.keyboard.press('Control+z')
    await p.keyboard.press('Control+z')
    assert.equal(await boxText(), 'ab', 'both letters after the line break are undone')
    await p.keyboard.press('Control+y')
    await p.keyboard.press('Control+y')
    assert.equal(await boxText(), 'ab\ncd', 'redo brings the line break back with them')
    await finishNote(p)
  })

  it('a reopened note has a fresh history: Ctrl+Z does nothing to its text', async () => {
    await openNote()
    await p.keyboard.type('abc')
    await finishNote(p)
    await textAnywhere.reopen(p, await gridPoint(p, SPOT))
    assert.equal(await boxText(), 'abc')
    await p.keyboard.press('Control+z')
    assert.equal(await boxText(), 'abc')
    await finishNote(p)
  })

  it('leaves no page error', () => assert.deepEqual(errors, []))
})
