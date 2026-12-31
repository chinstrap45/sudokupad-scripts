//   npm run test:live:repeat -- [--changed <ref>]  each live test the branch adds or edits since <ref> (default origin/dev), 10 times in each browser on a slowed machine
//   node live/repeat-changed.mjs --part <k>/<n>    one of n parts of that, in the browser LIVE_BROWSER names
//   node live/repeat-changed.mjs --plan            the parts of it as JSON, for the matrix of .github/workflows/ci.yml
// One failure is a red run, and there is no second try. The rule, and why the machine is slowed so: live/README.md § The repeat run.
import { execFileSync, spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { landingRef } from '../landing-ref.js'
import { DEFAULT_JOBS } from '../node-test.js'
import { changedTests } from './changed-tests.mjs'
import { annotation, changedLiveFiles, partOf, runFiles, secondsOf, testTimeoutMs } from './run-live.mjs'

/** @typedef {import('./changed-tests.mjs').Choice & { file: string }} Changed */
/** @typedef {import('./run-live.mjs').Failure} Failure */

const ROOT = fileURLToPath(new URL('..', import.meta.url))
export const REPEATS = 10
// How many times the seconds of live/file-seconds.json (Chromium, four files on four cores) a run costs the one core, as measured on GitHub (#2253).
const COST = { chromium: 2, firefox: 3 }
const BROWSERS = /** @type {(keyof typeof COST)[]} */ (Object.keys(COST))
// What a part is planned to take. One of four runs of a long file takes longer: the job's time limit in ci.yml leaves room for that.
const PART_SECONDS = 15 * 60
// What a run of a file takes beside its tests: a Node process and a browser.
const START_SECONDS = 5
// The most jobs GitHub takes in one matrix.
const MOST_PARTS = 256

/** @param {string} ref @param {string} [cwd] @returns {Changed[]} */
export function changedSince (ref, cwd = ROOT) {
  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 1 << 28 })
  const base = git('merge-base', ref, 'HEAD').trim()
  const older = new Set(git('ls-tree', '-r', '--name-only', base, '--', 'live').split('\n'))
  return changedLiveFiles(ref, cwd).flatMap((file) => {
    const choice = changedTests(older.has(file) ? git('show', `${base}:${file}`) : null, readFileSync(`${cwd}/${file}`, 'utf8'))
    return choice ? [{ file, ...choice }] : []
  })
}

// The runs of one browser with the seconds each should take, keyed `<file> #<n>`.
/** @param {Changed[]} changed @param {Record<string, number>} seconds of a whole file @returns {Record<string, number>} */
export function runsOf (changed, seconds) {
  return Object.fromEntries(changed.flatMap(({ file, share }) => Array.from({ length: REPEATS }, (_, i) => [`${file} #${i + 1}`, START_SECONDS + secondsOf(file, seconds) * share])))
}

const fileOf = (run) => run.slice(0, run.lastIndexOf(' #'))

// The jobs of the matrix: every run of every browser is in exactly one.
/** @param {Changed[]} changed @param {Record<string, number>} seconds */
export function planOf (changed, seconds) {
  const runs = Object.values(runsOf(changed, seconds))
  const total = runs.reduce((sum, s) => sum + s, 0)
  const plan = BROWSERS.flatMap((browser) => {
    // A part with fewer runs than go at once ends no sooner.
    const parts = Math.min(Math.ceil(total * COST[browser] / PART_SECONDS), Math.ceil(runs.length / DEFAULT_JOBS))
    return Array.from({ length: parts }, (_, i) => ({ browser, part: `${i + 1}/${parts}` }))
  })
  if (plan.length > MOST_PARTS) throw new Error(`${changed.length} changed live files need ${plan.length} jobs, and GitHub takes ${MOST_PARTS}: split the pull request`)
  return plan
}

// The seconds after which a run of `file` is stopped: past the time limit of one test, so a hung test fails by itself and says which it is, and twice what the whole file should
// take beside three others on the one core. A run of `only` some tests gets no more than each of them may take, and as much again as one for the hooks.
/** @param {string} file @param {string[] | null} only @param {Record<string, number>} seconds @param {string} browser */
export function limitOf (file, only, seconds, browser) {
  const ofTest = testTimeoutMs() / 1000
  const ofFile = ofTest + 2 * DEFAULT_JOBS * COST[browser] * (START_SECONDS + secondsOf(file, seconds))
  return only === null ? ofFile : Math.min(ofFile, ofTest * (only.length + 1))
}

// Takes the core's share of a test file until it is stopped, or until this process is gone.
const keepBusy = () => {
  const child = spawn(process.execPath, ['-e', 'const parent = process.ppid; while (process.ppid === parent);'], { stdio: 'ignore' })
  return () => { child.kill() }
}

/**
 * Runs each key of `runs` (`<file> #<n>`), DEFAULT_JOBS at a time, and returns the failures that count: of a changed test, or of what stopped it from running.
 * A run still going after `limit(file, only)` seconds is stopped and is such a failure.
 * With fewer runs left than that, `busy` stands in for each missing one, so the last run is as slow as the first.
 * @param {Changed[]} changed
 * @param {string[]} runs
 * @param {(file: string, only: string[] | null) => number} limit
 * @param {{ runOnce?: typeof runFiles, busy?: () => () => void, log?: (line: string) => void }} [options]
 */
