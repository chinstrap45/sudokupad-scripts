// Blind to the timing itself, which needs a browser and a quiet machine: docs/agents/large-puzzle-timing.md.
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { madeUpBoard } from './board.mjs'
import { optionsFrom, runsFor, SETS } from './options.mjs'
import { leftOut, summaryOf } from './summary.mjs'

describe('optionsFrom', () => {
  it('starts only when told the screen is free or to run headless, and never on both', () => {
    assert.throws(() => optionsFrom([]), /--screen-is-free/)
    assert.throws(() => optionsFrom(['--screen-is-free', '--headless']), /one of/)
    assert.equal(optionsFrom(['--screen-is-free']).headless, false)
    assert.equal(optionsFrom(['--headless']).headless, true)
  })

  it('times every set in both stages for two rounds when nothing else is asked', () => {
    assert.deepEqual(optionsFrom(['--headless']), { headless: true, rounds: 2, stages: ['half', 'nearly-finished'], sets: Object.keys(SETS), url: undefined })
  })

  it('leaves out each set a --skip names', () => {
    assert.deepEqual(optionsFrom(['--headless', '--skip', 'none', '--skip', 'all']).sets, ['only-large-puzzle-tools', 'all-but-large-puzzle-tools'])
  })

  it('takes the rounds, the stage and the puzzle asked for', () => {
    const { rounds, stages, url } = optionsFrom(['--headless', '--rounds', '3', '--stage', 'half', '--url', 'https://sudokupad.app/abc'])
    assert.deepEqual({ rounds, stages, url }, { rounds: 3, stages: ['half'], url: 'https://sudokupad.app/abc' })
  })

  it('refuses a wrong value instead of running for an hour on it', () => {
    for (const bad of [['--rounds', '0'], ['--rounds', '1.5'], ['--stage', 'full'], ['--stage', 'constructor'], ['--skip', 'nothing'], ['--skip', 'toString'], Object.keys(SETS).flatMap((set) => ['--skip', set]),
      ['--url', 'https://example.com/a'], ['--url', 'https://sudokupad.app/'], ['--url', 'abc']]) {
      assert.throws(() => optionsFrom(['--headless', ...bad]), /--(rounds|stage|skip|url)/, bad.join(' '))
    }
  })
})

describe('SETS', () => {
  it('holds the scripts its label says', () => {
    const files = ['large-puzzle-tools.user.js', 'ui-tweaks.user.js']
    assert.deepEqual(Object.values(SETS).map(({ holds }) => files.filter(holds)), [[], [files[0]], [files[1]], files])
  })
})

describe('runsFor', () => {
  it('starts each round one set further on, and does one stage after the other', () => {
    const runs = runsFor({ rounds: 2, stages: ['half', 'nearly-finished'], sets: ['none', 'all-but-large-puzzle-tools', 'all'] })
    assert.deepEqual(runs.map(({ stage, round, set }) => `${stage} ${round} ${set}`), [
      'half 0 none', 'half 0 all-but-large-puzzle-tools', 'half 0 all',
      'half 1 all-but-large-puzzle-tools', 'half 1 all', 'half 1 none',
      'nearly-finished 0 none', 'nearly-finished 0 all-but-large-puzzle-tools', 'nearly-finished 0 all',
      'nearly-finished 1 all-but-large-puzzle-tools', 'nearly-finished 1 all', 'nearly-finished 1 none'
    ])
  })
})

