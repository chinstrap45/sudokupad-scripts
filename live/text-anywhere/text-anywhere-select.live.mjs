import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import * as textAnywhere from './text-anywhere-fixtures.mjs'
import { settle } from '../settle.mjs'
import { useBrowser } from '../session.mjs'
import { clickAt, finishNote, gridPoint, mouseDrag, typeText } from '../board.mjs'
import { slideTo } from '../slider.mjs'

const { BACKGROUND_BUTTON, CLEAR_BUTTON, COLOR_KEY, DIALOG, DIGIT_BUTTON, KEYPAD, SELECTION, SELECTION_RECTANGLE, TEXT_BOX, TEXTS, WIDTH_KEY } = textAnywhere
const NOTES = { A: [1.5, 1.5], B: [1.5, 3.5], C: [3.5, 2.5], D: [7.5, 7.5] }
const CORNER = [0.6, 0.6]
const FAR_CORNER = [4.4, 4.4]
const EMPTY = [6.2, 1.5]
const MOVE_BY = [2, 3]
const shifted = (/** @type {number[]} */ [r, c]) => [r + MOVE_BY[0], c + MOVE_BY[1]]
// SudokuPad's board draws a cell 64 units wide; a real mouse lands on whole page pixels and a drag is pulled up to the snap's 4 px onto the grid and the other notes,
// so places are checked to within 4 units, a fraction of a cell.
const CELL = 64
const NEAR_UNITS = 4

const browser = useBrowser()

