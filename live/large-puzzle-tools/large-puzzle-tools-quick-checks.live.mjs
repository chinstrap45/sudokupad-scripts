/* global Framework, Checker, PuzzleTools */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { addScripts, openWith, useBrowser } from '../session.mjs'
import { answerTagManager, puzzleData, puzzleIdFor, loadInPlace, dialogWith, CLASSIC_GIVENS, CLASSIC_SOLUTION } from '../puzzles.mjs'
import { startPuzzle } from '../page.mjs'
import { clickCell } from '../board.mjs'
import { settle } from '../settle.mjs'

const SCRIPT_FILE = 'large-puzzle-tools.user.js'
const SPEED_FIXES_KEY = 'LargePuzzleTools_speedFixes'
const browser = useBrowser()

// Made-up puzzles only. Rules: a 9x9 with knight and king rules, cages and fog. Plain: a 6x6 in 2x3 boxes with a solution. Both have givens, so the digits entered meet them.
const HIDDEN = [[1, 1], [1, 2], [4, 4], [4, 5], [7, 7]]
const PUZZLES = {
  rules: () => puzzleData({
    id: 'quick-checks-rules',
    givens: CLASSIC_GIVENS,
    metadata: { title: 'quick checks rules', antiknight: true, antiking: true },
    foglight: HIDDEN,
    cages: [{ cells: [[0, 0], [0, 1], [1, 1]], value: '12' }, { cells: [[3, 3], [3, 4], [4, 4]], value: '15' }]
  }),
  plain: () => puzzleData({ id: 'quick-checks-plain', rows: 6, cols: 6, boxRows: 2, boxCols: 3, givens: [[0, 0, 1], [3, 3, 2]], metadata: { title: 'quick checks plain' } }),
  other: () => puzzleData({ id: 'quick-checks-other', rows: 8, cols: 8, boxRows: 2, boxCols: 4, givens: [[0, 0, 1]], metadata: { title: 'quick checks other' } }),
  solved: () => puzzleData({ id: 'quick-checks-solved', givens: CLASSIC_GIVENS, metadata: { title: 'quick checks solved' } })
}

const plant = (saved) => (p) => p.addInitScript((entries) => {
  if (window.location.hostname !== 'sudokupad.app') return
  for (const [key, value] of Object.entries(entries)) window.localStorage.setItem('svencodes_' + key, value)
}, saved)

// The script is added after the puzzle starts, so its wrappers are waited for before any move.
/** @param {any} data @param {{ on?: boolean, expectedSkips?: RegExp[], solution?: string }} [options] */
async function open (data, { on = true, expectedSkips, solution } = {}) {
  const opened = await openWith(browser(), [], { seed: plant(on ? {} : { [SPEED_FIXES_KEY]: 'false' }), expectedSkips })
  const { p } = opened
  await answerTagManager(p)
  await p.goto(`https://sudokupad.app/${await puzzleIdFor(p, data)}`, { waitUntil: 'load' })
  await startPuzzle(p)
  await p.evaluate(() => { const w = /** @type {any} */ (window); w.stockCheck = Checker.check })
  await addScripts(p, [SCRIPT_FILE])
  assert.equal(await settle(() => p.evaluate(() => Checker.check !== /** @type {any} */ (window).stockCheck), true), true, 'the script wrapped the check')
  await p.evaluate(() => Framework.setSetting('checkpencilmarks', true))
  // SudokuPad's loader drops a solution given in the data, so the puzzle is given it as a puzzle that has one is.
  if (solution) await p.evaluate((answer) => { Framework.app.currentPuzzle.solution = answer }, solution)
  return opened
}

