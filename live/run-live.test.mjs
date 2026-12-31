// Blind to the live files themselves: that they pass on GitHub is CI's `live` job to show.
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { throwawayRepo } from '../test/throwaway-repo.js'
import { changedLiveFiles, failureOf, liveFilesIn, partOf, runPart } from './run-live.mjs'

const ROOT = fileURLToPath(new URL('..', import.meta.url))

describe('partOf', () => {
  it('evens the parts by time, each part longest first', () => {
    const seconds = { a: 1, b: 50, c: 30, d: 25, e: 4 }
    assert.deepEqual(partOf(Object.keys(seconds), seconds, 1, 2), ['b', 'e', 'a'])
    assert.deepEqual(partOf(Object.keys(seconds), seconds, 2, 2), ['c', 'd'])
  })

  it('counts a file with no time as the longest, so it starts first', () => {
    assert.deepEqual(partOf(['new', 'a', 'b'], { a: 9, b: 30 }, 1, 1), ['new', 'b', 'a'])
  })

  it('puts every live file, one with no time among them, in exactly one part', () => {
    const files = [...liveFilesIn(), 'live/new.live.mjs']
    assert.ok(files.length > 100)
    const parts = [1, 2, 3, 4].flatMap((k) => partOf(files, { [files[0]]: 9, [files[1]]: 3 }, k, 4))
    assert.deepEqual(parts.sort(), files.sort())
  })
})

describe('changedLiveFiles', () => {
  it('is the live files added or edited since the branch left the ref, and nothing a changed helper, script or lib/ module touches', (t) => {
    const { dir, git, put } = throwawayRepo(t)
    const commit = () => { git('add', '-A'); git('commit', '-q', '-m', 'x') }
    for (const f of ['live/kept.live.mjs', 'live/a/edited.live.mjs', 'live/gone.live.mjs', 'live/old.live.mjs', 'live/theirs.live.mjs', 'lib/settings-dialog.js', 'live/session.mjs']) put(f, `${f}\n`)
    commit()
    git('checkout', '-q', '-b', 'work')
    for (const f of ['live/a/edited.live.mjs', 'lib/settings-dialog.js', 'live/session.mjs']) put(f, 'changed\n')
    git('rm', '-q', 'live/gone.live.mjs')
    git('mv', 'live/old.live.mjs', 'live/moved.live.mjs')
    commit()
    git('checkout', '-q', 'base')
    put('live/theirs.live.mjs', 'changed on the base\n')
    commit()
    git('checkout', '-q', 'work')
    put('live/a/untracked.live.mjs', 'new\n')
    assert.deepEqual(changedLiveFiles('base', dir), ['live/a/edited.live.mjs', 'live/a/untracked.live.mjs', 'live/moved.live.mjs'])
  })

  it('throws on a ref git does not know, rather than saying nothing changed', () => {
    assert.throws(() => changedLiveFiles('no-such-ref'))
  })
})

describe('failureOf', () => {
  it('sorts what ran and failed from what did not run, passes over a suite that failed through its tests, and names a type it does not know', () => {
    const kinds = (of, ...types) => types.map((type) => failureOf({ name: 'x', type, of })?.kind ?? null)
    assert.deepEqual(kinds('test', 'testCodeFailure', 'testTimeoutFailure', 'subtestsFailed', 'hookFailed', 'cancelledByParent'), ['check', 'check', 'check', 'unrun', null])
    assert.deepEqual(kinds('suite', 'hookFailed', 'subtestsFailed'), ['unrun', null])
    assert.deepEqual(kinds('file', 'testCodeFailure', 'testTimeoutFailure', undefined), ['unrun', 'check', 'unrun'])
    assert.deepEqual(failureOf({ name: 'odd', type: 'somethingNew', of: 'test' }), { kind: 'other', name: 'odd (somethingNew)' })
    assert.deepEqual(failureOf({ name: 'odd', type: undefined, of: 'test' }), { kind: 'other', name: 'odd (no failure type)' })
  })
})

