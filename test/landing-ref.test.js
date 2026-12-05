'use strict'
const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { execFileSync } = require('node:child_process')
const { landingRef } = require('../landing-ref.js')

// A throwaway repo holding the named remote-tracking refs. Git's own variables must not steer it.
function repoWith (t, refs) {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'landing-ref-'))
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }))
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')))
  const git = (...args) => execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...args], { cwd, env })
  git('init', '-q')
  git('commit', '-q', '--allow-empty', '-m', 'one')
  for (const ref of refs) git('update-ref', `refs/remotes/${ref}`, 'HEAD')
  return cwd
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

  // The checks that measure a branch take their base from here, never from a ref written in by hand.
  for (const file of ['test/version-bump.test.js', 'live/changed.mjs']) {
    it(`is the base ${file} measures against`, () => {
      const source = fs.readFileSync(path.join(__dirname, '..', file), 'utf8')
      assert.match(source, /\blandingRef\(ROOT\)/)
      assert.doesNotMatch(source, /['"`]origin\/(main|dev)['"`]/)
    })
  }

  it('throws outside a repository, rather than guessing a base', (t) => {
    const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'landing-ref-outside-'))
    t.after(() => fs.rmSync(outside, { recursive: true, force: true }))
    assert.throws(() => landingRef(outside), /not a git repository/)
  })
})
