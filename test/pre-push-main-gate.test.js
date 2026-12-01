'use strict'
const { describe, it, beforeEach, afterEach } = require('node:test')
const assert = require('node:assert/strict')
const { spawnSync } = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const ROOT = path.join(__dirname, '..')
const GATE = path.join(ROOT, 'hooks', 'pre-push-main-gate.sh')
const INSTALL = path.join(ROOT, 'hooks', 'install.sh')
const ZERO = '0'.repeat(40)

// A throwaway repo with a fake `npm` first on PATH that appends its arguments to npm.log and exits with `npmStatus`.
let dir, head, bin
// Git's own variables (GIT_DIR from a hook in a linked worktree) must not steer the throwaway repo's git calls.
const cleanEnv = () => Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')))
const git = (...args) => spawnSync('git', args, { cwd: dir, encoding: 'utf8', env: cleanEnv() })
const npmCalls = () => (fs.existsSync(path.join(dir, 'npm.log')) ? fs.readFileSync(path.join(dir, 'npm.log'), 'utf8').trim().split('\n') : [])

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pre-push-gate-'))
  git('init', '-q', '-b', 'main')
  git('-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-q', '--allow-empty', '-m', 'one')
  head = git('rev-parse', 'HEAD').stdout.trim()
  bin = path.join(dir, 'bin')
  fs.mkdirSync(bin)
})

afterEach(() => fs.rmSync(dir, { recursive: true, force: true }))

function fakeNpm (failing = '') {
  fs.writeFileSync(path.join(bin, 'npm'), `#!/bin/sh\necho "$*" >> "${dir}/npm.log"\necho "\${GIT_DIR:-unset}" >> "${dir}/npm.gitdir"\n[ "$*" = "${failing}" ] && exit 1\nexit 0\n`, { mode: 0o755 })
}

// `refs` are the lines git writes to a pre-push hook's stdin.
function push (refs, extraEnv = {}) {
  return spawnSync('sh', [GATE, 'origin', 'url'], { cwd: dir, encoding: 'utf8', input: refs.join('\n') + '\n', env: { ...cleanEnv(), ...extraEnv, PATH: `${bin}:${process.env.PATH}` } })
}
const line = (remote, local = head) => `refs/heads/x ${local} ${remote} ${ZERO}`

describe('the main-push gate (#1328)', () => {
  it('runs npm test, then npm run lint, when a ref targets refs/heads/main', () => {
    fakeNpm()
    const result = push([line('refs/heads/main')])
    assert.equal(result.status, 0, result.stderr)
    assert.deepEqual(npmCalls(), ['test', 'run lint'])
  })

  it('runs nothing for a push to another branch', () => {
    fakeNpm()
    const result = push([line('refs/heads/implement-1328'), line('refs/tags/v1')])
    assert.equal(result.status, 0, result.stderr)
    assert.deepEqual(npmCalls(), [])
  })

  it('runs nothing when main is deleted', () => {
    fakeNpm()
    const result = push([`(delete) ${ZERO} refs/heads/main ${head}`])
    assert.equal(result.status, 0, result.stderr)
    assert.deepEqual(npmCalls(), [])
  })

  it('refuses the push when npm test fails, and skips lint', () => {
    fakeNpm('test')
    const result = push([line('refs/heads/main')])
    assert.notEqual(result.status, 0)
    assert.deepEqual(npmCalls(), ['test'])
    assert.match(result.stderr, /npm test failed/)
  })

  it('refuses the push when npm run lint fails', () => {
    fakeNpm('run lint')
    const result = push([line('refs/heads/main')])
    assert.notEqual(result.status, 0)
    assert.match(result.stderr, /npm run lint failed/)
  })

  it('runs the suites without the GIT_DIR git exports to a hook in a linked worktree', () => {
    fakeNpm()
    const result = push([line('refs/heads/main')], { GIT_DIR: path.join(dir, '.git') })
    assert.equal(result.status, 0, result.stderr)
    assert.deepEqual(fs.readFileSync(path.join(dir, 'npm.gitdir'), 'utf8').trim().split('\n'), ['unset', 'unset'])
  })

  it('refuses the push when a tracked file differs from HEAD', () => {
    fakeNpm()
    fs.writeFileSync(path.join(dir, 'tracked.txt'), 'a')
    git('add', 'tracked.txt')
    git('-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-q', '-m', 'two')
    head = git('rev-parse', 'HEAD').stdout.trim()
    fs.writeFileSync(path.join(dir, 'tracked.txt'), 'b')
    const result = push([line('refs/heads/main')])
    assert.notEqual(result.status, 0)
    assert.deepEqual(npmCalls(), [])
    assert.match(result.stderr, /differ from HEAD/)
  })

  it('refuses a push of a commit that is not the checked-out HEAD, since the suite reads the working tree', () => {
    fakeNpm()
    const result = push([line('refs/heads/main', 'a'.repeat(40))])
    assert.notEqual(result.status, 0)
    assert.deepEqual(npmCalls(), [])
    assert.match(result.stderr, /not HEAD/)
  })
})

describe('hooks/install.sh (#1328)', () => {
  it('copies the gate to <git dir>/hooks/pre-push.foreign, executable, and a rerun replaces it', () => {
    const run = () => spawnSync('sh', [INSTALL], { cwd: dir, encoding: 'utf8', env: cleanEnv() })
    const target = path.join(dir, '.git', 'hooks', 'pre-push.foreign')
    assert.equal(run().status, 0)
    assert.equal(fs.readFileSync(target, 'utf8'), fs.readFileSync(GATE, 'utf8'))
    assert.ok(fs.statSync(target).mode & 0o100, 'owner-executable')
    fs.writeFileSync(target, 'stale')
    assert.equal(run().status, 0)
    assert.equal(fs.readFileSync(target, 'utf8'), fs.readFileSync(GATE, 'utf8'))
  })
})
