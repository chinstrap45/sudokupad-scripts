/* global Framework, Checker */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { installAtIdle, openWith, useBrowser } from '../session.mjs'
import { answerTagManager, puzzleData, puzzleIdFor } from '../puzzles.mjs'
import { startPuzzle } from '../page.mjs'
import { settle } from '../settle.mjs'

const SCRIPT_FILE = 'large-puzzle-tools.user.js'
const SPEED_FIXES_KEY = 'svencodes_LargePuzzleTools_speedFixes'
const SIDE = 24
const MOVES = 60
const MARKS_AFTER = 8
const browser = useBrowser()

// A made-up 24x24 puzzle.
const PUZZLE = puzzleData({ id: 'page-load', rows: SIDE, cols: SIDE, boxRows: 4, boxCols: 6, givens: [[0, 0, 1], [20, 20, 2]], metadata: { title: 'page load' } })

// Counts checks from before the script runs: it is planted first, so its listener runs first. `all` counts SudokuPad's own check of the board, which the quick one stands in for.
// `cells` counts its test of one cell, which both make, and `replay` is that count while the saved progress is replayed.
const countChecks = () => {
  const holder = /** @type {any} */ (window)
  holder.__checks = { all: 0, cells: 0, replay: null }
  document.addEventListener('DOMContentLoaded', () => {
    const { check, checkCellConflicts } = Checker
    Checker.check = function (...args) { holder.__checks.all++; return check.apply(this, args) }
    Checker.checkCellConflicts = function (...args) { holder.__checks.cells++; return checkCellConflicts.apply(this, args) }
    Framework.getApp().then(() => {
      const { app } = Framework
      const { loadReplay } = app
      app.loadReplay = async function (...args) {
        const before = holder.__checks.cells
        const result = await loadReplay.apply(this, args)
        holder.__checks.replay = holder.__checks.cells - before
        return result
      }
    })
  })
}

// A solver's reopen: progress made and saved on a page with no script, then the page loaded with the script installed as a userscript manager runs it.
async function reopen (on) {
  const opened = await openWith(browser(), [], { contextOptions: { viewport: { width: 700, height: 500 } }, seed: (p) => p.addInitScript(([key, value]) => { if (window.location.hostname === 'sudokupad.app') window.localStorage.setItem(key, value) }, [SPEED_FIXES_KEY, String(on)]) })
  const { p } = opened
  await answerTagManager(p)
  const url = `https://sudokupad.app/${await puzzleIdFor(p, PUZZLE)}`
  await p.goto(url, { waitUntil: 'load' })
  await startPuzzle(p)
  await p.evaluate((moves) => {
    Framework.setSetting('checkpencilmarks', true)
    Framework.saveSettings()
    const { app } = Framework
    const empty = app.puzzle.cells.filter((c) => !c.given)
    for (let i = 0; i < moves; i++) {
      app.deselect(); app.select(empty[i])
      app.act({ type: i % 3 === 0 ? 'value' : i % 3 === 1 ? 'pencilmarks' : 'candidates', arg: String(1 + (i % 2)) })
      if (i === 5) app.act({ type: 'undo' })
    }
    app.deselect()
    app.puzzle.saveProgress(true)
  }, MOVES)
  await p.addInitScript(countChecks)
  await installAtIdle(p, [SCRIPT_FILE])
  await p.goto(url, { waitUntil: 'load' })
  await startPuzzle(p)
  assert.equal(await settle(() => p.evaluate(() => typeof /** @type {any} */ (window).__checks.replay), 'number'), 'number', 'the saved progress was replayed')
  return opened
}

const reopenedState = (p) => p.evaluate(() => JSON.stringify({
  cells: Framework.app.puzzle.cells.map((c) => [c.propGet('normal'), c.propGet('corner'), c.propGet('centre'), Boolean(c.error())]),
  undo: Framework.app.puzzle.undoStack.length,
  conflicts: document.querySelectorAll('#cell-pencilmarks .conflict, #cell-candidates .conflict').length
}))

describe('a large puzzle with saved progress, opened with the script installed at document-idle', { concurrency: false }, () => {
  it('is replayed without a check for each move, checks quickly after a move, and has its marks in tiles; off, SudokuPad does it all', async () => {
    const seen = {}
    for (const on of [true, false]) {
      const { context, p, errors } = await reopen(on)
      try {
        const state = await reopenedState(p)
        const replay = await p.evaluate(() => /** @type {any} */ (window).__checks.replay / Framework.app.puzzle.cells.length)
        const after = await p.evaluate((marks) => {
          const { app } = Framework
          const before = /** @type {any} */ (window).__checks.all
          for (let i = 0; i < marks; i++) { app.deselect(); app.select(app.puzzle.cells[300 + i]); app.act({ type: 'pencilmarks', arg: '4' }) }
          app.deselect()
          return /** @type {any} */ (window).__checks.all - before
        }, MARKS_AFTER)
        const drawn = () => p.evaluate(() => ({ marks: document.querySelectorAll('#cell-pencilmarks > *, #cell-candidates > *').length, copies: document.querySelectorAll('#large-puzzle-tools-tiles .large-puzzle-tools-mark').length }))
        await settle(async () => { const { marks, copies } = await drawn(); return copies === (on ? marks : 0) }, true)
        seen[on ? 'on' : 'off'] = { state, replay, after, drawn: await drawn() }
        assert.deepEqual(errors, [])
      } finally {
        await context.close()
      }
    }
    const { on, off } = seen
    assert.equal(on.state, off.state, 'the board opens the same')
    assert.ok(JSON.parse(on.state).conflicts > 0, 'the progress makes conflicts to compare')
    assert.ok(off.replay >= MOVES, `SudokuPad checks after each saved move: ${off.replay}`)
    assert.ok(on.replay <= 2, `with Speed fixes the replay is checked at its end only: ${on.replay}`)
    assert.ok(off.after >= MARKS_AFTER, `SudokuPad checks after each new mark: ${off.after}`)
    assert.equal(on.after, 0, 'with Speed fixes the check after a mark is the quick one')
    assert.equal(off.drawn.copies, 0, 'no tiles with Speed fixes off')
    assert.ok(on.drawn.marks > MARKS_AFTER)
    assert.equal(on.drawn.copies, on.drawn.marks, 'every mark has its copy in the tiles')
  })

  it('has the minimap on zooming in, and a right-drag leaves the board in place at zoom 1', async () => {
    const { context, p, errors } = await reopen(true)
    try {
      await p.waitForFunction(() => Framework.features.largepuzzle.featureEnabled)
      const place = () => p.evaluate(() => { const { zoomLevel, panPos } = Framework.features.largepuzzle; return JSON.stringify([zoomLevel, panPos]) })
      const before = await place()
      const box = /** @type {{ x: number, y: number, width: number, height: number }} */ (await p.locator('#board').boundingBox())
      const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]
      await p.mouse.move(x, y)
      await p.mouse.down({ button: 'right' })
      await p.mouse.move(x + 60, y + 30, { steps: 8 })
      await p.mouse.up({ button: 'right' })
      // The feature pans on the next frame.
      await p.waitForTimeout(100)
      assert.equal(await place(), before, 'the board stays')
      for (let i = 0; i < 8; i++) await p.mouse.wheel(0, -100)
      assert.equal(await settle(() => p.locator('#large-puzzle-tools-minimap canvas').isVisible(), true), true, 'the minimap shows')
      assert.deepEqual(errors, [])
    } finally {
      await context.close()
    }
  })
})
