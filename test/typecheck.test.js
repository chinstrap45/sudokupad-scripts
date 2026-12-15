'use strict'
const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawnSync, execFileSync } = require('node:child_process')
const { unmovedScriptFiles } = require('../script-registry.js')

// Blind to real SudokuPad: most members of its globals are `any` in types/sudokupad.d.ts, so a wrong argument to one passes here, and only the live tests run them.
const ROOT = path.join(__dirname, '..')
// A script still written with copied lib blocks: the plants below go in one (a script built from src/ has neither the blocks nor the guard line).
const SCRIPT = unmovedScriptFiles().find((file) => fs.readFileSync(path.join(ROOT, file), 'utf8').includes('// <lib:wrap-index>'))
// Inside the script's own function, where the linter knows the lib names.
const EXPORTS_GUARD = "  if (typeof module !== 'undefined' && module.exports) {"
const WRONG_LIB_ARGUMENT = "wrapIndex('one', 1, 3)\n"
// Wrong only where types/tools/ is not read, so only the check of lib/ and the scripts sees it.
const WRONG_DOM_ARGUMENT = "document.body.setAttribute('data-planted', 1)\n"

// `npm run lint` over a copy of the working tree, each file in `plants` passed through its edit, so the live tree is never edited.
function lintCopy (plants) {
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
    const { status, stdout, stderr } = spawnSync('npm', ['run', 'lint'], { cwd: dir, encoding: 'utf8' })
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
  it('passes over the tree, reading neither a copied lib block nor the frozen color-by-digit.user.js', () => {
    const { status, output } = lintCopy({
      [SCRIPT]: (text) => text.replace(/^ *\/\/ <\/lib:wrap-index>$/m, (close) => `  ${WRONG_LIB_ARGUMENT}${close}`),
      'color-by-digit.user.js': append("Math.abs('one')\n")
    })
    assert.equal(status, 0, output)
  })

  it('fails on a wrong argument to a lib export, which the linter alone accepts', () => {
    assertWrongArgument(lintCopy({ 'lib/wrap-index.js': append(WRONG_LIB_ARGUMENT) }), 'lib/wrap-index.js')
  })

  it('checks lib/ and the scripts without the types only live/ and test/ have, naming the line', () => {
    let line
    const result = lintCopy({
      'lib/wrap-index.js': append(WRONG_DOM_ARGUMENT),
      [SCRIPT]: (text) => {
        const [before, after] = text.split(EXPORTS_GUARD)
        line = before.split('\n').length
        return `${before}  ${WRONG_DOM_ARGUMENT}${EXPORTS_GUARD}${after}`
      }
    })
    assertWrongArgument(result, 'lib/wrap-index.js')
    assertWrongArgument(result, SCRIPT, line)
  })

  it('fails on a wrong argument to a Node call in live/ and in test/', () => {
    const result = lintCopy({
      // Imported where it is used: StandardJS refuses an `import` line below a module's body.
      'live/settle.mjs': append("\n;(await import('node:path')).join(1)\n"),
      'test/unit-start.js': append("\nrequire('node:path').join(1)\n")
    })
    assertWrongArgument(result, 'live/settle.mjs')
    assertWrongArgument(result, 'test/unit-start.js')
  })

  it('fails on a misspelt SudokuPad member in a lib function that is handed the app or Framework', () => {
    const result = lintCopy({
      'lib/bottom-row.js': (text) => text.replace('app.refreshControls()', 'app.refreshControl()'),
      'lib/settings-dialog.js': (text) => text.replace('framework.closeDialog()', 'framework.closeDialg()')
    })
    assert.notEqual(result.status, 0, result.output)
    for (const file of ['bottom-row', 'settings-dialog']) assert.match(result.output, new RegExp(`^lib/${file}\\.js\\(\\d+,\\d+\\): error TS2551`, 'm'))
  })
})
