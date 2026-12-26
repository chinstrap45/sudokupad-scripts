'use strict'
// A promotion's check (#2123): every script that differs from the one on main, other than in its versions, has a version above main's. A pull request raises
// no version (npm run release does, in the commit before a promotion), so this runs only where VERSION_BASE_REF names the ref being replaced:
// hooks/pre-push-main-gate.sh sets it to the sha main has on the remote, for a push to main.
const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const { compareVersions, headerVersion } = require('../userscript-header.js')
const { publishedScriptFiles, versionConstant } = require('../script-registry.js')
const { fileAt, withoutVersions } = require('../build.js')

const ROOT = path.join(__dirname, '..')

/**
 * @param {string[]} files
 * @param {{ current: (file: string) => string, released: (file: string) => string | null }} read
 * @param {string} ref
 */
function versionProblems (files, { current, released }, ref) {
  const problems = []
  for (const file of files) {
    const [now, before] = [current(file), released(file)]
    if (before === null) continue
    const name = versionConstant(file)
    if (withoutVersions(now, name) === withoutVersions(before, name)) continue
    const [nowVersion, beforeVersion] = [headerVersion(now), headerVersion(before)]
    if (compareVersions(nowVersion, beforeVersion) <= 0) problems.push(`${file} changed but @version ${nowVersion} is not above ${ref}'s ${beforeVersion}; run npm run release`)
  }
  return problems
}

describe('versionProblems', () => {
  const src = (version, body = '') => `// @version      ${version}\nconst VERSION = '${version}'\n${body}`
  const check = (current, released) => versionProblems(['a.user.js'], { current: () => current, released: () => released }, 'main')

  it('passes a changed script whose version is above the released one', () => {
    assert.deepEqual(check(src('1.0.1', 'x'), src('1.0.0')), [])
  })

  it('fails a changed script whose version is the released one, naming the release', () => {
    assert.deepEqual(check(src('1.0.0', 'x'), src('1.0.0')), ["a.user.js changed but @version 1.0.0 is not above main's 1.0.0; run npm run release"])
  })

  it('compares numerically, so 0.9.0 is below 0.10.0', () => {
    assert.equal(check(src('0.9.0', 'x'), src('0.10.0')).length, 1)
  })

  it('ignores a script that differs from the released one only in its versions', () => {
    assert.deepEqual(check(src('1.0.0', 'x'), src('1.0.5', 'x')), [])
  })

  it('ignores a script new since the release', () => {
    assert.deepEqual(check(src('0.0.1'), null), [])
  })

  it('throws on a version that is not X.Y.Z, rather than passing it', () => {
    assert.throws(() => check(src('1.2', 'x'), src('1.0.0')), /"1.2" is not X.Y.Z/)
  })
})

describe('this checkout against the released main', () => {
  it('has a @version above the released main\'s for every *.user.js that differs from it', (t) => {
    const ref = process.env.VERSION_BASE_REF
    if (!ref) return t.skip('VERSION_BASE_REF is not set: only a push to main checks it')
    const tracked = new Set(spawnSync('git', ['ls-files', '*.user.js'], { cwd: ROOT, encoding: 'utf8' }).stdout.split('\n').filter(Boolean))
    const files = publishedScriptFiles().filter((file) => tracked.has(file))
    assert.notEqual(files.length, 0, 'git ls-files found no *.user.js')
    assert.equal(spawnSync('git', ['cat-file', '-e', `${ref}^{commit}`], { cwd: ROOT }).status, 0, `${ref} is not in this checkout; fetch it`)
    const current = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8')
    assert.deepEqual(versionProblems(files, { current, released: (file) => fileAt(ref, file, ROOT) }, ref), [])
  })
})
