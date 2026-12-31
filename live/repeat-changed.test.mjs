// Blind to the slowdown and to the browsers: a run of it on GitHub shows those (live/README.md § The repeat run).
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, readFileSync, symlinkSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { throwawayRepo } from '../test/throwaway-repo.js'
import { changedSince, limitOf, planOf, REPEATS, repeat, runsOf } from './repeat-changed.mjs'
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
  // `outcome` gives, for the nth call, the paths that failed (HOOK is one that did not run), the paths that reported and whether a suite was skipped.
  const repeated = async (changed, runs, outcome) => {
    const calls = []
    const lines = []
    const runOnce = async ([file], { only }) => {
      calls.push([file, only])
      const { failed = [], tests = ['s one', 's above'], suiteSkipped = false } = outcome(calls.length, only)
      const failures = failed.map((path) => ({ path, name: path, error: 'red', kind: /** @type {'check' | 'unrun'} */ (path === 'HOOK' ? 'unrun' : 'check') }))
      return { failed: new Map(failures.length ? [[file, failures]] : []), seconds: {}, tests, skipped: suiteSkipped ? [{ name: 's', suite: true, reason: '' }] : [] }
    }
    const busy = { most: 0, now: 0 }
    const start = () => { busy.now++; busy.most = busy.now; return () => { busy.now-- } }
    const bad = await repeat(changed, runs, () => 60, { runOnce, busy: start, log: (line) => lines.push(line) })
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

  it('runs the whole file when a changed test did not show up, and is red when it still did not', async () => {
    const found = await repeated([ONE], ['a #1'], (call, only) => only === null ? { failed: ['s one', 's else'] } : { tests: [] })
    assert.deepEqual(found.calls.map(([, only]) => only), [ONE.only, null])
    assert.deepEqual(found.bad, [['a #1', 's one']])
    const never = await repeated([ONE], ['a #1'], () => ({ tests: ['s above'] }))
    assert.deepEqual(never.bad, [['a #1', '^s one$']])
  })

  it('passes a changed test in a suite this browser skips whole, says so, and does not run the file for it again', async () => {
    const { calls, bad, log } = await repeated([ONE], Array.from({ length: 10 }, (_, i) => `a #${i + 1}`), () => ({ tests: [], suiteSkipped: true }))
    assert.deepEqual(bad, [])
    assert.equal(calls.length, 8, 'the four runs under way, each with the whole file after it')
    assert.match(log, /in a suite this browser skips: \^s one\$/)
    assert.match(log, /^skipped a #10: this browser skips its changed tests$/m)
  })
})

describe('limitOf', () => {
  const minutes = (seconds, browser, only = null) => limitOf('a', only, { a: seconds }, browser) / 60

  it('is over what the whole file has been seen to take, four at once on one core, by more than the time limit of a test', () => {
    // The longest file takes Firefox about an hour (.github/workflows/ci.yml), and a job there ends after two.
    assert.ok(minutes(212, 'firefox') > 60 + 500 / 60)
    assert.ok(minutes(212, 'firefox') < 120)
    assert.ok(minutes(1, 'chromium') > 500 / 60, 'a hung test fails by its own limit first')
    assert.ok(minutes(1, 'chromium') < 15)
  })

  it('is short for one test of a long file, and never under the time limits of the tests asked for', () => {
    assert.ok(minutes(212, 'firefox', ['one']) < 20)
    assert.ok(minutes(212, 'firefox', ['one', 'two', 'three']) > 3 * 500 / 60)
    assert.equal(minutes(1, 'chromium', Array(50).fill('x')), minutes(1, 'chromium'), 'nor over the limit of the whole file')
  })
})

