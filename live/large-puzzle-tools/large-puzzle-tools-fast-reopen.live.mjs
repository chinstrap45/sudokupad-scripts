/* global Framework, Checker, Replay */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { addScripts, openWith, useBrowser } from '../session.mjs'
import { puzzleData, CLASSIC_GIVENS } from '../puzzles.mjs'
import { plant, openPuzzleStarted } from './large-puzzle-tools-fixtures.mjs'
import { settle } from '../settle.mjs'

const SCRIPT_FILE = 'large-puzzle-tools.user.js'
const SPEED_FIXES_KEY = 'LargePuzzleTools_speedFixes'
const browser = useBrowser()

// Made-up puzzles only: a classic 9x9 with fog, and a 16x16 grid in 4x4 boxes.
const PUZZLES = {
  plain: () => puzzleData({ id: 'fast-reopen-plain', rows: 16, cols: 16, boxRows: 4, boxCols: 4, givens: [[0, 0, 1], [5, 5, 2]], metadata: { title: 'fast reopen plain' } }),
  fog: () => puzzleData({ id: 'fast-reopen-fog', givens: CLASSIC_GIVENS, foglight: [[4, 4], [4, 5]], metadata: { title: 'fast reopen fog' } })
}
const MOVES = 45

// The script is added after the puzzle starts, so its wrapper is waited for before any progress is loaded.
async function open (data, saved) {
  const opened = await openWith(browser(), [], { seed: plant(saved) })
  const { p } = opened
  await openPuzzleStarted(p, data)
  await addScripts(p, [SCRIPT_FILE])
  assert.equal(await settle(() => p.evaluate(() => Object.hasOwn(Framework.features.conflictchecker, 'checkConflicts')), true), true, 'the script wrapped the check')
  await p.evaluate(() => Framework.setSetting('checkpencilmarks', true))
  return opened
}

// Digits that repeat along a row, corner and centre marks that repeat, then two undos and a redo: errors, conflict marks and both stacks to compare.
// `undoFirst` starts with a digit undone: SudokuPad's undo turns its rendering back on.
const play = (p, { undoFirst = false } = {}) => p.evaluate(({ moves, undoFirst }) => {
  const { app } = Framework
  const { cells } = app.puzzle
  const empty = cells.filter((c) => !c.given)
  if (undoFirst) {
    app.select(empty[0])
    app.act({ type: 'value', arg: '9' })
    app.act({ type: 'undo' })
  }
  for (let i = 0; i < moves; i++) {
    app.select(empty[i])
    app.act({ type: i % 3 === 0 ? 'value' : i % 3 === 1 ? 'pencilmarks' : 'candidates', arg: String(1 + (i % 2)) })
  }
  app.act({ type: 'undo' })
  app.act({ type: 'undo' })
  app.act({ type: 'redo' })
}, { moves: MOVES, undoFirst })

const stateOf = (p) => p.evaluate(() => {
  const { puzzle } = Framework.app
  return JSON.stringify({
    cells: puzzle.cells.map((c) => [c.propGet('normal'), c.propGet('corner'), c.propGet('centre')]),
    undo: puzzle.undoStack.length,
    redo: puzzle.redoStack.length,
    replay: puzzle.replayStack.length,
    errors: puzzle.cells.filter((c) => c.error()).map((c) => `${c.row},${c.col}`),
    conflicts: [...document.querySelectorAll('#cell-pencilmarks .conflict, #cell-candidates .conflict')].length,
    errorsVisible: puzzle.errorsVisible
  })
})

// Reopens the page's saved progress as SudokuPad does (`loadProgress` after a restart), counting every full check.
const reopen = (p) => p.evaluate(async () => {
  const { puzzle } = Framework.app
  const progress = puzzle.getProgress()
  const stock = Checker.check
  let checks = 0
  Checker.check = function (...args) { checks++; return stock.apply(this, args) }
  try {
    puzzle.resetPuzzle()
    checks = 0
    await puzzle.loadProgress(progress)
  } finally {
    Checker.check = stock
  }
  return checks
})

async function reopened (name, saved, played) {
  const { context, p, errors } = await open(PUZZLES[name](), saved)
  try {
    await play(p, played)
    const checks = await reopen(p)
    const state = await stateOf(p)
    assert.deepEqual(errors, [])
    return { checks, state }
  } finally {
    await context.close()
  }
}

