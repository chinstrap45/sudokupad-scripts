'use strict'
// Spec #1761's closing check, end to end on a clone of this repo: a script change with a changelog line passes the
// check and reaches changelog.html beside the backfilled history; one with none fails the check.
// Blind to: real SudokuPad and the deployed Pages site (the integration PR's live check opens that).
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { spawnSync } = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const ROOT = path.join(__dirname, '..')
const ENV = { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@example.test', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@example.test', GIT_AUTHOR_DATE: '2030-01-02T12:00:00Z', GIT_COMMITTER_DATE: '2030-01-02T12:00:00Z' }
const run = (cmd, args, cwd) => spawnSync(cmd, args, { cwd, encoding: 'utf8', env: ENV, maxBuffer: 1 << 28 })

test('spec #1761 end to end: changelog line -> check -> changelog page, merged with the history file', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-1761-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const clone = path.join(dir, 'repo')
  assert.equal(run('git', ['clone', '-q', '--no-hardlinks', ROOT, clone]).status, 0)
  const base = run('git', ['rev-parse', 'HEAD'], clone).stdout.trim()
  const commit = (message) => {
    fs.appendFileSync(path.join(clone, 'ui-tweaks.user.js'), '\n')
    assert.equal(run('git', ['commit', '-q', '-am', message], clone).status, 0)
  }
  const check = () => run(process.execPath, ['changelog-check.js', base, 'HEAD'], clone)

  commit('Tweak')
  const refused = check()
  assert.equal(refused.status, 1)
  assert.match(refused.stderr, /ui-tweaks\.user\.js changed but no commit message/)

  commit('Tweak again\n\nChangelog: UI Tweaks: An end-to-end sentence.\nChangelog: Logic Masters List Tools: A dev-only sentence.')
  assert.equal(check().status, 0, check().stderr)

  const out = path.join(dir, 'out')
  const built = run(process.execPath, ['build-site.js', clone, clone, out], clone)
  assert.equal(built.status, 0, built.stderr)
  const prod = fs.readFileSync(path.join(out, 'changelog.html'), 'utf8')
  const dev = fs.readFileSync(path.join(out, 'dev', 'changelog.html'), 'utf8')
  for (const page of [prod, dev]) {
    const at = ['<h2>2030-01-02</h2>', 'An end-to-end sentence.', '<h2>2026-12-20</h2>', 'Supported in Firefox.', '<h2>2026-11-02</h2>', 'First release, as Color by Digit'].map((text) => page.indexOf(text))
    assert.ok(at.every((i, k) => i >= 0 && (k === 0 || i > at[k - 1])), `${at}`)
    assert.equal(page.split('An end-to-end sentence.').length, 2)
    assert.ok(page.includes('href="changelog.html#ui-tweaks"'))
  }
  assert.ok(!prod.includes('A dev-only sentence.'))
  assert.ok(dev.includes('A dev-only sentence.'))
  const home = fs.readFileSync(path.join(out, 'index.html'), 'utf8')
  assert.ok(home.includes('href="changelog.html"'))
  assert.ok(fs.readFileSync(path.join(out, 'pen-tool-extras.html'), 'utf8').includes('href="changelog.html#pen-tool-extras"'))
})
