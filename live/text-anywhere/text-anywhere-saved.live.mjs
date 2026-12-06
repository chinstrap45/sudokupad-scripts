import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import * as textAnywhere from './text-anywhere-fixtures.mjs'
import { clickUntil, settle, SETTLE_MS } from '../settle.mjs'
import { addPage, useBrowser } from '../session.mjs'
import { loadInPlace } from '../puzzles.mjs'
import { finishNote, gridPoint, mouseDrag, restart, selectCell, typeText } from '../board.mjs'
import { collectWarnings } from '../page.mjs'
import { flushSave } from '../all-scripts.mjs'

const { CHANGES_PREFIX, DIALOG, DIGIT_BUTTON, NOTES_PREFIX, INDEX_KEY, NOT_NOTES, RESTARTED_PREFIX, TEXTS, undoMarkCount } = textAnywhere

// What an earlier version saved, planted as it wrote it.
const OLD_STROKE = { kind: 'stroke', color: 2, width: 6, opacity: 100, points: [[100, 100], [300, 200], [500, 100]] }
const OLD_SHAPE = { kind: 'shape', shape: 'rect', color: 3, width: 4, opacity: 60, box: [64, 320, 256, 448] }
// r1c3 of the recorded puzzle has no given.
const EMPTY_CELL = /** @type {[number, number]} */ ([0, 2])
const B_ID = 'puzzle-b-490'
const NOTE = { kind: 'text', color: 1, size: 20, opacity: 100, text: '15', at: [160, 160] }

const browser = useBrowser()

