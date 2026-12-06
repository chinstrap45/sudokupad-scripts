// Text Anywhere's undo marks (#1572) next to the other scripts, on a puzzle that hides r1c1, over r1c1's own pen marks, and in replays (#1578).
import { afterEach, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { openPage, startPuzzle } from '../page.mjs'
import { boardState, mouseDrag, placeNote, restart, selectCell, undoAll, undoDepth } from '../board.mjs'
import { openPenTool, penEntries } from '../pen.mjs'
import { CLASSIC_GIVENS, installAll, NOTE_POINT, openPuzzleId, puzzleData, puzzleIdFor, resumeAfterHistory, startWithTools } from '../puzzles.mjs'
import { plantOddEvenCells } from '../color-by-digit/color-by-digit-fixtures.mjs'
import { flushSave } from '../all-scripts.mjs'
import { settle } from '../settle.mjs'
import { useBrowser } from '../session.mjs'
import { texts } from './text-anywhere-fixtures.mjs'

const browser = useBrowser()

// What the pen layer draws: the elements with a path that has a shape. The mark is an element with a path that has no `d`.
const shown = (page) => page.evaluate(() => [...document.querySelectorAll('#cell-pen .cell-pen')].filter((e) => [...e.querySelectorAll('path, line, circle, rect, text')].some((x) => x.tagName !== 'path' || (x.getAttribute('d') !== '' && x.getAttribute('d') !== null))).length)
const penLayer = (page) => page.evaluate(() => document.querySelector('#cell-pen')?.innerHTML ?? null)

// The mark's pen value and cell (`UNDO_MARK` in the script): r1c1.
const MARK = 'ß1'
const FOG_LIT = [[4, 4], [4, 5], [5, 4], [5, 5]]

describe('Text Anywhere\'s undo marks beside the other scripts', { concurrency: false }, () => {
  let context, p, errors

  beforeEach(async () => {
    ;({ context, p, errors } = await openPage(browser(), { seed: async (page) => { await installAll(page); await plantOddEvenCells(page) } }))
    await startWithTools(p)
  })
  afterEach(async () => {
    try {
      assert.deepEqual(errors, [], 'no page error or skip line')
    } finally {
      await context?.close()
    }
  })

  const markCount = () => p.evaluate(() => Framework.app.puzzle.undoStack.filter((e) => String(e).startsWith('pe:ß')).length)
  const undoStack = () => p.evaluate(() => JSON.stringify(Framework.app.puzzle.undoStack))
  const mark = (...cell) => p.evaluate(([r, c]) => Framework.app.puzzle.cells.find((x) => x.row === r && x.col === c).pen.filter((v) => v[0] === 'ß'), cell)
  const corner = async () => (await penEntries(p)).filter((entry) => entry.startsWith('0,0:') && !entry.endsWith(`:${MARK}`))
  // Presses Undo (or Redo) until the notes read `want`, at most a few times: a selection is a step of its own.
  const step = async (button, want) => {
    for (let i = 0; i < 6 && JSON.stringify(await texts(p)) !== JSON.stringify(want); i++) {
      const depth = await undoDepth(p)
      const stack = await p.evaluate(() => JSON.stringify(Framework.app.puzzle.undoStack))
      await p.click(button)
      await settle(async () => (await undoDepth(p)) !== depth || (await p.evaluate(() => JSON.stringify(Framework.app.puzzle.undoStack))) !== stack, true)
    }
    assert.deepEqual(await texts(p), want, `${button} left the notes as wanted`)
  }
  const undoTo = (want) => step('#control-undo', want)
  const redoTo = (want) => step('#control-redo', want)

  describe('a puzzle that fogs r1c1', () => {
    it('the mark stores, undoes and redoes with nothing shown', async () => {
      await openPuzzleId(p, await puzzleIdFor(p, puzzleData({ id: 'undo-marks-fog', givens: CLASSIC_GIVENS, foglight: FOG_LIT })))
      assert.equal(await p.evaluate(() => Framework.app.puzzle.cells[0].hideclue === true), true, 'r1c1 is fogged')
      await placeNote(p, NOTE_POINT, '15')
      assert.equal(await markCount(), 1, 'one mark')
      assert.deepEqual(await mark(0, 0), [MARK], 'the mark is on r1c1')
      assert.equal(await shown(p), 0, `the mark draws nothing: ${await penLayer(p)}`)
      await undoTo([])
      assert.equal(await shown(p), 0)
      await redoTo(['15'])
      assert.equal(await shown(p), 0)
      assert.equal(await p.evaluate(() => Framework.app.puzzle.cells[0].hideclue === true), true, 'r1c1 is still fogged')
    })
  })

  describe('with Pen Tool Extras and Color by Digit', () => {
    it('the mark draws nothing and changes no colors', async () => {
      const before = await boardState(p)
      await placeNote(p, NOTE_POINT, '15')
      assert.equal(await markCount(), 1)
      assert.equal(await shown(p), 0, 'nothing drawn')
      assert.equal(await boardState(p), before, 'no color or digit changed')
    })

    it('Pen Tool Extras\' erase drag over an otherwise empty r1c1 finds nothing to erase: the mark stays, nothing shows, no Undo step is added and the notes stay', async () => {
      await placeNote(p, NOTE_POINT, '15')
      await openPenTool(p)
      const stack = await undoStack()
      await mouseDrag(p, [[0.5, 0.2], [0.5, 0.8]], { button: 'right' })
      await mouseDrag(p, [[0.1, 0.5], [0.9, 0.5]], { button: 'right' })
      // A "nothing happened" check: the erase gets a moment to act.
      await p.waitForTimeout(500)
      assert.deepEqual(await mark(0, 0), [MARK], 'the mark is still there')
      assert.equal(await undoStack(), stack, 'the stack is as it was')
      assert.equal(await shown(p), 0)
      assert.deepEqual(await texts(p), ['15'], 'the notes stay')
    })

    it('Delete over an otherwise empty r1c1 in the pen tool removes the mark, shows nothing, costs one Undo step and leaves the notes', async () => {
      await placeNote(p, NOTE_POINT, '15')
      await openPenTool(p)
      await selectCell(p, 0, 0)
      const depth = await undoDepth(p)
      await p.keyboard.press('Delete')
      assert.deepEqual(await settle(() => mark(0, 0), []), [], 'Delete took the mark off r1c1')
      assert.equal(await shown(p), 0)
      assert.deepEqual(await texts(p), ['15'], 'the notes stay')
      assert.equal(await undoDepth(p) > depth, true, 'Delete is on the stack')
      await p.click('#control-undo')
      assert.deepEqual(await settle(() => mark(0, 0), [MARK]), [MARK], 'one Undo brings the mark back')
      assert.deepEqual(await texts(p), ['15'], 'the notes stay')
      await p.click('#control-redo')
      assert.deepEqual(await settle(() => mark(0, 0), []), [], 'one Redo takes it off again')
      assert.deepEqual(await texts(p), ['15'])
    })

    it('Delete over an otherwise empty r1c1 in the normal tool clears no pen value: the mark stays, nothing shows and the notes stay', async () => {
      await placeNote(p, NOTE_POINT, '15')
      await p.click('#control-normal')
      await selectCell(p, 0, 0)
      await p.keyboard.press('Delete')
      await p.waitForTimeout(500)
      assert.deepEqual(await mark(0, 0), [MARK], 'the mark is still there')
      assert.equal(await shown(p), 0)
      assert.deepEqual(await texts(p), ['15'], 'the notes stay')
      await undoTo([])
      await redoTo(['15'])
    })
  })

  describe('r1c1 holding pen marks of its own', () => {
    it('they keep their values and colors through marks, Undo, Redo and a reload', async () => {
      await openPenTool(p)
      await p.locator('.tool-pen button[data-key="2"]').click()
      await mouseDrag(p, [[0.5, 0.5], [0.5, 1.5]])
      const own = await corner()
      assert.equal(own.length > 0, true, 'r1c1 holds a line of its own')
      const drawn = () => p.evaluate(() => [...document.querySelectorAll('.cell-pen')].map((e) => e.getAttribute('class')).filter((c) => !c.includes('pen-ß')).sort())
      const lines = await drawn()
      assert.equal(lines.some((c) => c.includes('pencolor-2')), true, 'it is drawn in color 2')
      await placeNote(p, NOTE_POINT, '15')
      assert.deepEqual(await corner(), own, 'a mark kept them')
      assert.deepEqual(await drawn(), lines, 'and what is drawn')
      await undoTo([])
      assert.deepEqual(await corner(), own, 'Undo kept them')
      assert.deepEqual(await drawn(), lines)
      await redoTo(['15'])
      assert.deepEqual(await corner(), own, 'Redo kept them')
      await flushSave(p)
      await p.waitForTimeout(1200)
      await p.evaluate(() => Framework.saveSettings())
      await p.reload({ waitUntil: 'load' })
      await resumeAfterHistory(p)
      assert.deepEqual(await corner(), own, 'a reload kept them')
      assert.deepEqual(await drawn(), lines, 'and what is drawn')
      assert.deepEqual(await texts(p), ['15'])
    })

    it('an erase drag over it takes the line and leaves the mark; one Undo brings the line back with its color and the notes stay', async () => {
      await openPenTool(p)
      await p.locator('.tool-pen button[data-key="2"]').click()
      await mouseDrag(p, [[0.5, 0.5], [0.5, 1.5]])
      const own = await corner()
      await placeNote(p, NOTE_POINT, '15')
      await openPenTool(p)
      await mouseDrag(p, [[0.5, 0.2], [0.5, 0.8]], { button: 'right' })
      assert.deepEqual(await settle(corner, []), [], 'the erase took the line')
      assert.deepEqual(await mark(0, 0), [MARK], 'the mark stays')
      assert.deepEqual(await texts(p), ['15'])
      await p.click('#control-undo')
      assert.deepEqual(await settle(corner, own), own, 'Undo brought the line back with its color')
      assert.deepEqual(await texts(p), ['15'])
    })
  })

  describe('replays', () => {
    const board = () => p.evaluate(() => Framework.app.puzzle.cells.map((c) => [c.value ?? null, c.pencilmarks, c.colours, c.pen.filter((v) => v[0] !== 'ß')]))

    it('a replay with marks, played with the script, makes the notes follow', async () => {
      await placeNote(p, NOTE_POINT, '15')
      const replay = await p.evaluate(() => Framework.app.getReplay())
      const was = JSON.stringify(await board())
      await undoAll(p)
      assert.deepEqual(await texts(p), [])
      await restart(p)
      await p.evaluate((r) => Framework.app.loadReplay(r), replay)
      assert.deepEqual(await settle(() => texts(p), ['15']), ['15'], 'the note is back')
      assert.equal(JSON.stringify(await board()), was)
      assert.equal(await shown(p), 0)
    })

    it('the same replay played in a page without the script draws nothing and raises no page error', async () => {
      await placeNote(p, NOTE_POINT, '15')
      const replay = await p.evaluate(() => Framework.app.getReplay())
      const other = await openPage(browser(), { seed: async (page) => { await plantOddEvenCells(page) } })
      await startPuzzle(other.p)
      try {
        await other.p.evaluate((r) => Framework.app.loadReplay(r), replay)
        assert.equal(await settle(() => other.p.evaluate(() => Framework.app.puzzle.undoStack.some((e) => String(e).startsWith('pe:ß'))), true), true, 'the replay played')
        assert.equal(await shown(other.p), 0, 'nothing drawn')
        assert.deepEqual(await other.p.evaluate(() => document.querySelectorAll('#text-anywhere-layer').length), 0)
        assert.deepEqual(other.errors, [], 'no page error')
      } finally {
        await other.context.close()
      }
    })
  })
})
