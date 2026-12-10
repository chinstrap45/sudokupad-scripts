// The pure parts of `node live/time.mjs` (live/time.mjs, #1156): the median of the runs, the scripts it injects at document-idle,
// and the baseline file (perf-baseline.json) that names the script and each metric it prints. Blind to real SudokuPad: the timing itself
// needs a live page, so it runs in the nightly watch and no test here times anything.
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { idleScripts, median, METRICS, rounded, runsFrom } from './time.mjs'

const baseline = JSON.parse(readFileSync(new URL('../perf-baseline.json', import.meta.url), 'utf8'))

describe('median', () => {
  it('is the middle of an odd list and the mean of the middle two of an even one, whatever the order', () => {
    assert.equal(median([3, 1, 2]), 2)
    assert.equal(median([4, 1, 3, 2]), 2.5)
    assert.equal(median([7]), 7)
    // Compared as numbers: a text sort would put 100 before 9.
    assert.equal(median([10, 9, 100]), 10)
  })

  it('refuses an empty list, since no run is no time', () => {
    assert.throws(() => median([]), /no runs/)
  })
})

describe('rounded', () => {
  it('turns milliseconds into seconds to the millisecond', () => {
    assert.equal(rounded(1234.5678), 1.235)
    assert.equal(rounded(0), 0)
  })
})

describe('runsFrom', () => {
  it('is 5 with no TIME_RUNS, and the whole number it names', () => {
    assert.equal(runsFrom({}), 5)
    assert.equal(runsFrom({ TIME_RUNS: '1' }), 1)
    assert.equal(runsFrom({ TIME_RUNS: '12' }), 12)
  })

  it('refuses 0, a fraction, a negative, a word and an empty value', () => {
    for (const bad of ['0', '2.5', '-1', 'many', '']) assert.throws(() => runsFrom({ TIME_RUNS: bad }), /whole number of 1 or more/, bad)
  })
})

describe('idleScripts', () => {
  it('is the six scripts that run at document-idle, which leaves Dark Page (document-start) out', () => {
    const names = idleScripts().map((script) => script.name).sort()
    assert.deepEqual(names, ['Adjustable Grid Labels', 'Auto Rules Resizer', 'Auto Color Cells', 'Pen Tool Extras', 'Text Anywhere', 'UI Tweaks'])
  })
})

describe('perf-baseline.json', () => {
  it('names the timing script and baselines exactly the metrics the script prints, each a positive number of seconds', () => {
    assert.equal(baseline.script, 'node live/time.mjs')
    assert.deepEqual(Object.keys(baseline.metrics).sort(), [...METRICS].sort())
    for (const [name, seconds] of Object.entries(baseline.metrics)) assert.equal(typeof seconds === 'number' && seconds > 0, true, `${name}: ${seconds}`)
  })
})