export async function repeat (changed, runs, limit, { runOnce = runFiles, busy = keepBusy, log = console.log } = {}) {
  const byFile = new Map(changed.map((c) => [c.file, c]))
  const waiting = [...runs]
  const bad = /** @type {(Failure & { run: string })[]} */ ([])
  // The changed tests that stand in a suite this browser skips whole.
  const skipped = new Set()
  const stops = /** @type {(() => void)[]} */ ([])
  const next = async () => {
    for (let run = waiting.shift(); run !== undefined; run = waiting.shift()) {
      const { file, only, judged } = byFile.get(fileOf(run))
      const wanted = judged.filter((pattern) => !skipped.has(file + pattern))
      if (wanted.length === 0) {
        log(`skipped ${run}: this browser skips its changed tests`)
        continue
      }
      const patterns = wanted.map((pattern) => new RegExp(pattern))
      const started = Date.now()
      let output = ''
      /** @param {string[] | null} only */
      const once = async (only) => {
        const stop = new AbortController()
        const atMost = limit(file, only)
        const timer = setTimeout(() => stop.abort(), atMost * 1000)
        const result = await runOnce([file], { only, write: (text) => { output += text }, signal: stop.signal }).finally(() => clearTimeout(timer))
        if (!stop.signal.aborted) return result
        const error = `stopped with its browsers, still running after ${atMost} s`
        const others = (result.failed.get(file) ?? []).filter((f) => f.path !== file)
        return { ...result, failed: new Map([[file, [{ kind: /** @type {const} */ ('unrun'), name: `${file} ${error}`, path: file, error }, ...others]]]) }
      }
      let result = await once(only)
      // The whole file tells a changed test in a suite skipped whole, which reports nothing when asked for alone, from one that never ran.
      const untried = () => wanted.filter((pattern) => !result.tests.some((path) => new RegExp(pattern).test(path)))
      if (only !== null && result.failed.size === 0 && untried().length > 0) result = await once(null)
      const missing = result.failed.size === 0 ? untried() : []
      const suiteSkipped = result.skipped.some((s) => s.suite)
      if (suiteSkipped) missing.forEach((pattern) => skipped.add(file + pattern))
      const failures = [...result.failed.values()].flat()
      const counted = failures.filter((f) => f.kind === 'unrun' || patterns.some((pattern) => pattern.test(f.path)))
      if (!suiteSkipped) counted.push(...missing.map((pattern) => ({ kind: /** @type {const} */ ('unrun'), name: pattern, path: pattern, error: 'the changed test never ran' })))
      bad.push(...counted.map((f) => ({ ...f, run })))
      const names = (of) => of.map((f) => f.name).join('; ')
      log(`${counted.length ? 'FAILED' : 'passed'} ${run}, ${result.tests.length} test(s), ${Math.round((Date.now() - started) / 1000)} s${counted.length ? `: ${names(counted)}` : ''}`)
      const others = failures.filter((f) => !counted.includes(f))
      if (others.length) log(`  failed beside the changed tests, and not counted: ${names(others)}`)
      if (suiteSkipped && missing.length) log(`  in a suite this browser skips: ${missing.join(', ')}`)
      if (failures.length) log(output)
    }
    stops.push(busy())
  }
  try { await Promise.all(Array.from({ length: DEFAULT_JOBS }, next)) } finally { stops.forEach((stop) => stop()) }
  return bad
}

// Every test process and browser this one starts from here on shares one core.
function slowDown () {
  const core = Math.floor(Math.random() * availableParallelism())
  execFileSync('taskset', ['--all-tasks', '--cpu-list', '--pid', String(core), String(process.pid)], { stdio: ['ignore', 'ignore', 'inherit'] })
  console.log(`up to ${DEFAULT_JOBS} test files at once, all on core ${core}`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values } = parseArgs({ options: { changed: { type: 'string', default: landingRef(ROOT) }, part: { type: 'string', default: '1/1' }, plan: { type: 'boolean' } } })
  const changed = changedSince(values.changed)
  const seconds = JSON.parse(readFileSync(`${ROOT}live/file-seconds.json`, 'utf8'))
  if (values.plan) console.log(JSON.stringify(planOf(changed, seconds)))
  else if (changed.length === 0) console.log(`no live test added or edited since ${values.changed}`)
  else {
    for (const { file, only, judged } of changed) console.log(`${file}: ${only === null ? 'the whole file' : `${judged.join(', ')}${only.length > judged.length ? `, after the ${only.length - judged.length} above it` : ''}`}`)
    const [k, n] = values.part.split('/').map(Number)
    slowDown()
    let red = false
    const all = runsOf(changed, seconds)
    for (const browser of process.env.LIVE_BROWSER ? [process.env.LIVE_BROWSER] : BROWSERS) {
      process.env.LIVE_BROWSER = browser
      const runs = partOf(Object.keys(all), all, k, n)
      console.log(`${browser}, part ${k} of ${n}: ${runs.length} runs`)
      const bad = await repeat(changed, runs, (file, only) => limitOf(file, only, seconds, browser))
      for (const path of new Set(bad.map((f) => f.path))) {
        const failed = bad.filter((f) => f.path === path)
        const file = fileOf(failed[0].run)
        const count = runs.filter((run) => fileOf(run) === file).length
        console.log(annotation('error', `Failed in the repeat run (${browser})`, `${file}: ${path}: ${failed.length} of its ${count} runs in this part: ${failed[0].error}`))
      }
      red ||= bad.length > 0
    }
    // Said either way: Node's run() may leave a code of its own for a failure that does not count.
    process.exitCode = red ? 1 : 0
  }
}
