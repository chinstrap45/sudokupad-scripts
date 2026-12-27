// Blind to the slowdown and to the browsers: a run of it on GitHub shows those (live/README.md § The repeat run).
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { throwawayRepo } from '../test/throwaway-repo.js'
import { changedSince, planOf, REPEATS, repeat, runsOf } from './repeat-changed.mjs'
import { partOf } from './run-live.mjs'

const WHOLE = { judged: ['[\\s\\S]*'], only: null, share: 1 }

describe('changedSince', () => {
  it('reads each live file against where the branch left the ref, and leaves out one whose tests did not change', (t) => {
    const { dir, git, put } = throwawayRepo(t)
    const commit = () => { git('add', '-A'); git('commit', '-q', '-m', 'x') }
    const file = (one, two) => `import { it } from 'node:test'\nit('one', () => { ${one} })\nit('two', () => { ${two} })\n`
    for (const name of ['edited', 'commented']) put(`live/${name}.live.mjs`, file('1', '2'))
    commit()
    git('checkout', '-q', '-b', 'work')
    put('live/edited.live.mjs', file('1', '3'))
    put('live/commented.live.mjs', `// why\n${file('1', '2')}`)
    put('live/new.live.mjs', file('1', '2'))
    commit()
    git('checkout', '-q', 'base')
    put('live/edited.live.mjs', file('changed on the base', '2'))
    commit()
    git('checkout', '-q', 'work')
    assert.deepEqual(changedSince('base', dir), [
      { file: 'live/edited.live.mjs', judged: ['(?:^| )two$'], only: ['(?:^| )two$'], share: 0.5 },
      { file: 'live/new.live.mjs', ...WHOLE }
    ])
  })
})

describe('planOf', () => {
  const changed = (...files) => files.map((file) => ({ file, ...WHOLE }))

  it('is no job when no live test changed, and one a browser for a short one', () => {
    assert.deepEqual(planOf([], { a: 9 }), [])
    assert.deepEqual(planOf(changed('a'), { a: 9 }), [{ browser: 'chromium', part: '1/1' }, { browser: 'firefox', part: '1/1' }])
  })

  it('splits what one job has no time for, every one of the 10 runs of each file in exactly one part', () => {
    const files = changed('a', 'b')
    const seconds = { a: 200, b: 40 }
    const plan = planOf(files, seconds)
    const count = (browser) => plan.filter((p) => p.browser === browser).length
    assert.deepEqual([count('chromium'), count('firefox')], [5, 5], 'no more than leaves each part a run for every place')
    assert.deepEqual(planOf(changed('a'), { a: 55 }).map((p) => p.browser), ['chromium', 'chromium', 'firefox', 'firefox'])
    assert.deepEqual(planOf(changed('a'), { a: 40 }).map((p) => p.browser), ['chromium', 'firefox', 'firefox'], 'Firefox is slower')
    const runs = runsOf(files, seconds)
    for (const browser of ['chromium', 'firefox']) {
      const ran = plan.filter((p) => p.browser === browser).flatMap(({ part }) => {
        const [k, n] = part.split('/').map(Number)
        return partOf(Object.keys(runs), runs, k, n)
      })
      assert.deepEqual(ran.sort(), ['a', 'b'].flatMap((f) => Array.from({ length: REPEATS }, (_, i) => `${f} #${i + 1}`)).sort())
    }
    assert.equal(REPEATS, 10)
  })

  it('throws when GitHub cannot take that many jobs, rather than dropping runs', () => {
    assert.throws(() => planOf(changed(...Array.from({ length: 60 }, (_, i) => `f${i}`)), { x: 600 }), /split the pull request/)
  })
})

describe('repeat', () => {
  const ONE = { file: 'a', judged: ['^s one$'], only: ['^s one$', '^s above$'], share: 0.5 }
  // `outcomes`: for each run in turn, its failures by path (a kind of `unrun` for a name in capitals), over the tests that reported.
  const repeated = async (changed, runs, outcome) => {
    const calls = []
    const lines = []
    const runOnce = async ([file], { only }) => {
      calls.push([file, only])
      const { failed = [], tests = ['s one', 's above'] } = outcome(calls.length, only)
      const failures = failed.map((path) => ({ path, name: path, error: 'red', kind: /** @type {'check' | 'unrun'} */ (path === 'HOOK' ? 'unrun' : 'check') }))
      return { failed: new Map(failures.length ? [[file, failures]] : []), seconds: {}, tests, skipped: [] }
    }
    const busy = { most: 0, now: 0 }
    const start = () => { busy.now++; busy.most = busy.now; return () => { busy.now-- } }
    const bad = await repeat(changed, runs, { runOnce, busy: start, log: (line) => lines.push(line) })
    return { busy, calls, bad: bad.map((f) => [f.run, f.path]), log: lines.join('\n') }
  }

  it('runs every run once, and gives each failure of a changed test, though the other runs passed', async () => {
    const { calls, bad, log } = await repeated([ONE], ['a #1', 'a #2', 'a #3'], (call) => ({ failed: call === 2 ? ['s one'] : [] }))
    assert.deepEqual(calls, Array.from({ length: 3 }, () => ['a', ONE.only]))
    assert.deepEqual(bad, [['a #2', 's one']])
    assert.match(log, /^FAILED a #2, 2 test\(s\), \d+ s: s one$/m)
  })

  it('keeps each of the 4 places busy once no run is left for it, and stops that at the end', async () => {
    const { busy } = await repeated([ONE], ['a #1'], () => ({}))
    assert.deepEqual(busy, { most: 4, now: 0 })
  })

  it('counts what stopped a changed test from running, and not a failure of a test that did not change, which it names', async () => {
    const { bad, log } = await repeated([ONE], ['a #1', 'a #2'], (call) => ({ failed: [call === 1 ? 's above' : 'HOOK'] }))
    assert.deepEqual(bad, [['a #2', 'HOOK']])
    assert.match(log, /not counted: s above/)
  })

  it('runs the whole file when a changed test did not show up, and says so when it still did not', async () => {
    const found = await repeated([ONE], ['a #1'], (call, only) => only === null ? { failed: ['s one', 's else'] } : { tests: [] })
    assert.deepEqual(found.calls.map(([, only]) => only), [ONE.only, null])
    assert.deepEqual(found.bad, [['a #1', 's one']])
    const skipped = await repeated([ONE], ['a #1'], () => ({ tests: ['s above'] }))
    assert.deepEqual(skipped.bad, [])
    assert.match(skipped.log, /skipped in this browser, or never run: \^s one\$/)
  })
})
