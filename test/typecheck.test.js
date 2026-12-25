'use strict'
const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawnSync, execFileSync } = require('node:child_process')

// Blind to real SudokuPad: most members of its globals are `any` in types/sudokupad.d.ts, so a wrong argument to one passes here, and only the live tests run them.
const ROOT = path.join(__dirname, '..')
// A script built from src/ is checked through its sources, not its root file.
const SOURCE = 'src/pen-tool-extras/pen-tool-extras.js'
const WRONG_LIB_ARGUMENT = "wrapIndex('one', 1, 3)\n"
// Wrong only where types/tools/ is not read, so only the check of lib/ and the scripts sees it.
const WRONG_DOM_ARGUMENT = "document.body.setAttribute('data-planted', 1)\n"
// An input with no type, which `noImplicitAny` in tsconfig.json refuses.
const UNTYPED_INPUT = 'export const planted = (value) => value\n'

// `script` is the npm script to run in the copy: `typecheck` alone, or `lint` when the case is about `npm run lint` itself.
function lintCopy (plants, script) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'typecheck-'))
  try {
    const files = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: ROOT, encoding: 'utf8' })
    for (const tracked of files.split('\0').filter((tracked) => tracked && fs.existsSync(path.join(ROOT, tracked)))) {
      fs.cpSync(path.join(ROOT, tracked), path.join(dir, tracked))
    }
    fs.symlinkSync(path.dirname(path.dirname(require.resolve('typescript/package.json'))), path.join(dir, 'node_modules'))
    for (const [file, edit] of Object.entries(plants)) {
      const text = fs.readFileSync(path.join(dir, file), 'utf8')
      const planted = edit(text)
      assert.notEqual(planted, text, `nothing was planted in ${file}`)
      fs.writeFileSync(path.join(dir, file), planted)
    }
    const { status, stdout, stderr } = spawnSync('npm', ['run', script], { cwd: dir, encoding: 'utf8' })
    return { status, output: stdout + stderr }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
}

const append = (planted) => (text) => text + planted

function assertWrongArgument ({ status, output }, file, line = '\\d+') {
  assert.notEqual(status, 0, output)
  assert.match(output, new RegExp(`^${file.replaceAll('.', '\\.')}\\(${line},\\d+\\): error TS2345`, 'm'))
}

describe('the type check in npm run lint (#1368)', () => {
  it('passes over the tree, reading not the frozen color-by-digit.user.js', () => {
    const { status, output } = lintCopy({
      'color-by-digit.user.js': append("Math.abs('one')\n")
    }, 'typecheck')
    assert.equal(status, 0, output)
  })

  // Node's permission model with no write allowed: a check that copies the tree, to any folder, fails here.
  it('checks the tree in place, writing no file or folder', () => {
    const { status, stdout, stderr } = spawnSync(process.execPath, ['--permission', '--allow-fs-read=*', '--allow-child-process', 'typecheck.js'], { cwd: ROOT, encoding: 'utf8' })
    assert.equal(status, 0, stdout + stderr)
  })

  it('fails on a wrong argument to a lib export, which the linter alone accepts', () => {
    assertWrongArgument(lintCopy({ 'lib/basics.js': append(WRONG_LIB_ARGUMENT) }, 'lint'), 'lib/basics.js')
  })

  it('checks lib/ and the scripts without the types only live/ and test/ have, naming the line', () => {
    let line
    const result = lintCopy({
      'lib/basics.js': append(WRONG_DOM_ARGUMENT),
      [SOURCE]: (text) => {
        line = text.split('\n').length
        return text + WRONG_DOM_ARGUMENT
      }
    }, 'typecheck')
    assertWrongArgument(result, 'lib/basics.js')
    assertWrongArgument(result, SOURCE, line)
  })

  it('fails on a lib function input with no type, naming the line (#1986)', () => {
    const { status, output } = lintCopy({ 'lib/basics.js': append(UNTYPED_INPUT) }, 'typecheck')
    assert.notEqual(status, 0, output)
    assert.match(output, /^lib\/basics\.js\(\d+,\d+\): error TS7006/m)
  })

  it('fails on a src/ function input with no type (#1991)', () => {
    const { status, output } = lintCopy({ [SOURCE]: append(UNTYPED_INPUT) }, 'typecheck')
    assert.notEqual(status, 0, output)
    assert.match(output, new RegExp(`^${SOURCE.replaceAll('.', '\\.')}\\(\\d+,\\d+\\): error TS7006`, 'm'))
  })

  it('fails on a lib name a src/ module uses without importing it', () => {
    let line
    // The type check alone: StandardJS's no-undef would refuse this first in `npm run lint`.
    const { status, output } = lintCopy({ [SOURCE]: (text) => { line = text.split('\n').length; return text + 'wrapIndex(1, 1, 3)\n' } }, 'typecheck')
    assert.notEqual(status, 0, output)
    assert.match(output, new RegExp(`^${SOURCE.replaceAll('.', '\\.')}\\(${line},\\d+\\): error TS2304`, 'm'))
  })

  it('fails on a wrong argument to a Node call in live/ and in test/', () => {
    const result = lintCopy({
      // Imported where it is used: StandardJS refuses an `import` line below a module's body.
      'live/settle.mjs': append("\n;(await import('node:path')).join(1)\n"),
      'test/unit-start.js': append("\nrequire('node:path').join(1)\n")
    }, 'typecheck')
    assertWrongArgument(result, 'live/settle.mjs')
    assertWrongArgument(result, 'test/unit-start.js')
  })

  it('fails on a misspelt SudokuPad member in a lib function that is handed the app or Framework', () => {
    const result = lintCopy({
      'lib/bottom-row.js': (text) => text.replace('app.refreshControls()', 'app.refreshControl()'),
      'lib/settings-dialog.js': (text) => text.replace('framework.closeDialog()', 'framework.closeDialg()')
    }, 'typecheck')
    assert.notEqual(result.status, 0, result.output)
    for (const file of ['bottom-row', 'settings-dialog']) assert.match(result.output, new RegExp(`^lib/${file}\\.js\\(\\d+,\\d+\\): error TS2551`, 'm'))
  })
})