describe('a run that never ends', () => {
  it('is told to stop at the limit and is a failure that names the file, beside a test that failed before, and the next run goes on', async () => {
    const STOPPED = 'stopped with its browsers, still running after 0.05 s'
    const FAILED_BEFORE = { kind: 'check', name: 'one', path: 'one', error: 'red' }
    const KILLED = { kind: 'unrun', name: 'live/x.live.mjs', path: 'live/x.live.mjs', error: 'test failed' }
    const lines = []
    let calls = 0
    const runOnce = (/** @type {string[]} */ _files, /** @type {{ signal?: AbortSignal }} */ { signal }) => new Promise((resolve) => {
      const end = () => resolve({ failed: new Map([['live/x.live.mjs', [FAILED_BEFORE, KILLED]]]), seconds: {}, tests: [], skipped: [] })
      if (++calls === 1) signal.addEventListener('abort', end)
      else resolve({ failed: new Map(), seconds: {}, tests: ['x'], skipped: [] })
    })
    const bad = await repeat([{ file: 'live/x.live.mjs', ...WHOLE }], ['live/x.live.mjs #1', 'live/x.live.mjs #2'], () => 0.05, { runOnce, busy: () => () => {}, log: (line) => lines.push(line) })
    assert.deepEqual(bad, [{ run: 'live/x.live.mjs #1', kind: 'unrun', name: `live/x.live.mjs ${STOPPED}`, path: 'live/x.live.mjs', error: STOPPED }, { run: 'live/x.live.mjs #1', ...FAILED_BEFORE }])
    assert.match(lines.join('\n'), /^FAILED live\/x\.live\.mjs #1, .*: live\/x\.live\.mjs stopped with its browsers, still running after 0\.05 s; one$/m)
    assert.match(lines.join('\n'), /^passed live\/x\.live\.mjs #2/m)
  })
})

describe('the repeat command', () => {
  const ROOT = fileURLToPath(new URL('..', import.meta.url))
  // Copied into a repository of its own with one new live file, or with one whose only test was `before`. `testTimeout`, in ms, stands in for the time limit of a test.
  const status = (t, body, { before = undefined, testTimeout = undefined } = /** @type {{ before?: string, testTimeout?: number }} */ ({})) => {
    const { dir, git, put } = throwawayRepo(t)
    mkdirSync(join(dir, 'live'))
    for (const file of ['live/repeat-changed.mjs', 'live/changed-tests.mjs', 'live/run-live.mjs', 'landing-ref.js', 'node-test.js', 'live/file-seconds.json', 'package.json']) copyFileSync(join(ROOT, file), join(dir, file))
    symlinkSync(join(dirname(createRequire(import.meta.url).resolve('acorn/package.json')), '..'), join(dir, 'node_modules'))
    if (testTimeout !== undefined) put('package.json', readFileSync(join(dir, 'package.json'), 'utf8').replace(/--test-timeout=500000/, `--test-timeout=${testTimeout}`))
    const file = (inside) => `import test from 'node:test'\nimport assert from 'node:assert/strict'\nimport { availableParallelism } from 'node:os'\ntest('x', () => { ${inside} })\n`
    if (before !== undefined) { put('live/x.live.mjs', file(before)); git('add', 'live/x.live.mjs') }
    git('commit', '-q', '--allow-empty', '-m', 'base')
    put('live/x.live.mjs', file(body))
    const { status, stdout } = spawnSync(process.execPath, [join(dir, 'live/repeat-changed.mjs'), '--changed', 'base'], { env: { ...process.env, NODE_TEST_CONTEXT: undefined, LIVE_BROWSER: 'chromium' }, encoding: 'utf8' })
    return { status, stdout }
  }

  it('runs the changed file 10 times, with one core to run on, and exits 0', (t) => {
    const { status: code, stdout } = status(t, 'assert.equal(availableParallelism(), 1)')
    assert.equal(code, 0, stdout)
    assert.equal(stdout.match(/^passed live\/x\.live\.mjs #/gm).length, REPEATS)
  })

  it('exits 1 when a run failed, naming the test and how often', (t) => {
    const { status: code, stdout } = status(t, "throw new Error('red')")
    assert.equal(code, 1)
    assert.match(stdout, /^::error title=Failed in the repeat run \(chromium\)::live\/x\.live\.mjs: x: 10 of its 10 runs in this part: red$/m)
  })

  it('stops each run that never yields at its limit, and exits 1 naming the file', (t) => {
    // The loop ends long after the limit, so a red run of this test leaves nothing behind.
    const { status: code, stdout } = status(t, 'for (const end = Date.now() + 20000; Date.now() < end;);', { before: '', testTimeout: 1000 })
    assert.equal(code, 1)
    assert.match(stdout, /^::error title=Failed in the repeat run \(chromium\)::live\/x\.live\.mjs: live\/x\.live\.mjs: 10 of its 10 runs in this part: stopped with its browsers, still running after 2 s$/m)
  })
})
