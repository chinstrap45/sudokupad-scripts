'use strict'
const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawnSync, execFileSync } = require('node:child_process')

// Blind to real SudokuPad: most members of its globals are `any` in types/sudokupad.d.ts, so a wrong argument to one passes here, and only the live tests run them.
const ROOT = path.join(__dirname, '..')
const PLANTED_FILE = 'lib/wrap-index.js'
const SCRIPT = 'pen-tool-extras.user.js'
// Inside the script's own function, where the linter knows the lib names.
const EXPORTS_GUARD = "  if (typeof module !== 'undefined' && module.exports) {"
const WRONG_ARGUMENT = "wrapIndex('one', 1, 3)\n"

// `npm run lint` over a copy of the working tree, with `file`'s text passed through `edit`, so the live tree is never edited.
function lintCopy (file = PLANTED_FILE, edit = (text) => text) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'typecheck-'))
  try {
    const files = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: ROOT, encoding: 'utf8' })
    for (const tracked of files.split('\0').filter((tracked) => tracked && fs.existsSync(path.join(ROOT, tracked)))) {
      fs.cpSync(path.join(ROOT, tracked), path.join(dir, tracked))
    }
    fs.symlinkSync(path.join(ROOT, 'node_modules'), path.join(dir, 'node_modules'))
    const planted = path.join(dir, file)
    fs.writeFileSync(planted, edit(fs.readFileSync(planted, 'utf8')))
    const { status, stdout, stderr } = spawnSync('npm', ['run', 'lint'], { cwd: dir, encoding: 'utf8' })
    return { status, output: stdout + stderr }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
}

describe('the type check in npm run lint (#1408)', () => {
  it('passes over the tree as it is', () => {
    const { status, output } = lintCopy()
    assert.equal(status, 0, output)
  })

  it('fails on a planted wrong argument to a lib export, which the linter alone accepts', () => {
    const { status, output } = lintCopy(PLANTED_FILE, (text) => text + WRONG_ARGUMENT)
    assert.notEqual(status, 0, output)
    assert.match(output, /lib\/wrap-index\.js\(\d+,\d+\): error TS2345/)
  })
})

describe('the type check over live/ and test/ (#1410)', () => {
  for (const [file, planted] of [
    // Imported where it is used: StandardJS refuses an `import` line below a module's body.
    ['live/settle.mjs', "\n;(await import('node:path')).join(1)\n"],
    ['test/unit-start.js', "\nrequire('node:path').join(1)\n"]
  ]) {
    it(`fails on a planted wrong argument to a Node call in ${file}`, () => {
      const { status, output } = lintCopy(file, (text) => text + planted)
      assert.notEqual(status, 0, output)
      assert.match(output, new RegExp(`^${file.replaceAll('.', '\\.')}\\(\\d+,\\d+\\): error TS2345`, 'm'))
    })
  }
})

describe('the type check over the userscripts (#1409)', () => {
  it('fails on a planted wrong argument in a script, naming the script and its line', () => {
    let line
    const { status, output } = lintCopy(SCRIPT, (text) => {
      const [head, tail] = text.split(EXPORTS_GUARD)
      line = head.split('\n').length
      return `${head}  ${WRONG_ARGUMENT}${EXPORTS_GUARD}${tail}`
    })
    assert.notEqual(status, 0, output)
    assert.match(output, new RegExp(`^pen-tool-extras\\.user\\.js\\(${line},\\d+\\): error TS2345`, 'm'))
  })

  it('leaves a copied lib block to the check of lib/', () => {
    const { status, output } = lintCopy(SCRIPT, (text) => text.replace(/^ *\/\/ <\/lib:wrap-index>$/m, (close) => `  ${WRONG_ARGUMENT}${close}`))
    assert.equal(status, 0, output)
  })

  it('leaves the frozen draw-tool.user.js out', () => {
    const { status, output } = lintCopy('draw-tool.user.js', (text) => text + "Math.abs('one')\n")
    assert.equal(status, 0, output)
  })
})