// Seeded random play, as one page script: each step is an action (a digit, a corner or centre mark, a clear, an undo or redo), now and then a fog change, and
// after each the errors the per-action check gives, the finished test, and what the board shows. Same seed, same steps; the traces of two pages are compared.
const play = (p, { seed, steps, setting }) => p.evaluate(({ seed, steps, setting }) => {
  let state = seed
  const random = (n) => { state = (state * 1103515245 + 12345) % 2147483648; return Math.floor(state / 65536) % n }
  const { app } = Framework
  const { puzzle } = app
  Framework.setSetting('conflictchecker', setting)
  Checker.clearPuzzleInfo()
  const empty = puzzle.cells.filter((c) => !c.given)
  const digits = Math.min(puzzle.rows, 9)
  const trace = []
  const errorsOf = (features) => Checker.check(puzzle, features).map((e) => `${e.type}|${e.message}`)
  for (let i = 0; i < steps; i++) {
    const roll = random(20)
    if (roll === 0) {
      const cell = puzzle.cells[random(puzzle.cells.length)]
      cell.hideclue = !cell.hideclue
    } else if (roll === 1) {
      app.act({ type: 'undo' })
    } else if (roll === 2) {
      app.act({ type: 'redo' })
    } else {
      app.deselect(); app.select(empty[random(empty.length)])
      if (roll === 3) app.act({ type: 'clear', arg: 'normal' })
      else app.act({ type: ['value', 'pencilmarks', 'candidates'][random(3)], arg: String(1 + random(digits)) })
    }
    trace.push({
      action: errorsOf(['pencilmarks', 'cellconflicts']),
      conflicts: errorsOf(['cellconflicts']),
      marks: errorsOf(['pencilmarks']),
      completed: puzzle.isCompleted(),
      shown: puzzle.cells.filter((c) => c.error()).map((c) => `${c.row},${c.col}`),
      marked: document.querySelectorAll('#cell-pencilmarks .conflict, #cell-candidates .conflict').length
    })
  }
  return { trace, rules: JSON.stringify(Checker.getPuzzleInfo().antiknight) + JSON.stringify(Checker.getPuzzleInfo().antiking) }
}, { seed, steps, setting })

async function played (name, { on, seeds, steps = 60, setting = 'on', second }) {
  const { context, p, errors } = await open(PUZZLES[name](), { on })
  try {
    const out = []
    for (const seed of seeds) out.push(await play(p, { seed, steps, setting }))
    if (second) {
      await loadInPlace(p, await puzzleIdFor(p, PUZZLES[second]()))
      for (const seed of seeds) out.push(await play(p, { seed, steps, setting }))
    }
    assert.deepEqual(errors, [])
    return out
  } finally {
    await context.close()
  }
}

describe('the check after each action', { concurrency: false }, () => {
  for (const [name, second] of [['rules', 'other'], ['plain', undefined]]) {
    for (const setting of ['on', 'simple']) {
      it(`gives SudokuPad's errors in its order on a ${name} puzzle with Conflict Checker ${setting}: marks, digits, fog, undo and redo${second ? ', then on a second puzzle loaded in the page' : ''}`, async () => {
        const seeds = [3, 17, 91, 1234]
        const on = await played(name, { on: true, seeds, setting, second })
        const off = await played(name, { on: false, seeds, setting, second })
        assert.deepEqual(on, off)
        const errored = on.flatMap((run) => run.trace).filter((step) => step.action.length > 0).length
        assert.ok(errored > 40, `the boards make errors to compare: ${errored}`)
        if (name === 'rules' && setting === 'on') assert.equal(on[0].rules, 'truetrue', 'the knight and king rules are in force')
      })
    }
  }
})

