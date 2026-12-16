'use strict'
// The type check of `npm run lint`: tsc twice, over lib/, src/, types/ and the root scripts (tsconfig.json), then with Node's types over
// live/ and test/ too (tsconfig.tools.json). It checks a copy of the tree in which each built root `*.user.js` is a stand-in that
// re-exports its src/ entry file, so lib/ and src/ are checked as modules and a name used without an import fails.
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const { SOURCE_FOLDERS } = require('./script-registry.js')

// Node finds the packages in this folder or in one above it, as for a worktree with none of its own.
const TYPESCRIPT = path.dirname(require.resolve('typescript/package.json'))
const TSC = path.join(TYPESCRIPT, 'bin', 'tsc')

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'typecheck-scripts-'))
try {
  const rootFiles = fs.readdirSync(__dirname).filter((name) => /\.[cm]?js$/.test(name) && !name.endsWith('.user.js'))
  for (const name of ['tsconfig.json', 'tsconfig.tools.json', 'package.json', 'package-lock.json', 'lib', 'src', 'types', 'live', 'test', ...rootFiles]) {
    fs.cpSync(path.join(__dirname, name), path.join(dir, name), { recursive: true })
  }
  fs.symlinkSync(path.dirname(TYPESCRIPT), path.join(dir, 'node_modules'))
  // A script built from src/ is checked there, and its root file is the build's output: the copy has a stand-in that exports what the entry file does, for the tests that require it.
  for (const [file, folder] of Object.entries(SOURCE_FOLDERS)) {
    fs.writeFileSync(path.join(dir, file), `export * from './${folder}/${path.basename(folder)}.js'\n`)
  }
  for (const project of ['tsconfig.json', 'tsconfig.tools.json']) {
    const { status, error } = spawnSync(process.execPath, [TSC, '-p', project], { cwd: dir, stdio: 'inherit' })
    if (error) throw error
    if (status !== 0) process.exitCode = status ?? 1
  }
} finally {
  fs.rmSync(dir, { recursive: true, force: true })
}
