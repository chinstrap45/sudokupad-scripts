// Blind to the live files themselves: that they pass on GitHub is CI's `live` job to show.
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { changedLiveFiles, liveFilesIn, partOf, runPart } from './run-live.mjs'

const ROOT = fileURLToPath(new URL('..', import.meta.url))

const inFolder = (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'run-live-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}
const put = (dir, path, text) => {
  mkdirSync(dirname(join(dir, path)), { recursive: true })
  writeFileSync(join(dir, path), text)
}

describe('partOf', () => {
  it('evens the parts by time, each part longest first', () => {
    const seconds = { a: 1, b: 50, c: 30, d: 25, e: 4 }
    assert.deepEqual(partOf(Object.keys(seconds), seconds, 1, 2), ['b', 'e', 'a'])
    assert.deepEqual(partOf(Object.keys(seconds), seconds, 2, 2), ['c', 'd'])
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
    const dir = inFolder(t)
    // Git's own variables must not steer the throwaway repo.
    const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')))
    const git = (...args) => execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...args], { cwd: dir, env, stdio: 'pipe' })
    const commit = () => { git('add', '-A'); git('commit', '-q', '-m', 'x') }
    git('init', '-q', '-b', 'base')
    for (const f of ['live/kept.live.mjs', 'live/a/edited.live.mjs', 'live/gone.live.mjs', 'live/old.live.mjs', 'live/theirs.live.mjs', 'lib/settings-dialog.js', 'live/session.mjs']) put(dir, f, `${f}\n`)
    commit()
    git('checkout', '-q', '-b', 'work')
    for (const f of ['live/a/edited.live.mjs', 'lib/settings-dialog.js', 'live/session.mjs']) put(dir, f, 'changed\n')
    git('rm', '-q', 'live/gone.live.mjs')
    git('mv', 'live/old.live.mjs', 'live/moved.live.mjs')
    commit()
    git('checkout', '-q', 'base')
    put(dir, 'live/theirs.live.mjs', 'changed on the base\n')
    commit()
    git('checkout', '-q', 'work')
    put(dir, 'live/a/untracked.live.mjs', 'new\n')
    assert.deepEqual(changedLiveFiles('base', dir), ['live/a/edited.live.mjs', 'live/a/untracked.live.mjs', 'live/moved.live.mjs'])
  })

  it('throws on a ref git does not know, rather than saying nothing changed', () => {
    assert.throws(() => changedLiveFiles('no-such-ref'))
  })
})

describe('runFiles', () => {
  const BODIES = {
    passes: "test('fine', () => {}); test('later', { todo: true }, () => { throw new Error('not yet') })",
    'fails-a-check': "test.describe('group', () => { test('broken', () => { throw new Error('red') }) })",
    'fails-a-hook': "test.describe('group', () => { test.before(() => { throw new Error('no browser') }); test('inside', () => {}) })",
    'does-not-load': "import './not-there.mjs'",
    'exits-non-zero': "test('fine', () => {}); process.on('exit', () => { process.exitCode = 1 })"
  }

  // What `runFiles` answers for `names` of BODIES, in a process of its own with `context` as NODE_TEST_CONTEXT.
  const resultOf = (t, names, context) => {
    const dir = inFolder(t)
    for (const name of names) put(dir, `${name}.mjs`, `import test from 'node:test'\n${BODIES[name]}\n`)
    const files = names.map((name) => relative(ROOT, join(dir, `${name}.mjs`)))
    put(dir, 'driver.mjs', `const { runFiles } = await import(${JSON.stringify(new URL('./run-live.mjs', import.meta.url).href)})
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
      'fails-a-hook.mjs': ['group'],
      'does-not-load.mjs': ['does-not-load.mjs'],
      'exits-non-zero.mjs': ['exits-non-zero.mjs']
    })
    assert.ok(timed >= 4, 'each file that loaded is timed')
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
  })

  it('runs only the failed file again, and is green naming its check when it then passes', async () => {
    const { ok, ran, log } = await part({ b: ['slow check'] }, {})
    assert.equal(ok, true)
    assert.deepEqual(ran, [['a', 'b'], ['b']])
    assert.match(log, /^needed a second run: b: slow check$/m)
  })

  it('is red when a file fails twice, naming the check that failed the second time', async () => {
    const { ok, ran, log } = await part({ a: ['one'], b: ['two'] }, { b: ['three'] })
    assert.equal(ok, false)
    assert.equal(ran.length, 2)
    assert.match(log, /^needed a second run: a: one$/m)
    assert.match(log, /^failed twice: b: three$/m)
  })
})
