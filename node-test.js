'use strict'
// `node node-test.js <node --test arguments>`: what `npm test` and `npm run test:live:files` run. A bare `node --test` starts about one file per core
// (31 on the dev box), which loaded the shared machine; this caps it at DEFAULT_JOBS. TESTS_JOBS, a whole number of 1 or more, sets the width: a worker raises
// it only after recording a parallel job. Any other value, or a bad LIVE_BROWSER, stops the run with exit 2.
const { spawn } = require('node:child_process')

const DEFAULT_JOBS = 4

function jobsFrom (env) {
  const raw = env.TESTS_JOBS
  if (raw === undefined || raw === '') return DEFAULT_JOBS
  if (!/^[1-9]\d*$/.test(raw)) throw new Error(`TESTS_JOBS needs a whole number of 1 or more, got "${raw}"`)
  return Number(raw)
}

const nodeTestArgs = (env, args) => ['--test', `--test-concurrency=${jobsFrom(env)}`, ...args]

module.exports = { DEFAULT_JOBS, jobsFrom, nodeTestArgs }

if (require.main === module) {
  // Loading it checks LIVE_BROWSER, and exits 2 on a bad value.
  if (process.env.LIVE_BROWSER) require('./live/session.mjs')
  let args
  try { args = nodeTestArgs(process.env, process.argv.slice(2)) } catch (e) {
    console.error(`node-test.js: ${e.message}`)
    process.exit(2)
  }
  const child = spawn(process.execPath, args, { stdio: 'inherit' })
  // Not spawnSync: a signal sent to this wrapper (a timeout, a Ctrl-C to the group aside) must reach `node --test`, which stops its test processes.
  for (const signal of /** @type {const} */ (['SIGINT', 'SIGTERM', 'SIGHUP'])) process.on(signal, () => child.kill(signal))
  child.on('error', (e) => {
    console.error(`node-test.js: ${e.message}`)
    process.exit(2)
  })
  // A child killed by a signal has no code: that is a failure, never a pass.
  child.on('close', (code) => process.exit(code ?? 1))
}
