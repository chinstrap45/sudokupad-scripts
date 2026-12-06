// #1575: a delete, an erase drag and Clear all are each one undo mark, and no bar offers the notes back.
import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import * as textAnywhere from './text-anywhere-fixtures.mjs'
import { CLEAR_BUTTON, DIALOG, SELECTED } from './text-anywhere-fixtures.mjs'
import { settle } from '../settle.mjs'
import { useBrowser } from '../session.mjs'
import { gridPoint, mouseDrag, restart, typeText } from '../board.mjs'

// Three notes, in cells from the grid's top left.
const ONE = [1.5, 1.5]
const TWO = [3.5, 1.5]
const THREE = [5.5, 1.5]
const ALL = ['one', 'two', 'three']

const browser = useBrowser()

describe('Text Anywhere\'s deletes are undo marks', { concurrency: false }, () => {
  let context, p, errors

  const texts = () => textAnywhere.texts(p)
  const saved = () => textAnywhere.saved(p)
  const markCount = () => p.evaluate(() => Framework.app.puzzle.undoStack.filter((e) => String(e).startsWith('pe:ß')).length)
  const rightClick = async (at) => p.mouse.click(...await gridPoint(p, at), { button: 'right' })
  const fresh = async () => {
    await textAnywhere.forgetNotes(p)
    await restart(p)
    await textAnywhere.reloadOnTextAnywhere(p)
    await typeText(p, ONE, 'one')
    await typeText(p, TWO, 'two')
    await typeText(p, THREE, 'three')
    // The typing's own marks and saves are done before a delete is counted.
    await p.waitForTimeout(700)
    assert.deepEqual(await texts(), ALL)
  }
  const select = async (...spots) => {
    for (const [i, at] of spots.entries()) {
      await p.keyboard.down('Shift')
      await p.mouse.click(...await textAnywhere.noteAt(p, at))
      await p.keyboard.up('Shift')
      assert.equal(await p.locator(SELECTED).count(), i + 1)
    }
  }
  const press = async (button, texts_) => {
    await p.click(button)
    assert.deepEqual(await settle(texts, texts_), texts_)
  }
  const undo = (want) => press('#control-undo', want)
  const redo = (want) => press('#control-redo', want)

  // Runs `gesture`, then checks the one mark, that no bar came, and that Undo and Redo take exactly the removed notes back and away.
  const oneMark = async (gesture, left) => {
    const before = await saved()
    const marks = await markCount()
    await gesture()
    assert.deepEqual(await settle(texts, left), left)
    assert.equal(await markCount(), marks + 1, 'exactly one undo mark')
    assert.equal(await p.locator('.text-anywhere-deleted, .text-anywhere-deleted-said').count(), 0, 'no deleted-note bar is on the page')
    await undo(ALL)
    assert.deepEqual(await saved(), before, 'Undo brought back exactly the texts removed, as they were')
    assert.equal(await markCount(), marks)
    await redo(left)
    assert.equal(await markCount(), marks + 1)
  }

  before(async () => {
    ;({ context, p, errors } = await textAnywhere.open(browser()))
    await textAnywhere.pickTextAnywhere(p)
  })
  after(async () => { await context.close() })

  it('a right click on a note is one mark, and Undo and Redo bring it back and remove it again', async () => {
    await fresh()
    await oneMark(() => rightClick(TWO), ['one', 'three'])
  })

  it('an erasing drag across two notes is one mark', async () => {
    await fresh()
    await oneMark(() => mouseDrag(p, [ONE, TWO], { button: 'right' }), ['three'])
  })

  for (const key of ['Delete', 'Backspace']) {
    it(`${key} on selected notes is one mark`, async () => {
      await fresh()
      await select(ONE, THREE)
      await oneMark(() => p.keyboard.press(key), ['two'])
    })
  }

  it('the trash button on a selected note is one mark and asks nothing', async () => {
    await fresh()
    await select(ONE)
    await oneMark(() => p.click(CLEAR_BUTTON), ['two', 'three'])
    assert.equal(await p.locator(DIALOG).count(), 0)
  })

  it('Clear all is one mark, and Undo brings every note back', async () => {
    await fresh()
    await oneMark(async () => {
      await p.click(CLEAR_BUTTON)
      await p.locator(`${DIALOG} button`).filter({ hasText: 'Delete all' }).click()
      await p.locator(DIALOG).waitFor({ state: 'detached' })
    }, [])
  })

  it('a delete followed by a reload is still one Undo away', async () => {
    await fresh()
    await rightClick(TWO)
    assert.deepEqual(await settle(texts, ['one', 'three']), ['one', 'three'])
    await p.waitForTimeout(700)
    await textAnywhere.reload(p)
    assert.deepEqual(await settle(texts, ['one', 'three']), ['one', 'three'])
    await undo(ALL)
  })

  it('a note typed after a delete is its own mark: Undo takes it back first, then the delete', async () => {
    await fresh()
    await rightClick(THREE)
    await typeText(p, [7.5, 1.5], 'four')
    await p.waitForTimeout(700)
    await undo(['one', 'two'])
    await undo(ALL)
    await redo(['one', 'two'])
    await redo(['one', 'two', 'four'])
  })

  it('leaves no page error', () => assert.deepEqual(errors, []))
})
