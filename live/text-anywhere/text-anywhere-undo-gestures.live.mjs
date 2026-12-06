import { after, before, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import * as textAnywhere from './text-anywhere-fixtures.mjs'
import { settle } from '../settle.mjs'
import { useBrowser } from '../session.mjs'
import { flushSave } from '../all-scripts.mjs'
import { clickAt, finishNote, gridPoint, restart, typeText } from '../board.mjs'

const { BACKGROUND_BUTTON, CHECK_BOXES, HANDLES, OPACITY_SLIDER, SIZE_SLIDER, TEXT_BOX } = textAnywhere
const TEXT_AT = [7.5, 5.5]
const OTHER_AT = [2.5, 2.5]
const BOTTOM_RIGHT = 3
const HELD_MS = 900

const browser = useBrowser()

// Each gesture that changes a note adds one undo mark, however many saves it made; Undo takes the gesture back to the notes before it and Redo brings it back.
describe('Text Anywhere\'s gestures are one undo mark each', { concurrency: false }, () => {
  let context, p, errors

  const reload = () => textAnywhere.reloadOnTextAnywhere(p)
  const markCount = () => p.evaluate(() => Framework.app.puzzle.undoStack.filter((e) => String(e).startsWith('pe:ß')).length)
  const notes = async () => JSON.stringify(await textAnywhere.saved(p))
  const shown = () => p.evaluate(() => [...document.querySelectorAll('#text-anywhere-layer .text-anywhere-text:not(.text-anywhere-textbox)')].map((e) => e.getAttribute('style') + e.textContent))
  const press = async (button, to) => {
    const was = await markCount()
    await p.click(button)
    assert.equal(await settle(async () => (await markCount()) !== was, true), true, `${button} changed the marks`)
    assert.equal(await markCount(), to)
  }
  const undo = (to) => press('#control-undo', to)
  const redo = (to) => press('#control-redo', to)
  const selectNote = async () => { await p.mouse.click(...await gridPoint(p, TEXT_AT)) }
  const plant = async (text = '15') => {
    await textAnywhere.pickTextAnywhere(p)
    await typeText(p, TEXT_AT, text)
    await p.waitForTimeout(700)
  }
  const dragSlider = async (slider, from, to) => {
    const box = await p.locator(slider).boundingBox()
    const y = box.y + box.height / 2
    await p.mouse.move(box.x + box.width * from, y)
    await p.mouse.down()
    await p.mouse.move(box.x + box.width * to, y, { steps: 12 })
    await p.mouse.up()
  }
  const handleMiddle = async (which = BOTTOM_RIGHT) => {
    const { x, y, width, height } = await p.locator(HANDLES).nth(which).boundingBox()
    return [x + width / 2, y + height / 2]
  }

  // Runs `gesture` on a planted note and checks the one mark, the saved notes, Undo and Redo.
  const oneMark = async (gesture, { setup = selectNote, text = '15' } = {}) => {
    await plant(text)
    await setup()
    const start = await notes()
    const marks = await markCount()
    await gesture()
    await p.waitForTimeout(700)
    const end = await notes()
    assert.notEqual(end, start, 'the gesture changed the notes')
    assert.equal(await markCount(), marks + 1, 'exactly one undo mark')
    await undo(marks)
    assert.equal(await settle(notes, start), start, 'Undo took the gesture back')
    await redo(marks + 1)
    assert.equal(await settle(notes, end), end, 'Redo brought it back')
  }

  before(async () => {
    ;({ context, p, errors } = await textAnywhere.open(browser()))
  })
  beforeEach(async () => {
    await textAnywhere.forgetNotes(p)
    await restart(p)
    await reload()
  })
  after(async () => { await context.close() })

  it('a resize drag is one mark', async () => {
    await oneMark(async () => {
      const [x, y] = await handleMiddle()
      await p.mouse.move(x, y)
      await p.mouse.down()
      await p.mouse.move(x + 60, y + 30, { steps: 10 })
      await p.mouse.up()
    })
  })

  it('a reset size is one mark', async () => {
    await oneMark(async () => {
      const [x, y] = await handleMiddle()
      await p.mouse.move(x, y)
      await p.mouse.down()
      await p.mouse.move(x + 60, y + 30, { steps: 10 })
      await p.mouse.up()
    })
    // The resized note is selected after the redo: a double click on a handle puts its size back.
    await selectNote()
    const marks = await markCount()
    const start = await notes()
    await p.mouse.dblclick(...await handleMiddle())
    await p.waitForTimeout(700)
    assert.notEqual(await notes(), start, 'the reset changed the notes')
    assert.equal(await markCount(), marks + 1, 'one mark for the reset')
  })

  it('typing in a text box is one mark, however many 500 ms saves it made, and Undo takes the whole session back', async () => {
    await plant('15')
    const start = await notes()
    const marks = await markCount()
    await textAnywhere.reopen(p, await textAnywhere.noteStart(p, '15'))
    await p.keyboard.type('ab')
    await p.waitForTimeout(800)
    await p.keyboard.type('cd')
    await p.waitForTimeout(800)
    await p.keyboard.type('ef')
    assert.equal(await markCount(), marks, 'no mark while the box is open')
    await finishNote(p)
    const end = await notes()
    assert.notEqual(end, start)
    assert.equal(await markCount(), marks + 1, 'one mark for the session')
    await undo(marks)
    assert.equal(await settle(notes, start), start, 'Undo took the session back')
    await redo(marks + 1)
    assert.equal(await settle(notes, end), end, 'Redo brought it back')
  })

  it('the Undo button with a text open closes the box and takes that typing session back', async () => {
    await textAnywhere.pickTextAnywhere(p)
    const marks = await markCount()
    await clickAt(p, TEXT_AT)
    await p.locator(TEXT_BOX).waitFor({ state: 'attached' })
    await p.keyboard.type('abc')
    await p.waitForTimeout(700)
    await p.click('#control-undo')
    assert.equal(await settle(() => p.locator(TEXT_BOX).count(), 0), 0, 'the box closed')
    assert.equal(await settle(async () => ((await textAnywhere.saved(p))?.length ?? 0), 0), 0, 'the typing session was taken back')
    assert.equal(await markCount(), marks)
    await redo(marks + 1)
    assert.deepEqual(await textAnywhere.texts(p), ['abc'])
  })

  it('Ctrl+Z in an open box stays the box\'s own typing history and sends no mark', async () => {
    await plant('15')
    await textAnywhere.reopen(p, await textAnywhere.noteStart(p, '15'))
    const marks = await markCount()
    await p.keyboard.type('xyz')
    await p.keyboard.press('Control+z')
    assert.equal(await p.locator(TEXT_BOX).count(), 1, 'the box is still open')
    assert.equal(await markCount(), marks, 'no mark')
    assert.notEqual(await p.locator(TEXT_BOX).textContent(), '15xyz', 'the box took a typed step back')
  })

  for (const [name, slider, from, to] of [['a size slider drag', SIZE_SLIDER, 0.2, 0.8], ['an opacity slider drag', OPACITY_SLIDER, 0.9, 0.3]]) {
    it(`${name} of many input events is one mark`, async () => {
      await oneMark(() => dragSlider(slider, from, to))
    })
  }

  it('a slider click is one mark', async () => {
    await oneMark(async () => {
      const box = await p.locator(SIZE_SLIDER).boundingBox()
      await p.mouse.click(box.x + box.width * 0.9, box.y + box.height / 2)
    })
  })

  it('a size key tap is one mark', () => oneMark(() => p.keyboard.press('+')))

  it('a held size key is one mark', async () => {
    await oneMark(async () => {
      await p.keyboard.down('-')
      await p.waitForTimeout(HELD_MS)
      await p.keyboard.up('-')
    })
  })

  it('an arrow nudge is one mark', () => oneMark(() => p.keyboard.press('ArrowRight')))

  it('a held arrow nudge is one mark', async () => {
    await oneMark(async () => {
      await p.keyboard.down('ArrowRight')
      await p.waitForTimeout(HELD_MS)
      await p.keyboard.up('ArrowRight')
    })
  })

  it('a color change is one mark', () => oneMark(() => p.click('.controls-input button.digit[data-key="3"]')))

  it('a background change is one mark', () => oneMark(() => p.click(BACKGROUND_BUTTON)))

  it('a checkbox tick is one mark', async () => {
    await oneMark(() => p.locator(CHECK_BOXES).first().click(), { setup: async () => {}, text: '- [ ] a' })
  })

  it('showing and hiding the notes sends no mark', async () => {
    await plant()
    const marks = await markCount()
    const before = await shown()
    await p.click(textAnywhere.HIDE_BUTTON)
    await p.click(textAnywhere.HIDE_BUTTON)
    assert.equal(await markCount(), marks)
    assert.deepEqual(await shown(), before)
  })

  it('a second note is untouched by the first one\'s gestures', async () => {
    await plant('15')
    await typeText(p, OTHER_AT, 'zz')
    assert.deepEqual((await textAnywhere.texts(p)).sort(), ['15', 'zz'])
  })

  it('a reload before SudokuPad saves the second session\'s mark shows exactly the two notes, and Undo then takes the first note\'s mark back once', async () => {
    await plant('15')
    await flushSave(p)
    // The page's own save never comes: the reload follows the second session inside SudokuPad's save window.
    await p.evaluate(() => { Framework.app.puzzle.saveProgress = () => {} })
    await typeText(p, OTHER_AT, 'zz')
    await reload()
    assert.deepEqual((await settle(textAnywhere.texts.bind(null, p), ['15', 'zz'])).sort(), ['15', 'zz'], 'two notes, none twice')
    assert.equal(await markCount(), 1, 'only the first session\'s mark is on the stack')
    await undo(0)
    assert.deepEqual(await settle(() => textAnywhere.texts(p), ['zz']), ['zz'], 'Undo took the first note back and no copy of it stays')
    await redo(1)
    assert.deepEqual((await settle(() => textAnywhere.texts(p), ['15', 'zz'])).sort(), ['15', 'zz'], 'Redo brings it back once')
  })

  it('leaves no page error', () => assert.deepEqual(errors, []))
})
