// Blind to the timing itself, which needs a browser and a quiet machine: docs/agents/large-puzzle-timing.md.
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { madeUpBoard } from './board.mjs'
import { busyOf, disagreeing, extraRuns, freezesOver, watchedOf } from './limits.mjs'
import { optionsFrom, runsFor, SETS } from './options.mjs'
import { comparedNotes, leftOut, oldFreezesOf, problemsOf, summaryOf } from './summary.mjs'

describe('optionsFrom', () => {
  it('starts only when told the screen is free or to run headless, and never on both', () => {
    assert.throws(() => optionsFrom([]), /--screen-is-free/)
    assert.throws(() => optionsFrom(['--screen-is-free', '--headless']), /one of/)
    assert.equal(optionsFrom(['--screen-is-free']).headless, false)
    assert.equal(optionsFrom(['--headless']).headless, true)
  })

  it('times every set in both stages for two rounds when nothing else is asked', () => {
    assert.deepEqual(optionsFrom(['--headless']), { headless: true, rounds: 2, stages: ['half', 'nearly-finished'], sets: Object.keys(SETS), openOnly: false, compare: undefined, url: undefined })
  })

  it('leaves out each set a --skip names', () => {
    assert.deepEqual(optionsFrom(['--headless', '--skip', 'none', '--skip', 'all']).sets, ['only-large-puzzle-tools', 'all-but-large-puzzle-tools'])
  })

  it('takes the rounds, the stage and the puzzle asked for', () => {
    const { rounds, stages, url } = optionsFrom(['--headless', '--rounds', '3', '--stage', 'half', '--url', 'https://sudokupad.app/abc'])
    assert.deepEqual({ rounds, stages, url }, { rounds: 3, stages: ['half'], url: 'https://sudokupad.app/abc' })
  })

  it('takes the opening alone and a folder to compare with', () => {
    const { openOnly, compare } = optionsFrom(['--headless', '--open-only', '--compare', '../other'])
    assert.deepEqual({ openOnly, compare }, { openOnly: true, compare: '../other' })
  })

  it('refuses to compare when no set of scripts is left to compare', () => {
    assert.throws(() => optionsFrom(['--headless', '--compare', '../other', ...['only-large-puzzle-tools', 'all-but-large-puzzle-tools', 'all'].flatMap((set) => ['--skip', set])]), /--compare/)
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

describe('runsFor with a folder to compare', () => {
  it('has the two checkouts take turns in each set with scripts, the other one first every second round', () => {
    const runs = runsFor({ rounds: 2, stages: ['half'], sets: ['none', 'all'], compare: '../other' })
    assert.deepEqual(runs.map(({ round, set, compared }) => `${round} ${set}${compared ? ' compared' : ''}`),
      ['0 none', '0 all', '0 all compared', '1 all compared', '1 all', '1 none'])
  })
})

const row = (set, round, more = {}) => ({ stage: 'half', set, round, cells: 5103, marked: 1500, digits: 0, waits: {}, ...more })

describe('watchedOf', () => {
  const parts = [{ name: 'opening', at: 1000 }, { name: 'quiet wait', at: 6000 }]

  it('keeps the three longest freezes, each with when it began after navigation and in which part', () => {
    const freezes = [{ at: 1100, ms: 60 }, { at: 1200, ms: 900 }, { at: 1300, ms: 80 }, { at: 61000, ms: 20000 }]
    assert.deepEqual(watchedOf({ freezes, parts }).freezes, [
      { part: 'quiet wait', at: 60000, ms: 20000 }, { part: 'opening', at: 200, ms: 900 }, { part: 'opening', at: 300, ms: 80 }])
  })

  it('keeps the longest freeze of every part, also one that is not among the three longest', () => {
    const freezes = [2100, 2200, 2300].map((ms, i) => ({ at: 1000 + i, ms })).concat({ at: 7000, ms: 2050 })
    assert.deepEqual(watchedOf({ freezes, parts }).longest.map(({ part, ms }) => [part, ms]), [['opening', 2300], ['quiet wait', 2050]])
  })

  it('counts a freeze to the part it began in, however long it lasted', () => {
    assert.equal(watchedOf({ freezes: [{ at: 5999, ms: 90000 }], parts }).freezes[0].part, 'opening')
  })
})

// One sample every 100 ms, each of the function named in turn.
const profileOf = (names) => ({
  startTime: 5e6,
  endTime: 5e6 + names.length * 1e5,
  nodes: [...new Set(names)].map((name) => ({ id: name, callFrame: { functionName: name, url: name.startsWith('(') ? '' : 'puzzle-history.user.js', lineNumber: 9 } })),
  samples: names,
  timeDeltas: names.map((_, i) => i === 0 ? 0 : 1e5)
})

describe('busyOf', () => {
  it('gives the time each function took itself, the most first, and the idle time apart', () => {
    const profile = profileOf(['(idle)', 'draw', 'draw', '(program)', 'draw', '(idle)'])
    assert.deepEqual(busyOf(profile, 600, 0, 600), { idle: 200, top: [['draw puzzle-history.user.js:10', 300], ['(program)', 100]] })
  })

  it('counts only the time asked for, in the clock of the row', () => {
    // The profile ended at 10,600, so its first sample is from 10,000.
    const profile = profileOf(['(idle)', 'draw', 'draw', 'other', 'other', '(idle)'])
    assert.deepEqual(busyOf(profile, 10600, 10150, 10350), { idle: 0, top: [['draw puzzle-history.user.js:10', 150], ['other puzzle-history.user.js:10', 50]] })
  })

  it('keeps ten functions', () => {
    assert.equal(busyOf(profileOf([...'abcdefghijklm']), 1300, 0, 1300).top.length, 10)
  })

  it('names no address of the page, which holds the link of the puzzle', () => {
    const profile = profileOf(['draw'])
    profile.nodes[0].callFrame.url = 'https://sudokupad.app/secret?x=a.js'
    assert.deepEqual(busyOf(profile, 100, 0, 100).top, [['draw page:10', 100]])
  })
})

describe('watchedOf with a profile', () => {
  const profile = profileOf(['open', 'open', '(idle)', '(idle)', 'draw', 'draw', 'draw'])
  const watched = (ms) => watchedOf({ freezes: [{ at: 400, ms }], parts: [{ name: 'opening', at: 0 }, { name: 'quiet wait', at: 300 }], profile, stoppedAt: 700 }, 200)

  it('says what the opening was busy with', () => {
    assert.deepEqual(watched(300).busy, { idle: 0, top: [['open puzzle-history.user.js:10', 200]] })
  })

  it('says what a freeze over the limit was busy with, and only such a one', () => {
    assert.deepEqual(watched(2300).longest[0].busy, { idle: 0, top: [['draw puzzle-history.user.js:10', 300]] })
    assert.equal(watched(2000).longest[0].busy, undefined)
  })
})

const frozen = (ms, part = 'quiet wait') => ({ longest: [{ part, at: 61000, ms }] })

describe('freezesOver', () => {
  const over = (...rows) => freezesOver(rows).map(({ row, freeze }) => `${row.set} ${row.round} ${freeze.part} ${freeze.ms}`)

  it('finds a freeze over 2 s in a set with scripts, in the round that had it', () => {
    assert.deepEqual(over(row('none', 0), row('all', 0, frozen(2000)), row('all', 1, frozen(2001))), ['all 1 quiet wait 2001'])
  })

  it('leaves out a freeze about as long as one the set with no scripts has in the same part, in any round of the stage', () => {
    assert.deepEqual(over(row('none', 0), row('none', 1, frozen(149000, 'opening')), row('all', 0, frozen(140000, 'opening')), row('all', 1, frozen(167300, 'opening'))), [])
  })

  it('keeps one far shorter or longer than with no scripts', () => {
    assert.deepEqual(over(row('none', 0, frozen(149000)), row('all', 0, frozen(47000))), ['all 0 quiet wait 47000'])
    assert.deepEqual(over(row('none', 0, frozen(3000)), row('all', 0, frozen(6001))), ['all 0 quiet wait 6001'])
  })

  it('keeps one that the set with no scripts has only in another part or another stage', () => {
    assert.deepEqual(over(row('none', 0, frozen(5000, 'opening')), row('all', 0, frozen(5000))), ['all 0 quiet wait 5000'])
    assert.deepEqual(over(row('none', 0, { stage: 'nearly-finished', ...frozen(5000) }), row('all', 0, frozen(5000))), ['all 0 quiet wait 5000'])
  })

  it('does not excuse a freeze by one under the limit', () => {
    assert.deepEqual(over(row('none', 0, frozen(1900)), row('all', 0, frozen(2100))), ['all 0 quiet wait 2100'])
  })

  it('never blames the set with no scripts', () => {
    assert.deepEqual(over(row('none', 0, frozen(300000))), [])
  })

  describe('with --compare', () => {
    const old = (...rows) => freezesOver(rows).map(({ row, freeze, comparedHasToo }) => `${row.compared ? 'compared' : 'checkout'} ${freeze.ms} ${comparedHasToo}`)

    it('calls a freeze old when the same set of the compared scripts has one in the same part, neither over twice the other', () => {
      assert.deepEqual(old(row('all', 0, frozen(2300)), row('all', 0, { compared: true, ...frozen(2000.5) })), ['checkout 2300 true', 'compared 2000.5 true'])
    })

    it('keeps a freeze only the checkout has, and one over twice the compared one', () => {
      assert.deepEqual(old(row('all', 0, frozen(2300)), row('all', 0, { compared: true, ...frozen(1500) })), ['checkout 2300 false'])
      assert.deepEqual(old(row('all', 0, frozen(7000)), row('all', 0, { compared: true, ...frozen(3000) })), ['checkout 7000 false', 'compared 3000 false'])
      assert.deepEqual(old(row('all', 0, frozen(2300, 'opening')), row('all', 0, { compared: true, ...frozen(2300) })), ['checkout 2300 false', 'compared 2300 false'])
    })

    it('looks only at the same set and the same stage of the compared scripts', () => {
      assert.deepEqual(old(row('all', 0, frozen(2300)), row('all-but-large-puzzle-tools', 0, { compared: true, ...frozen(2300) })), ['checkout 2300 false', 'compared 2300 false'])
      assert.deepEqual(old(row('all', 0, frozen(2300)), row('all', 0, { compared: true, stage: 'nearly-finished', ...frozen(2300) })), ['checkout 2300 false', 'compared 2300 false'])
    })

    it('keeps the 2 s limit', () => {
      assert.deepEqual(old(row('all', 0, frozen(2000)), row('all', 0, { compared: true, ...frozen(2000) })), [])
    })

    it('does not fail the run for an old freeze, and prints it on its own', () => {
      const rows = [row('all', 0, frozen(2300)), row('all', 0, { compared: true, ...frozen(2400) })]
      assert.deepEqual(problemsOf(rows), [])
      assert.equal(oldFreezesOf(rows)[0], '### Freezes the compared scripts have too')
      assert.match(oldFreezesOf(rows).join('\n'), /a freeze of 2\.3 s[^]*a freeze of 2\.4 s/)
      assert.deepEqual(oldFreezesOf([row('all', 0, frozen(2300))]), [])
    })

    it('leaves a freeze the compared scripts lack out of the old list', () => {
      const text = oldFreezesOf([row('all', 0, frozen(2300)), row('all', 0, { compared: true, ...frozen(2400) }), row('all', 1, frozen(9000, 'opening'))]).join('\n')
      assert.doesNotMatch(text, /9\.0 s/)
    })

    it('still fails the run for a freeze only the checkout has', () => {
      assert.equal(problemsOf([row('all', 0, frozen(2300)), row('all', 0, { compared: true })]).length, 1)
    })
  })
})

const openings = (set, first, extra = [], more = {}) => [...first, ...extra].map((playable, round) => row(set, round, { playable, ...(round >= first.length ? { extra: true } : {}), ...more }))

describe('disagreeing', () => {
  const says = (first, extra) => disagreeing(openings('all', first, extra)).length > 0

  it('takes both over twice and over 2 s slower', () => {
    assert.equal(says([3000, 47000]), true)
    assert.equal(says([1000, 2900]), false)
    assert.equal(says([100000, 150000]), false)
    assert.equal(says([2000, 4001]), true)
    assert.equal(says([2000, 4000]), false)
  })

  it('is not settled by extra rounds that agree with either one', () => {
    assert.equal(says([3000, 47000], [3100, 3200, 3000]), true)
    assert.equal(says([3000, 47000], [46000, 45000, 47000]), true)
  })

  it('keeps stages, sets and checkouts apart', () => {
    const rows = [row('all', 0, { playable: 3000 }), row('all', 0, { playable: 40000, compared: true }), row('all', 0, { playable: 40000, stage: 'nearly-finished' }), row('none', 0, { playable: 300000 })]
    assert.deepEqual(disagreeing(rows), [])
  })
})

describe('extraRuns', () => {
  const runs = ['none', 'all'].flatMap((set) => [0, 1].map((round) => ({ stage: 'half', round, set, files: [set] })))

  it('times a set that disagrees once more, as the next round and the opening alone', () => {
    assert.deepEqual(extraRuns(runs, openings('all', [3000, 47000])), [{ stage: 'half', round: 2, set: 'all', files: ['all'], extra: true }])
  })

  it('times none when the rounds agree, and stops after three', () => {
    assert.deepEqual(extraRuns(runs, openings('all', [3000, 3100])), [])
    assert.equal(extraRuns(runs, openings('all', [3000, 47000], [3100, 20000])).length, 1)
    assert.deepEqual(extraRuns(runs, openings('all', [3000, 47000], [3100, 20000, 30000])), [])
  })

  it('leaves out the set with no scripts', () => {
    assert.deepEqual(extraRuns(runs, openings('none', [3000, 47000])), [])
  })
})

describe('problemsOf', () => {
  it('names the set, the round, the time and what the page was busy with for a freeze', () => {
    const freeze = { part: 'quiet wait', at: 60861, ms: 65866, busy: { idle: 0, top: [['withBoardImage puzzle-history.user.js:2394', 65573]] } }
    assert.deepEqual(problemsOf([row('all', 1, { compared: true, longest: [freeze] })]), [
      '- Half solved, All, compared, round 2: a freeze of 65.9 s, 60.9 s after navigation, in the quiet wait part. Busy with: withBoardImage puzzle-history.user.js:2394 65.6 s; idle 0.0 s'])
  })

  it('says that openings disagree, with every round and what the slowest was busy with', () => {
    const rows = [row('none', 0, { playable: 3000 }), row('none', 1, { playable: 47000, busy: { idle: 44000, top: [['(program)', 900]] } })]
    assert.deepEqual(problemsOf(rows), ['- Half solved, No scripts: openings disagree, 3.0 / 47.0 s. The slowest, round 2, was busy with: (program) 0.9 s; idle 44.0 s'])
  })

  it('has nothing to say of a run within the limits', () => {
    assert.deepEqual(problemsOf([row('all', 0, { playable: 3000, ...frozen(1500) }), row('all', 1, { playable: 3100 })]), [])
  })
})

describe('summaryOf', () => {
  const lineOf = (text, step) => text.split('\n').find((line) => line.startsWith(`| ${step}`))

  it('gives each round its own median, in the order of the rounds and not of the rows', () => {
    const text = summaryOf([
      row('none', 1, { opening: 95163, waits: { 'whole mark': [60, 70, 400] } }),
      row('none', 0, { opening: 84498, waits: { 'whole mark': [50, 60, 40, 70] } })
    ])
    assert.equal(lineOf(text, 'opening, until Start'), '| opening, until Start could be pressed and the marks were in, s | 84.5 / 95.2 |')
    assert.equal(lineOf(text, 'mark, whole board'), '| mark, whole board, ms | 55 / 70 |')
  })

  it('shows the slowest notch of zooming in beside the median that hides it', () => {
    const text = summaryOf([row('all', 0, { waits: { 'zoom in': [7, 3137, 8] } })])
    assert.equal(lineOf(text, 'zoom in, a notch'), '| zoom in, a notch, ms | 8 |')
    assert.equal(lineOf(text, 'zoom in, the slowest'), '| zoom in, the slowest notch, ms | 3137 |')
  })

  it('keeps what a failed run did time, marks the rest as not timed and says why', () => {
    const text = summaryOf([row('none', 0, { opening: 1000 }), row('all', 0, { opening: 2000, waits: { 'whole select': [5] } }), row('all', 1, { failed: 'given up after 45 minutes' })])
    assert.equal(lineOf(text, 'opening, until Start'), '| opening, until Start could be pressed and the marks were in, s | 1.0 / – | 2.0 / – |')
    assert.equal(lineOf(text, 'select, whole board'), '| select, whole board, ms | – / – | 5 / – |')
    assert.match(text, /^- All, round 2, failed: given up after 45 minutes$/m)
  })

  it('gives the zoomed-in steps their own lines', () => {
    const text = summaryOf([row('all', 0, { waits: { 'whole mark': [5], 'zoomed mark': [9] } })])
    assert.equal(lineOf(text, 'mark, whole board'), '| mark, whole board, ms | 5 |')
    assert.equal(lineOf(text, 'mark, zoomed in'), '| mark, zoomed in, ms | 9 |')
  })

  it('gives the opening until the player can play and the longest freeze with when it began', () => {
    const text = summaryOf([row('all', 0, { opening: 3300, playable: 47000, freezes: [{ part: 'quiet wait', at: 60861, ms: 65866 }] })])
    assert.equal(lineOf(text, 'opening, until the player'), '| opening, until the player can play, s | 47.0 |')
    assert.equal(lineOf(text, 'longest freeze'), '| longest freeze, s | 65.9 at 60.9 |')
  })

  it('tells a page that never froze from one that was not watched', () => {
    assert.equal(lineOf(summaryOf([row('all', 0, { freezes: [] }), row('all', 1, { failed: 'x' })]), 'longest freeze'), '| longest freeze, s | none / – |')
  })

  it('gives a compared checkout its own column', () => {
    const text = summaryOf([row('all', 0, { opening: 2000, compared: true }), row('all', 0, { opening: 1000 })])
    assert.equal(lineOf(text, 'Step'), '| Step | All | All, compared |')
    assert.equal(lineOf(text, 'opening, until Start'), '| opening, until Start could be pressed and the marks were in, s | 1.0 | 2.0 |')
  })

  it('shows an extra round in the opening of its own set and nowhere else', () => {
    const waits = { 'whole mark': [5] }
    const text = summaryOf([row('none', 0, { playable: 9000, waits }), ...openings('all', [3000], [4000], { waits })])
    assert.equal(lineOf(text, 'opening, until the player'), '| opening, until the player can play, s | 9.0 | 3.0 / 4.0 |')
    assert.equal(lineOf(text, 'mark, whole board'), '| mark, whole board, ms | 5 | 5 |')
  })

  it('has no line for a step no set timed', () => {
    assert.equal(lineOf(summaryOf([row('all', 0, { playable: 3000 })]), 'mark'), undefined)
  })

  it('lists what a page reported while it was timed', () => {
    assert.match(summaryOf([row('all', 1, { errors: ['ui-tweaks: mouse wheel skipped because SudokuPad changed'] })]), /^- All, round 2, page error: ui-tweaks: mouse wheel skipped/m)
  })

  it('names each measurement a stop left out', () => {
    const runs = [{ stage: 'half', round: 0, set: 'none' }, { stage: 'half', round: 1, set: 'all' }]
    assert.deepEqual(leftOut(runs, [row('none', 0)]), ['- Half solved, All, round 2: left out by the stop'])
    assert.equal(leftOut([{ ...runs[0], set: 'all', compared: true }], [row('all', 0)]).length, 1)
  })

  it('has a table for each stage timed, the emptier board first', () => {
    const text = summaryOf([row('none', 0, { stage: 'nearly-finished', digits: 2430 }), row('none', 0)])
    assert.deepEqual(text.match(/^### .*$/gm), ['### Half solved: 5103 cells, 1500 marked, 0 digits', '### Nearly finished: 5103 cells, 1500 marked, 2430 digits'])
  })
})

describe('comparedNotes', () => {
  it('names each script only one of the two checkouts has', () => {
    assert.deepEqual(comparedNotes(['a', 'b'], ['b', 'c']), ['- The compared sets ran without: a', '- The compared sets ran also with: c'])
    assert.deepEqual(comparedNotes(['a'], ['a']), [])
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
