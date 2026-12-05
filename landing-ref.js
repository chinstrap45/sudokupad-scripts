'use strict'
// The ref a branch's changes are measured against: dev, where work lands (#1531). A clone with no origin/dev (every clone until the
// switch-over creates dev) measures against origin/main, so the checks read the same base as before until then.
const { execFileSync } = require('node:child_process')

/** @param {string} cwd a checkout */
function landingRef (cwd) {
  const found = execFileSync('git', ['for-each-ref', '--format=%(refname:short)', 'refs/remotes/origin/dev'], { cwd, encoding: 'utf8', stdio: 'pipe' })
  return found.trim() === '' ? 'origin/main' : 'origin/dev'
}

module.exports = { landingRef }
