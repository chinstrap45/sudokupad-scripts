// Text Anywhere's undo marks (#1572) next to the other scripts, on a puzzle that hides r1c1, over r1c1's own pen marks, and in replays (#1578).
import { afterEach, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { openPage } from '../page.mjs'
import { boardState, mouseDrag, placeNote, restart, selectCell, undoAll, undoDepth } from '../board.mjs'
import { openPenTool, penDrawnCount, penEntries } from '../pen.mjs'
import { CLASSIC_GIVENS, installAll, NOTE_POINT, openPuzzleId, puzzleData, puzzleIdFor } from '../puzzles.mjs'
import { plantOddEvenCells } from '../color-by-digit/color-by-digit-fixtures.mjs'
import { reloadWithScripts, flushSave, noteCount } from '../all-scripts.mjs'
import { settle } from '../settle.mjs'
import { useBrowser } from '../session.mjs'
import { texts } from './text-anywhere-fixtures.mjs'

const browser = useBrowser()

// The mark's pen value and cell (`UNDO_MARK` in the script): r1c1.
const MARK = 'ß1'
const FOG_LIT = [[4, 4], [4, 5], [5, 4], [5, 5]]

describe('Text Anywhere\'s undo marks beside the other scripts', { concurrency: false }, () => {
  let context, p, errors

  beforeEach(async () => {
    ;({ context, p, errors } = await openPage(browser(), { seed: async (page) => { await installAll(page); await plantOddEvenCells(page) } }))
  })
  afterEach(async () => {
    try {
      assert.deepEqual(errors, [], 'no page error or skip line')
    } finally {
      await context?.close()
    }
  })

  const markCount = () => p.evaluate(() => Framework.app.puzzle.undoStack.filter((e) => String(e).startsWith('pe:ß')).length)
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
      assert.equal(await penDrawnCount(p), 0, 'the mark draws nothing')
      await undoTo([])
      assert.equal(await penDrawnCount(p), 0)
      await redoTo(['15'])
      assert.equal(await penDrawnCount(p), 0)
      assert.equal(await p.evaluate(() => Framework.app.puzzle.cells[0].hideclue === true), true, 'r1c1 is still fogged')
    })
  })

  describe('with Pen Tool Extras and Color by Digit', () => {
    it('the mark draws nothing and changes no colors', async () => {
      const before = await boardState(p)
      await placeNote(p, NOTE_POINT, '15')
      assert.equal(await markCount(), 1)
      assert.equal(await penDrawnCount(p), 0, 'nothing drawn')
      assert.equal(await boardState(p), before, 'no color or digit changed')
    })

    it('Pen Tool Extras\' erase drag over an otherwise empty r1c1 removes the mark, shows nothing, costs one Undo step and leaves the notes', async () => {
      await placeNote(p, NOTE_POINT, '15')
      await openPenTool(p)
      const depth = await undoDepth(p)
      await mouseDrag(p, [[0.5, 0.2], [0.5, 0.8]], { button: 'right' })
      assert.deepEqual(await settle(() => mark(0, 0), []), [], 'the erase took the mark off r1c1')
      assert.equal(await penDrawnCount(p), 0)
      assert.deepEqual(await texts(p), ['15'], 'the notes stay')
      const erased = await undoDepth(p)
      assert.equal(erased > depth, true, 'the erase is on the stack')
      await p.click('#control-undo')
      assert.deepEqual(await settle(() => mark(0, 0), [MARK]), [MARK], 'one Undo brings the mark back')
      assert.equal(await undoDepth(p) < erased, true)
      assert.deepEqual(await texts(p), ['15'], 'the notes stay')
      await p.click('#control-redo')
      assert.deepEqual(await settle(() => mark(0, 0), []), [], 'one Redo erases it again')
      assert.deepEqual(await texts(p), ['15'])
      await undoTo([])
    })

    for (const tool of ['pen', 'normal']) {
      it(`Delete over an otherwise empty r1c1 in the ${tool} tool removes the mark, shows nothing, costs one Undo step and leaves the notes`, async () => {
        await placeNote(p, NOTE_POINT, '15')
        if (tool === 'pen') await openPenTool(p)
        else await p.click('#control-normal')
        await selectCell(p, 0, 0)
        const depth = await undoDepth(p)
        await p.keyboard.press('Delete')
        assert.deepEqual(await settle(() => mark(0, 0), []), [], 'Delete took the mark off r1c1')
        assert.equal(await penDrawnCount(p), 0)
        assert.deepEqual(await texts(p), ['15'], 'the notes stay')
        assert.equal(await undoDepth(p) > depth, true, 'Delete is on the stack')
        await p.click('#control-undo')
        assert.deepEqual(await settle(() => mark(0, 0), [MARK]), [MARK], 'one Undo brings the mark back')
        assert.deepEqual(await texts(p), ['15'], 'the notes stay')
      })
    }

    it('Color by Digit\'s Restart then Undo brings the note back with colors as before', async () => {
      await selectCell(p, 0, 2)
      await p.keyboard.type('5')
      await placeNote(p, NOTE_POINT, '15')
      const before = await boardState(p)
      await flushSave(p)
      await restart(p)
      assert.equal(await settle(() => noteCount(p), 0), 0, 'Restart cleared the note')
      await p.click('#control-undo')
      assert.equal(await settle(() => noteCount(p), 1), 1, 'Undo brought the note back')
      assert.equal(await settle(() => boardState(p), before), before, 'the board is as before')
    })
  })

  describe('r1c1 holding pen marks of its own', () => {
    it('they keep their values and colors through marks, Undo, Redo and a reload', async () => {
      await openPenTool(p)
      await p.locator('.tool-pen button[data-key="2"]').click()
      await mouseDrag(p, [[0.5, 0.5], [0.5, 1.5]])
      const own = await corner()
      assert.equal(own.length > 0, true, 'r1c1 holds a line of its own')
      const drawn = () => p.evaluate(() => [...document.querySelectorAll('.cell-pen')].map((e) => e.getAttribute('class')).sort())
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
      await reloadWithScripts(p)
      assert.deepEqual(await corner(), own, 'a reload kept them')
      assert.deepEqual(await drawn(), lines, 'and what is drawn')
      assert.deepEqual(await texts(p), ['15'])
    })
  })

  describe('replays', () => {
    const board = () => p.evaluate(() => Framework.app.puzzle.cells.map((c) => [c.value ?? null, c.pencilmarks, c.colours, c.pen.filter((v) => v[0] !== 'ß')]))

    it('a replay with marks, played with the script, makes the notes follow', async () => {
      await placeNote(p, NOTE_POINT, '15')
      const replay = await p.evaluate(() => Framework.app.getReplay())
      const shown = JSON.stringify(await board())
      await undoAll(p)
      assert.deepEqual(await texts(p), [])
      await restart(p)
      await p.evaluate((r) => Framework.app.loadReplay(r), replay)
      assert.deepEqual(await settle(() => texts(p), ['15']), ['15'], 'the note is back')
      assert.equal(JSON.stringify(await board()), shown)
      assert.equal(await penDrawnCount(p), 0)
    })

    it('the same replay played in a page without the script draws nothing and raises no page error', async () => {
      await placeNote(p, NOTE_POINT, '15')
      const replay = await p.evaluate(() => Framework.app.getReplay())
      const other = await openPage(browser(), { seed: async (page) => { await plantOddEvenCells(page) } })
      try {
        await other.p.evaluate((r) => Framework.app.loadReplay(r), replay)
        assert.equal(await settle(() => other.p.evaluate(() => Framework.app.puzzle.undoStack.some((e) => String(e).startsWith('pe:ß'))), true), true, 'the replay played')
        assert.equal(await penDrawnCount(other.p), 0, 'nothing drawn')
        assert.deepEqual(await other.p.evaluate(() => document.querySelectorAll('#text-anywhere-layer').length), 0)
        assert.deepEqual(other.errors, [], 'no page error')
      } finally {
        await other.context.close()
      }
    })
  })
})
