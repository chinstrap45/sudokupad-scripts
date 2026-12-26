'use strict'
const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { landingRef } = require('../landing-ref.js')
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

  for (const [file, call] of [['live/run-live.mjs', 'landingRef(ROOT)']]) {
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
