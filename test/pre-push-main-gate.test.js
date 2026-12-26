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
  fs.writeFileSync(path.join(bin, 'npm'), `#!/bin/sh\necho "$*" >> "${dir}/npm.log"\necho "\${GIT_DIR:-unset}" >> "${dir}/npm.gitdir"\necho "\${VERSION_BASE_REF:-unset}" >> "${dir}/npm.base"\n[ "$*" = "${failing}" ] && exit 1\nexit 0\n`, { mode: 0o755 })
}

// `refs` are the lines git writes to a pre-push hook's stdin.
function push (refs, extraEnv = {}) {
  return spawnSync('sh', [GATE, 'origin', 'url'], { cwd: dir, encoding: 'utf8', input: refs.join('\n') + '\n', env: { ...cleanEnv(), ...extraEnv, PATH: `${bin}:${process.env.PATH}` } })
}
const line = (remote, local = head) => `refs/heads/x ${local} ${remote} ${ZERO}`

describe('the dev-push gate (#1328, #1531)', () => {
  it('runs npm test, then npm run lint, when a ref targets refs/heads/dev', () => {
    fakeNpm()
    const result = push([line('refs/heads/dev')])
    assert.equal(result.status, 0, result.stderr)
    assert.deepEqual(npmCalls(), ['test', 'run lint'])
  })

  it('runs nothing for a push to another branch', () => {
    fakeNpm()
    const result = push([line('refs/heads/implement-1328'), line('refs/tags/v1')])
    assert.equal(result.status, 0, result.stderr)
    assert.deepEqual(npmCalls(), [])
  })

  it('runs only the version check for a push to main, whatever the suites say, with the sha main has on the remote (#2123)', () => {
    fakeNpm('test')
    const released = 'b'.repeat(40)
    const result = push([`refs/heads/dev ${head} refs/heads/main ${released}`])
    assert.equal(result.status, 0, result.stderr)
    assert.deepEqual(npmCalls(), ['run test:version-bump'])
    assert.deepEqual(fs.readFileSync(path.join(dir, 'npm.base'), 'utf8').trim().split('\n'), [released])
  })

  it('refuses a push to main when the version check fails', () => {
    fakeNpm('run test:version-bump')
    const result = push([`refs/heads/dev ${head} refs/heads/main ${'b'.repeat(40)}`])
    assert.notEqual(result.status, 0)
    assert.match(result.stderr, /npm run release/)
  })

  it('checks nothing for the first push of main, or a push of main that is not HEAD refuses', () => {
    fakeNpm()
    assert.equal(push([`refs/heads/dev ${head} refs/heads/main ${ZERO}`]).status, 0)
    assert.deepEqual(npmCalls(), [])
    const result = push([`refs/heads/dev ${'a'.repeat(40)} refs/heads/main ${'b'.repeat(40)}`])
    assert.notEqual(result.status, 0)
    assert.match(result.stderr, /not HEAD/)
  })

  it('runs nothing when dev is deleted', () => {
    fakeNpm()
    const result = push([`(delete) ${ZERO} refs/heads/dev ${head}`])
    assert.equal(result.status, 0, result.stderr)
    assert.deepEqual(npmCalls(), [])
  })

  it('refuses the push when npm test fails, and skips lint', () => {
    fakeNpm('test')
    const result = push([line('refs/heads/dev')])
    assert.notEqual(result.status, 0)
    assert.deepEqual(npmCalls(), ['test'])
    assert.match(result.stderr, /npm test failed/)
  })

  it('refuses the push when npm run lint fails', () => {
    fakeNpm('run lint')
    const result = push([line('refs/heads/dev')])
    assert.notEqual(result.status, 0)
    assert.match(result.stderr, /npm run lint failed/)
  })

  it('runs the suites without the GIT_DIR git exports to a hook in a linked worktree', () => {
    fakeNpm()
    const result = push([line('refs/heads/dev')], { GIT_DIR: path.join(dir, '.git') })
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
    const result = push([line('refs/heads/dev')])
    assert.notEqual(result.status, 0)
    assert.deepEqual(npmCalls(), [])
    assert.match(result.stderr, /differ from HEAD/)
  })

  it('refuses a push of a commit that is not the checked-out HEAD, since the suite reads the working tree', () => {
    fakeNpm()
    const result = push([line('refs/heads/dev', 'a'.repeat(40))])
    assert.notEqual(result.status, 0)
    assert.deepEqual(npmCalls(), [])
    assert.match(result.stderr, /not HEAD/)
  })
})

describe('hooks/install.sh (#1328)', () => {
  const install = (cwd = dir) => spawnSync('sh', [INSTALL], { cwd, encoding: 'utf8', env: cleanEnv() })
  const installed = () => path.join(dir, '.git', 'hooks', 'pre-push.foreign')

  function fakeGate (checkout, name) {
    fs.mkdirSync(path.join(checkout, 'hooks'))
    fs.writeFileSync(path.join(checkout, 'hooks', 'pre-push-main-gate.sh'), `#!/bin/sh\necho "${name} $* $(cat)"\nexit 7\n`)
  }
  const runInstalled = (cwd, env = {}) => spawnSync(installed(), ['origin', 'url'], { cwd, encoding: 'utf8', input: 'refs\n', env: { ...cleanEnv(), ...env } })

  it('writes an executable two-line <git dir>/hooks/pre-push.foreign, and a rerun replaces it', () => {
    assert.equal(install().status, 0)
    const wrapper = fs.readFileSync(installed(), 'utf8')
    assert.equal(wrapper.trimEnd().split('\n').length, 2)
    assert.ok(fs.statSync(installed()).mode & 0o100, 'owner-executable')
    fs.writeFileSync(installed(), 'stale')
    assert.equal(install().status, 0)
    assert.equal(fs.readFileSync(installed(), 'utf8'), wrapper)
  })

  it('installs a wrapper that runs the tracked gate with the hook\'s arguments, stdin and exit status', () => {
    assert.equal(install().status, 0)
    fakeGate(dir, 'main')
    const result = runInstalled(dir)
    assert.equal(result.stdout, 'main origin url refs\n', result.stderr)
    assert.equal(result.status, 7)
  })

  it('runs the pushing checkout\'s own gate from a linked worktree, where git exports GIT_DIR', () => {
    assert.equal(install().status, 0)
    fakeGate(dir, 'main')
    const linked = path.join(dir, 'linked')
    assert.equal(git('worktree', 'add', '-q', linked).status, 0)
    fakeGate(linked, 'linked')
    const result = runInstalled(linked, { GIT_DIR: path.join(dir, '.git', 'worktrees', 'linked') })
    assert.equal(result.stdout, 'linked origin url refs\n', result.stderr)
  })

  it('exits non-zero outside a repo and writes nothing', () => {
    const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'pre-push-outside-'))
    try {
      assert.notEqual(install(outside).status, 0)
      assert.deepEqual(fs.readdirSync(outside), [])
    } finally {
      fs.rmSync(outside, { recursive: true, force: true })
    }
  })
})