describe('the finished test', { concurrency: false }, () => {
  // Fills the board to one of the states, then asks as SudokuPad does.
  const answers = (p, state) => p.evaluate(({ solution, state }) => {
    const { app } = Framework
    const { puzzle } = app
    const empty = puzzle.cells.filter((c) => !c.given)
    const fill = (cells, wrong, skip) => cells.forEach((cell, i) => {
      if (i === skip) return
      app.deselect(); app.select(cell)
      const digit = solution[cell.row * 9 + cell.col]
      app.act({ type: 'value', arg: i === wrong ? String(digit === '9' ? 1 : Number(digit) + 1) : digit })
    })
    const results = []
    const ask = () => results.push(puzzle.isCompleted())
    ask()
    if (state === 'empty') return results
    if (state === 'part') fill(empty.slice(0, empty.length / 2))
    if (state === 'finished') fill(empty)
    if (state === 'one wrong') fill(empty, 20)
    if (state === 'one missing') fill(empty, -1, 20)
    ask()
    app.deselect(); app.select(empty[0])
    app.act({ type: 'clear', arg: 'normal' })
    ask()
    app.act({ type: 'undo' })
    ask()
    return results
  }, { solution: CLASSIC_SOLUTION, state })

  for (const state of ['empty', 'part', 'finished', 'one wrong', 'one missing']) {
    it(`answers as SudokuPad's does on a ${state} board`, async () => {
      const results = {}
      for (const on of [true, false]) {
        const { context, p, errors } = await open(PUZZLES.solved(), { on, solution: CLASSIC_SOLUTION })
        try {
          results[on] = await answers(p, state)
          assert.deepEqual(errors, [])
        } finally {
          await context.close()
        }
      }
      assert.deepEqual(results.true, results.false)
      if (state === 'finished') assert.deepEqual(results.true, [false, true, false, true])
      if (state === 'empty') assert.deepEqual(results.true, [false])
    })
  }

  it('answers as SudokuPad\'s does on a puzzle with no solution', async () => {
    const results = {}
    for (const on of [true, false]) {
      const { context, p, errors } = await open(PUZZLES.plain(), { on })
      try {
        results[on] = await p.evaluate(() => {
          const { app } = Framework
          const { puzzle } = app
          const asked = [puzzle.isCompleted()]
          puzzle.cells.filter((c) => !c.given).forEach((cell, i) => { app.deselect(); app.select(cell); app.act({ type: 'value', arg: String(1 + (cell.row * 3 + Math.floor(cell.col / 3) + (cell.col % 3) * 2) % 6) }) })
          asked.push(puzzle.isCompleted())
          return asked
        })
        assert.deepEqual(errors, [])
      } finally {
        await context.close()
      }
    }
    assert.deepEqual(results.true, results.false)
  })

  it('shows the solved dialog on the last digit, with Speed fixes on', async () => {
    const { context, p, errors } = await open(PUZZLES.solved(), { on: true, solution: CLASSIC_SOLUTION })
    try {
      const cells = CLASSIC_GIVENS.map(([r, c]) => `${r},${c}`)
      for (let i = 0; i < 81; i++) {
        const [r, c] = [Math.floor(i / 9), i % 9]
        if (cells.includes(`${r},${c}`)) continue
        await clickCell(p, r, c)
        await p.keyboard.press(CLASSIC_SOLUTION[i])
      }
      await dialogWith(p, 'Congrats').waitFor({ state: 'visible' })
      assert.deepEqual(errors, [])
    } finally {
      await context.close()
    }
  })
})

describe('Speed fixes off, and a failure', { concurrency: false }, () => {
  // Counts the lists the script makes through `PuzzleTools.seenCageCells`, which only its quick check reads by name at each call.
  const counted = (p) => p.evaluate(() => {
    const stock = PuzzleTools.seenCageCells
    const w = /** @type {any} */ (window)
    w.seenMade = 0
    PuzzleTools.seenCageCells = function (...args) { w.seenMade++; return stock.apply(this, args) }
  })
  const act = (p, n) => p.evaluate((n) => {
    const empty = Framework.app.puzzle.cells.filter((c) => !c.given)
    for (let i = 0; i < n; i++) { Framework.app.deselect(); Framework.app.select(empty[i]); Framework.app.act({ type: 'value', arg: String(1 + (i % 2)) }) }
    return /** @type {any} */ (window).seenMade
  }, n)

  it('makes the lists once for twenty actions with it on, and none with it off', async () => {
    const cells = 36
    /** @type {Array<[boolean, number]>} */
    const cases = [[true, cells], [false, 0]]
    for (const [on, expected] of cases) {
      const { context, p, errors } = await open(PUZZLES.plain(), { on })
      try {
        await counted(p)
        assert.equal(await act(p, 20), expected, `speed fixes ${on}`)
        assert.deepEqual(errors, [])
      } finally {
        await context.close()
      }
    }
  })

  it('leaves the checks to SudokuPad after a failure, with the same errors, and warns once', async () => {
    const { context, p, errors } = await open(PUZZLES.plain(), { on: true, expectedSkips: [/quick checks skipped/] })
    const warnings = []
    p.on('console', (message) => warnings.push(message.text()))
    try {
      await p.evaluate(() => { PuzzleTools.seenCageCells = () => { throw new Error('planted') } })
      await p.evaluate(() => {
        const empty = Framework.app.puzzle.cells.filter((c) => !c.given)
        for (const cell of empty.slice(0, 2)) { Framework.app.deselect(); Framework.app.select(cell); Framework.app.act({ type: 'value', arg: '1' }) }
      })
      assert.equal(await p.evaluate(() => Framework.app.puzzle.cells.filter((c) => c.error()).length), 3, 'SudokuPad shows the conflict of the two ones and the given')
      assert.equal(warnings.filter((w) => w.includes('quick checks skipped')).length, 1, warnings.join('\n'))
      assert.deepEqual(errors, [])
    } finally {
      await context.close()
    }
  })
})