describe('summaryOf', () => {
  const row = (set, round, more = {}) => ({ stage: 'half', set, round, cells: 5103, marked: 1500, digits: 0, waits: {}, ...more })
  const lineOf = (text, step) => text.split('\n').find((line) => line.startsWith(`| ${step}`))

  it('gives each round its own median, in the order of the rounds and not of the rows', () => {
    const text = summaryOf([
      row('none', 1, { opening: 95163, waits: { 'whole mark': [60, 70, 400] } }),
      row('none', 0, { opening: 84498, waits: { 'whole mark': [50, 60, 40, 70] } })
    ])
    assert.equal(lineOf(text, 'opening'), '| opening, s | 84.5 / 95.2 |')
    assert.equal(lineOf(text, 'mark, whole board'), '| mark, whole board, ms | 55 / 70 |')
  })

  it('shows the slowest notch of zooming in beside the median that hides it', () => {
    const text = summaryOf([row('all', 0, { waits: { 'zoom in': [7, 3137, 8] } })])
    assert.equal(lineOf(text, 'zoom in, a notch'), '| zoom in, a notch, ms | 8 |')
    assert.equal(lineOf(text, 'zoom in, the slowest'), '| zoom in, the slowest notch, ms | 3137 |')
  })

  it('keeps what a failed run did time, marks the rest as not timed and says why', () => {
    const text = summaryOf([row('none', 0, { opening: 1000 }), row('all', 0, { opening: 2000, waits: { 'whole select': [5] } }), row('all', 1, { failed: 'given up after 15 minutes' })])
    assert.equal(lineOf(text, 'opening'), '| opening, s | 1.0 / – | 2.0 / – |')
    assert.equal(lineOf(text, 'select, whole board'), '| select, whole board, ms | – / – | 5 / – |')
    assert.match(text, /^- All, round 2, failed: given up after 15 minutes$/m)
  })

  it('gives the zoomed-in steps their own lines', () => {
    const text = summaryOf([row('all', 0, { waits: { 'whole mark': [5], 'zoomed mark': [9] } })])
    assert.equal(lineOf(text, 'mark, whole board'), '| mark, whole board, ms | 5 |')
    assert.equal(lineOf(text, 'mark, zoomed in'), '| mark, zoomed in, ms | 9 |')
  })

  it('lists what a page reported while it was timed', () => {
    assert.match(summaryOf([row('all', 1, { errors: ['ui-tweaks: mouse wheel skipped because SudokuPad changed'] })]), /^- All, round 2, page error: ui-tweaks: mouse wheel skipped/m)
  })

  it('names each measurement a stop left out', () => {
    const runs = [{ stage: 'half', round: 0, set: 'none' }, { stage: 'half', round: 1, set: 'all' }]
    assert.deepEqual(leftOut(runs, [row('none', 0)]), ['- Half solved, All, round 2: left out by the stop'])
  })

  it('has a table for each stage timed, the emptier board first', () => {
    const text = summaryOf([row('none', 0, { stage: 'nearly-finished', digits: 2430 }), row('none', 0)])
    assert.deepEqual(text.match(/^### .*$/gm), ['### Half solved: 5103 cells, 1500 marked, 0 digits', '### Nearly finished: 5103 cells, 1500 marked, 2430 digits'])
  })
})

describe('madeUpBoard', () => {
  const board = madeUpBoard()
  const cols = board.cells[0].length
  const { solution } = board.metadata
  const digitAt = ([r, c]) => solution[r * cols + c]

  it('has about 5,000 cells, a third of them outside every grid', () => {
    assert.equal(board.cells.length * cols, 5103)
    assert.equal(solution.length, 5103)
    assert.equal([...solution].filter((digit) => digit !== '.').length, 3402)
  })

  it('is solved by its solution: each box, row and column holds 1 to 9 once', () => {
    const lines = board.cages.filter(({ type }) => type === 'rowcol').map(({ cells }) => cells)
    assert.equal(lines.length, 42 * 18)
    assert.equal(board.regions.length, 42 * 9)
    for (const cells of [...lines, ...board.regions]) assert.equal(cells.map(digitAt).sort().join(''), '123456789')
  })

  it('is drawn as heavily as a real puzzle, every drawing inside the board', () => {
    assert.deepEqual([board.lines, board.arrows, board.underlays, board.overlays].map((drawn) => drawn.length), [988, 121, 45, 404])
    const cages = board.cages.filter(({ type }) => type !== 'rowcol')
    assert.equal(cages.length, 88)
    const points = [...[...board.lines, ...board.arrows].flatMap(({ wayPoints }) => wayPoints), ...[...board.underlays, ...board.overlays].map(({ center }) => center), ...cages.flatMap(({ cells }) => cells)]
    assert.deepEqual(points.filter(([r, c]) => solution[Math.floor(r) * cols + Math.floor(c)] === '.'), [])
  })

  it('is the same board every time, so two runs compare', () => {
    assert.deepEqual(madeUpBoard(), board)
  })
})
