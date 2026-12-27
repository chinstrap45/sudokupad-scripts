import { after, before, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import * as textAnywhere from './text-anywhere-fixtures.mjs'
import { settle } from '../settle.mjs'
import { useBrowser } from '../session.mjs'
import { flushSave } from '../all-scripts.mjs'
import { closeDialogWith, closeLeftoverDialog, dialogButton, STATUS, closeDialogsAFailedCaseOpens } from '../settings.mjs'
import { gridPoint, restart, typeText } from '../board.mjs'
import { middleOf } from '../input.mjs'
import { buttonLook } from '../off-button.mjs'

const { HANDLES, SETTINGS_BUTTON, SETTINGS_EDITOR: EDITOR, SIZE_SLIDER, TEXT_BOX } = textAnywhere
const NOTE_AT = [4.5, 4.5]
const OUTSIDE_AT = [1.5, 7.5]
const PRESS_CLAIMED = 'data-sudokupad-scripts-press-claimed'
// Past the 300 ms after which a held arrow repeats.
const REPEAT_MS = 500
const BOTTOM_RIGHT = 3

const browser = useBrowser()

describe('Text Anywhere runs one gesture at a time and sends one undo mark for each', { concurrency: false }, () => {
  let context, p, errors

  const markCount = () => textAnywhere.undoMarkCount(p)
  const saved = async () => JSON.stringify(await textAnywhere.saved(p))
  const wait = (ms) => p.waitForTimeout(ms)
  const noteMiddle = async () => middleOf(await textAnywhere.tools(p).noteBox('N'))
  const plantAndSelect = async () => {
    await textAnywhere.pickTextAnywhere(p)
    await typeText(p, NOTE_AT, 'N')
    await flushSave(p)
    await p.mouse.click(...await noteMiddle())
  }
  const marksAfter = async (marks) => {
    await flushSave(p)
    return (await markCount()) - marks
  }

  before(async () => {
    ;({ context, p, errors } = await textAnywhere.open(browser(), { contextOptions: { viewport: { width: 1200, height: 900 } } }))
  })
  beforeEach(async () => {
    await textAnywhere.forgetNotes(p)
    await restart(p)
    await textAnywhere.reloadOnTextAnywhere(p)
  })
  after(async () => { await context.close() })

  it('a diagonal nudge, one arrow let go before the other, is one mark', async () => {
    await plantAndSelect()
    const start = await saved()
    const marks = await markCount()
    await p.keyboard.down('ArrowRight')
    await p.keyboard.down('ArrowDown')
    await wait(100)
    await p.keyboard.up('ArrowRight')
    // The other arrow goes on nudging, which a mark sent at the first release would leave to a second.
    await wait(REPEAT_MS)
    await p.keyboard.up('ArrowDown')
    assert.notEqual(await saved(), start, 'the notes moved')
    assert.equal(await marksAfter(marks), 1)
  })

  it('a Shift let go in the middle of a nudge is one mark', async () => {
    await plantAndSelect()
    const marks = await markCount()
    await p.keyboard.down('ArrowRight')
    await p.keyboard.down('Shift')
    await wait(100)
    await p.keyboard.up('Shift')
    await wait(REPEAT_MS)
    await p.keyboard.up('ArrowRight')
    assert.equal(await marksAfter(marks), 1)
  })

  it('a key let go in the middle of a slider drag is one mark', async () => {
    await plantAndSelect()
    const marks = await markCount()
    const box = await p.locator(SIZE_SLIDER).boundingBox()
    const y = box.y + box.height / 2
    await p.mouse.move(box.x + box.width * 0.2, y)
    await p.mouse.down()
    await p.mouse.move(box.x + box.width * 0.5, y, { steps: 8 })
    await p.keyboard.press('Shift')
    await p.mouse.move(box.x + box.width * 0.8, y, { steps: 8 })
    await p.mouse.up()
    assert.equal(await marksAfter(marks), 1)
  })

  it('a + held into a drag sends the size mark at the press and the move its own at the release, and no third that repeats the move', async () => {
    await plantAndSelect()
    const start = await textAnywhere.saved(p)
    const marks = await markCount()
    await p.keyboard.down('=')
    await wait(100)
    const [x, y] = await noteMiddle()
    await p.mouse.move(x, y)
    await p.mouse.down()
    await p.mouse.move(x + 60, y + 30, { steps: 8 })
    await p.mouse.up()
    await p.keyboard.up('=')
    assert.equal(await marksAfter(marks), 2)
    await p.click('#control-undo')
    await settle(markCount, marks + 1)
    assert.deepEqual((await textAnywhere.saved(p))[0].at, start[0].at, 'the first Undo took the move back to where the press found the note')
    await p.click('#control-undo')
    await settle(markCount, marks)
    assert.equal(await saved(), JSON.stringify(start), 'the second Undo took the size back')
  })

  const noteWidth = async () => (await textAnywhere.tools(p).noteBox('N')).width
  const handleAt = async () => middleOf(await p.locator(HANDLES).nth(BOTTOM_RIGHT).boundingBox())

  it('a right press and release in the middle of a resize erase nothing and end nothing: the resize goes on and is one mark', async () => {
    await plantAndSelect()
    const marks = await markCount()
    const width = await noteWidth()
    const [hx, hy] = await handleAt()
    await p.mouse.move(hx, hy)
    await p.mouse.down()
    await p.mouse.move(hx + 40, hy + 10, { steps: 6 })
    await textAnywhere.frames(p)
    const during = await noteWidth()
    assert.equal(during > width, true, 'the resize grew the note')
    await p.mouse.down({ button: 'right' })
    await p.mouse.up({ button: 'right' })
    await p.mouse.move(hx + 120, hy + 10, { steps: 6 })
    await textAnywhere.frames(p)
    assert.equal(await noteWidth() > during, true, 'the resize went on after the other button\'s release')
    await p.mouse.up()
    assert.deepEqual(await textAnywhere.texts(p), ['N'], 'the note was not erased')
    assert.equal(await marksAfter(marks), 1, 'one mark, for the resize')
  })

  it('a left press on a selected note\'s corner during an erase does nothing: the erase finishes as if it had not happened, and one Undo brings back every note it erased', async () => {
    await textAnywhere.pickTextAnywhere(p)
    await typeText(p, [1.5, 1.5], 'M')
    await typeText(p, [7.5, 1.5], 'K')
    await plantAndSelect()
    const all = await textAnywhere.texts(p)
    const marks = await markCount()
    const width = await noteWidth()
    const [hx, hy] = await handleAt()
    await p.mouse.move(...await gridPoint(p, [1.5, 1.5]))
    await p.mouse.down({ button: 'right' })
    await p.mouse.move(hx, hy)
    await p.mouse.down()
    await p.mouse.move(hx + 40, hy + 10, { steps: 6 })
    await textAnywhere.frames(p)
    assert.equal(await noteWidth(), width, 'the press on the corner resized nothing')
    await p.mouse.up()
    await p.mouse.move(...await gridPoint(p, [7.5, 1.5]), { steps: 8 })
    await p.mouse.up({ button: 'right' })
    // The pointer went over the corner to press it, so the erase touched the selected note too.
    assert.deepEqual(await textAnywhere.texts(p), [], 'the erase erased every note it touched')
    assert.equal(await marksAfter(marks), 1, 'one mark, for the erase')
    await p.click('#control-undo')
    await settle(markCount, marks)
    assert.deepEqual((await textAnywhere.texts(p)).sort(), [...all].sort(), 'one Undo brought back every erased note')
  })

  it('Ctrl in the middle of a resize ends it where it is, with its one mark, and the pointer then resizes nothing', async () => {
    await plantAndSelect()
    const marks = await markCount()
    const [hx, hy] = await handleAt()
    await p.mouse.move(hx, hy)
    await p.mouse.down()
    await p.mouse.move(hx + 40, hy + 10, { steps: 6 })
    await textAnywhere.frames(p)
    await p.keyboard.down('Control')
    await textAnywhere.frames(p)
    const kept = await noteWidth()
    assert.equal(await marksAfter(marks), 1, 'the tool switch sent the resize\'s mark')
    await p.mouse.move(hx + 140, hy + 10, { steps: 6 })
    await textAnywhere.frames(p)
    assert.equal(await noteWidth(), kept, 'a later move resizes nothing')
    await p.keyboard.up('Control')
    await p.mouse.up()
  })

  it('an erase stops the size key\'s hold too', async () => {
    await plantAndSelect()
    await p.keyboard.down('=')
    await wait(REPEAT_MS)
    await p.mouse.move(...await gridPoint(p, OUTSIDE_AT))
    await p.mouse.down({ button: 'right' })
    await wait(100)
    const stopped = await noteWidth()
    // Nothing is to change over this wait.
    await wait(REPEAT_MS)
    const later = await noteWidth()
    await p.mouse.up({ button: 'right' })
    await p.keyboard.up('=')
    assert.equal(later, stopped, 'the held + stepped the size on under the erase')
  })

  it('a hidden page stops a held arrow and sends the nudge\'s mark, which a closed tab would never release', async () => {
    await plantAndSelect()
    const marks = await markCount()
    await p.keyboard.down('ArrowRight')
    await wait(100)
    await p.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' })
      document.dispatchEvent(new window.Event('visibilitychange'))
    })
    await wait(100)
    const sent = (await markCount()) - marks
    const stopped = (await noteMiddle())[0]
    // Nothing is to change over this wait.
    await wait(REPEAT_MS)
    const later = (await noteMiddle())[0]
    await p.evaluate(() => { Reflect.deleteProperty(document, 'visibilityState') })
    await p.keyboard.up('ArrowRight')
    assert.equal(later, stopped, 'the held arrow went on nudging')
    assert.equal(sent, 1, 'the mark went out while the arrow was still down')
  })

  it('an arrow let go after Escape ended the selection still sends the nudge\'s mark', async () => {
    await plantAndSelect()
    const marks = await markCount()
    await p.keyboard.down('ArrowRight')
    await wait(100)
    await p.keyboard.press('Escape')
    await p.keyboard.up('ArrowRight')
    assert.equal(await marksAfter(marks), 1)
  })

  it('the other button\'s release in the middle of an erase does not end it', async () => {
    await plantAndSelect()
    await p.mouse.move(...await noteMiddle())
    await p.mouse.down({ button: 'right' })
    await p.mouse.down()
    await p.mouse.up()
    assert.deepEqual(await textAnywhere.texts(p), ['N'], 'the left release ended no erase')
    await p.mouse.up({ button: 'right' })
    assert.equal(await settle(async () => (await textAnywhere.texts(p)).length, 0), 0, 'the right release erased')
  })

  it('an erase started while an arrow is held stops the nudge', async () => {
    await plantAndSelect()
    await p.keyboard.down('ArrowRight')
    await wait(100)
    await p.mouse.move(...await gridPoint(p, OUTSIDE_AT))
    await p.mouse.down({ button: 'right' })
    await wait(100)
    const stopped = (await noteMiddle())[0]
    // Nothing is to change over this wait.
    await wait(REPEAT_MS)
    const later = (await noteMiddle())[0]
    await p.mouse.up({ button: 'right' })
    await p.keyboard.up('ArrowRight')
    assert.equal(later, stopped, 'the held arrow nudged the note on under the erase')
    assert.deepEqual(await textAnywhere.texts(p), ['N'], 'the erase touched nothing')
  })

  it('the other button\'s release in the middle of a drag does not end it', async () => {
    await plantAndSelect()
    const [x, y] = await noteMiddle()
    await p.mouse.move(x, y)
    await p.mouse.down()
    await p.mouse.move(x + 30, y, { steps: 5 })
    await p.mouse.down({ button: 'right' })
    await p.mouse.up({ button: 'right' })
    await p.mouse.move(x + 90, y, { steps: 5 })
    await textAnywhere.frames(p)
    const during = (await noteMiddle())[0]
    assert.equal(during > x + 60, true, `the note went on following the pointer (${during} from ${x})`)
    await p.mouse.up()
  })

  it('a right press in the middle of a drag erases no note the drag crosses', async () => {
    await textAnywhere.pickTextAnywhere(p)
    await typeText(p, OUTSIDE_AT, 'crossed')
    await plantAndSelect()
    const crossed = middleOf(await textAnywhere.tools(p).noteBox('crossed'))
    await p.mouse.move(...await noteMiddle())
    await p.mouse.down()
    await p.mouse.move(...crossed, { steps: 5 })
    await textAnywhere.frames(p)
    await p.mouse.down({ button: 'right' })
    await p.mouse.up({ button: 'right' })
    await p.mouse.up()
    await textAnywhere.frames(p)
    assert.deepEqual((await textAnywhere.texts(p)).sort(), ['N', 'crossed'])
  })

  // The second press reaches SudokuPad through its own tool too, which would go on selecting cells once every button is up.
  const outside = () => gridPoint(p, OUTSIDE_AT)
  for (const { press, first, second, from } of /** @type {const} */ ([
    { press: 'a note\'s drag', first: 'left', second: 'right', from: noteMiddle },
    { press: 'a note\'s drag', first: 'left', second: 'middle', from: noteMiddle },
    { press: 'a selection rectangle', first: 'left', second: 'right', from: outside },
    { press: 'an erase', first: 'right', second: 'left', from: outside }
  ])) {
    for (const order of ['before', 'after']) {
      it(`a ${second} press in the middle of ${press}, let go ${order} the ${first} button, selects no cell once every button is up`, async () => {
        await plantAndSelect()
        // SudokuPad's selection outlives the reload, so an earlier case's would hide this one's.
        await p.evaluate(() => Framework.app.deselect())
        await p.mouse.move(...await from())
        await p.mouse.down({ button: first })
        await p.mouse.move(...await gridPoint(p, [6.5, 5.5]), { steps: 6 })
        await p.mouse.down({ button: second })
        const releases = order === 'before' ? [second, first] : [first, second]
        await p.mouse.up({ button: releases[0] })
        await p.mouse.move(...await gridPoint(p, [3.5, 5.5]), { steps: 6 })
        await p.mouse.up({ button: releases[1] })
        await p.mouse.move(...await gridPoint(p, [2.5, 1.5]), { steps: 8 })
        await textAnywhere.frames(p)
        assert.deepEqual(await textAnywhere.cellCursor(p), [])
      })
    }
  }

  it('an Enter in the middle of a drag opens no text box', async () => {
    await plantAndSelect()
    const [x, y] = await noteMiddle()
    await p.mouse.move(x, y)
    await p.mouse.down()
    await p.mouse.move(x + 30, y, { steps: 5 })
    await p.keyboard.press('Enter')
    assert.equal(await p.locator(TEXT_BOX).count(), 0)
    await p.mouse.up()
    // SudokuPad takes the Enter the tool leaves alone, which may open a dialog.
    await closeLeftoverDialog(p)
  })

  it('an Enter in the middle of an erase opens no text box', async () => {
    await plantAndSelect()
    await p.mouse.move(...await noteMiddle())
    await p.mouse.down({ button: 'right' })
    await p.keyboard.press('Enter')
    assert.equal(await p.locator(TEXT_BOX).count(), 0)
    await p.mouse.up({ button: 'right' })
    await closeLeftoverDialog(p)
  })

  it('an Enter in the middle of a resize opens no text box', async () => {
    await plantAndSelect()
    const { x, y, width, height } = await p.locator(HANDLES).nth(BOTTOM_RIGHT).boundingBox()
    await p.mouse.move(x + width / 2, y + height / 2)
    await p.mouse.down()
    await p.mouse.move(x + 40, y + 20, { steps: 5 })
    await p.keyboard.press('Enter')
    assert.equal(await p.locator(TEXT_BOX).count(), 0)
    await p.mouse.up()
    await closeLeftoverDialog(p)
  })

  it('a press a layer has claimed leaves an open text box open', async () => {
    await textAnywhere.pickTextAnywhere(p)
    await p.mouse.click(...await gridPoint(p, NOTE_AT))
    await p.keyboard.type('open')
    assert.equal(await p.locator(TEXT_BOX).count(), 1)
    await p.evaluate((name) => document.documentElement.setAttribute(name, '1'), PRESS_CLAIMED)
    try {
      // The layer that claimed the press takes it from the page, so only the window's capture listeners see it.
      const [x, y] = await gridPoint(p, OUTSIDE_AT)
      await p.evaluate(([px, py]) => document.elementFromPoint(px, py).dispatchEvent(new window.PointerEvent('pointerdown', { bubbles: true, button: 0, clientX: px, clientY: py })), [x, y])
      assert.deepEqual(await p.locator(TEXT_BOX).allTextContents(), ['open'], 'the box is still open, with its typing')
    } finally {
      await p.evaluate((name) => document.documentElement.removeAttribute(name), PRESS_CLAIMED)
    }
  })

  // The board has no screen matrix when it is not laid out (a hidden board).
  /** @param {() => Promise<void>} act */
  const withNoMatrix = async (act) => {
    await p.evaluate(() => { Framework.app.svgRenderer.getElem().getScreenCTM = () => null })
    try { await act() } finally { await p.evaluate(() => { delete Framework.app.svgRenderer.getElem().getScreenCTM }) }
  }

  it('a board with no screen matrix throws nothing and leaves the tool on', async () => {
    await plantAndSelect()
    const at = await noteMiddle()
    await withNoMatrix(async () => {
      await p.mouse.move(...at)
      await p.mouse.down()
      await p.mouse.move(at[0] + 40, at[1] + 20, { steps: 4 })
      await p.mouse.up()
      await p.mouse.click(...at, { button: 'right' })
      await p.keyboard.press('ArrowRight')
      await p.keyboard.press('Enter')
      await p.mouse.dblclick(...at)
      await p.keyboard.press('Escape')
      await textAnywhere.frames(p)
    })
    assert.equal(await textAnywhere.tool(p), 'textanywhere', 'Text Anywhere is still the tool')
    assert.equal((await buttonLook(p, textAnywhere.TOOL_BUTTON)).grayed, false, 'its button is not grayed')
    assert.deepEqual(errors, [])
  })

  it('a board that loses its screen matrix in the middle of a move leaves the note where the press found it, and the tool on', async () => {
    await plantAndSelect()
    const start = await saved()
    const [x, y] = await noteMiddle()
    await p.mouse.move(x, y)
    await p.mouse.down()
    await p.mouse.move(x + 40, y + 20, { steps: 4 })
    await textAnywhere.frames(p)
    await withNoMatrix(async () => {
      await p.mouse.up()
      await textAnywhere.frames(p)
    })
    assert.equal(await saved(), start, 'the move saved nothing')
    assert.deepEqual(await noteMiddle(), [x, y], 'the note is drawn where the press found it')
    assert.equal((await buttonLook(p, textAnywhere.TOOL_BUTTON)).grayed, false, 'its button is not grayed')
    assert.deepEqual(errors, [])
  })

  it('leaves no page error', () => assert.deepEqual(errors, []))
})

