import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import * as textAnywhere from './text-anywhere-fixtures.mjs'
import { flushSave } from '../all-scripts.mjs'
import { settle } from '../settle.mjs'
import { missingBefore, openWith, useBrowser } from '../session.mjs'
import { boardState, cellCentre, mouseDrag, plantNotes, restart, selectCell, typeText, undoDepth } from '../board.mjs'
import { openPenTool } from '../pen.mjs'
import { openScriptDialog, closeDialogWith, closeDialogsAFailedCaseOpens } from '../settings.mjs'
import { collectWarnings } from '../page.mjs'

const { CHANGES_PREFIX } = textAnywhere
const CELL = 64
const NEAR_UNITS = 1.5
const TEXT_AT = [7.5, 5.5]
const BY = [1, 2]
const DIGIT_CELLS = [[0, 2], [0, 3]]

const browser = useBrowser()

describe('Text Anywhere\'s moves are undo marks', { concurrency: false }, () => {
  let context, p, errors, startAt

  const saved = () => textAnywhere.saved(p)
  const reload = () => textAnywhere.reloadOnTextAnywhere(p)
  const textAts = async () => (await saved()).filter((i) => i.kind === 'text').map((i) => i.at)
  const near = (got, want) => got.length === want.length && got.every((v, i) => Math.abs(v - want[i]) <= NEAR_UNITS)
  const moved = (from) => [from[0] + BY[1] * CELL, from[1] + BY[0] * CELL]
  const markCount = () => textAnywhere.undoMarkCount(p)
  const grid = () => boardState(p)
  const undo = async () => { const was = await undoDepth(p); await p.click('#control-undo'); assert.equal(await settle(async () => (await undoDepth(p)) !== was, true), true, 'Undo changed the stack') }
  const redo = async () => { const was = await undoDepth(p); await p.click('#control-redo'); assert.equal(await settle(async () => (await undoDepth(p)) !== was, true), true, 'Redo changed the stack') }
  const dragNote = async () => {
    await textAnywhere.pickTextAnywhere(p)
    await mouseDrag(p, [TEXT_AT, [TEXT_AT[0] + BY[0], TEXT_AT[1] + BY[1]]])
  }
  const digit = async (row, col, key) => {
    await p.click(textAnywhere.DIGIT_BUTTON)
    await selectCell(p, row, col)
    await p.keyboard.press(key)
  }
  const changesSaved = async () => p.evaluate((key) => Framework.getData(key), CHANGES_PREFIX + await textAnywhere.puzzleKey(p))
  const settleAts = (want) => settle(async () => near((await textAts())[0] ?? [], want), true)

  before(async () => {
    ;({ context, p, errors } = await textAnywhere.open(browser()))
    await textAnywhere.forgetNotes(p)
    await reload()
  })
  after(async () => { await context.close() })

  it('a drag move sends one undo mark; Undo and Redo, by button and Ctrl+Z, step it in order with digits, and digits are never touched', async () => {
    await typeText(p, TEXT_AT, '15')
    startAt = (await textAts())[0]
    const before = await markCount()
    await digit(...DIGIT_CELLS[0], '5')
    const withFirstDigit = await grid()
    await dragNote()
    assert.equal(await markCount(), before + 1, 'one mark for the whole drag')
    await digit(...DIGIT_CELLS[1], '6')
    const withBoth = await grid()
    const [end] = await textAts()
    assert.equal(near(end, moved(startAt)), true, 'the note moved')
    await undo()
    assert.notEqual(await grid(), withBoth, 'the first Undo took the digit')
    assert.equal(near((await textAts())[0], end), true, 'the note stayed')
    await undo()
    assert.equal(await settleAts(startAt), true, 'the second Undo took the move back')
    assert.equal(await grid(), withFirstDigit, 'the move\'s Undo changed no digit')
    await redo()
    assert.equal(await settleAts(end), true, 'Redo brought the move back')
    assert.equal(await grid(), withFirstDigit, 'the move\'s Redo changed no digit')
    await selectCell(p, 3, 3)
    await p.keyboard.press('Control+z')
    await p.keyboard.press('Control+z')
    assert.equal(await settleAts(startAt), true, 'Ctrl+Z took the move back')
    await p.keyboard.press('Control+y')
    assert.equal(await settleAts(end), true, 'Ctrl+Y brought it back')
    assert.deepEqual(await textAnywhere.texts(p), ['15'])
  })

  it('a reload shows the same notes, and Undo after it still takes the move back', async () => {
    const [end] = await textAts()
    await flushSave(p)
    await reload()
    assert.equal(near((await textAts())[0], end), true, 'the moved note is where it was')
    assert.deepEqual(await textAnywhere.texts(p), ['15'])
    assert.notEqual(await changesSaved(), null, 'the changes are saved')
    // The selection made by the last press is its own Undo step above the move.
    let steps = 0
    for (; steps < 5 && near((await textAts())[0], end); steps++) await undo()
    assert.equal(near((await textAts())[0], end), false, `Undo took the move back after the reload, in ${steps} steps`)
    assert.equal(near((await textAts())[0], startAt), true, 'and back to where the note started, not just off the end')
  })

  it('the notes key keeps its shape and holds the current notes; the changes key holds the starting set and each mark\'s change', async () => {
    await restart(p)
    await textAnywhere.forgetNotes(p)
    await reload()
    await typeText(p, TEXT_AT, '15')
    const [start] = await textAts()
    await dragNote()
    const [end] = await textAts()
    const record = await changesSaved()
    assert.deepEqual(record.data.start, [], 'the starting set is empty: the typed note is its own mark\'s change')
    assert.equal(record.v, 0, 'the version-0 envelope')
    assert.equal(record.data.changes.length, 2)
    const ats = (change) => change.map(({ removed, added }) => [removed.map((n) => n.at), added.map((n) => n.at)])
    assert.deepEqual(ats(record.data.changes[0]), [[[], [start]]], 'the typing adds the note')
    assert.deepEqual(ats(record.data.changes[1]), [[[start], [end]]], 'the drag moves it')
    const index = await p.evaluate(() => Framework.getData('TextAnywhere_index'))
    assert.equal(JSON.stringify(index).includes(await textAnywhere.puzzleKey(p)), true, 'the puzzle is in the index')
  })

  it('with the pen tool setting off, a mark still stores, undoes, redoes and survives a reload', async () => {
    await p.evaluate(() => Framework.setSetting('toolpen', false))
    await restart(p)
    await textAnywhere.forgetNotes(p)
    await reload()
    await typeText(p, TEXT_AT, '15')
    const [start] = await textAts()
    const marksBefore = await markCount()
    await dragNote()
    const [end] = await textAts()
    assert.equal(await markCount(), marksBefore + 1)
    await undo()
    assert.equal(await settleAts(start), true, 'Undo took the move back')
    await redo()
    assert.equal(await settleAts(end), true, 'Redo brought it back')
    await flushSave(p)
    await reload()
    assert.equal(near((await textAts())[0], end), true, 'the move survived the reload')
    assert.equal(await markCount(), marksBefore + 1)
    await p.evaluate(() => Framework.setSetting('toolpen', true))
  })

  it('a colored pen line, a note move and a reload leave the line its color (#1557)', async () => {
    await restart(p)
    await textAnywhere.forgetNotes(p)
    await reload()
    await openPenTool(p)
    await p.locator('.tool-pen button[data-key="2"]').click()
    const [x, y] = await cellCentre(p, 5, 4)
    await p.mouse.move(x, y)
    await p.mouse.down()
    await p.mouse.move(x + 110, y + 10, { steps: 6 })
    await p.mouse.up()
    const lines = () => p.evaluate(() => [...document.querySelectorAll('.cell-pen.pen-1')].map((e) => e.getAttribute('class')))
    assert.deepEqual(await settle(lines, ['cell-pen pen-1 pencolor-2']), ['cell-pen pen-1 pencolor-2'], 'the line is drawn in color 2')
    await textAnywhere.pickTextAnywhere(p)
    await typeText(p, TEXT_AT, '15')
    await dragNote()
    await flushSave(p)
    await reload()
    assert.deepEqual(await lines(), ['cell-pen pen-1 pencolor-2'], 'the line keeps its color across the reload')
  })

  it('notes saved before the change show as the starting set, with no mark on the stack', async () => {
    await restart(p)
    await textAnywhere.forgetNotes(p)
    await plantNotes(p, [{ kind: 'text', color: 1, size: 20, opacity: 100, text: 'old', at: [100, 100] }])
    await reload()
    assert.deepEqual(await textAnywhere.texts(p), ['old'])
    assert.equal(await markCount(), 0)
  })

  it('an unmarked note, a digit, two Restarts and an Undo bring the note back, and a reload keeps it (#1946)', async () => {
    await restart(p)
    await textAnywhere.forgetNotes(p)
    await plantNotes(p, [{ kind: 'text', color: 1, size: 20, opacity: 100, text: 'old', at: [100, 100] }])
    await reload()
    assert.deepEqual(await textAnywhere.texts(p), ['old'])
    await digit(0, 1, '4')
    await restart(p)
    await restart(p)
    assert.deepEqual(await textAnywhere.texts(p), [])
    await p.click('#control-undo')
    assert.deepEqual(await settle(() => textAnywhere.texts(p), ['old']), ['old'], 'the Undo after the second Restart brings the note back')
    await flushSave(p)
    await reload()
    assert.deepEqual(await textAnywhere.texts(p), ['old'], 'and a reload keeps it')
  })

  it('an Undo, and a Redo, with a reload right behind it keeps the notes it left, and the step can still be redone and undone', async () => {
    await restart(p)
    await textAnywhere.forgetNotes(p)
    await reload()
    await typeText(p, TEXT_AT, 'one')
    await typeText(p, [2.5, 2.5], 'two')
    await flushSave(p)
    await textAnywhere.reloadRightAfter(p, 'undo')
    assert.deepEqual(await textAnywhere.texts(p), ['one'], 'the Undo is kept')
    await redo()
    assert.deepEqual(await settle(() => textAnywhere.texts(p), ['one', 'two']), ['one', 'two'], 'Redo brings the note back')
    await undo()
    assert.deepEqual(await settle(() => textAnywhere.texts(p), ['one']), ['one'])
    await flushSave(p)
    await textAnywhere.reloadRightAfter(p, 'redo')
    assert.deepEqual(await textAnywhere.texts(p), ['one', 'two'], 'the Redo is kept')
    await undo()
    assert.deepEqual(await settle(() => textAnywhere.texts(p), ['one']), ['one'], 'and can be undone')
  })

  it('forgetNotes right after an Undo leaves no notes saved once the Undo\'s frame has run', async () => {
    await restart(p)
    await textAnywhere.forgetNotes(p)
    await reload()
    await typeText(p, TEXT_AT, '15')
    await dragNote()
    // The frames come late, so the Undo's save is still waiting when the notes are forgotten, however fast the box is.
    await p.evaluate(() => {
      const next = window.requestAnimationFrame.bind(window)
      window.requestAnimationFrame = (callback) => next(() => setTimeout(() => callback(window.performance.now()), 300))
    })
    // The reload puts the frames back, whether or not the check passes.
    try {
      await p.evaluate(() => Framework.app.act({ type: 'undo' }))
      await textAnywhere.forgetNotes(p)
      await textAnywhere.frames(p)
      assert.equal(await saved(), null)
    } finally {
      await reload()
    }
  })

  it('leaves no page error', () => assert.deepEqual(errors, []))
})

