// #596, from #590.
/* global window */
import { after, before, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import * as textAnywhere from './text-anywhere-fixtures.mjs'
import { captureConsoleErrors } from '../page.mjs'
import { settle, stable } from '../settle.mjs'
import { useBrowser } from '../session.mjs'
import { finishNote, gridPoint, mouseDrag, selectCell, typeText, undoDepth } from '../board.mjs'
import { assertSliderDragEndsOnHotkey } from '../slider.mjs'
import { OTHER_TOOL, OTHER_TOOL_KEY } from '../all-scripts.mjs'
import { middleOf } from '../input.mjs'

const { HANDLES, HOLD_TO_EDIT_MS, KEYPAD, NOT_NOTES, OPACITY_KEY, OPACITY_SLIDER, PICKER, SELECTION_RECTANGLE, SIZE_SLIDER, TEXT_BOX, TEXTS, WIDTH_KEY } = textAnywhere
const COLOR_BUTTON = `${KEYPAD} button[data-key="4"]`
// In cells from the grid's top left: the note's start, a drag's end (a move by BY) and a cell clear of both.
const NOTE_AT = [4.5, 4.5]
const BY = [1, 2]
const EMPTY_AT = [8.5, 1.5]
const NOTE_TEXT = '15'
const IDLE_NEAR_PX = 1.5
const SMALLER_WINDOW = { width: 1100, height: 800 }

const browser = useBrowser()

describe('Text Anywhere\'s gestures, interrupted', { concurrency: false }, () => {
  let context, p, errors, selectedCount

  const read = (fn, arg) => p.evaluate(fn, arg)
  const tool = () => textAnywhere.tool(p)
  const entries = async () => {
    const saved = await textAnywhere.saved(p)
    assert.notEqual(saved, null, 'the notes are saved')
    return saved
  }
  const savedTextNotes = async () => (await entries()).filter((i) => i.kind === 'text')
  const handleCount = () => p.locator(HANDLES).count()
  const noteBox = () => read((selector) => {
    const note = document.querySelector(selector).getBoundingClientRect()
    const controls = document.querySelector('#controls').getBoundingClientRect()
    const [x, y] = [note.x + note.width / 2, note.y + note.height / 2]
    return { x, y, width: note.width, height: note.height, inWindow: note.left >= 0 && note.top >= 0 && note.right <= window.innerWidth && note.bottom <= window.innerHeight, overControls: x >= controls.left && x <= controls.right && y >= controls.top && y <= controls.bottom }
  }, TEXTS)
  const makeNote = (at = NOTE_AT, text = NOTE_TEXT) => typeText(p, at, text)
  const pickText = async () => {
    await textAnywhere.pickTextAnywhere(p)
    assert.equal(await tool(), 'textanywhere')
  }
  // The entries of one undo mark's group: six, or seven when the player's selection is put back inside it.
  const MARK_ENTRIES = textAnywhere.MARK_ENTRIES
  const startMove = async () => {
    await p.mouse.move(...await gridPoint(p, NOTE_AT))
    await p.mouse.down()
    await p.mouse.move(...await gridPoint(p, [NOTE_AT[0] + BY[0], NOTE_AT[1] + BY[1]]), { steps: 8 })
    await textAnywhere.frames(p)
  }
  const fresh = async () => {
    await textAnywhere.forgetNotes(p)
    await textAnywhere.reload(p)
    await pickText()
    await makeNote()
  }

  const assertWhole = async (why, texts = [NOTE_TEXT]) => {
    assert.deepEqual(errors, [], `${why}: the page shows no error`)
    assert.deepEqual(await settle(() => textAnywhere.texts(p), texts), texts, `${why}: the drawn notes`)
    assert.equal((await savedTextNotes()).length, texts.length, `${why}: one saved note for each drawn note`)
    assert.equal(await p.locator(NOT_NOTES).count(), 0, `${why}: nothing but notes is drawn`)
    assert.equal(await p.locator(SELECTION_RECTANGLE).count(), 0, `${why}: no selection rectangle is left`)
    assert.equal(await p.locator(TEXT_BOX).count(), 0, `${why}: no text box is open`)
    const placed = await noteBox()
    assert.equal(placed.inWindow && !placed.overControls, true, `${why}: the note is inside the window and clear of the controls: ${JSON.stringify(placed)}`)
    const saved = await entries()
    await textAnywhere.reload(p)
    await pickText()
    assert.deepEqual(await settle(() => textAnywhere.texts(p), texts), texts, `${why}: a reload shows the same notes`)
    assert.deepEqual(await entries(), saved, `${why}: a reload leaves the saved notes as they were`)
  }
  const assertWorks = async (why) => {
    await finishNote(p)
    await pickText()
    const before = JSON.stringify((await savedTextNotes())[0])
    // A drag from the note's own middle, leftward, since the attack may have left the note at the window's right edge.
    const { x, y } = await noteBox()
    await p.mouse.move(x, y)
    await p.mouse.down()
    await p.mouse.move(x - 60, y + 40, { steps: 8 })
    await p.mouse.up()
    const moved = await settle(async () => JSON.stringify((await savedTextNotes())[0]) !== before, true)
    assert.equal(moved, true, `${why}: an ordinary drag still moves the note`)
    await finishNote(p)
    await makeNote(EMPTY_AT, 'new')
    assert.deepEqual((await textAnywhere.texts(p)).sort(), [NOTE_TEXT, 'new'].sort(), `${why}: a new note can still be made`)
    assert.deepEqual(errors, [], `${why}: the page shows no error afterward`)
  }

  before(async () => {
    ;({ context, p, errors } = await textAnywhere.open(browser(), { seed: captureConsoleErrors }))
    ;({ selectedCount } = textAnywhere.tools(p))
  })
  after(async () => { await context.close() })
  beforeEach(async () => { await fresh() })

  it('10: a move drag, Escape mid-drag, then the mouse-up puts the note back where it was', async () => {
    const [before] = await savedTextNotes()
    await startMove()
    await p.keyboard.press('Escape')
    await textAnywhere.frames(p)
    await p.mouse.up()
    await textAnywhere.frames(p)
    assert.deepEqual((await savedTextNotes())[0].at, before.at, 'the note is where it was')
    await assertWhole('Escape mid-move')
    await assertWorks('Escape mid-move')
  })

  it('11: a move drag, Delete mid-drag, then the mouse-up leaves the note deleted, drawn nowhere and saved nowhere', async () => {
    await startMove()
    await p.keyboard.press('Delete')
    await textAnywhere.frames(p)
    await p.mouse.move(...await gridPoint(p, [8.5, 8.5]), { steps: 4 })
    await p.mouse.up()
    await textAnywhere.frames(p)
    assert.deepEqual(await stable(() => textAnywhere.texts(p)), [], 'the deleted note is not drawn again at the drop point')
    // Deleting the only note leaves nothing to save, so the saved notes are gone rather than an empty list.
    assert.deepEqual((await textAnywhere.saved(p) ?? []).filter((i) => i.kind === 'text'), [], 'the deleted note is not saved again')
    assert.deepEqual(errors, [], 'the page shows no error')
    await textAnywhere.reload(p)
    await pickText()
    assert.deepEqual(await textAnywhere.texts(p), [], 'a reload shows no note')
  })

  // A digit in empty cell, as a step of SudokuPad's own on the undo stack. The cell is selected through the app, not clicked: a reload brings back SudokuPad's selection, and a click
  // on the one selected cell deselects it. Case 12 then had no digit, but only when the case before it failed early and left r1c1 selected (#1592).
  const enterDigit = async () => {
    await p.click(textAnywhere.DIGIT_BUTTON)
    // An empty cell: the recording's r1c1 is a given, which takes no digit.
    const [row, col] = await p.evaluate(() => Framework.app.puzzle.cells.filter((c) => !c.given && !c.propGet('normal')).map((c) => [c.row, c.col])[0])
    await selectCell(p, row, col)
    await p.keyboard.press('5')
    assert.equal(await settle(() => p.evaluate(([r, c]) => Framework.app.grid.getCell(r, c).propGet?.('normal') ?? Framework.app.puzzle.cells.find((x) => x.row === r && x.col === c).propGet('normal'), [row, col]), '5'), '5', 'the digit is entered')
    await pickText()
  }

  // A digit entered, then undone by the button, leaves a step to redo; gives the depth the undo stack is left at.
  const digitThenUndone = async () => {
    await enterDigit()
    const withDigit = await undoDepth(p)
    await p.click('#control-undo')
    const floor = await undoDepth(p)
    assert.equal(floor < withDigit, true, 'the digit is undone')
    return floor
  }

  it('12b: Ctrl+Y mid-drag leaves the redo for after the release; the release sends one undo mark, which ends the redo, and Ctrl+Z after the release takes the move back (#1308)', async () => {
    const floor = await digitThenUndone()
    await startMove()
    // Ctrl switches SudokuPad's tool and ends the move there, so the move's undo mark is sent at the press: one mark's entries, and the redo is not taken.
    await p.keyboard.press('Control+y')
    const held = await undoDepth(p)
    assert.equal(held - floor >= MARK_ENTRIES[0] && held - floor <= MARK_ENTRIES[1], true, `the press ended the move with one undo mark (${held - floor} entries)`)
    await p.mouse.up()
    await textAnywhere.frames(p)
    const released = await undoDepth(p)
    assert.equal(released, held, 'the release added no step')
    await p.keyboard.press('Control+y')
    assert.equal(await undoDepth(p), released, 'a new step ended the redo, so Ctrl+Y adds nothing')
    await p.keyboard.press('Control+z')
    assert.equal(await settle(() => undoDepth(p), floor), floor, 'Undo works once the press has ended, and takes the move\'s mark')
  })

  it('12c: Ctrl+Y during a right-button erase leaves the redo alone (#1308)', async () => {
    const floor = await digitThenUndone()
    await p.mouse.move(...await gridPoint(p, [8.5, 8.5]))
    await p.mouse.down({ button: 'right' })
    await p.mouse.move(...await gridPoint(p, [8.5, 7.5]), { steps: 4 })
    await p.keyboard.press('Control+y')
    await p.mouse.up({ button: 'right' })
    assert.equal(await undoDepth(p), floor, 'the redo did not reach SudokuPad')
  })

  it('12: a move drag, Ctrl+Z mid-drag, then the mouse-up moves the note once and sends one undo mark', async () => {
    // A digit gives SudokuPad's undo a step to lose: an Undo that got through would take it off the stack (#1308).
    await enterDigit()
    const undoBefore = await undoDepth(p)
    assert.equal(undoBefore > 0, true, 'SudokuPad has a step to lose')
    const [before] = await savedTextNotes()
    await startMove()
    await p.keyboard.press('Control+z')
    await textAnywhere.frames(p)
    const held = await undoDepth(p)
    assert.equal(held - undoBefore >= MARK_ENTRIES[0] && held - undoBefore <= MARK_ENTRIES[1], true, `Ctrl+Z took no step; the press ended the move with one undo mark (${held - undoBefore} entries)`)
    await p.mouse.up()
    await textAnywhere.frames(p)
    const [after] = await savedTextNotes()
    assert.notDeepEqual(after.at, before.at, 'the drag moved the note')
    assert.equal(await undoDepth(p), held, 'the release added no step, and the digit is still on the stack below the mark')
    await textAnywhere.reload(p)
    await pickText()
    assert.deepEqual((await savedTextNotes())[0].at, after.at, 'a reload keeps the note where the drag put it')
    await assertWhole('Ctrl+Z mid-move')
    await assertWorks('Ctrl+Z mid-move')
  })

  it('13: a resize-handle drag with the window resized mid-drag ends the drag with the note whole and inside the window', async () => {
    const original = p.viewportSize()
    await p.mouse.click(...await gridPoint(p, NOTE_AT))
    assert.equal(await handleCount(), 4, 'the note shows its four handles')
    const box = await p.locator(HANDLES).nth(3).boundingBox()
    const [x, y] = middleOf(box)
    await p.mouse.move(x, y)
    await p.mouse.down()
    await p.mouse.move(x + 60, y + 40, { steps: 6 })
    await textAnywhere.frames(p)
    await p.setViewportSize(SMALLER_WINDOW)
    await textAnywhere.frames(p)
    await p.mouse.move(x + 80, y + 60, { steps: 3 })
    await p.mouse.up()
    await textAnywhere.frames(p)
    try {
      const handles = await handleCount()
      assert.equal(handles, await selectedCount() * 4, `the handles (${handles}) follow the selection`)
      await assertWhole('window resize mid-resize')
      await assertWorks('window resize mid-resize')
    } finally {
      await p.setViewportSize(original)
    }
  })

  it('14: a move drag released outside the window leaves the note reachable, and the drag over', async () => {
    await p.mouse.move(...await gridPoint(p, NOTE_AT))
    await p.mouse.down()
    await p.mouse.move(1500, 300, { steps: 20 })
    await p.mouse.up()
    await textAnywhere.frames(p)
    await assertWhole('release outside the window')
    const placed = await noteBox()
    await p.mouse.move(...await gridPoint(p, [8.5, 8.5]), { steps: 4 })
    await textAnywhere.frames(p)
    const later = await noteBox()
    assert.equal(Math.abs(later.x - placed.x) + Math.abs(later.y - placed.y) <= IDLE_NEAR_PX, true, `a move with no button held does not drag the note: ${JSON.stringify([placed, later])}`)
    await assertWorks('release outside the window')
  })

  it('15: a rectangle-select drag with a tool hotkey mid-drag takes the rectangle away, selects nothing and leaves the new tool current', async () => {
    const saved = await entries()
    await p.mouse.move(...await gridPoint(p, [2.5, 2.5]))
    await p.mouse.down()
    await p.mouse.move(...await gridPoint(p, [6.5, 6.5]), { steps: 8 })
    await textAnywhere.frames(p)
    assert.equal(await p.locator(SELECTION_RECTANGLE).count(), 1, 'the drag draws its rectangle')
    await p.keyboard.press(OTHER_TOOL_KEY)
    await textAnywhere.frames(p)
    assert.equal(await tool(), OTHER_TOOL, 'the hotkey switched the tool')
    assert.equal(await p.locator(SELECTION_RECTANGLE).count(), 0, 'the rectangle is gone')
    await p.mouse.up()
    await textAnywhere.frames(p)
    assert.equal(await tool(), OTHER_TOOL, 'the release kept the new tool')
    assert.equal(await selectedCount(), 0, 'nothing is selected')
    assert.equal(await handleCount(), 0, 'no handles show')
    assert.deepEqual(await entries(), saved, 'the saved notes are as they were')
    await pickText()
    await mouseDrag(p, [[2.5, 2.5], [6.5, 6.5]])
    assert.equal(await settle(selectedCount, 1), 1, 'a rectangle-select drag works when Text Anywhere is back')
    await assertWhole('tool switch mid-rectangle')
    await assertWorks('tool switch mid-rectangle')
  })

  for (const [name, slider, key] of [['Size', SIZE_SLIDER, WIDTH_KEY], ['Opacity', OPACITY_SLIDER, OPACITY_KEY]]) {
    it(`17: a ${name} slider drag with a tool hotkey mid-drag ends the drag: the saved value is the one shown, and the slider answers a click when Text Anywhere is back`, () =>
      assertSliderDragEndsOnHotkey(p, { slider, key, tool, returnToTool: pickText, errors, sliders: textAnywhere.SLIDERS }))
  }

  describe('18: a hold on a text color button', () => {
    const pickers = () => p.locator(PICKER).count()
    const press = async () => {
      const box = await p.locator(COLOR_BUTTON).boundingBox()
      await p.mouse.move(...middleOf(box))
      await p.mouse.down()
    }

    it('released at 0.9 s opens no pickers, and a full hold afterward still does', async (t) => {
      // The page times the press itself: a stall of the box that lets the 1 s hold timer fire first makes the release late, not the script wrong.
      await p.evaluate(() => {
        window.__press = {}
        window.addEventListener('pointerdown', (e) => { window.__press.down = e.timeStamp }, { capture: true, once: true })
        window.addEventListener('pointerup', (e) => { window.__press.up = e.timeStamp }, { capture: true, once: true })
      })
      await press()
      await p.waitForTimeout(HOLD_TO_EDIT_MS * 0.9)
      await p.mouse.up()
      const held = await p.evaluate(() => window.__press.up - window.__press.down)
      if (!(held < HOLD_TO_EDIT_MS)) {
        t.skip(`the press lasted ${Math.round(held)} ms, so the release was not early`)
        return
      }
      // A "nothing happened" wait: the pickers, if the early release wrongly opened them, would show well within it.
      await p.waitForTimeout(HOLD_TO_EDIT_MS * 0.4)
      assert.equal(await pickers(), 0, 'no pickers after an early release')
      await textAnywhere.holdForPickers(p, COLOR_BUTTON, 'left', 'visible')
      assert.equal(await pickers(), 9, 'a full hold opens the nine pickers')
      await p.keyboard.press(OTHER_TOOL_KEY)
      assert.equal(await settle(pickers, 0), 0, 'leaving Text Anywhere ends edit mode')
      assert.deepEqual(errors, [], 'the page shows no error')
    })

    it('held while a tool hotkey switches the tool opens no pickers when the hold runs out, and a later hold still does', async () => {
      await press()
      await p.waitForTimeout(HOLD_TO_EDIT_MS * 0.3)
      await p.keyboard.press(OTHER_TOOL_KEY)
      assert.equal(await tool(), OTHER_TOOL)
      // A "nothing happened" wait: past the hold, the time at which the pickers would show.
      await p.waitForTimeout(HOLD_TO_EDIT_MS * 1.2)
      await p.mouse.up()
      assert.equal(await pickers(), 0, 'no pickers over the other tool')
      await pickText()
      assert.equal(await pickers(), 0, 'no pickers when Text Anywhere comes back')
      await textAnywhere.holdForPickers(p, COLOR_BUTTON, 'left', 'visible')
      assert.equal(await pickers(), 9, 'a full hold opens the nine pickers')
      await p.keyboard.press(OTHER_TOOL_KEY)
      assert.equal(await settle(pickers, 0), 0, 'leaving Text Anywhere ends edit mode')
      assert.deepEqual(errors, [], 'the page shows no error')
    })
  })

  it('the page shows no error', () => {
    assert.deepEqual(errors, [])
  })
})
