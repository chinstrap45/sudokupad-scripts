import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileIssue } from './issues.mjs'
import { didNotRunIssue, exitCodeFor, failedChecks, issueFor, MISSED_NIGHT_MS, previousRunAt, skipSummary, suiteEnv, suiteRunEnv, testsRan, watch } from './watch.mjs'

describe('suiteEnv', () => {
  it('pins Playwright to its default browser folder when XDG_CACHE_HOME moves the harness cache', () => {
    assert.equal(suiteEnv({ XDG_CACHE_HOME: '/x/cache' }, '/home/u', 'linux').PLAYWRIGHT_BROWSERS_PATH, '/home/u/.cache/ms-playwright')
  })

  it('keeps a PLAYWRIGHT_BROWSERS_PATH already set, and leaves the rest of the env alone', () => {
    const env = { XDG_CACHE_HOME: '/x/cache', PLAYWRIGHT_BROWSERS_PATH: '/mine', OTHER: '1' }
    assert.deepEqual(suiteEnv(env, '/home/u', 'linux'), env)
  })

  it('keeps a browser path npm passes from an .npmrc', () => {
    const env = { XDG_CACHE_HOME: '/x/cache', npm_config_playwright_browsers_path: '/rc' }
    assert.deepEqual(suiteEnv(env, '/home/u', 'linux'), env)
  })

  it('is what the suite runs with, beside its refresh, timing-gate and reporter settings', () => {
    assert.deepEqual(suiteRunEnv({ XDG_CACHE_HOME: '/x/cache' }, '/home/u', 'linux'), {
      XDG_CACHE_HOME: '/x/cache', PLAYWRIGHT_BROWSERS_PATH: '/home/u/.cache/ms-playwright', LIVE_REFRESH: '1', LIVE_TIMING: '1', NODE_OPTIONS: '--test-reporter=tap'
    })
  })

  it('adds nothing when XDG_CACHE_HOME is unset or empty, or off Linux', () => {
    assert.equal('PLAYWRIGHT_BROWSERS_PATH' in suiteEnv({}, '/home/u', 'linux'), false)
    assert.equal('PLAYWRIGHT_BROWSERS_PATH' in suiteEnv({ XDG_CACHE_HOME: '' }, '/home/u', 'linux'), false)
    assert.equal('PLAYWRIGHT_BROWSERS_PATH' in suiteEnv({ XDG_CACHE_HOME: '/x/cache' }, '/home/u', 'darwin'), false)
  })
})