describe('Text Anywhere\'s undo marks with SudokuPad\'s undo stack missing', { concurrency: false }, () => {
  let context, p, errors
  const warned = []
  const NOTE = { kind: 'text', color: 1, size: 20, opacity: 100, text: '15', at: [160, 160] }

  before(async () => {
    ;({ context, p, errors } = await openWith(browser(), [{ code: `${missingBefore('Framework.app.puzzle', 'undoStack')}${textAnywhere.script}` }], {
      expectedSkips: [/^text-anywhere: /],
      seed: (page) => { collectWarnings(page, warned, /^text-anywhere: /) },
      afterStart: (page) => plantNotes(page, [NOTE])
    }))
  })
  after(async () => { await context.close() })
  closeDialogsAFailedCaseOpens(() => p)

  it('logs a skip line, and the dialog says note undo is off because SudokuPad changed', async () => {
    assert.equal(await settle(async () => warned.some((line) => /^text-anywhere: (?:.*, )?note undo skipped because SudokuPad has no Framework\.app\.puzzle\.undoStack$/.test(line)), true), true, warned.join('\n'))
    await openScriptDialog(p, 'Text Anywhere', textAnywhere.SETTINGS_EDITOR)
    assert.match(await p.locator('[data-role="off-note"]').textContent(), /Off because SudokuPad changed:.*note undo/)
    await closeDialogWith(p, 'Cancel', textAnywhere.SETTINGS_EDITOR)
  })

  it('a move still saves, with no undo mark and no changes saved', async () => {
    assert.deepEqual(await settle(() => textAnywhere.texts(p), ['15']), ['15'])
    const [start] = (await textAnywhere.saved(p)).map((note) => note.at)
    await textAnywhere.pickTextAnywhere(p)
    const [x, y] = await textAnywhere.noteStart(p, '15')
    await p.mouse.move(x + 4, y)
    await p.mouse.down()
    await p.mouse.move(x + 70, y + 130, { steps: 8 })
    await p.mouse.up()
    const [end] = (await textAnywhere.saved(p)).map((note) => note.at)
    assert.notDeepEqual(end, start, 'the note moved and was saved')
    assert.equal(await p.evaluate((key) => Framework.getData(key), CHANGES_PREFIX + await textAnywhere.puzzleKey(p)), null)
  })

  it('raised no page error', () => assert.deepEqual(errors, []))
})