describe('saved progress on a fog puzzle', { concurrency: false }, () => {
  it('opens to the same cells, steps, errors and conflict marks with Speed fixes on and off, and checks far less with it on', async () => {
    const on = await reopened('fog', {})
    const off = await reopened('fog', { [SPEED_FIXES_KEY]: 'false' })
    assert.equal(on.state, off.state)
    assert.ok(JSON.parse(on.state).errors.length > 0 || JSON.parse(on.state).conflicts > 0, 'the progress makes errors to compare')
    assert.ok(off.checks >= MOVES, `SudokuPad checks after each move: ${off.checks}`)
    // What is left is the script's own check when the replay is done (`replaydone`) and SudokuPad's own once the progress has loaded, never one per move.
    assert.ok(off.checks - on.checks >= MOVES, `the replay is not checked move by move: ${on.checks} against ${off.checks}`)
    assert.ok(on.checks <= 6, `a few checks once the progress has loaded: ${on.checks}`)
  })
})

describe('saved progress with an undo before most of its moves', { concurrency: false }, () => {
  it('opens to the same board with Speed fixes on and off, and is still not checked move by move after the undo', async () => {
    const on = await reopened('plain', {}, { undoFirst: true })
    const off = await reopened('plain', { [SPEED_FIXES_KEY]: 'false' }, { undoFirst: true })
    assert.equal(on.state, off.state)
    assert.ok(off.checks >= MOVES, `SudokuPad checks after each move: ${off.checks}`)
    assert.ok(on.checks <= 6, `a few checks once the progress has loaded: ${on.checks}`)
  })
})

// Stream Tool's clone view, the Replay tool's jumps and a blank Screenshot play a replay at once with no `progressloaded` after it.
describe('a replay played at once that is no saved progress', { concurrency: false }, () => {
  it('leaves the errors of its last board drawn, with Speed fixes on as off', async () => {
    const drawn = {}
    for (const [name, saved] of /** @type {[string, Record<string, string>][]} */ ([['on', {}], ['off', { [SPEED_FIXES_KEY]: 'false' }]])) {
      const { context, p, errors } = await open(PUZZLES.plain(), saved)
      try {
        // No undo in it: an undo turns the rendering, and with it SudokuPad's checks, back on.
        drawn[name] = await p.evaluate(async () => {
          const { app } = Framework
          const row = app.puzzle.cells.filter((c) => c.row === 1)
          for (const cell of [row[0], row[3]]) { app.deselect(); app.select(cell); app.act({ type: 'value', arg: '7' }) }
          const replay = app.getReplay()
          app.puzzle.resetPuzzle()
          const left = document.querySelectorAll('.cell-error').length
          await app.loadReplay(replay, { speed: -1 })
          return { left, after: document.querySelectorAll('.cell-error').length }
        })
        assert.deepEqual(errors, [])
      } finally {
        await context.close()
      }
    }
    assert.deepEqual(drawn, { on: { left: 0, after: 2 }, off: { left: 0, after: 2 } })
  })
})

describe('a replay at a visible speed', { concurrency: false }, () => {
  it('checks as SudokuPad does, with Speed fixes on', async () => {
    const { context, p } = await open(PUZZLES.plain(), {})
    try {
      await play(p)
      const checks = await p.evaluate(async () => {
        const { app } = Framework
        const replay = JSON.parse(app.puzzle.getProgress()).replay
        const stock = Checker.check
        let count = 0
        Checker.check = function (...args) { count++; return stock.apply(this, args) }
        try {
          // A speed of 1000 plays each step on a timer with the rendering on.
          await app.puzzle.replayPlay(Replay.decode(replay), { speed: 1000 })
        } finally {
          Checker.check = stock
        }
        return count
      })
      assert.ok(checks >= MOVES, `each step is checked: ${checks}`)
    } finally {
      await context.close()
    }
  })
})

describe('an undo in normal play', { concurrency: false }, () => {
  it('leaves the board drawing what comes after it, with Speed fixes on', async () => {
    const { context, p, errors } = await open(PUZZLES.plain(), {})
    try {
      const seen = await p.evaluate(() => {
        const { app } = Framework
        const [first, second] = app.puzzle.cells.filter((c) => c.row === 1)
        const digits = () => [...document.querySelectorAll('#cell-values text')].map((text) => text.textContent).join('')
        const place = (cell, digit) => { app.deselect(); app.select(cell); app.act({ type: 'value', arg: digit }) }
        const before = digits()
        place(first, '7')
        const entered = digits()
        app.act({ type: 'undo' })
        const undone = digits()
        place(second, '8')
        return { before, entered, undone, after: digits() }
      })
      assert.equal(seen.undone, seen.before)
      assert.notEqual(seen.entered, seen.before)
      assert.equal(seen.after, seen.before + '8', 'the digit entered after the undo is on the board')
      assert.deepEqual(errors, [])
    } finally {
      await context.close()
    }
  })
})