describe('failedChecks', () => {
  const failure = (indent, name, type) => `${indent}not ok 1 - ${name}\n${indent}  ---\n${indent}  failureType: '${type}'\n${indent}  ...`
  // Recorded from `node --test --test-reporter=tap` on Node v24.15.0, the version watch.yml runs (stack and timing lines trimmed).
  const NODE24_FILE_FAILED = [
    '# Subtest: broken.live.mjs', 'not ok 1 - broken.live.mjs', '  ---', "  type: 'test'", "  failureType: 'testCodeFailure'", '  exitCode: 1', '  signal: ~', "  error: 'test failed'", "  code: 'ERR_TEST_FAILURE'", '  ...'
  ].join('\n')
  const NODE24_TOP_LEVEL_FAILED = [
    '# Subtest: plain top-level fail', 'not ok 3 - plain top-level fail', '  ---', "  type: 'test'", "  failureType: 'testCodeFailure'", "  error: '1 == 2'", "  code: 'ERR_ASSERTION'", "  name: 'AssertionError'", '  ...'
  ].join('\n')
  // A `before` that throws inside a describe, as Node v24.15.0 writes it: the suite is `hookFailed`, its tests `cancelledByParent`.
  const NODE24_HOOK_FAILED = [
    '# Subtest: suite with bad before',
    '    not ok 1 - a', '      ---', "      type: 'test'", "      failureType: 'cancelledByParent'", "      error: 'test did not finish before its parent and was cancelled'", "      code: 'ERR_TEST_FAILURE'", '      ...',
    '    not ok 2 - b', '      ---', "      type: 'test'", "      failureType: 'cancelledByParent'", "      error: 'test did not finish before its parent and was cancelled'", "      code: 'ERR_TEST_FAILURE'", '      ...',
    'not ok 1 - suite with bad before', '  ---', "  type: 'suite'", "  failureType: 'hookFailed'", "  error: 'no chromium'", "  code: 'ERR_TEST_FAILURE'", '  ...'
  ].join('\n')
  // A failing top-level deepEqual on an object with an exitCode key writes `exitCode:` in its own nested expected: and actual: lines.
  const NODE24_EXITCODE_ASSERT = [
    'not ok 1 - top-level deepEqual', '  ---', "  type: 'test'", "  failureType: 'testCodeFailure'", "  error: 'Expected values to be strictly deep-equal'", "  code: 'ERR_ASSERTION'",
    '  expected:', '    exitCode: 1', '  actual:', '    exitCode: 0', '  ...'
  ].join('\n')
  const tap = [
    'TAP version 13',
    '    ok 1 - passes',
    failure('    ', 'breaks "x"', 'testCodeFailure'),
    failure('    ', 'lone failure', 'testCodeFailure'),
    failure('', 'grp', 'subtestsFailed'),
    'ok 2 - live/b.live.mjs'
  ].join('\n')

  it('a test that hit the time limit is a failed check that names it, not an unrun suite', () => {
    assert.deepEqual(failedChecks(failure('    ', 'stuck on a promise', 'testTimeoutFailure')), { checks: ['stuck on a promise'], unrun: [], other: [] })
  })

  it('names each test that ran and failed, not the suites that failed because of it', () => {
    assert.deepEqual(failedChecks(tap), { checks: ['breaks "x"', 'lone failure'], unrun: [], other: [] })
  })

  it('counts a test cancelled by a failing before hook as unrun, not as a failure of SudokuPad', () => {
    const hook = [failure('    ', 'a', 'hookFailed'), failure('    ', 'b', 'hookFailed'), failure('', 'live/c.live.mjs', 'subtestsFailed')].join('\n')
    assert.deepEqual(failedChecks(hook), { checks: [], unrun: ['a', 'b'], other: [] })
  })

  it('counts a file that failed to load as unrun', () => {
    assert.deepEqual(failedChecks(NODE24_FILE_FAILED), { checks: [], unrun: ['broken.live.mjs'], other: [] })
  })

  it('counts a suite whose before hook threw as unrun and does not list its cancelled tests as unknown failures', () => {
    assert.deepEqual(failedChecks(NODE24_HOOK_FAILED), { checks: [], unrun: ['suite with bad before'], other: [] })
  })

  it('reads exitCode: only at the result block\'s own indent, not in an assertion\'s expected and actual', () => {
    assert.deepEqual(failedChecks(NODE24_EXITCODE_ASSERT), { checks: ['top-level deepEqual'], unrun: [], other: [] })
  })

  it('names a plain failing top-level test as a failed check, not as a file that did not run', () => {
    assert.deepEqual(failedChecks(NODE24_TOP_LEVEL_FAILED), { checks: ['plain top-level fail'], unrun: [], other: [] })
  })

  it('names a failure type it does not know, with the type, instead of dropping it', () => {
    assert.deepEqual(failedChecks(failure('    ', 'odd one', 'somethingNew')), { checks: [], unrun: [], other: ['odd one (somethingNew)'] })
    assert.deepEqual(failedChecks('not ok 1 - no type\n'), { checks: [], unrun: [], other: ['no type (no failure type)'] })
  })

  it('ignores a failing TODO test, and drops the escape TAP puts before a # in a name', () => {
    const mixed = [failure('    ', 'later \\# fix # TODO', 'testCodeFailure'), failure('    ', 'issue \\#5', 'testCodeFailure')].join('\n')
    assert.deepEqual(failedChecks(mixed), { checks: ['issue #5'], unrun: [], other: [] })
  })

  it('is empty for a green run', () => {
    assert.deepEqual(failedChecks('ok 1 - live/b.live.mjs\n'), { checks: [], unrun: [], other: [] })
  })
})