describe('Text Anywhere\'s selection', { concurrency: false }, () => {
  let context, p, errors, savedNote

  const saved = () => textAnywhere.saved(p)
  const dragNote = async (from, to) => {
    const [x, y] = await textAnywhere.noteAt(p, from)
    const [startX, startY] = await gridPoint(p, from)
    const [toX, toY] = await gridPoint(p, to)
    await p.mouse.move(x, y)
    await p.mouse.down()
    await p.mouse.move(toX + x - startX, toY + y - startY, { steps: 8 })
    await p.mouse.up()
  }
  const shiftClickAt = async (at) => {
    await p.keyboard.down('Shift')
    try {
      await clickAt(p, at)
    } finally {
      await p.keyboard.up('Shift')
    }
  }
  const selectThree = async (moved = false) => {
    await mouseDrag(p, moved ? [shifted(CORNER), shifted(FAR_CORNER)] : [CORNER, [3, 3], FAR_CORNER])
    assert.deepEqual(await textAnywhere.selectedTexts(p), ['A', 'B', 'C'])
  }
  const markedColor = () => p.evaluate((keypad) => /** @type {HTMLElement} */ (document.querySelector(`${keypad} button.digit.current`))?.dataset.key ?? null, KEYPAD)
  const backgroundPressed = () => p.locator(BACKGROUND_BUTTON).getAttribute('aria-pressed')
  const reload = () => textAnywhere.reloadOnTextAnywhere(p)

  before(async () => {
    ;({ context, p, errors } = await textAnywhere.open(browser(), { contextOptions: { viewport: { width: 1200, height: 900 } } }))
    ;({ savedNote } = textAnywhere.tools(p))
    await textAnywhere.forgetNotes(p)
    await reload()
    for (const [text, at] of Object.entries(NOTES)) await typeText(p, at, text)
    assert.deepEqual(await textAnywhere.texts(p), ['A', 'B', 'C', 'D'])
  })
  after(async () => { await context.close() })

  it('a click on a note selects it without opening the text box, and a double-click opens it', async () => {
    await clickAt(p, NOTES.A)
    assert.deepEqual(await textAnywhere.selectedTexts(p), ['A'])
    assert.equal(await p.locator(TEXT_BOX).count(), 0, 'no text box opened')
    await textAnywhere.reopen(p, await gridPoint(p, NOTES.B))
    assert.equal(await p.locator(TEXT_BOX).textContent(), 'B', 'the double-click opened the note')
    assert.deepEqual(await textAnywhere.selectedTexts(p), [], 'opening the note ended the selection its first click made')
    await finishNote(p)
    assert.equal(await p.locator(TEXT_BOX).count(), 0)
  })

  it('a click on empty space with a selection only ends it, and starts no note; Escape ends it too', async () => {
    await clickAt(p, NOTES.A)
    await clickAt(p, EMPTY)
    assert.deepEqual(await textAnywhere.selectedTexts(p), [])
    assert.equal(await p.locator(TEXT_BOX).count(), 0, 'no text box opened')
    await clickAt(p, NOTES.A)
    await finishNote(p)
    assert.deepEqual(await textAnywhere.selectedTexts(p), [])
    assert.deepEqual(await textAnywhere.texts(p), ['A', 'B', 'C', 'D'])
  })

  it('while a rectangle is dragged it outlines the notes it touches, and a rectangle that touches none is cancelled with none left', async () => {
    await p.mouse.move(...await gridPoint(p, CORNER))
    await p.mouse.down()
    await p.mouse.move(...await gridPoint(p, FAR_CORNER), { steps: 8 })
    assert.equal(await p.locator(SELECTION).count(), 3, 'A, B and C are outlined before the release')
    assert.deepEqual(await textAnywhere.selectedTexts(p), [], 'none is selected until the release')
    await p.mouse.move(...await gridPoint(p, [0.2, 0.2]), { steps: 4 })
    assert.equal(await p.locator(SELECTION).count(), 0, 'shrinking the rectangle off the notes drops the outlines')
    await p.mouse.up()
    assert.deepEqual(await textAnywhere.selectedTexts(p), [])
    assert.equal(await p.locator(SELECTION).count(), 0)
  })

  it('a rectangle dragged without Shift outlines only what its release selects, not the selection before it; with Shift it outlines both', async () => {
    await clickAt(p, NOTES.D)
    assert.deepEqual(await textAnywhere.selectedTexts(p), ['D'])
    await p.mouse.move(...await gridPoint(p, CORNER))
    await p.mouse.down()
    await p.mouse.move(...await gridPoint(p, FAR_CORNER), { steps: 8 })
    assert.equal(await p.locator(SELECTION).count(), 3, 'A, B and C are outlined, D is not')
    await p.mouse.up()
    assert.deepEqual(await textAnywhere.selectedTexts(p), ['A', 'B', 'C'])
    await clickAt(p, NOTES.D)
    await p.keyboard.down('Shift')
    try {
      await p.mouse.move(...await gridPoint(p, CORNER))
      await p.mouse.down()
      await p.mouse.move(...await gridPoint(p, FAR_CORNER), { steps: 8 })
      assert.equal(await p.locator(SELECTION).count(), 4, 'with Shift D stays outlined beside A, B and C')
      await p.mouse.up()
    } finally {
      await p.keyboard.up('Shift')
    }
    assert.deepEqual(await textAnywhere.selectedTexts(p), ['A', 'B', 'C', 'D'])
    await p.keyboard.press('Escape')
  })

  it('a drag on empty space draws a rectangle and selects every note it touches, Shift+click removes one and adds it back, and Shift+drag adds more', async () => {
    await p.mouse.move(...await gridPoint(p, CORNER))
    await p.mouse.down()
    await p.mouse.move(...await gridPoint(p, FAR_CORNER), { steps: 8 })
    assert.equal(await p.locator(SELECTION_RECTANGLE).count(), 1, 'the rectangle shows during the drag')
    await p.mouse.up()
    assert.equal(await p.locator(SELECTION_RECTANGLE).count(), 0, 'the rectangle goes on the release')
    assert.deepEqual(await textAnywhere.selectedTexts(p), ['A', 'B', 'C'])
    await shiftClickAt(NOTES.B)
    assert.deepEqual(await textAnywhere.selectedTexts(p), ['A', 'C'])
    await shiftClickAt(NOTES.B)
    assert.deepEqual(await textAnywhere.selectedTexts(p), ['A', 'B', 'C'])
    await p.keyboard.down('Shift')
    try {
      await mouseDrag(p, [[6.6, 6.6], [8.4, 8.4]])
    } finally {
      await p.keyboard.up('Shift')
    }
    assert.deepEqual(await textAnywhere.selectedTexts(p), ['A', 'B', 'C', 'D'])
    await finishNote(p)
  })

  it('a color picked with three notes selected recolors only those three, and the next new note takes the color picked', async () => {
    await selectThree()
    await p.click(`${KEYPAD} button[data-key="6"]`)
    assert.deepEqual(await Promise.all(['A', 'B', 'C', 'D'].map(async (t) => (await savedNote(t)).color)), [6, 6, 6, 2])
    assert.equal(await markedColor(), '6', 'the panel shows the selection\'s color')
    assert.equal(await p.evaluate((key) => Framework.getData(key), COLOR_KEY), 6, 'the color picked is also the next-note color')
    await clickAt(p, EMPTY)
    assert.equal(await markedColor(), '6', 'with nothing selected the panel shows the next-note color')
    await typeText(p, EMPTY, 'E')
    assert.equal((await savedNote('E')).color, 6)
  })

  it('the Size slider and Background change the selected notes and are also the next-note settings, a mixed selection shows no color and no background state, and Background then boxes them all', async () => {
    await selectThree()
    await slideTo(p, textAnywhere.SIZE_SLIDER, 12)
    assert.deepEqual(await Promise.all(['A', 'B', 'C', 'D'].map(async (t) => (await savedNote(t)).size)), [32, 32, 32, 20])
    assert.equal(await p.evaluate((key) => Framework.getData(key), WIDTH_KEY), 12, 'the size picked is also the next-note size')
    assert.equal(await backgroundPressed(), 'false')
    await p.click(BACKGROUND_BUTTON)
    assert.deepEqual(await Promise.all(['A', 'B', 'C', 'D'].map(async (t) => Boolean((await savedNote(t)).bg))), [true, true, true, false])
    assert.equal(await backgroundPressed(), 'true')
    await shiftClickAt(NOTES.D)
    assert.deepEqual(await textAnywhere.selectedTexts(p), ['A', 'B', 'C', 'D'])
    assert.equal(await backgroundPressed(), 'mixed')
    assert.equal(await p.locator(BACKGROUND_BUTTON).evaluate((b) => window.getComputedStyle(b).outlineStyle), 'dashed', 'the mixed state has a look of its own')
    assert.equal(await markedColor(), null)
    await p.click(BACKGROUND_BUTTON)
    assert.deepEqual(await Promise.all(['A', 'B', 'C', 'D'].map(async (t) => Boolean((await savedNote(t)).bg))), [true, true, true, true])
    assert.equal(await backgroundPressed(), 'true')
    await finishNote(p)
    assert.equal(await backgroundPressed(), 'true', 'with nothing selected the button shows the next-note setting, now the one pressed')
  })

  it('a drag on one selected note moves every selected note, and they keep their spacing after a reload', async () => {
    const at = async () => Object.fromEntries(await Promise.all(['A', 'B', 'C', 'D'].map(async (t) => [t, (await savedNote(t)).at])))
    const before = await at()
    await selectThree()
    await dragNote(NOTES.C, shifted(NOTES.C))
    const after = await at()
    for (const t of ['A', 'B', 'C']) {
      const moved = [after[t][0] - before[t][0], after[t][1] - before[t][1]]
      assert.equal(Math.abs(moved[0] - MOVE_BY[1] * CELL) <= NEAR_UNITS && Math.abs(moved[1] - MOVE_BY[0] * CELL) <= NEAR_UNITS, true, `${t} moved by ${moved}`)
    }
    assert.deepEqual(after.D, before.D, 'the unselected note stayed')
    assert.deepEqual(await Promise.all(['A', 'B', 'C'].map(async (t) => (await savedNote(t)).bg)), [true, true, true], 'the moved notes keep their boxes')
    assert.deepEqual(await textAnywhere.selectedTexts(p), ['A', 'B', 'C'], 'the moved notes stay selected')
    await reload()
    assert.deepEqual(await settle(at, after), after)
  })

  it('a drag on an unselected note selects just it and moves it', async () => {
    await selectThree(true)
    const before = (await savedNote('D')).at
    await dragNote(NOTES.D, [NOTES.D[0], NOTES.D[1] - 1])
    assert.deepEqual(await textAnywhere.selectedTexts(p), ['D'])
    const after = (await savedNote('D')).at
    assert.equal(Math.abs(after[0] - (before[0] - CELL)) <= NEAR_UNITS, true, `D moved from ${before} to ${after}`)
  })

  it('Delete deletes only the selected notes, and Clear all with a selection deletes only it, with no question', async () => {
    await reload()
    const texts = () => textAnywhere.texts(p)
    await textAnywhere.clickNote(p, [NOTES.D[0], NOTES.D[1] - 1])
    assert.deepEqual(await textAnywhere.selectedTexts(p), ['D'])
    await p.keyboard.press('Delete')
    assert.deepEqual((await texts()).sort(), ['A', 'B', 'C', 'E'])
    assert.equal(await savedNote('D'), undefined)
    await selectThree(true)
    assert.equal(await p.locator(CLEAR_BUTTON).getAttribute('aria-label'), 'Delete the selected notes')
    await p.click(CLEAR_BUTTON)
    assert.equal(await p.locator(DIALOG).count(), 0, 'no question asked')
    assert.deepEqual(await texts(), ['E'])
    assert.deepEqual((await saved()).map((note) => note.text), ['E'])
    assert.equal(await p.locator(CLEAR_BUTTON).getAttribute('aria-label'), 'Clear all')
  })

  it('Clear all with nothing selected asks to clear every note', async () => {
    assert.equal(await p.locator(CLEAR_BUTTON).getAttribute('aria-label'), 'Clear all')
    await p.click(CLEAR_BUTTON)
    await p.locator(DIALOG).waitFor({ state: 'visible' })
    assert.match(await p.locator(DIALOG).textContent(), /Delete (all \d+ notes|the note)\? Undo brings (them|it) back\./)
    // SudokuPad's dialog ignores a close until showDialog has cleared window.dialogJustShown.
    await p.waitForFunction(() => !window.dialogJustShown)
    await p.click(`${DIALOG} button:text-is("Cancel")`)
    await p.locator(DIALOG).waitFor({ state: 'detached' })
    assert.deepEqual(await textAnywhere.texts(p), ['E'], 'Cancel kept the note')
  })

  it('a right-click erase keeps the rest selected, a group move keeps every note in the window, leaving the tool ends the selection, and Backspace deletes it', async () => {
    const [F, G] = [[EMPTY[0], 4.5], [EMPTY[0], 6.5]]
    await typeText(p, F, 'F')
    await typeText(p, G, 'G')
    await clickAt(p, EMPTY)
    await shiftClickAt(F)
    await shiftClickAt(G)
    assert.deepEqual(await textAnywhere.selectedTexts(p), ['E', 'F', 'G'])
    await clickAt(p, F, { button: 'right' })
    assert.deepEqual(await textAnywhere.selectedTexts(p), ['E', 'G'])
    await p.click(`${KEYPAD} button[data-key="2"]`)
    assert.deepEqual(await Promise.all(['E', 'G'].map(async (t) => (await savedNote(t)).color)), [2, 2])
    // G is dragged to the window's left edge; E, five cells to its left, would go off the window.
    const [, y] = await gridPoint(p, G)
    await p.mouse.move(...await gridPoint(p, G))
    await p.mouse.down()
    await p.mouse.move(20, y, { steps: 10 })
    await p.mouse.up()
    const middles = await p.evaluate((selector) => [...document.querySelectorAll(selector)].map((e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] }), TEXTS)
    for (const [x, my] of middles) assert.equal(x >= 0 && my >= 0 && x <= 1200 && my <= 900, true, `a note's middle is at ${x}, ${my}`)
    assert.deepEqual(await textAnywhere.selectedTexts(p), ['E', 'G'])
    await p.click(DIGIT_BUTTON)
    await textAnywhere.pickTextAnywhere(p)
    assert.deepEqual(await textAnywhere.selectedTexts(p), [], 'leaving the tool ended the selection')
    await p.mouse.click(...middles[0])
    assert.equal(await textAnywhere.selectedTexts(p).then((t) => t.length), 1)
    await p.keyboard.press('Backspace')
    assert.equal(await textAnywhere.texts(p).then((t) => t.length), 1, 'Backspace deleted the selected note')
  })

  it('Delete or Backspace released under a held Shift removes the selected note and leaves Text Anywhere current', async () => {
    for (const key of ['Delete', 'Backspace']) {
      await textAnywhere.forgetNotes(p)
      await reload()
      await typeText(p, NOTES.A, 'M')
      await clickAt(p, EMPTY)
      await textAnywhere.clickNote(p, NOTES.A)
      assert.deepEqual(await textAnywhere.selectedTexts(p), ['M'])
      await p.keyboard.down('Shift')
      try {
        await p.keyboard.press(key)
        await textAnywhere.frames(p)
        assert.deepEqual(await textAnywhere.texts(p), [], `${key} removed the note`)
        assert.equal(await textAnywhere.tool(p), 'textanywhere', `the tool is still current after ${key}'s release`)
      } finally {
        await p.keyboard.up('Shift')
      }
    }
  })

  // A Shift press on a note has no move to cancel. Delete under it must still end the press: its release would use the index of a note that is gone.
  const deleteUnderShiftPress = async (written) => {
    await textAnywhere.forgetNotes(p)
    await reload()
    for (const [text, at] of written) await typeText(p, at, text)
    await clickAt(p, EMPTY)
    const [, at] = written[0]
    await textAnywhere.clickNote(p, at)
    assert.deepEqual(await textAnywhere.selectedTexts(p), [written[0][0]])
    await p.keyboard.down('Shift')
    try {
      await p.mouse.move(...await textAnywhere.noteAt(p, at))
      await p.mouse.down()
      await p.keyboard.press('Delete')
      await p.mouse.up()
      assert.equal(await textAnywhere.tool(p), 'textanywhere', 'the tool is still current')
      // A tool whose handler threw is switched off for the page: its button goes.
      assert.equal(await p.locator(textAnywhere.TOOL_BUTTON).count(), 1, 'the tool is still on')
      assert.deepEqual(await textAnywhere.selectedTexts(p), [], 'the release selected nothing')
    } finally {
      await p.keyboard.up('Shift')
    }
    assert.deepEqual(await textAnywhere.texts(p), written.slice(1).map(([text]) => text))
  }

  it('Delete while a Shift press is held on the only note removes it and leaves the tool on', async () => {
    await deleteUnderShiftPress([['H', NOTES.A]])
  })

  it('Delete while a Shift press is held on the first of two notes leaves the other unselected by the release', async () => {
    await deleteUnderShiftPress([['I', NOTES.A], ['J', NOTES.D]])
  })

  // A press on empty space holds no note, but once it drags its rectangle previews a selection by index, and its release on the same spot opens a new note.
  const deleteUnderEmptyPress = async (/** @type {number[][]} */ [from, to], shift = false) => {
    await textAnywhere.forgetNotes(p)
    await reload()
    for (const [text, at] of /** @type {[text: string, at: number[]][]} */ ([['K', NOTES.A], ['L', NOTES.D]])) await typeText(p, at, text)
    await clickAt(p, EMPTY)
    await textAnywhere.clickNote(p, NOTES.A)
    assert.deepEqual(await textAnywhere.selectedTexts(p), ['K'])
    if (shift) await p.keyboard.down('Shift')
    try {
      await p.mouse.move(...await gridPoint(p, from))
      await p.mouse.down()
      if (to) await p.mouse.move(...await gridPoint(p, to), { steps: 8 })
      await textAnywhere.frames(p)
      assert.equal(await p.locator(SELECTION_RECTANGLE).count(), to ? 1 : 0)
      await p.keyboard.down('Delete')
      await p.mouse.up()
      await textAnywhere.frames(p)
      assert.equal(await p.locator(textAnywhere.TOOL_BUTTON).count(), 1, 'the tool is still on')
      assert.equal(await p.locator(SELECTION_RECTANGLE).count(), 0, 'the rectangle is gone')
      assert.equal(await p.locator(TEXT_BOX).count(), 0, 'the release opened no note')
      assert.deepEqual(await textAnywhere.selectedTexts(p), [], 'the release selected nothing')
    } finally {
      await p.keyboard.up('Delete')
      if (shift) await p.keyboard.up('Shift')
    }
    assert.deepEqual(await textAnywhere.texts(p), ['L'])
  }

  it('Delete while a selection rectangle covers another note deletes the selected one, ends the rectangle and leaves the tool on, with Shift or without', async () => {
    await deleteUnderEmptyPress([[6.5, 6.5], [8.5, 8.5]])
    await deleteUnderEmptyPress([[6.5, 6.5], [8.5, 8.5]], true)
  })

  it('Delete while a press on empty space is held deletes the selected note, and the release opens no new one', async () => {
    await deleteUnderEmptyPress([EMPTY])
  })

  it('the page shows no error', () => {
    assert.deepEqual(errors, [])
  })
})