describe('Text Anywhere\'s saved notes', { concurrency: false }, () => {
  let context, p, errors
  const warnings = []

  const read = (fn, arg) => p.evaluate(fn, arg)
  const texts = () => textAnywhere.texts(p)
  const puzzleKey = () => textAnywhere.puzzleKey(p)
  const saved = () => textAnywhere.saved(p)
  const pickTextAnywhere = () => textAnywhere.pickTextAnywhere(p)
  const reload = () => textAnywhere.reload(p)
  const dialogText = () => p.locator(DIALOG).textContent()
  const closeDialog = async () => {
    await p.waitForFunction(() => !window.dialogJustShown)
    await p.locator(`${DIALOG} button`).filter({ hasText: 'OK' }).click()
    await p.locator(DIALOG).waitFor({ state: 'detached' })
  }
  const undo = () => p.click('#control-undo')
  const kept = async () => read((k) => Framework.getData(k), RESTARTED_PREFIX + await puzzleKey())
  const savedTexts = async () => ((await saved()) ?? []).map((note) => note.text)
  const enterDigit = async (digit) => {
    await p.click(DIGIT_BUTTON)
    await selectCell(p, ...EMPTY_CELL)
    await p.keyboard.press(digit)
  }
  const restartThenReload = async () => {
    await restart(p)
    assert.deepEqual(await settle(texts, []), [])
    assert.equal(await kept(), null, 'Restart keeps no copy of the notes')
    await reload()
  }
  // After a reload SudokuPad no longer holds the board from before a Restart, so an Undo on the emptied stack loads nothing and no note can come back. A click right after a reload can be dead,
  // and a digit entered before the Restart does not survive the reload to witness the Undo, so the puzzle's own `act` event is: Undo clicks until it has reported an undo, and only then is "nothing came back" read.
  const undoTakesRestart = async () => {
    await read(() => {
      window.undoActs = 0
      Framework.app.puzzle.on('act', (_, action) => { if (action?.type === 'undo') window.undoActs++ })
    })
    const taken = () => read(() => window.undoActs > 0)
    assert.equal(await clickUntil(undo, taken, true, SETTLE_MS), true, 'the puzzle reported the Undo')
    await textAnywhere.frames(p)
  }
  const digit = () => read(([row, col]) => Framework.app.grid.getCell(row, col).propGet('normal') ?? null, EMPTY_CELL)

  before(async () => {
    ;({ context, p, errors } = await textAnywhere.open(browser(), {
      // Only the redraw plants a break; its skip line says SudokuPad changed, any other text-anywhere skip line fails the suite.
      expectedSkips: [/^text-anywhere: .* skipped because SudokuPad changed/],
      seed: (page) => collectWarnings(page, warnings, /text-anywhere|TextAnywhere_/)
    }))
    await textAnywhere.forgetNotes(p)
  })
  after(async () => { await context.close() })

  it('getReplay() with a note on the board differs from the one without it by the note\'s undo mark alone: no digit, no cell', async () => {
    const replay = await read(() => Framework.app.getReplay())
    const cells = await read(() => JSON.stringify(Framework.app.puzzle.cells.map((c) => [c.value ?? null, c.pencilmarks, c.colours])))
    await pickTextAnywhere()
    await typeText(p, [2.5, 2.5], '15')
    assert.deepEqual(await texts(), ['15'])
    assert.notEqual(await read(() => Framework.app.getReplay()), replay, 'the replay holds the mark')
    assert.equal(await undoMarkCount(p), 1, 'one undo mark')
    assert.equal(await read(() => JSON.stringify(Framework.app.puzzle.cells.map((c) => [c.value ?? null, c.pencilmarks, c.colours]))), cells, 'no cell changed')
  })

  it('the notes survive a page reload, note for note', async () => {
    await typeText(p, [5.5, 4.5], '20')
    const before = await texts()
    assert.deepEqual(before, ['15', '20'])
    await reload()
    assert.deepEqual(await settle(texts, before), before)
  })

  it('the notes are saved under the puzzle\'s key, as a list of text notes in color 2 with opacity 100 and no background', async () => {
    const notes = await saved()
    assert.deepEqual(notes.map(({ kind, color, size, opacity, bg }) => [kind, color, size, opacity, bg]), [['text', 2, 20, 100, undefined], ['text', 2, 20, 100, undefined]])
    assert.deepEqual(await read((key) => Framework.getData(key), INDEX_KEY), [await puzzleKey()])
  })

  // The recorded puzzle has no id, so its key is the page URL. Notes are planted under each key a keying mistake
  // would read instead: the missing id as text, no key, the URL's path with and without its slash, and another puzzle's id.
  it('another puzzle\'s notes never load on this one', async () => {
    const wrongKeys = await read(() => ['undefined', '', window.location.pathname, window.location.pathname.slice(1), 'scl123abc'])
    const others = wrongKeys.map((key) => NOTES_PREFIX + key)
    await read((keys) => keys.forEach((key) => Framework.setData(key, [{ kind: 'text', color: 1, size: 20, opacity: 100, text: 'WRONG', at: [10, 10] }])), others)
    const mine = await texts()
    await reload()
    assert.deepEqual(await settle(texts, mine), mine)
    await read((keys) => keys.forEach((key) => Framework.removeData(key)), others)
  })

  it('the notes show again when the script starts at DOMContentLoaded, before the puzzle has loaded', async () => {
    const mine = await texts()
    const { p: early, errors: earlyErrors } = await addPage(context, [textAnywhere.SCRIPT_FILE], { mode: 'document-idle' })
    const earlyTexts = () => early.evaluate((selector) => [...document.querySelectorAll(selector)].map((e) => e.textContent), TEXTS)
    assert.deepEqual(await settle(earlyTexts, mine), mine)
    assert.deepEqual(earlyErrors, [])
    await early.close()
  })

  it('Restart empties the notes, and a reload after it shows none', async () => {
    assert.equal((await texts()).length, 2)
    await restart(p)
    assert.deepEqual(await settle(texts, []), [])
    assert.equal(await saved(), null)
    await reload()
    assert.deepEqual(await texts(), [])
  })

  it('Undo straight after Restart brings the notes back, and they are saved, with Undo and Redo then stepping through them', async () => {
    await textAnywhere.forgetNotes(p)
    await reload()
    await pickTextAnywhere()
    await typeText(p, [2.5, 2.5], '15')
    await typeText(p, [5.5, 4.5], '20')
    await restart(p)
    assert.deepEqual(await settle(texts, []), [])
    assert.equal(await saved(), null)
    await undo()
    assert.deepEqual(await settle(texts, ['15', '20']), ['15', '20'])
    assert.deepEqual(await savedTexts(), ['15', '20'])
    assert.equal(await kept(), null, 'no copy of the notes is kept for the Restart')
    // The first Undo loaded the board, ending in the Restart's clears; the Undo after it steps back through the notes.
    await undo()
    await undo()
    assert.deepEqual(await settle(texts, ['15']), ['15'], 'Undo takes the second note back')
    await p.click('#control-redo')
    assert.deepEqual(await settle(texts, ['15', '20']), ['15', '20'], 'Redo brings it back')
    await reload()
    assert.deepEqual(await settle(texts, ['15', '20']), ['15', '20'])
  })

  // SudokuPad's first Undo after a Restart loads the history back, ending in the Restart's clears; the second undoes them.
  it('with a digit entered, the first Undo after Restart brings the notes back and the second the digit', async () => {
    await enterDigit('5')
    assert.equal(await settle(digit, '5'), '5')
    await restart(p)
    assert.deepEqual(await settle(texts, []), [])
    assert.equal(await settle(digit, null), null)
    await undo()
    assert.deepEqual(await settle(texts, ['15', '20']), ['15', '20'])
    assert.deepEqual(await savedTexts(), ['15', '20'])
    await undo()
    assert.equal(await settle(digit, '5'), '5')
    assert.deepEqual(await texts(), ['15', '20'], 'the second Undo leaves the notes as they are')
  })

  it('an Undo of a selection made after Restart leaves the notes cleared, and the Undo after it brings them back', async () => {
    await restart(p)
    assert.deepEqual(await settle(texts, []), [])
    await p.click(DIGIT_BUTTON)
    await p.mouse.click(...await gridPoint(p, EMPTY_CELL.map((v) => v + 0.5)))
    await undo()
    await textAnywhere.frames(p)
    assert.deepEqual(await texts(), [], 'the first Undo takes back the selection')
    await undo()
    assert.deepEqual(await settle(texts, ['15', '20']), ['15', '20'])
  })

  it('a reload after Restart ends what Undo can bring back: Undo then brings nothing back', async () => {
    await restartThenReload()
    await undoTakesRestart()
    assert.deepEqual(await texts(), [])
    assert.equal(await saved(), null)
  })

  it('a TextAnywhere_restarted_ key an earlier version left is gone after its puzzle loads', async () => {
    await textAnywhere.forgetNotes(p)
    await read(([k, note]) => Framework.setData(k, [note]), [RESTARTED_PREFIX + await puzzleKey(), NOTE])
    await reload()
    assert.equal(await kept(), null)
    assert.deepEqual(await texts(), [], 'the old copy is not shown')
  })

  it('a note typed after Restart ends what Undo can bring back: after a reload they stay cleared, and Undo does not bring them back', async () => {
    await pickTextAnywhere()
    await typeText(p, [2.5, 2.5], '15')
    await restart(p)
    assert.deepEqual(await settle(texts, []), [])
    await pickTextAnywhere()
    await typeText(p, [7.5, 7.5], '9')
    await reload()
    assert.deepEqual(await settle(texts, ['9']), ['9'])
    await undoTakesRestart()
    // The Undo took the typed note's mark back, and the notes Restart cleared are not in the record any more.
    assert.deepEqual(await settle(texts, []), [])
    assert.deepEqual(await savedTexts(), [])
    await p.click('#control-redo')
    assert.deepEqual(await settle(texts, ['9']), ['9'], 'Redo brings the typed note back')
  })

  // SudokuPad keeps the board from before the first Restart while the second finds nothing entered, so its Undo loads that board and the notes come back with it.
  it('a note typed after Restart, then Undo twice with no reload: the notes shown are none, never the typed note or a mix with the old ones', async () => {
    await textAnywhere.forgetNotes(p)
    await reload()
    await pickTextAnywhere()
    await typeText(p, [2.5, 2.5], '15')
    await typeText(p, [5.5, 4.5], '20')
    await restart(p)
    assert.deepEqual(await settle(texts, []), [])
    await pickTextAnywhere()
    await typeText(p, [7.5, 7.5], '9')
    assert.deepEqual(await settle(texts, ['9']), ['9'])
    for (let i = 0; i < 4; i++) {
      await undo()
      await textAnywhere.frames(p)
      assert.deepEqual(await texts(), [], `Undo ${i + 1}`)
    }
  })

  it('a second Restart with nothing entered since: Undo still brings back the board from before the first, and its notes', async () => {
    await textAnywhere.forgetNotes(p)
    await reload()
    await pickTextAnywhere()
    await typeText(p, [2.5, 2.5], '15')
    await restart(p)
    assert.deepEqual(await settle(texts, []), [])
    await restart(p)
    assert.deepEqual(await settle(texts, []), [])
    await undo()
    assert.deepEqual(await settle(texts, ['15']), ['15'])
  })

  it('notes saved before undo marks, one moved since, all come back with the Undo after Restart, the move included, and Undo then takes the move back', async () => {
    await textAnywhere.forgetNotes(p)
    await restart(p)
    const older = { ...NOTE, text: '30', at: [416, 416] }
    await textAnywhere.plantNotes(p, [NOTE, older])
    await reload()
    assert.deepEqual(await settle(texts, ['15', '30']), ['15', '30'])
    await pickTextAnywhere()
    await p.mouse.click(...await gridPoint(p, [2.5, 2.5]))
    await p.keyboard.press('ArrowRight')
    assert.equal(await settle(() => undoMarkCount(p), 1), 1, 'the nudge is one undo mark')
    const moved = await saved()
    assert.equal(moved[0].at[0] > NOTE.at[0], true, `the note moved: ${JSON.stringify(moved[0].at)}`)
    await restart(p)
    assert.deepEqual(await settle(texts, []), [])
    await undo()
    assert.deepEqual(await settle(saved, moved), moved, 'every note is back, the moved one where it was moved to')
    assert.deepEqual(await texts(), ['15', '30'])
    // The next Undos take back the Restart's clears, then the move.
    for (let i = 0; i < 4 && JSON.stringify(await saved()) !== JSON.stringify([NOTE, older]); i++) {
      await undo()
      await textAnywhere.frames(p)
    }
    assert.deepEqual(await settle(saved, [NOTE, older]), [NOTE, older], 'Undo took the move back')
  })

  // An older Text Anywhere reads and writes the notes key only, so after a downgrade and an edit the changes record describes notes that are not the ones saved.
  it('saved notes the changes record does not describe start afresh: the record goes, and Undo and Redo of its marks change no note', async () => {
    await textAnywhere.forgetNotes(p)
    await restart(p)
    await reload()
    await pickTextAnywhere()
    await typeText(p, [2.5, 2.5], '15')
    await typeText(p, [5.5, 4.5], '20')
    assert.equal(await settle(() => undoMarkCount(p), 2), 2)
    await flushSave(p)
    const changesKey = CHANGES_PREFIX + await puzzleKey()
    assert.notEqual(await read((k) => Framework.getData(k), changesKey), null, 'the record is saved')
    await textAnywhere.plantNotes(p, [{ ...NOTE, text: 'older' }])
    await reload()
    assert.deepEqual(await settle(texts, ['older']), ['older'])
    assert.equal(await settle(() => undoMarkCount(p), 2), 2, 'the marks are still on the stack')
    assert.equal(await read((k) => Framework.getData(k), changesKey), null, 'the record that does not describe the notes is gone')
    await undo()
    await undo()
    await textAnywhere.frames(p)
    assert.deepEqual(await texts(), ['older'], 'Undo of the old marks takes nothing back')
    await p.click('#control-redo')
    await textAnywhere.frames(p)
    assert.deepEqual(await texts(), ['older'], 'Redo of an old mark adds none of its notes')
  })

  it('a puzzle saved with a stroke, a shape and a note shows only the note: nothing but the note is in the layer', async () => {
    await textAnywhere.plantNotes(p, [OLD_STROKE, NOTE, OLD_SHAPE])
    await reload()
    assert.deepEqual(await settle(texts, ['15']), ['15'])
    assert.equal(await p.locator(NOT_NOTES).count(), 0, 'the stroke and the shape are not drawn')
    assert.equal(await p.locator(textAnywhere.IN_LAYER).count(), 1, 'the layer holds the note alone')
  })

  it('typing, moving and erasing a note leave the stored stroke and shape as they were', async () => {
    const old = async () => (await saved()).filter((entry) => entry.kind !== 'text')
    await pickTextAnywhere()
    await typeText(p, [6.5, 6.5], '20')
    assert.deepEqual(await texts(), ['15', '20'])
    assert.deepEqual(await old(), [OLD_STROKE, OLD_SHAPE], 'after typing')
    await mouseDrag(p, [[2.5, 2.5], [2.5, 4.5]])
    const [first] = (await saved()).filter((entry) => entry.kind === 'text')
    assert.equal(first.at[0] > 200, true, `the note moved to x ${first.at[0]}`)
    assert.deepEqual(await old(), [OLD_STROKE, OLD_SHAPE], 'after moving')
    await mouseDrag(p, [[6.5, 6], [6.5, 7]], { button: 'right' })
    assert.deepEqual(await texts(), ['15'])
    assert.deepEqual(await old(), [OLD_STROKE, OLD_SHAPE], 'after erasing')
    // Right-drags along the stroke's peak and the shape's bottom edge, clear of every note.
    await mouseDrag(p, [[3.125, 4], [3.125, 5.3]], { button: 'right' })
    await mouseDrag(p, [[7, 1.5], [7, 3]], { button: 'right' })
    assert.deepEqual(await texts(), ['15'], 'those drags crossed no note')
    assert.deepEqual(await old(), [OLD_STROKE, OLD_SHAPE], 'after erasing across them')
    assert.equal(await p.locator(NOT_NOTES).count(), 0, 'still not drawn')
    await reload()
    assert.deepEqual(await settle(texts, ['15']), ['15'])
    assert.deepEqual(await old(), [OLD_STROKE, OLD_SHAPE], 'after a reload')
  })

  it('Clear all removes the notes and leaves the stored stroke and shape as they were', async () => {
    await textAnywhere.plantNotes(p, [OLD_STROKE, NOTE, OLD_SHAPE])
    await reload()
    assert.deepEqual(await settle(texts, ['15']), ['15'])
    await pickTextAnywhere()
    await p.click('.text-anywhere-clear')
    // One note on the page, so the question names one note and its button is Delete.
    await p.locator(`${DIALOG} button`).filter({ hasText: /^\s*Delete\s*$/ }).click()
    assert.deepEqual(await settle(texts, []), [])
    assert.deepEqual(await saved(), [OLD_STROKE, OLD_SHAPE])
  })

  it('Restart removes the notes and leaves the stored stroke and shape as they were', async () => {
    await textAnywhere.plantNotes(p, [OLD_STROKE, NOTE, OLD_SHAPE])
    await reload()
    assert.deepEqual(await settle(texts, ['15']), ['15'])
    await restart(p)
    assert.deepEqual(await settle(texts, []), [])
    assert.deepEqual(await saved(), [OLD_STROKE, OLD_SHAPE])
  })

  it('saved data that cannot be read shows no notes, warns, and is never written over by a note, a move or an erase', async () => {
    const key = NOTES_PREFIX + await puzzleKey()
    const planted = () => read((k) => Framework.getData(k), key)
    await read((k) => Framework.setData(k, 'not a list {'), key)
    // An earlier test already filled `warnings` with a match, so only a warning from this load counts.
    const warnedBefore = warnings.length
    await reload()
    assert.deepEqual(await texts(), [])
    assert.equal(warnings.slice(warnedBefore).some((w) => /saved notes/.test(w)), true, warnings.join('\n'))
    assert.match(await dialogText(), /saved notes cannot be read/, 'the solver is told at load that the notes are not saved')
    await closeDialog()
    await pickTextAnywhere()
    await typeText(p, [2.5, 2.5], '15')
    assert.deepEqual(await texts(), ['15'])
    assert.equal(await planted(), 'not a list {', 'after a note')
    await mouseDrag(p, [[2.5, 2.5], [2.5, 4.5]])
    assert.equal(await planted(), 'not a list {', 'after a move')
    await mouseDrag(p, [[2.5, 4.2], [2.5, 5.2]], { button: 'right' })
    assert.deepEqual(await texts(), [])
    assert.equal(await planted(), 'not a list {', 'after an erase')
    assert.equal(await p.locator(DIALOG).count(), 0, 'the dialog is shown once a page')
    await read((k) => Framework.removeData(k), key)
  })

  it('a note that cannot be read is not drawn, the solver is told at load, and a save keeps it in storage beside the good notes', async () => {
    const BAD = { ...NOTE, text: 15, at: [300, 300] }
    await textAnywhere.plantNotes(p, [NOTE, BAD])
    await reload()
    assert.deepEqual(await settle(texts, ['15']), ['15'], 'the good note is drawn')
    assert.match(await dialogText(), /1 of this puzzle's saved notes could not be read/, 'told at load, before any save')
    await closeDialog()
    await pickTextAnywhere()
    await typeText(p, [6.5, 6.5], '20')
    assert.deepEqual(await texts(), ['15', '20'])
    assert.equal(await p.locator(DIALOG).count(), 0, 'told once a page')
    const after = await saved()
    assert.deepEqual([after.length, after[0], after[2]], [3, NOTE, BAD], 'the bad note is still stored, after the notes')
    await read((k) => Framework.removeData(k), NOTES_PREFIX + await puzzleKey())
    await read((k) => Framework.removeData(k), INDEX_KEY)
  })

  it('a malformed index is kept aside, and the note saves with no dialog', async () => {
    await reload()
    const kept = INDEX_KEY + '_unreadable'
    await read((k) => Framework.setData(k, 'not an index {'), INDEX_KEY)
    try {
      await pickTextAnywhere()
      await typeText(p, [2.5, 2.5], '15')
      assert.deepEqual(await texts(), ['15'])
      assert.deepEqual((await saved()).map((note) => note.text), ['15'])
      assert.deepEqual(await read((k) => Framework.getData(k), INDEX_KEY), [await puzzleKey()])
      assert.equal(await read((k) => Framework.getData(k), kept), 'not an index {')
      assert.equal(await p.locator(DIALOG).count(), 0)
    } finally {
      await read((keys) => keys.forEach((k) => Framework.removeData(k)), [INDEX_KEY, kept, NOTES_PREFIX + await puzzleKey()])
    }
  })

  // The plant removes the size slider while the panel stays on the page, so showPanelValues throws. The SudokuPad guard holds the throw and
  // turns the feature it ran under off, with one warning; a page error it still lets through is taken out of `errors`. Either shows the plant took.
  const plantRedrawFailure = () => p.evaluate((slider) => document.querySelector(slider).remove(), textAnywhere.SIZE_SLIDER)
  const planted = (first, warnedBefore) => {
    const raised = errors.splice(first)
    const held = warnings.slice(warnedBefore).some((w) => /skipped because SudokuPad changed/.test(w))
    assert.ok(held || /TypeError/.test(raised.join('\n')), `the plant made the redraw throw\n${warnings.join('\n')}`)
  }
  const selectNote = async () => {
    await textAnywhere.plantNotes(p, [NOTE])
    await reload()
    assert.deepEqual(await settle(texts, ['15']), ['15'])
    await pickTextAnywhere()
    await p.locator(TEXTS).click()
  }

  it('a note is stored before the panel redraw, so a redraw that throws never loses it', async () => {
    await reload()
    await pickTextAnywhere()
    await p.mouse.click(...await gridPoint(p, [2.5, 2.5]))
    await p.keyboard.type('15')
    await plantRedrawFailure()
    const first = errors.length
    const warnedBefore = warnings.length
    await finishNote(p)
    assert.deepEqual((await saved()).map((note) => note.text), ['15'], 'stored before the redraw failed')
    planted(first, warnedBefore)
    await reload()
    assert.deepEqual(await settle(texts, ['15']), ['15'])
    await restart(p)
  })

  it('a recolor and a delete of a selected note are stored before the panel redraw', async () => {
    await selectNote()
    await plantRedrawFailure()
    let first = errors.length
    let warnedBefore = warnings.length
    await p.click(`${textAnywhere.KEYPAD} button[data-key="6"]`)
    assert.deepEqual((await saved()).map((note) => note.color), [6], 'the recolor is stored')
    planted(first, warnedBefore)
    // The held throw turned its feature off until the page reloads, so the delete gets a fresh page and its own plant.
    await selectNote()
    await plantRedrawFailure()
    first = errors.length
    warnedBefore = warnings.length
    await p.keyboard.press('Delete')
    assert.equal(await saved(), null, 'the delete is stored')
    planted(first, warnedBefore)
    await reload()
    await restart(p)
  })

  it('a panel that is not on the page is not redrawn: typing a note raises no error', async () => {
    await reload()
    await pickTextAnywhere()
    const first = errors.length
    await p.evaluate(([tray, sliders]) => { document.querySelector(tray).remove(); document.querySelector(sliders).remove() }, [textAnywhere.TRAY, textAnywhere.SLIDERS])
    await typeText(p, [2.5, 2.5], '15')
    assert.deepEqual(await texts(), ['15'])
    assert.deepEqual((await saved()).map((note) => note.text), ['15'])
    assert.deepEqual(errors.slice(first), [])
    await restart(p)
  })

  const openPuzzleAs = (id) => loadInPlace(p, id)

  // The page's id for the puzzle changes before it triggers 'loaded'. A key released in that gap is made to arrive there:
  // the nudge of A's selected note saves when its arrow key goes up, and the save must land under A.
  it('A\'s notes are never saved under B when a save lands while B is loading', async () => {
    await textAnywhere.forgetNotes(p)
    await reload()
    const a = await puzzleKey()
    await pickTextAnywhere()
    await typeText(p, [2.5, 2.5], '15')
    await p.mouse.click(...await gridPoint(p, [2.5, 2.5]))
    const storedNotes = async () => textAnywhere.notesOf(await read((k) => Framework.getData(k), NOTES_PREFIX + a))
    const [{ at: atBefore }] = await storedNotes()
    await p.keyboard.down('ArrowRight')
    // The puzzle's id is watched: the moment it becomes B's, the key goes up, before the puzzle triggers 'loaded'.
    await read((bId) => {
      const puzzle = Framework.app.puzzle
      let id = puzzle.puzzleId
      Object.defineProperty(puzzle, 'puzzleId', {
        configurable: true,
        get: () => id,
        set: (value) => {
          id = value
          if (value === bId) {
            window.keyupInGap = true
            window.dispatchEvent(new window.KeyboardEvent('keyup', { key: 'ArrowRight', code: 'ArrowRight' }))
          }
        }
      })
    }, B_ID)
    await openPuzzleAs(B_ID)
    await p.keyboard.up('ArrowRight')
    assert.equal(await read(() => window.keyupInGap), true, 'the key went up between B\'s id and its load')
    assert.deepEqual(await settle(texts, []), [], 'puzzle B shows no notes')
    assert.equal(await read((k) => Framework.getData(k), NOTES_PREFIX + B_ID), null, 'nothing is saved under B')
    // A's note moving in storage is the witness that the save landed in the gap, and landed under A.
    const [{ text, at: atAfter }] = await storedNotes()
    assert.equal(text, '15', 'A keeps its note')
    assert.ok(atAfter[0] > atBefore[0], `the gap save moved A's note right: x ${atBefore[0]} to ${atAfter[0]}`)
  })

  it('the page raised no error', () => {
    assert.deepEqual(errors, [])
  })
})
