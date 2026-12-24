'use strict'
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { execFileSync } = require('node:child_process')

// An empty Git repository in a temporary folder, deleted when the test `t` ends. Git's own variables, set in a hook, must not steer it.
/** @param {import('node:test').TestContext} t */
function throwawayRepo (t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'throwaway-repo-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')))
  /** @param {string[]} args */
  const git = (...args) => execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...args], { cwd: dir, env, stdio: 'pipe' })
  /** @param {string} file @param {string} text */
  const put = (file, text) => {
    fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true })
    fs.writeFileSync(path.join(dir, file), text)
  }
  git('init', '-q', '-b', 'base')
  return { dir, env, git, put }
}

module.exports = { throwawayRepo }
