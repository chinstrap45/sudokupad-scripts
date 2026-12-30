import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileIssue } from './issues.mjs'
import { liveFilesIn } from './run-live.mjs'
import { didNotRunIssue, exitCodeFor, failedNames, issueFor, loaded, MISSED_NIGHT_MS, previousRunAt, readParts, skipSummary, slippedIssue, slipSummary, suiteEnv, suiteRunEnv, watch, writePart } from './watch.mjs'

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

  it('is what the suite runs with, beside its refresh and timing-gate settings', () => {
    assert.deepEqual(suiteRunEnv({ XDG_CACHE_HOME: '/x/cache' }, '/home/u', 'linux'), {
      XDG_CACHE_HOME: '/x/cache', PLAYWRIGHT_BROWSERS_PATH: '/home/u/.cache/ms-playwright', LIVE_REFRESH: '1', LIVE_TIMING: '1', LIVE_WINDOW: '1'
    })
  })

  it('adds nothing when XDG_CACHE_HOME is unset or empty, or off Linux', () => {
    assert.equal('PLAYWRIGHT_BROWSERS_PATH' in suiteEnv({}, '/home/u', 'linux'), false)
    assert.equal('PLAYWRIGHT_BROWSERS_PATH' in suiteEnv({ XDG_CACHE_HOME: '' }, '/home/u', 'linux'), false)
    assert.equal('PLAYWRIGHT_BROWSERS_PATH' in suiteEnv({ XDG_CACHE_HOME: '/x/cache' }, '/home/u', 'darwin'), false)
  })
})

/** @param {string} name @param {import('./run-live.mjs').Failure['kind']} [kind] @param {string} [error] */
const failure = (name, kind = 'check', error = 'red') => ({ name, path: `suite ${name}`, kind, error })

describe('failedNames', () => {
  it('sorts the names of every file into failed checks, what did not run and what is not known', () => {
    assert.deepEqual(failedNames([[failure('one'), failure('hook', 'unrun')], [failure('odd (somethingNew)', 'other'), failure('two')]]), { checks: ['one', 'two'], unrun: ['hook'], other: ['odd (somethingNew)'] })
  })
})

