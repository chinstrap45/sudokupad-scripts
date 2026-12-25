'use strict'
const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { landingRef, versionBase } = require('../landing-ref.js')
const { throwawayRepo } = require('./throwaway-repo.js')

function repoWith (t, refs) {
  const { dir, git } = throwawayRepo(t)
  git('commit', '-q', '--allow-empty', '-m', 'one')
  for (const ref of refs) git('update-ref', `refs/remotes/${ref}`, 'HEAD')
  return dir
}

describe('landingRef (#1531)', () => {
  it('is origin/dev, where work lands', (t) => {
    assert.equal(landingRef(repoWith(t, ['origin/main', 'origin/dev'])), 'origin/dev')
  })

  it('is origin/main in a clone with no origin/dev: before dev exists, or one that never fetched it', (t) => {
    assert.equal(landingRef(repoWith(t, ['origin/main'])), 'origin/main')
  })

  it('reads origin/dev itself, not a branch under it such as origin/dev/x', (t) => {
    assert.equal(landingRef(repoWith(t, ['origin/main', 'origin/dev/x'])), 'origin/main')
  })

  for (const [file, call] of [['test/version-bump.test.js', 'versionBase(ROOT, process.env)'], ['live/run-live.mjs', 'landingRef(ROOT)']]) {
    it(`${file} takes its base from ${call}`, () => {
      const source = fs.readFileSync(path.join(__dirname, '..', file), 'utf8')
      assert.ok(source.includes(call), `${file} has no ${call}`)
      assert.doesNotMatch(source, /['"`]origin\/(main|dev)['"`]/)
    })
  }

  it('throws outside a repository, rather than guessing a base', (t) => {
    const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'landing-ref-outside-'))
    t.after(() => fs.rmSync(outside, { recursive: true, force: true }))
    assert.throws(() => landingRef(outside), /not a git repository/)
  })
})

describe('versionBase (#2054)', () => {
  const checkout = (t, configured) => {
    const { dir, git } = throwawayRepo(t)
    git('commit', '-q', '--allow-empty', '-m', 'one')
    git('update-ref', 'refs/remotes/origin/dev', 'HEAD')
    git('switch', '-q', '-c', 'implement-7')
    if (configured) git('config', 'branch.implement-7.base', configured)
    return { dir, git }
  }

  /** @type {[string, string, Record<string, string>, string][]} */
  const cases = [
    ['a pull request into a spec branch', '', { GITHUB_BASE_REF: 'spec-12' }, 'origin/spec-12'],
    ['a worker\'s checkout of a slice', 'spec-12', {}, 'origin/spec-12'],
    ['a pull request into dev, whatever the checkout says', 'spec-12', { GITHUB_BASE_REF: 'dev' }, 'origin/dev'],
    ['a worker\'s checkout of an ordinary ticket', 'dev', {}, 'origin/dev'],
    ['a branch with no base named', '', {}, 'origin/dev'],
    ['a push, for which GitHub names no base', '', { GITHUB_BASE_REF: '' }, 'origin/dev'],
    ['a base that only starts as a spec branch', 'spec-12-notes', {}, 'origin/dev'],
    ['a base that only ends as a spec branch', 'my-spec-12', {}, 'origin/dev']
  ]
  for (const [name, configured, env, expected] of cases) {
    it(`${name}: ${expected}`, (t) => assert.equal(versionBase(checkout(t, configured).dir, env), expected))
  }

  it('no branch checked out, as in GitHub\'s checkout: origin/dev', (t) => {
    const { dir, git } = checkout(t, 'spec-12')
    git('switch', '-q', '--detach')
    assert.equal(versionBase(dir, {}), 'origin/dev')
  })
})
