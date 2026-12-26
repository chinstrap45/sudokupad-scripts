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

module.exports = { landingRef }
