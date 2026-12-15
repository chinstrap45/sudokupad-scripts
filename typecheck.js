'use strict'
// The type check of `npm run lint`: tsc twice, over lib/, types/ and each published script (tsconfig.json), then with Node's types over
// live/ and test/ too (tsconfig.tools.json). It reads a copy of the tree in which every copied lib block is blank, so a block is checked
// once, in lib/, which is ES modules; a script's names from a block resolve to lib/'s own through types/lib-globals.d.ts, which declares every
// name a lib module exports as a global of the copy, the way the copied block declared it in the script.
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const { publishedScriptFiles, sourceFolder } = require('./script-registry.js')
const { blankLibBlocks } = require('./sync-lib.js')

// Node finds the packages in this folder or in one above it, as for a worktree with none of its own.
const TYPESCRIPT = path.dirname(require.resolve('typescript/package.json'))
const TSC = path.join(TYPESCRIPT, 'bin', 'tsc')

const EXPORTED = /^export (?:async function\*?|function\*?|const|let|var|class) ([A-Za-z_$][\w$]*)/gm

/** @returns {string} a declaration file that gives every name a lib module exports to the scripts as a global */
function libGlobals () {
  const modules = fs.readdirSync(path.join(__dirname, 'lib')).filter((f) => f.endsWith('.js') && !f.endsWith('.test.js')).sort()
  const lines = modules.flatMap((file) => [...fs.readFileSync(path.join(__dirname, 'lib', file), 'utf8').matchAll(EXPORTED)]
    .map((match) => `  const ${match[1]}: typeof import('../lib/${file}').${match[1]}`))
  return `export {}\ndeclare global {\n${lines.join('\n')}\n}\n`
}

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'typecheck-scripts-'))
try {
  const rootFiles = fs.readdirSync(__dirname).filter((name) => /\.[cm]?js$/.test(name) && !name.endsWith('.user.js'))
  for (const name of ['tsconfig.json', 'tsconfig.tools.json', 'package.json', 'package-lock.json', 'lib', 'src', 'types', 'live', 'test', ...rootFiles]) {
    fs.cpSync(path.join(__dirname, name), path.join(dir, name), { recursive: true })
  }
  fs.symlinkSync(path.dirname(TYPESCRIPT), path.join(dir, 'node_modules'))
  fs.writeFileSync(path.join(dir, 'types', 'lib-globals.d.ts'), libGlobals())
  // A script built from src/ is checked there, and its root file is the build's output: the copy has a stand-in that exports what the entry file does, for the tests that require it.
  for (const file of publishedScriptFiles().filter((f) => sourceFolder(f))) {
    fs.writeFileSync(path.join(dir, file), `export * from './${sourceFolder(file)}/${path.basename(sourceFolder(file))}.js'\n`)
  }
  for (const file of publishedScriptFiles().filter((f) => !sourceFolder(f))) fs.writeFileSync(path.join(dir, file), blankLibBlocks(fs.readFileSync(path.join(__dirname, file), 'utf8')))
  for (const project of ['tsconfig.json', 'tsconfig.tools.json']) {
    const { status, error } = spawnSync(process.execPath, [TSC, '-p', project], { cwd: dir, stdio: 'inherit' })
    if (error) throw error
    if (status !== 0) process.exitCode = status ?? 1
  }
} finally {
  fs.rmSync(dir, { recursive: true, force: true })
}
