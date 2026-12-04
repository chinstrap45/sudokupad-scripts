'use strict'
// Runs the `shellcheck` on PATH at error severity over the tracked shell files (#1155). It is installed, never downloaded while a check runs
// (Chris, 2026-11-24), so a missing binary is a failure that names the install line, never a pass.
const { spawnSync } = require('node:child_process')

const INSTALL = 'sudo apt-get install shellcheck'

/** @type {(cwd: string) => string[]} */
const trackedShellFiles = (cwd) => {
  const run = spawnSync('git', ['ls-files', '-z', '*.sh'], { cwd, encoding: 'utf8' })
  if (run.status !== 0) throw new Error(`git ls-files failed: ${run.stderr || run.error}`)
  return run.stdout.split('\0').filter(Boolean)
}

// `run` is spawnSync's shape, so a test passes a stand-in for the binary.
/**
 * @typedef {Partial<Pick<import('node:child_process').SpawnSyncReturns<string>, 'status' | 'stdout' | 'stderr'>> & { error?: NodeJS.ErrnoException }} Ran
 * @typedef {(command: string, args: string[], options: import('node:child_process').SpawnSyncOptionsWithStringEncoding) => Ran} Run
 *
 * @param {string[]} files
 * @param {{ cwd?: string, run?: Run }} [options]
 */
function shellcheck (files, { cwd, run = spawnSync } = {}) {
  const result = run('shellcheck', ['-S', 'error', ...files], { cwd, encoding: 'utf8' })
  if (result.error && result.error.code === 'ENOENT') return { ok: false, output: `shellcheck is not on PATH: ${INSTALL}` }
  if (result.error) return { ok: false, output: `shellcheck did not run: ${result.error.message}` }
  return { ok: result.status === 0, output: `${result.stdout}${result.stderr}`.trim() }
}

module.exports = { shellcheck, trackedShellFiles }