describe('Text Anywhere\'s settings rollback', { concurrency: false }, () => {
  let context, p
  before(async () => {
    ;({ context, p } = await textAnywhere.open(browser()))
    await textAnywhere.pickTextAnywhere(p)
  })
  after(async () => { await context.close() })
  closeDialogsAFailedCaseOpens(() => p)

  const sliders = () => Promise.all([SIZE_SLIDER, textAnywhere.OPACITY_SLIDER].map((id) => p.locator(id).count()))
  const shown = (look) => p.locator(`${EDITOR} input[data-role="shown"][data-look="${look}"]`)

  const failOutlineWriteOnce = () => p.evaluate((key) => {
    const setData = Framework.setData
    let thrown = false
    Framework.setData = function (name, ...rest) {
      if (!thrown && name === key) { thrown = true; Framework.setData = setData; throw new Error('write refused') }
      return setData.call(this, name, ...rest)
    }
  }, 'TextAnywhere_outline')

  it('a Save that hid a slider and then threw puts the slider back in the panel', async () => {
    await p.click(SETTINGS_BUTTON)
    await shown('sizeShown').uncheck()
    await p.locator(`${EDITOR} button[data-role="outline-pick"][aria-label="None"]`).click()
    // The outline is written after the Size slider's box (the order of the looks), so the Save has changed the slider when this write throws, once.
    await failOutlineWriteOnce()
    await dialogButton(p, 'Save').click()
    await p.locator(STATUS).filter({ hasText: 'Not saved: write refused' }).waitFor()
    assert.deepEqual(await sliders(), [1, 1], 'the Size slider is back')
    await closeDialogWith(p, 'Cancel', EDITOR)
    assert.deepEqual(await sliders(), [1, 1])
  })

  it('a Save that showed a slider and then threw takes the slider out of the panel again', async () => {
    await p.click(SETTINGS_BUTTON)
    await shown('sizeShown').uncheck()
    await closeDialogWith(p, 'Save', EDITOR)
    assert.deepEqual(await sliders(), [0, 1], 'the Size slider is out')
    await p.click(SETTINGS_BUTTON)
    await shown('sizeShown').check()
    await p.locator(`${EDITOR} button[data-role="outline-pick"][aria-label="None"]`).click()
    await failOutlineWriteOnce()
    await dialogButton(p, 'Save').click()
    await p.locator(STATUS).filter({ hasText: 'Not saved: write refused' }).waitFor()
    assert.deepEqual(await sliders(), [0, 1], 'the Size slider is still out')
    await closeDialogWith(p, 'Cancel', EDITOR)
    assert.deepEqual(await sliders(), [0, 1])
  })
})