describe('loaded', () => {
  it('is false only for a file whose one failure is its own, so a failed check and a failed hook get a second run', () => {
    const own = { ...failure('live/a.live.mjs', 'unrun'), path: 'live/a.live.mjs' }
    assert.equal(loaded([own], 'live/a.live.mjs'), false)
    assert.equal(loaded([failure('hook', 'unrun')], 'live/a.live.mjs'), true)
    assert.equal(loaded([failure('one'), own], 'live/a.live.mjs'), true)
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
  // What `readParts` returns: `failed` by file, `slipped` with each one's file, `skipped` of the first run.
  const suite = ({ failed = {}, slipped = [], skipped = [] } = {}) => ({ skipped, failed: new Map(Object.entries(failed)), slipped })
  const GREEN = suite()
  const RED = suite({ failed: { 'live/a.live.mjs': [failure('the check')] } })
  const SLIPPED = suite({ slipped: [{ ...failure('slow check', 'check', 'Expected `1` to be 2'), file: 'live/b.live.mjs' }] })
  const SLIP_TITLE = 'Live tests passed the second time in Chrome: checks of the nightly full suite that failed once'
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
        readSuite: async () => { calls.push('run'); return GREEN },
        fileIssue: async (i) => { calls.push(`file:${i.title}`); issues.push(i) },
        ...over
      }
    }
  }

  it('reads the suite every night, whatever the version, and is green when it passed', async () => {
    const { calls, deps } = harness()
    assert.equal(await watch(deps), 'green')
    assert.deepEqual(calls, ['run'])
  })

  it('files one issue naming the failing checks on red, with a comment for the nights after', async () => {
    const { calls, issues, deps } = harness({
      readSuite: async () => { calls.push('run'); return RED }
    })
    assert.equal(await watch(deps), 'red')
    assert.deepEqual(calls, ['run', 'file:Live tests fail in Chrome: the nightly full suite is red'])
    assert.equal(issues[0].once, true)
    assert.match(issues[0].comment, /Red again on 2026-11-07/)
  })

  it('files the red issue, not did-not-run, when the only failure is of a type the watch does not know', async () => {
    const { issues, deps } = harness({ readSuite: async () => suite({ failed: { 'live/a.live.mjs': [failure('odd one (somethingNew)', 'other')] } }) })
    assert.equal(await watch(deps), 'red')
    assert.match(issues[0].body, /odd one \(somethingNew\)/)
  })

  it('throws when the red issue could not be filed, so the night is red in Actions as well', async () => {
    const { deps } = harness({
      readSuite: async () => RED,
      fileIssue: async () => { throw new Error('gh down') }
    })
    await assert.rejects(watch(deps), /gh down/)
  })

  it('files the did-not-run issue and reports it when the tests never ran', async () => {
    const { calls, issues, deps } = harness({ readSuite: async () => { calls.push('run'); return suite({ failed: { 'live/a.live.mjs': [failure('a', 'unrun')] } }) } })
    assert.equal(await watch(deps), 'did-not-run')
    assert.equal(issues[0].once, true, 'filed once, not every night')
    assert.deepEqual(calls, ['run', `file:${didNotRunIssue('0.612.0', 'x').title}`])
  })

  it('is green when a check passed the second time, and files it with its first error and the run (#2253)', async (t) => {
    const { issues, deps } = harness({ readSuite: async () => SLIPPED })
    const env = { ...process.env }
    t.after(() => { process.env = env })
    process.env = { ...env, GITHUB_RUN_ID: '7', GITHUB_SERVER_URL: 'https://github.com', GITHUB_REPOSITORY: 'o/r', TESTED_COMMIT: 'abc' }
    assert.equal(await watch(deps), 'green')
    assert.deepEqual(issues.map((i) => i.title), [SLIP_TITLE])
    for (const text of [issues[0].body, issues[0].comment]) {
      assert.match(text, /- slow check \(`live\/b\.live\.mjs`\)\n {2}First run: `Expected '1' to be 2`/)
      assert.match(text, /https:\/\/github\.com\/o\/r\/actions\/runs\/7, on commit abc/)
    }
    for (const { body, comment } of [issueFor('0.612.0', { checks: ['one'], unrun: [] }), didNotRunIssue('0.612.0', 'x')]) {
      for (const text of [body, comment]) assert.match(text, /actions\/runs\/7, on commit abc/)
    }
    assert.match(issues[0].body, /can also be a real bug in a script.*#2242/)
    assert.match(issues[0].comment, /^Again on 2026-11-07, on SudokuPad 0\.612\.0/)
  })

  it('comments on the open issue of its browser on a later night, and files the other browser\'s apart (#2253)', async () => {
    const calls = []
    const gh = async (cmd, args) => {
      if (args[1] === 'list') return { ok: true, output: `12\t${SLIP_TITLE}` }
      calls.push(args.slice(1, 3))
      return { ok: true }
    }
    for (const browser of /** @type {const} */ (['chromium', 'firefox'])) await watch(harness({ browser, readSuite: async () => SLIPPED, fileIssue: (i) => fileIssue(i, gh) }).deps)
    assert.deepEqual(calls, [['comment', '12'], ['create', '--repo']])
  })

  it('files what failed twice, or did not run, first and the checks that passed the second time beside it (#2253)', async () => {
    const { slipped } = SLIPPED
    for (const [outcome, title, kind] of /** @type {const} */ ([['red', 'Live tests fail in Chrome: the nightly full suite is red', 'check'], ['did-not-run', didNotRunIssue('0.612.0', 'x').title, 'unrun']])) {
      const { issues, deps } = harness({ readSuite: async () => suite({ failed: { 'live/a.live.mjs': [failure('broken', kind)] }, slipped }) })
      assert.equal(await watch(deps), outcome)
      assert.deepEqual(issues.map((i) => i.title), [title, SLIP_TITLE])
      assert.doesNotMatch(issues[0].body, /slow check/)
      assert.doesNotMatch(issues[1].body, /broken/)
    }
  })

  it('files the did-not-run issue when the version cannot be read, and still files what the parts found', async () => {
    const offline = { liveVersion: async () => { throw new Error('offline') } }
    const { calls, deps } = harness(offline)
    assert.equal(await watch(deps), 'did-not-run')
    assert.deepEqual(calls, [`file:${didNotRunIssue('unknown', 'x').title}`, 'run'])
    const red = harness({ ...offline, readSuite: async () => RED })
    assert.equal(await watch(red.deps), 'red')
    assert.match(red.issues[1].body, /- the check/)
  })

  it('files a red Firefox night as its own issue while the Chrome issue of the same checks is open (#1795)', async () => {
    const open = [issueFor('0.612.0', { checks: ['the check'], unrun: [] }).title]
    const created = []
    const gh = async (cmd, args) => {
      if (args[1] === 'list') return { ok: true, output: open.map((t, i) => `${i + 1}\t${t}`).join('\n') }
      created.push([args[1], args[args.indexOf('--title') + 1]])
      return { ok: true }
    }
    const { deps } = harness({ browser: 'firefox', readSuite: async () => RED, fileIssue: (i) => fileIssue(i, gh) })
    assert.equal(await watch(deps), 'red')
    assert.deepEqual(created, [['create', 'Live tests fail in Firefox: the nightly full suite is red']])
  })

  it('names Firefox in the did-not-run issue of every cause', async () => {
    for (const over of [
      { liveVersion: async () => { throw new Error('offline') } },
      { readSuite: async () => suite({ failed: { 'live/a.live.mjs': [failure('a', 'unrun')] } }) },
      { previousRunAt: async () => 0 },
      { previousRunAt: async () => { throw new Error('gh run list failed') } }
    ]) {
      const { issues, deps } = harness({ browser: 'firefox', ...over })
      await watch(deps)
      assert.equal(issues[0].title, 'Watch did not run in Firefox: the live suite could not be checked')
    }
  })

  it('writes to the job summary what a green run and a red one skipped, and which checks passed the second time', async () => {
    const skipped = [{ name: 'a', suite: false, reason: 'why' }]
    const { slipped } = SLIPPED
    for (const failed of [{}, { 'live/a.live.mjs': [failure('broken')] }]) {
      const written = []
      const { deps } = harness({ browser: 'firefox', readSuite: async () => suite({ failed, skipped, slipped }), writeSummary: async (t) => { written.push(t) } })
      await watch(deps)
      assert.equal(written.length, 1)
      assert.match(written[0], /### Skipped in Firefox\n\n1 test skipped\.\n\n```text\na: why\n```/)
      assert.match(written[0], /### Passed the second time in Firefox\n\n```text\nlive\/b\.live\.mjs: slow check\n```/)
    }
    assert.equal(slipSummary([], 'firefox'), '')
  })

  it('files the red night when the job summary cannot be written', async (t) => {
    t.mock.method(console, 'error', () => {})
    const { issues, deps } = harness({ readSuite: async () => RED, writeSummary: async () => { throw new Error('ENOSPC') } })
    assert.equal(await watch(deps), 'red')
    assert.equal(issues.length, 1)
  })

  describe('a night the workflow did not run (#1026)', () => {
    it('is reported when the run before this one is more than 36 hours old, and the suite is still reported', async () => {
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
      const { calls, deps } = harness({ previousRunAt: async () => 0, readSuite: async () => { calls.push('run'); return RED } })
      assert.equal(await watch(deps), 'red')
      assert.deepEqual(calls, [`file:${didNotRunIssue('0.612.0', 'x').title}`, 'run', 'file:Live tests fail in Chrome: the nightly full suite is red'])
    })

    it('carries a second failure of the same night as a comment on the issue the gap filed, so its cause is not lost (C3)', async () => {
      const { issues, deps } = harness({ previousRunAt: async () => 0, readSuite: async () => suite({ failed: { 'part 1 of 2': [failure('part 1 of 2 gave no result', 'unrun')] } }) })
      assert.equal(await watch(deps), 'did-not-run')
      assert.equal(issues.length, 2)
      assert.equal(issues[0].title, issues[1].title)
      assert.match(issues[1].comment, /part 1 of 2 gave no result/)
    })

    it('still reports the suite when the earlier run cannot be read, files the did-not-run issue and is not green (C5)', async () => {
      const { calls, issues, deps } = harness({ previousRunAt: async () => { throw new Error('gh run list failed') } })
      assert.equal(await watch(deps), 'did-not-run')
      assert.deepEqual(calls, [`file:${didNotRunIssue('0.612.0', 'x').title}`, 'run'])
      assert.match(issues[0].body, /gh run list failed/)
    })
  })
})

describe('writePart and readParts', () => {
  const part = (over = {}) => ({ first: { failed: new Map(), seconds: {}, tests: ['suite a'], skipped: [] }, failed: new Map(), slipped: [], ...over })
  const skipped = [{ name: 's', suite: false, reason: 'why' }]
  const partOne = part({ first: { ...part().first, skipped }, failed: new Map([['live/a.live.mjs', [failure('a')]]]) })
  const partTwo = part({ slipped: [{ ...failure('b'), file: 'live/b.live.mjs' }] })
  const inDir = async (check) => {
    const dir = await mkdtemp(join(tmpdir(), 'watch-parts-'))
    try { await check(join(dir, 'results')) } finally { await rm(dir, { recursive: true }) }
  }

  it('runs every live file in exactly one part, a file that did not load once, and joins the results into one of the browser (#2268)', () => inDir(async (dir) => {
    const ran = []
    const runAs = (result) => async (files, { again }) => { ran.push(...files); assert.equal(again, loaded); return result }
    assert.equal(await writePart(dir, '1/2', runAs(partOne)), false)
    assert.equal(await writePart(dir, '2/2', runAs(partTwo)), true)
    assert.deepEqual(ran.sort(), liveFilesIn())
    assert.deepEqual(await readParts(dir, 2), { skipped, failed: partOne.failed, slipped: partTwo.slipped })
  }))

  it('names a part that wrote nothing, or passed and ran no tests, as not run beside what the others found, so the night is never green (#1026, #2268)', () => inDir(async (dir) => {
    await writePart(dir, '1/3', async () => partOne)
    await writePart(dir, '2/3', async () => part({ first: { ...part().first, tests: [] } }))
    const { checks, unrun } = failedNames((await readParts(dir, 3)).failed.values())
    assert.deepEqual(checks, ['a'])
    assert.equal(unrun[0], 'part 2 of 3: it passed but ran no tests')
    assert.match(unrun[1], /^part 3 of 3: its result could not be read: ENOENT/)
    assert.equal(unrun.length, 2)
  }))

  it('does not read a part of another split', () => inDir(async (dir) => {
    await writePart(dir, '1/2', async () => partTwo)
    assert.equal((await readParts(dir, 1)).failed.size, 1)
  }))
})

describe('exitCodeFor', () => {
  it('is 0 for a green night only: a red night, a night that did not run and a skipped night all exit 1', () => {
    assert.equal(exitCodeFor('green'), 0)
    for (const outcome of ['red', 'did-not-run', 'missed-night']) assert.equal(exitCodeFor(outcome), 1, outcome)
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
})

describe('skipSummary', () => {
  it('gives the count of skipped tests, the whole suites skipped beside it, and each skip with its reason', () => {
    const summary = skipSummary([{ name: 'suite # one', suite: true, reason: 'Chromium only: zoom keys' }, { name: 'a # it', suite: false, reason: 'why #5' }, { name: 'bare', suite: false, reason: '' }], 'firefox')
    assert.match(summary, /^### Skipped in Firefox\n\n2 tests skipped, and 1 whole suite \(its tests are not in that count\)\./)
    assert.match(summary, /```text\nsuite # one \(whole suite\): Chromium only: zoom keys\na # it: why #5\nbare\n```/)
  })

  it('says 0 for a run that skipped nothing, with no list', () => {
    assert.match(skipSummary([], 'chromium'), /^### Skipped in Chrome\n\n0 tests skipped\.\n$/)
  })
})

describe('every issue body the watch files ends with its Blocked by section (#805)', () => {
  const end = '\n\n## Blocked by\n\n- None — can start immediately.'
  const tail = (body) => body.slice(-end.length)
  it('ends each of the three issues with it', () => {
    assert.equal(tail(issueFor('0.612.0', { checks: ['one'], unrun: ['a'] }).body), end)
    assert.equal(tail(didNotRunIssue('0.612.0', 'no Chromium').body), end)
    assert.equal(tail(slippedIssue('0.612.0', [{ ...failure('one'), file: 'live/a.live.mjs' }]).body), end)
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
