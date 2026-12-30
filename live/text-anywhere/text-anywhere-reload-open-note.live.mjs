// A reload with a note open keeps the typed text and the undo steps made before it (#1980, #2311, #2312).
import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import * as textAnywhere from './text-anywhere-fixtures.mjs'
import { flushSave } from '../all-scripts.mjs'
import { settle } from '../settle.mjs'
import { useBrowser } from '../session.mjs'
import { boxOpen, clickAt, emptyBox, enter, finishNote, gridPoint, redoAll, restart, typeText, undoAll } from '../board.mjs'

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

  async function openOldNote () {
    await restart(p)
    await textAnywhere.forgetNotes(p)
    await reload()
    await enter(p, 0, 3, '1')
    await typeText(p, FIRST_AT, 'maybe 7')
    await enter(p, 0, 2, '2')
    await textAnywhere.pickTextAnywhere(p)
    await textAnywhere.reopen(p, await gridPoint(p, FIRST_AT))
    assert.equal(await boxOpen(p), true)
  }
  const savedTexts = async () => (await textAnywhere.saved(p) ?? []).map((note) => note.text)
  async function undoAndRedoAll () {
    await undoAll(p)
    assert.deepEqual(await shown([]), [], 'undone to the start')
    await redoAll(p)
    await textAnywhere.frames(p)
  }

  it('an old note open and added to, a reload: Undo to the start and Redo to the end leave one note, with the new wording (#2311)', async () => {
    await openOldNote()
    await p.keyboard.type(' or 8')
    await reload()
    assert.deepEqual(await textAnywhere.texts(p), ['maybe 7 or 8'])
    await undoAndRedoAll()
    assert.deepEqual(await shown(['maybe 7 or 8']), ['maybe 7 or 8'])
    await reload()
    assert.deepEqual(await textAnywhere.texts(p), ['maybe 7 or 8'], 'and a second reload keeps the one')
  })

  it('an old note whose deletion was undone, added to and open at a reload: Redo then Undo leave it one note (#2311)', async () => {
    await openOldNote()
    await finishNote(p)
    await textAnywhere.clickNote(p, FIRST_AT)
    await p.keyboard.press('Delete')
    assert.deepEqual(await shown([]), [])
    await undo()
    assert.deepEqual(await shown(['maybe 7']), ['maybe 7'])
    await textAnywhere.reopen(p, await gridPoint(p, FIRST_AT))
    await p.keyboard.type(' or 8')
    await reload()
    await redo()
    assert.deepEqual(await shown(['maybe 7 or 8']), ['maybe 7 or 8'], 'the deletion was of the old wording')
    await undo()
    assert.deepEqual(await shown(['maybe 7 or 8']), ['maybe 7 or 8'])
    await undoAll(p)
    assert.deepEqual(await shown([]), [])
  })

  it('an old note typed in, emptied after a pause and left open at a reload stays gone after Undo to the start and Redo to the end (#2311)', async () => {
    await openOldNote()
    await p.keyboard.type(' or 8')
    assert.deepEqual(await settle(savedTexts, ['maybe 7 or 8']), ['maybe 7 or 8'], 'the pause saved it')
    await emptyBox(p)
    await reload()
    assert.deepEqual(await textAnywhere.texts(p), [])
    await undoAndRedoAll()
    assert.deepEqual(await shown([]), [])
  })

  for (const paused of [false, true]) {
    it(`an old note emptied and left open ${paused ? 'past the pause that saves it' : 'at once'} is gone after a reload, and Redo does not bring it back (#2312)`, async () => {
      await openOldNote()
      await emptyBox(p)
      if (paused) assert.deepEqual(await settle(savedTexts, []), [], 'the pause saved it as no note')
      await reload()
      assert.deepEqual(await textAnywhere.texts(p), [])
      assert.deepEqual(await savedTexts(), [])
      await undoAndRedoAll()
      assert.deepEqual(await shown([]), [])
    })
  }

  it('a new note left open with no text is discarded by a reload, and the others stay (#605)', async () => {
    await openOldNote()
    await finishNote(p)
    await clickAt(p, SECOND_AT)
    assert.equal(await boxOpen(p), true)
    // The saved notes are taken away and put back in one task, so a write in between shows.
    const wrote = await p.evaluate((prefix) => {
      const key = Object.keys(window.localStorage).find((k) => k.includes(prefix))
      const value = window.localStorage.getItem(key)
      window.localStorage.removeItem(key)
      window.dispatchEvent(new PageTransitionEvent('pagehide'))
      const written = window.localStorage.getItem(key)
      window.localStorage.setItem(key, value)
      return written
    }, textAnywhere.NOTES_PREFIX)
    assert.equal(wrote, null, 'leaving the page writes no notes for it')
    await reload()
    assert.deepEqual(await textAnywhere.texts(p), ['maybe 7'])
    assert.deepEqual(await savedTexts(), ['maybe 7'])
  })

  // Firefox takes the focus off the open note after `pagehide`, Chromium does not.
  async function undoneNote () {
    await openOldNote()
    await finishNote(p)
    await typeText(p, SECOND_AT, 'third')
    await undo()
    assert.deepEqual(await shown(['maybe 7']), ['maybe 7'])
  }

  it('a note undone, then an old note open and added to at a reload: Redo brings the undone one back (#2357)', async () => {
    await undoneNote()
    await textAnywhere.reopen(p, await gridPoint(p, FIRST_AT))
    await p.keyboard.type(' or 8')
    await reload()
    assert.deepEqual(await textAnywhere.texts(p), ['maybe 7 or 8'])
    await redoAll(p)
    assert.deepEqual((await shown(['maybe 7 or 8', 'third'])).sort(), ['maybe 7 or 8', 'third'])
  })

  it('a note undone, then a new note open at a reload: Redo brings the undone one back, and there is one of each (#2357)', async () => {
    await undoneNote()
    await clickAt(p, THIRD_AT)
    await p.locator(TEXT_BOX).waitFor({ state: 'attached' })
    await p.keyboard.type('new')
    await reload()
    assert.deepEqual((await textAnywhere.texts(p)).sort(), ['maybe 7', 'new'])
    await redoAll(p)
    await settle(() => textAnywhere.texts(p).then((texts) => texts.length), 3)
    assert.deepEqual((await textAnywhere.texts(p)).sort(), ['maybe 7', 'new', 'third'])
  })

  // The harness cannot bring a page back from the back/forward cache, so the page is sent the events that does.
  it('a note open in a page that is left stays open when it loses the focus, and once the page is back it is finished as before (#2357)', async () => {
    await openOldNote()
    await p.keyboard.type(' or 8')
    const blurAfter = (type) => p.evaluate(([event, box]) => {
      window.dispatchEvent(new PageTransitionEvent(event, { persisted: true }))
      const note = /** @type {HTMLElement} */ (document.querySelector(box))
      note.focus()
      note.blur()
    }, [type, TEXT_BOX])
    await blurAfter('pagehide')
    assert.equal(await boxOpen(p), true)
    await blurAfter('pageshow')
    assert.equal(await boxOpen(p), false)
    assert.deepEqual(await shown(['maybe 7 or 8']), ['maybe 7 or 8'])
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
