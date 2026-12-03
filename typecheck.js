'use strict'
// The type check of `npm run lint`: tsc over lib/, types/ and each published script. It reads a copy of the tree in which every copied lib
// block is blank, so a block is checked once, in lib/, and a script's names from it resolve to lib/'s own.
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const { publishedScriptFiles } = require('./script-registry.js')
const { blankLibBlocks } = require('./sync-lib.js')

const TSC = path.join(path.dirname(require.resolve('typescript/package.json')), 'bin', 'tsc')

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'typecheck-scripts-'))
try {
  for (const name of ['tsconfig.json', 'lib', 'types']) fs.cpSync(path.join(__dirname, name), path.join(dir, name), { recursive: true })
  for (const file of publishedScriptFiles()) fs.writeFileSync(path.join(dir, file), blankLibBlocks(fs.readFileSync(path.join(__dirname, file), 'utf8')))
  const { status, error } = spawnSync(process.execPath, [TSC, '-p', 'tsconfig.json'], { cwd: dir, stdio: 'inherit' })
  if (error) throw error
  process.exitCode = status ?? 1
} finally {
  fs.rmSync(dir, { recursive: true, force: true })
}
