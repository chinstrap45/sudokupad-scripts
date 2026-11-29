'use strict'
const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { INSTALL, shellcheck, trackedShellFiles } = require('./shellcheck')

const ROOT = path.join(__dirname, '..')
const read = (name) => fs.readFileSync(path.join(ROOT, '.github/workflows', name), 'utf8')

describe('shellcheck (#1155)', () => {
  it('fails, naming the install line, when shellcheck is not on PATH', () => {
    const missing = () => ({ error: Object.assign(new Error('spawnSync shellcheck ENOENT'), { code: 'ENOENT' }) })
    const result = shellcheck(['a.sh'], { run: missing })
    assert.equal(result.ok, false)
    assert.match(result.output, /sudo apt-get install shellcheck/)
    assert.equal(INSTALL, 'sudo apt-get install shellcheck')
  })

  it('fails when shellcheck cannot start for another reason', () => {
    const broken = () => ({ error: Object.assign(new Error('spawnSync shellcheck EACCES'), { code: 'EACCES' }) })
    assert.deepEqual(shellcheck(['a.sh'], { run: broken }), { ok: false, output: 'shellcheck did not run: spawnSync shellcheck EACCES' })
  })

  it('asks for error severity over the files it is given', () => {
    let seen
    shellcheck(['a.sh', 'b.sh'], { run: (...args) => { seen = args; return { status: 0, stdout: '', stderr: '' } } })
    assert.deepEqual(seen.slice(0, 2), ['shellcheck', ['-S', 'error', 'a.sh', 'b.sh']])
  })

  it('goes red on a script with an error-severity finding and green on a clean one', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shellcheck-'))
    try {
      fs.writeFileSync(path.join(dir, 'bad.sh'), '#!/bin/sh\nif [ 1 = 1 ]; then\necho hi\n')
      fs.writeFileSync(path.join(dir, 'good.sh'), '#!/bin/sh\necho hi\n')
      const bad = shellcheck(['bad.sh'], { cwd: dir })
      assert.equal(bad.ok, false, bad.output)
      assert.match(bad.output, /bad\.sh/)
      const good = shellcheck(['good.sh'], { cwd: dir })
      assert.equal(good.ok, true, good.output)
    } finally {
      fs.rmSync(dir, { recursive: true, force: true })
    }
  })

  it('passes over every tracked shell file', () => {
    const files = trackedShellFiles(ROOT)
    assert.ok(files.includes('.github/actions/file-issue-once/file-issue-once.sh'), `tracked shell files: ${files}`)
    const result = shellcheck(files, { cwd: ROOT })
    assert.equal(result.ok, true, result.output)
  })

  it('has ci.yml print the version as its own step, before npm test', () => {
    const yml = read('ci.yml')
    const version = yml.indexOf('- run: shellcheck --version')
    assert.ok(version >= 0, 'a step that runs `shellcheck --version`')
    assert.ok(version < yml.indexOf('- run: npm test'), 'printed before the tests run')
  })
})
