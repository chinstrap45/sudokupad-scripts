'use strict'
const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawnSync, execFileSync } = require('node:child_process')

const ROOT = path.join(__dirname, '..')
const PLANTED_FILE = 'lib/wrap-index.js'

// `npm run lint` over a copy of the working tree, with `planted` appended to PLANTED_FILE, so the live tree is never edited.
function lintCopy (planted) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'typecheck-'))
  try {
    const files = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: ROOT, encoding: 'utf8' })
    for (const file of files.split('\0').filter((file) => file && fs.existsSync(path.join(ROOT, file)))) {
      fs.cpSync(path.join(ROOT, file), path.join(dir, file))
    }
    fs.symlinkSync(path.join(ROOT, 'node_modules'), path.join(dir, 'node_modules'))
    fs.appendFileSync(path.join(dir, PLANTED_FILE), planted)
    const { status, stdout, stderr } = spawnSync('npm', ['run', 'lint'], { cwd: dir, encoding: 'utf8' })
    return { status, output: stdout + stderr }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
}

describe('the type check in npm run lint (#1408)', () => {
  it('passes over the tree as it is', () => {
    const { status, output } = lintCopy('')
    assert.equal(status, 0, output)
  })

  it('fails on a planted wrong argument to a lib export, which the linter alone accepts', () => {
    const { status, output } = lintCopy("wrapIndex('one', 1, 3)\n")
    assert.notEqual(status, 0, output)
    assert.match(output, /lib\/wrap-index\.js\(\d+,\d+\): error TS2345/)
  })
})
