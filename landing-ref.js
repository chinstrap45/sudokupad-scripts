'use strict'
// The ref a branch's changes are measured against: origin/dev, where work lands. A clone with no origin/dev measures against origin/main,
// which lags dev: fetch dev for the checks to read their real base.
const { execFileSync } = require('node:child_process')

/** @param {string} cwd a checkout */
function landingRef (cwd) {
  try {
    execFileSync('git', ['rev-parse', '--verify', '--quiet', 'refs/remotes/origin/dev'], { cwd, stdio: 'pipe' })
    return 'origin/dev'
  } catch (error) {
    // --verify --quiet exits 1, saying nothing, for a ref that is not there; anything else (not a repository) is no answer.
    const { status, stderr } = /** @type {{ status?: number, stderr?: Buffer }} */ (error)
    if (status === 1 && !String(stderr).trim()) return 'origin/main'
    throw error
  }
}

// The ref a changed script's @version must be above: the spec branch for a slice of a spec, else landingRef. dev moves while a spec is built, so a slice
// measured against dev fails for a script only dev raised since; the spec's own pull request into dev is measured against dev.
// GitHub names a pull request's base in GITHUB_BASE_REF; a worker's checkout has it in branch.<name>.base.
/**
 * @param {string} cwd a checkout
 * @param {Record<string, string | undefined>} env
 */
function versionBase (cwd, env) {
  const base = env.GITHUB_BASE_REF || configuredBase(cwd)
  return /^spec-\d+$/.test(base) ? `origin/${base}` : landingRef(cwd)
}

/** @param {string} cwd a checkout */
function configuredBase (cwd) {
  const git = (/** @type {string[]} */ ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: 'pipe' }).trim()
  const branch = git('branch', '--show-current')
  return branch === '' ? '' : git('config', '--default', '', '--get', `branch.${branch}.base`)
}

module.exports = { landingRef, versionBase }
