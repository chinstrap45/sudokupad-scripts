'use strict'
// The type check of `npm run lint`: tsc twice over the tree as it is, lib/, src/ and types/ (tsconfig.json), then with Node's types over live/
// and test/ too (tsconfig.tools.json). `noImplicitAny` is on for lib/ and src/ (tsconfig.json) and off for live/ and test/ (#1986, #1991). The built root `*.user.js` files are in none of them: lib/ and src/ are checked as modules, so a name used
// without an import fails.
const path = require('node:path')
const { spawnSync } = require('node:child_process')

// Node finds the packages in this folder or in one above it, as for a worktree with none of its own.
const TSC = path.join(path.dirname(require.resolve('typescript/package.json')), 'bin', 'tsc')

for (const project of ['tsconfig.json', 'tsconfig.tools.json']) {
  const { status, error } = spawnSync(process.execPath, [TSC, '-p', project], { cwd: __dirname, stdio: 'inherit' })
  if (error) throw error
  if (status !== 0) process.exitCode = status ?? 1
}
