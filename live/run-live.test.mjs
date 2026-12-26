// Blind to the live files themselves: that they pass on GitHub is CI's `live` job to show.
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { throwawayRepo } from '../test/throwaway-repo.js'
import { changedLiveFiles, liveFilesIn, partOf, runPart } from './run-live.mjs'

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

describe('runFiles', () => {
  const BODIES = {
    passes: "test('fine', () => {}); test('later', { todo: true }, () => { throw new Error('not yet') })",
    'fails-a-check': "test.describe('group', () => { test('broken', () => { throw new Error('red') }) }); test('later', { todo: true }, () => { throw new Error('not yet') })",
    'fails-in-a-helper': "const { shared } = await import('./helper.mjs'); shared()",
    'fails-a-hook': "test.describe('group', () => { test.before(() => { throw new Error('no browser') }); test('inside', () => {}) })",
    'does-not-load': "import './not-there.mjs'",
    'exits-non-zero': "test('fine', () => {}); process.on('exit', () => { process.exitCode = 1 })"
  }

  // What `runFiles` answers for `names` of BODIES, in a process of its own with `context` as NODE_TEST_CONTEXT.
  const resultOf = (t, names, context) => {
    const { dir, put } = throwawayRepo(t)
    put('helper.mjs', "import test from 'node:test'\nexport const shared = () => { test('from a helper', () => { throw new Error('red') }) }\n")
    for (const name of names) put(`${name}.mjs`, `import test from 'node:test'\n${BODIES[name]}\n`)
    const files = names.map((name) => relative(ROOT, join(dir, `${name}.mjs`)))
    put('driver.mjs', `const { runFiles } = await import(${JSON.stringify(new URL('./run-live.mjs', import.meta.url).href)})
      const { failed, seconds } = await runFiles(${JSON.stringify(files)})
      console.log('\\nRESULT ' + JSON.stringify({ failed: [...failed], timed: Object.keys(seconds).length }))`)
    const { stdout, stderr } = spawnSync(process.execPath, [join(dir, 'driver.mjs')], { env: { ...process.env, NODE_TEST_CONTEXT: context }, encoding: 'utf8' })
    const { failed, timed } = JSON.parse(/^RESULT (.*)$/m.exec(stdout)?.[1] ?? assert.fail(stderr))
    const bare = (path) => path.replace(/.*\//, '')
    return { failed: Object.fromEntries(failed.map(([file, checks]) => [bare(file), checks.map(bare)])), timed, stdout }
  }

  it('names each failed file with its checks: a failed check or hook, a file that does not load, one that exits non-zero', (t) => {
    const { failed, timed, stdout } = resultOf(t, Object.keys(BODIES), undefined)
    assert.deepEqual(failed, {
      'fails-a-check.mjs': ['broken'],
      'fails-in-a-helper.mjs': ['from a helper'],
      'fails-a-hook.mjs': ['group'],
      'does-not-load.mjs': ['does-not-load.mjs'],
      'exits-non-zero.mjs': ['exits-non-zero.mjs']
    })
    assert.ok(timed >= 5, 'each file that loaded is timed')
    assert.match(stdout, /✖ broken/, 'the checks are printed')
  })

  it('counts a file that never ran as failed: Node skips every file, with no failure, when it takes the run for one inside a test', (t) => {
    assert.deepEqual(resultOf(t, ['passes'], 'child').failed, { 'passes.mjs': [] })
  })
})

describe('runPart', () => {
  // `outcomes`: the failed files of each run in turn.
  const part = async (...outcomes) => {
    const ran = []
    const lines = []
    const runOnce = async (files) => { ran.push(files); return { failed: new Map(Object.entries(outcomes.shift())), seconds: {} } }
    const ok = await runPart(['a', 'b'], runOnce, (line) => lines.push(line))
    return { ok, ran, log: lines.join('\n') }
  }

  it('runs a green part once', async () => {
    const { ok, ran, log } = await part({})
    assert.equal(ok, true)
    assert.deepEqual(ran, [['a', 'b']])
    assert.doesNotMatch(log, /second run/)
    assert.doesNotMatch(log, /::warning/)
  })

  it('runs only the failed file again, and is green naming its check when it then passes', async () => {
    const { ok, ran, log } = await part({ b: ['slow check'] }, {})
    assert.equal(ok, true)
    assert.deepEqual(ran, [['a', 'b'], ['b']])
    assert.match(log, /^needed a second run: b: slow check$/m)
    assert.match(log, /^::warning title=Needed a second run::b: slow check$/m)
  })

  it('is red when a file fails twice, naming the check that failed the second time', async () => {
    const { ok, ran, log } = await part({ a: ['one'], b: ['two'] }, { b: ['three'] })
    assert.equal(ok, false)
    assert.equal(ran.length, 2)
    assert.match(log, /^needed a second run: a: one$/m)
    assert.match(log, /^failed twice: b: three$/m)
    assert.doesNotMatch(log, /::warning title=Needed a second run::b/)
    assert.match(log, /^::warning title=Needed a second run::a: one$/m)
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