describe('issueFor', () => {
  it('names the version and every failing check', () => {
    const { title, body } = issueFor('0.612.0', { checks: ['one', 'two'], unrun: [] })
    assert.equal(title, 'Live tests fail in Chrome: the nightly full suite is red')
    assert.equal(issueFor('0.613.0', { checks: ['one'], unrun: [] }).title, title, 'one issue, whatever the version')
    assert.match(body, /0\.612\.0/)
    assert.match(body, /- one\n- two/)
  })

  it('has a comment for a later red night, naming the date and every failing check, which fileIssue posts on the open issue instead of filing another', () => {
    const { comment } = issueFor('0.612.0', { checks: ['one', 'two'], unrun: [] }, { now: Date.UTC(2026, 10, 22, 6, 30) })
    assert.match(comment, /^Red again on 2026-11-22, on SudokuPad 0\.612\.0\./)
    assert.match(comment, /- one\n- two/)
  })

  it('names each failure of a type the watch does not know, counted', () => {
    assert.match(issueFor('0.612.0', { checks: ['one'], unrun: [], other: ['x (odd)', 'y (odd)'] }).body, /2 failures of a type the watch does not know:\n\n- x \(odd\)\n- y \(odd\)/)
  })

  it('names what did not run', () => {
    assert.match(issueFor('0.612.0', { checks: ['one'], unrun: ['live/c.live.mjs'] }).body, /Did not run.*\n\n- live\/c\.live\.mjs/)
    assert.match(issueFor('0.612.0', { checks: ['one'], unrun: ['live/c.live.mjs'] }).body, /Did not run \(a file that failed to load or ended non-zero, /)
  })
})

describe('watch', () => {
  const NOW = Date.UTC(2026, 10, 7, 6, 17)
  const REAL_FAILURE = "    not ok 1 - the check\n      ---\n      failureType: 'testCodeFailure'\n      ...\n"
  const GREEN = '# tests 1678\n# pass 1678\n# fail 0\n'
  const harness = (over = {}) => {
    const calls = []
    const issues = []
    return {
      calls,
      issues,
      deps: {
        liveVersion: async () => '0.612.0',
        now: () => NOW,
        previousRunAt: async () => NOW - 24 * 60 * 60 * 1000,
        runSuite: async () => { calls.push('run'); return { ok: true, output: GREEN } },
        fileIssue: async (i) => { calls.push(`file:${i.title}`); issues.push(i) },
        ...over
      }
    }
  }

  it('runs the full suite every night, whatever the version, and is green when it passes', async () => {
    const { calls, deps } = harness()
    assert.equal(await watch(deps), 'green')
    assert.deepEqual(calls, ['run'])
  })

  it('files one issue naming the failing checks on red, with a comment for the nights after', async () => {
    const { calls, issues, deps } = harness({
      runSuite: async () => { calls.push('run'); return { ok: false, output: REAL_FAILURE } }
    })
    assert.equal(await watch(deps), 'red')
    assert.deepEqual(calls, ['run', 'file:Live tests fail in Chrome: the nightly full suite is red'])
    assert.equal(issues[0].once, true)
    assert.match(issues[0].comment, /Red again on 2026-11-07/)
  })

  it('files the red issue, not did-not-run, when the only failure is of a type the watch does not know', async () => {
    const { issues, deps } = harness({ runSuite: async () => ({ ok: false, output: "    not ok 1 - odd one\n      ---\n      failureType: 'somethingNew'\n      ...\n" }) })
    assert.equal(await watch(deps), 'red')
    assert.match(issues[0].body, /odd one \(somethingNew\)/)
  })

  it('throws when the red issue could not be filed, so the night is red in Actions as well', async () => {
    const { deps } = harness({
      runSuite: async () => ({ ok: false, output: REAL_FAILURE }),
      fileIssue: async () => { throw new Error('gh down') }
    })
    await assert.rejects(watch(deps), /gh down/)
  })

  it('files the did-not-run issue and reports it when the tests never ran', async () => {
    const { calls, issues, deps } = harness({ runSuite: async () => { calls.push('run'); return { ok: false, output: "    not ok 1 - a\n      ---\n      failureType: 'hookFailed'\n      ...\n" } } })
    assert.equal(await watch(deps), 'did-not-run')
    assert.equal(issues[0].once, true, 'filed once, not every night')
    assert.deepEqual(calls, ['run', `file:${didNotRunIssue('0.612.0', 'x').title}`])
  })

  it('reports a suite that exited 0 having run no tests as did-not-run, never as green (#1026)', async () => {
    for (const output of ['', '# tests 0\n# pass 0\n# fail 0\n', 'Could not find \'live/x.live.mjs\'\n']) {
      const { calls, issues, deps } = harness({ runSuite: async () => { calls.push('run'); return { ok: true, output } } })
      assert.equal(await watch(deps), 'did-not-run', JSON.stringify(output))
      assert.match(issues[0].body, /ran no tests/)
    }
  })

  it('files the did-not-run issue when the suite process itself could not start', async () => {
    const { calls, deps } = harness({ runSuite: async () => { throw new Error('spawn npm ENOENT') } })
    assert.equal(await watch(deps), 'did-not-run')
    assert.deepEqual(calls, [`file:${didNotRunIssue('0.612.0', 'x').title}`])
  })

  it('files the did-not-run issue when the version cannot be read, and runs nothing', async () => {
    const { calls, deps } = harness({ liveVersion: async () => { throw new Error('offline') } })
    assert.equal(await watch(deps), 'did-not-run')
    assert.deepEqual(calls, [`file:${didNotRunIssue('unknown', 'x').title}`])
  })

  it('files a red Firefox night as its own issue while the Chrome issue of the same checks is open (#1795)', async () => {
    const open = [issueFor('0.612.0', { checks: ['the check'], unrun: [] }).title]
    const created = []
    const gh = async (cmd, args) => {
      if (args[1] === 'list') return { ok: true, output: open.map((t, i) => `${i + 1}\t${t}`).join('\n') }
      created.push([args[1], args[args.indexOf('--title') + 1]])
      return { ok: true }
    }
    const { deps } = harness({ browser: 'firefox', runSuite: async () => ({ ok: false, output: REAL_FAILURE }), fileIssue: (i) => fileIssue(i, gh) })
    assert.equal(await watch(deps), 'red')
    assert.deepEqual(created, [['create', 'Live tests fail in Firefox: the nightly full suite is red']])
  })

  it('names Firefox in the did-not-run issue of every cause', async () => {
    for (const over of [
      { liveVersion: async () => { throw new Error('offline') } },
      { runSuite: async () => { throw new Error('spawn npm ENOENT') } },
      { runSuite: async () => ({ ok: true, output: '' }) },
      { previousRunAt: async () => 0 },
      { previousRunAt: async () => { throw new Error('gh run list failed') } }
    ]) {
      const { issues, deps } = harness({ browser: 'firefox', ...over })
      await watch(deps)
      assert.equal(issues[0].title, 'Watch did not run in Firefox: the live suite could not be checked')
    }
  })

  it('writes the skip summary of a green run and of a red one', async () => {
    /** @type {[boolean, string][]} */
    const nights = [[true, `ok 1 - a # SKIP why\n${GREEN}# skipped 1\n`], [false, `${REAL_FAILURE}ok 2 - a # SKIP why\n# tests 2\n# skipped 1\n`]]
    for (const [ok, output] of nights) {
      const written = []
      const { deps } = harness({ browser: 'firefox', runSuite: async () => ({ ok, output }), writeSummary: async (t) => { written.push(t) } })
      await watch(deps)
      assert.deepEqual(written, [skipSummary(output, 'firefox')])
      assert.match(written[0], /a: why/)
    }
  })

  it('files the red night when the job summary cannot be written', async (t) => {
    t.mock.method(console, 'error', () => {})
    const { issues, deps } = harness({ runSuite: async () => ({ ok: false, output: `${REAL_FAILURE}# tests 2\n` }), writeSummary: async () => { throw new Error('ENOSPC') } })
    assert.equal(await watch(deps), 'red')
    assert.equal(issues.length, 1)
  })

  describe('a night the workflow did not run (#1026)', () => {
    it('is reported when the run before this one is more than 36 hours old, and the suite still runs', async () => {
      const { calls, issues, deps } = harness({ previousRunAt: async () => NOW - MISSED_NIGHT_MS - 1 })
      assert.equal(await watch(deps), 'missed-night')
      assert.deepEqual(calls, [`file:${didNotRunIssue('0.612.0', 'x').title}`, 'run'])
      assert.match(issues[0].body, /no run of the watch between 2026-11-05/)
    })

    it('is not reported at exactly 36 hours, or when there is no earlier run to compare with', async () => {
      for (const previous of [NOW - MISSED_NIGHT_MS, null]) {
        const { calls, deps } = harness({ previousRunAt: async () => previous })
        assert.equal(await watch(deps), 'green')
        assert.deepEqual(calls, ['run'])
      }
    })

    it('stays red when the suite is red as well, with both issues filed', async () => {
      const { calls, deps } = harness({ previousRunAt: async () => 0, runSuite: async () => { calls.push('run'); return { ok: false, output: REAL_FAILURE } } })
      assert.equal(await watch(deps), 'red')
      assert.deepEqual(calls, [`file:${didNotRunIssue('0.612.0', 'x').title}`, 'run', 'file:Live tests fail in Chrome: the nightly full suite is red'])
    })

    it('carries a second failure of the same night as a comment on the issue the gap filed, so its cause is not lost (C3)', async () => {
      const { issues, deps } = harness({ previousRunAt: async () => 0, runSuite: async () => { throw new Error('spawn npm ENOENT') } })
      assert.equal(await watch(deps), 'did-not-run')
      assert.equal(issues.length, 2)
      assert.equal(issues[0].title, issues[1].title)
      assert.match(issues[1].comment, /spawn npm ENOENT/)
    })

    it('still runs the suite when the earlier run cannot be read, files the did-not-run issue and is not green (C5)', async () => {
      const { calls, issues, deps } = harness({ previousRunAt: async () => { throw new Error('gh run list failed') } })
      assert.equal(await watch(deps), 'did-not-run')
      assert.deepEqual(calls, [`file:${didNotRunIssue('0.612.0', 'x').title}`, 'run'])
      assert.match(issues[0].body, /gh run list failed/)
    })
  })
})

describe('exitCodeFor', () => {
  it('is 0 for a green night only: a red night, a night that did not run and a skipped night all exit 1', () => {
    assert.equal(exitCodeFor('green'), 0)
    for (const outcome of ['red', 'did-not-run', 'missed-night']) assert.equal(exitCodeFor(outcome), 1, outcome)
  })
})

describe('testsRan', () => {
  it('reads the count of the TAP summary, and is 0 for output with none', () => {
    assert.equal(testsRan('x\n# tests 1678\n# pass 1678\n'), 1678)
    assert.equal(testsRan('# tests 0\n'), 0)
    assert.equal(testsRan('Could not find x'), 0)
    assert.equal(testsRan('    # tests 9\n'), 0, 'a nested line is not the summary')
  })
})

describe('previousRunAt', () => {
  const ENV = { GITHUB_ACTIONS: 'true', GITHUB_RUN_ID: '300' }
  const list = (rows) => async (cmd, args) => ({ ok: true, output: rows.map(([id, at]) => `${id}\t${at}`).join('\n'), args })

  it('is the newest run other than this one', async () => {
    assert.equal(await previousRunAt(ENV, list([[300, '2026-11-07T06:17:00Z'], [299, '2026-11-06T06:20:00Z'], [298, '2026-11-05T06:19:00Z']])), Date.parse('2026-11-06T06:20:00Z'))
  })

  it('is null with no other run, and off Actions, where nothing is asked', async () => {
    assert.equal(await previousRunAt(ENV, list([[300, '2026-11-07T06:17:00Z']])), null)
    assert.equal(await previousRunAt({}, async () => { throw new Error('asked') }), null)
  })

  it('throws when gh fails, and when a time does not parse, rather than reading either as no gap', async () => {
    await assert.rejects(previousRunAt(ENV, async () => ({ ok: false, output: '' })), /gh run list failed/)
    await assert.rejects(previousRunAt(ENV, list([[299, 'not a time']])), /does not parse/)
  })
})

describe('the issue titles and bodies name their browser (#1795)', () => {
  const failed = { checks: ['one'], unrun: [] }

  it('names Chrome and Firefox in the red-suite and did-not-run titles, so each browser has its own dedupe key', () => {
    assert.equal(issueFor('0.612.0', failed, { browser: 'chromium' }).title, 'Live tests fail in Chrome: the nightly full suite is red')
    assert.equal(issueFor('0.612.0', failed, { browser: 'firefox' }).title, 'Live tests fail in Firefox: the nightly full suite is red')
    assert.equal(didNotRunIssue('0.612.0', 'x', { browser: 'chromium' }).title, 'Watch did not run in Chrome: the live suite could not be checked')
    assert.equal(didNotRunIssue('0.612.0', 'x', { browser: 'firefox' }).title, 'Watch did not run in Firefox: the live suite could not be checked')
  })

  it('tells how to run a red Firefox check, and blames a missing Firefox rather than Chromium', () => {
    const red = issueFor('0.612.0', failed, { browser: 'firefox' })
    assert.match(red.body, /`LIVE_BROWSER=firefox npm run test:live` is red/)
    assert.match(issueFor('0.612.0', failed).body, /^`npm run test:live` is red/)
    assert.match(didNotRunIssue('0.612.0', 'x', { browser: 'firefox' }).body, /no Firefox/)
  })

  it('files the did-not-run issue of watch.yml under the same title, in the job of that browser, so the open-issue check matches across the two', () => {
    const yml = readFileSync(new URL('../.github/workflows/watch.yml', import.meta.url), 'utf8')
    const [chrome, firefox] = yml.split('\n  watch-firefox:\n')
    assert.ok(chrome.includes(`title: '${didNotRunIssue('x', 'y', { browser: 'chromium' }).title}'`))
    assert.ok(firefox.includes(`title: '${didNotRunIssue('x', 'y', { browser: 'firefox' }).title}'`))
  })
})

describe('skipSummary', () => {
  const tap = [
    '# Subtest: suite \\# one',
    'ok 1 - suite \\# one # SKIP Chromium only: zoom keys',
    '  ---',
    "  type: 'suite'",
    '  ...',
    '    ok 1 - a \\# it # SKIP why \\#5',
    '      ---',
    "      type: 'test'",
    '      ...',
    '    ok 2 - bare # SKIP',
    '    ok 3 - later # TODO \\#9',
    '    ok 4 - ran',
    '# tests 4',
    '# skipped 2'
  ].join('\n')

  it('gives the count of skipped tests, the whole suites skipped beside it, and each skip line with its reason', () => {
    const summary = skipSummary(tap, 'firefox')
    assert.match(summary, /^### Skipped in Firefox\n\n2 tests skipped, and 1 whole suite \(its tests are not in that count\)\./)
    assert.match(summary, /```text\nsuite # one \(whole suite\): Chromium only: zoom keys\na # it: why #5\nbare\n```/)
    assert.doesNotMatch(summary, /later|ran/)
  })

  it('says 0 for a run that skipped nothing, with no list', () => {
    const summary = skipSummary('ok 1 - a\n# tests 1\n# skipped 0\n', 'chromium')
    assert.match(summary, /^### Skipped in Chrome\n\n0 tests skipped\.\n$/)
  })

  it('says the count is unknown for a run with no test summary', () => {
    assert.match(skipSummary('Could not find x', 'chromium'), /unknown/)
  })
})

describe('every issue body the watch files ends with its Blocked by section (#805)', () => {
  const end = '\n\n## Blocked by\n\n- None — can start immediately.'
  const tail = (body) => body.slice(-end.length)
  it('ends the failing-checks issue and the did-not-run issue with it', () => {
    assert.equal(tail(issueFor('0.612.0', { checks: ['one'], unrun: ['a'] }).body), end)
    assert.equal(tail(didNotRunIssue('0.612.0', 'no Chromium').body), end)
  })
})

describe('didNotRunIssue', () => {
  it('has a title that does not blame SudokuPad and is the same every night, so one open issue is enough', () => {
    const a = didNotRunIssue('0.612.0', 'no Chromium')
    const b = didNotRunIssue('0.613.0', 'other')
    assert.equal(a.title, b.title)
    assert.match(a.title, /did not run/i)
    assert.equal(a.once, true)
    assert.match(a.body, /no Chromium/)
    assert.match(a.body, /0\.612\.0/)
  })

  it('does not blame the machine or SudokuPad, and has a comment naming the cause for a later night that finds the issue open', () => {
    const { body, comment } = didNotRunIssue('0.612.0', 'no run of the watch since Tuesday', { now: Date.UTC(2026, 10, 22) })
    assert.match(body, /GitHub not starting a scheduled run/)
    assert.match(comment, /^Again on 2026-11-22: no run of the watch since Tuesday/)
  })
})