describe('runFiles', () => {
  const BODIES = {
    passes: "test('fine', () => {}); test('later', { todo: true }, () => { throw new Error('not yet') })",
    'fails-a-check': "test.describe('group', () => { test('broken', () => { throw new Error('red') }) }); test('later', { todo: true }, () => { throw new Error('not yet') })",
    'fails-in-a-helper': "const { shared } = await import('./helper.mjs'); shared()",
    'fails-a-subtest': "test('outer', async (t) => { await t.test('inner', () => { throw new Error('red') }) })",
    'fails-a-hook': "test.describe('group', () => { test.before(() => { throw new Error('no browser') }); test('inside', () => {}) })",
    'does-not-load': "import './not-there.mjs'",
    skips: "test('why not', { skip: 'slow' }, () => {}); test.describe.skip('whole', () => { test('inside', () => {}) }); test('ran', () => {})",
    'exits-non-zero': "test('fine', () => {}); process.on('exit', () => { process.exitCode = 1 })"
  }

  // What `runFiles` answers for `names` of BODIES, in a process of its own with `context` as NODE_TEST_CONTEXT.
  const resultOf = (t, names, { context, ...options } = /** @type {{ context?: string, only?: string[] }} */ ({})) => {
    const { dir, put } = throwawayRepo(t)
    put('helper.mjs', "import test from 'node:test'\nexport const shared = () => { test('from a helper', () => { throw new Error('red') }) }\n")
    for (const name of names) put(`${name}.mjs`, `import test from 'node:test'\n${BODIES[name]}\n`)
    const files = names.map((name) => relative(ROOT, join(dir, `${name}.mjs`)))
    put('driver.mjs', `const { runFiles } = await import(${JSON.stringify(new URL('./run-live.mjs', import.meta.url).href)})
      const { failed, seconds, tests, skipped } = await runFiles(${JSON.stringify(files)}, ${JSON.stringify(options)})
      console.log('\\nRESULT ' + JSON.stringify({ failed: [...failed], timed: Object.keys(seconds).length, tests, skipped }))`)
    const { stdout, stderr } = spawnSync(process.execPath, [join(dir, 'driver.mjs')], { env: { ...process.env, NODE_TEST_CONTEXT: context }, encoding: 'utf8' })
    const { failed, timed, tests, skipped } = JSON.parse(/^RESULT (.*)$/m.exec(stdout)?.[1] ?? assert.fail(stderr))
    const bare = (path) => path.replace(/.*\//, '')
    return { failed: Object.fromEntries(failed.map(([file, failures]) => [bare(file), failures.map((f) => [bare(f.name), f.kind])])), failures: failed.flatMap(([, f]) => f), timed, tests, skipped, stdout }
  }

  it('names each failed file with its failures: a failed check is one that ran, and a failed hook, a file that does not load and one that exits non-zero did not run', (t) => {
    const { failed, timed, stdout } = resultOf(t, Object.keys(BODIES))
    assert.deepEqual(failed, {
      'fails-a-check.mjs': [['broken', 'check']],
      'fails-in-a-helper.mjs': [['from a helper', 'check']],
      'fails-a-subtest.mjs': [['inner', 'check'], ['outer', 'check']],
      'fails-a-hook.mjs': [['group', 'unrun']],
      'does-not-load.mjs': [['does-not-load.mjs', 'unrun']],
      'exits-non-zero.mjs': [['exits-non-zero.mjs', 'unrun']]
    })
    assert.ok(timed >= 5, 'each file that loaded is timed')
    assert.match(stdout, /✖ broken/, 'the checks are printed')
  })

  it('counts a file that never ran as failed: Node skips every file, with no failure, when it takes the run for one inside a test', (t) => {
    assert.deepEqual(resultOf(t, ['passes'], { context: 'child' }).failed, { 'passes.mjs': [['passes.mjs', 'unrun']] })
  })

  it('gives each test its path and a failure its error, and lists what was skipped', (t) => {
    const { tests, failures, skipped } = resultOf(t, ['fails-a-check', 'skips'])
    assert.deepEqual(tests, ['group broken', 'later', 'why not', 'ran'])
    assert.deepEqual(failures.map(({ path, error }) => ({ path, error })), [{ path: 'group broken', error: 'red' }])
    assert.deepEqual(skipped, [{ name: 'why not', suite: false, reason: 'slow' }, { name: 'whole', suite: true, reason: '' }])
  })

  it('runs only the tests whose path matches', (t) => {
    assert.deepEqual(resultOf(t, ['fails-a-check'], { only: ['(?:^| )later$'] }).tests, ['later'])
  })
})

describe('runFiles told to stop', () => {
  // A process that takes no notice of SIGTERM, in a process group of its own as Playwright starts a browser. It and the loops below end long after the test, so a red one leaves nothing behind.
  const STUBBORN = "process.on('SIGTERM', () => {}); require('node:fs').writeFileSync(process.argv[1], String(process.pid)); setTimeout(() => {}, 40000)"
  const isRunning = (pid) => /^[^Z\s]/.test(spawnSync('ps', ['-o', 'stat=', '-p', String(pid)], { encoding: 'utf8' }).stdout)

  it('ends the file, one that never yields too, and what it started, and leaves another run of the same file alone', { timeout: 60000 }, async (t) => {
    const { dir, put } = throwawayRepo(t)
    put('shared.mjs', `import { existsSync, readFileSync, writeFileSync } from 'node:fs'
      const at = (name) => ${JSON.stringify(`${dir}/`)} + name
      export const PID = at('pid')
      export const has = (name) => existsSync(at(name)) && readFileSync(at(name), 'utf8') !== ''
      export const say = (name) => writeFileSync(at(name), 'x')
      export const until = async (name) => { for (const end = Date.now() + 40000; !has(name) && Date.now() < end;) await new Promise((resolve) => setTimeout(resolve, 20)) }`)
    // The first run of it starts a process and does not yield again; the second ends once it is let go.
    put('stuck.mjs', `import test from 'node:test'
      import { spawn } from 'node:child_process'
      import { has, PID, say, until } from './shared.mjs'
      test('stuck', async () => {
        if (has('pid')) { say('second-runs'); return until('let-go') }
        spawn(process.execPath, ['-e', ${JSON.stringify(STUBBORN)}, PID], { detached: true, stdio: 'ignore' })
        for (const end = Date.now() + 40000; Date.now() < end;);
      })`)
    put('driver.mjs', `import { say, until } from './shared.mjs'
      const { runFiles } = await import(${JSON.stringify(new URL('./run-live.mjs', import.meta.url).href)})
      const file = ${JSON.stringify(relative(ROOT, join(dir, 'stuck.mjs')))}
      const stop = new AbortController()
      const first = runFiles([file], { signal: stop.signal, write: () => {} })
      await until('pid')
      const second = runFiles([file], { write: () => {} })
      await until('second-runs')
      stop.abort()
      const stopped = await first
      say('let-go')
      console.log('RESULT ' + JSON.stringify([[...stopped.failed.values()].flat().map((f) => f.kind), (await second).failed.size]))`)
    const { stdout, stderr } = spawnSync(process.execPath, [join(dir, 'driver.mjs')], { env: { ...process.env, NODE_TEST_CONTEXT: undefined }, encoding: 'utf8', timeout: 30000 })
    const pid = Number(readFileSync(join(dir, 'pid'), 'utf8'))
    t.after(() => { if (isRunning(pid)) process.kill(pid, 'SIGKILL') })
    assert.deepEqual(JSON.parse(/^RESULT (.*)$/m.exec(stdout)?.[1] ?? assert.fail(`no result: ${stderr}`)), [['unrun'], 0])
    assert.equal(isRunning(pid), false, 'what the file started is gone')
  })
})

describe('runPart', () => {
  const failure = (name, kind = /** @type {'check' | 'unrun'} */ ('check')) => ({ name, path: `suite ${name}`, kind, error: 'red' })
  // `outcomes`: the failures of each run in turn, by file.
  const part = async (outcomes, { again = undefined, reported = ['suite one', 'suite two', 'suite three', 'suite four'] } = {}) => {
    const ran = []
    const lines = []
    const runOnce = async (files) => { ran.push(files); return { failed: new Map(Object.entries(outcomes.shift())), seconds: {}, tests: reported, skipped: [] } }
    const { failed, slipped } = await runPart(['a', 'b'], { runOnce, log: (line) => lines.push(line), again })
    return { failed: Object.fromEntries([...failed].map(([file, f]) => [file, f.map(({ name }) => name)])), slipped: slipped.map(({ file, name }) => [file, name]), ran, log: lines.join('\n') }
  }

  it('runs a green part once', async () => {
    const { failed, slipped, ran, log } = await part([{}])
    assert.deepEqual({ failed, slipped }, { failed: {}, slipped: [] })
    assert.deepEqual(ran, [['a', 'b']])
    assert.doesNotMatch(log, /second run/)
    assert.doesNotMatch(log, /::warning/)
  })

  it('runs only the failed file again, and is green naming its check when it then passes', async () => {
    const { failed, slipped, ran, log } = await part([{ b: [failure('slow check')] }, {}])
    assert.deepEqual({ failed, slipped }, { failed: {}, slipped: [['b', 'slow check']] })
    assert.deepEqual(ran, [['a', 'b'], ['b']])
    assert.match(log, /^needed a second run: b: slow check$/m)
    assert.match(log, /^::warning title=Needed a second run::b: slow check$/m)
  })

  it('is red when a file fails twice, naming the check that failed the second time and, apart, the one that then passed', async () => {
    const { failed, slipped, ran, log } = await part([{ a: [failure('one')], b: [failure('two'), failure('four')] }, { b: [failure('three'), failure('four')] }])
    assert.deepEqual({ failed, slipped }, { failed: { b: ['three', 'four'] }, slipped: [['a', 'one'], ['b', 'two']] })
    assert.equal(ran.length, 2)
    assert.match(log, /^needed a second run: a: one$/m)
    assert.match(log, /^failed twice: b: three; four$/m)
    assert.doesNotMatch(log, /::warning title=Needed a second run::b/)
    assert.match(log, /^::warning title=Needed a second run::a: one$/m)
  })

  it('keeps a check red that did not run the second time', async () => {
    const { failed, slipped } = await part([{ a: [failure('one')] }, { a: [failure('hook', 'unrun')] }], { reported: [] })
    assert.deepEqual({ failed, slipped }, { failed: { a: ['hook', 'one'] }, slipped: [] })
  })

  it('leaves a file red with no second run when `again` says no of its failures', async () => {
    const { failed, ran } = await part([{ a: [failure('one')], b: [failure('b', 'unrun')] }, {}], { again: (failures, file) => failures.some((f) => f.path !== `suite ${file}`) })
    assert.deepEqual(failed, { b: ['b'] })
    assert.deepEqual(ran, [['a', 'b'], ['a']])
  })
})

describe('the command', () => {
  // Copied into a repository of its own with one live file, whose tests may take 1 second each.
  const status = (t, body, ...args) => {
    const { dir, git, put } = throwawayRepo(t)
    mkdirSync(join(dir, 'live'))
    for (const file of ['live/run-live.mjs', 'landing-ref.js', 'node-test.js', 'live/file-seconds.json']) copyFileSync(join(ROOT, file), join(dir, file))
    put('package.json', readFileSync(join(ROOT, 'package.json'), 'utf8').replace(/("test:live:files": .*--test-timeout=)\d+/, '$11000'))
    git('commit', '-q', '--allow-empty', '-m', 'base')
    put('live/x.live.mjs', `import test from 'node:test'\ntest('x', async () => { ${body} })\n`)
    const { status, stdout } = spawnSync(process.execPath, [join(dir, 'live/run-live.mjs'), ...args], { env: { ...process.env, NODE_TEST_CONTEXT: undefined, LIVE_BROWSER: '' }, encoding: 'utf8' })
    return { status, stdout }
  }
  const RED = "throw new Error('red')"

  it('exits 0 for a green part, and 1 for a check that fails twice or runs past the time limit', (t) => {
    assert.equal(status(t, '', '--part', '1/1').status, 0)
    assert.equal(status(t, RED, '--part', '1/1').status, 1)
    assert.match(status(t, 'await new Promise((resolve) => setTimeout(resolve, 1500))', '--part', '1/1').stdout, /^failed twice: live\/x\.live\.mjs: x$/m)
  })

  it('exits as the changed live files did, runs none under --list', (t) => {
    assert.equal(status(t, '', '--changed', 'base').status, 0)
    assert.notEqual(status(t, RED, '--changed', 'base').status, 0)
    assert.deepEqual(status(t, RED, '--changed', 'base', '--list'), { status: 0, stdout: 'live/x.live.mjs\n' })
  })
})
