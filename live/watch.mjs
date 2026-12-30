//   npm run watch:live -- --part <k>/<n>  runs one of n parts of the nightly full live suite and writes its result to live-results/
//   npm run watch:live -- --parts <n>     reads the results of all n parts there and reports them as one night
// A file with a failed check runs once more, as on a pull request (`runPart` of live/run-live.mjs). What fails twice files a `bug`
// and `needs-info` issue naming the tests; what passed the second time leaves the night green and files an issue of its own. A night that cannot be called green files a "did not run" issue and exits 1.
// SudokuPad is recorded again for every run (LIVE_REFRESH=1), since `?v=` may not move when its assets do (docs/research/sudokupad-version-signal.md).
// `watch.yml` runs the parts of each browser (`LIVE_BROWSER`) on machines of their own and then one report a browser, and every title names the browser, so a red Firefox night files its own issue.

import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { cacheHome, liveVersion } from './cache.mjs'
import { fileIssue, issueTrailer, REPO, run, runUrlOf } from './issues.mjs'
import { filesOfPart, runPart } from './run-live.mjs'
import { browserFrom } from './session.mjs'

// Playwright looks for its browsers in `<cache home>/ms-playwright` on Linux, so moving the harness cache with
// XDG_CACHE_HOME (live/cache.mjs) would move that lookup too. The pin is the folder it would use with XDG_CACHE_HOME unset.
/** @param {NodeJS.ProcessEnv} env @param {string} home @param {NodeJS.Platform} [platform] */
export const suiteEnv = (env, home, platform = process.platform) => platform === 'linux' && env.XDG_CACHE_HOME && !env.PLAYWRIGHT_BROWSERS_PATH && !env.npm_config_playwright_browsers_path
  ? { ...env, PLAYWRIGHT_BROWSERS_PATH: join(cacheHome({}, home), 'ms-playwright') }
  : env

// LIVE_TIMING=1 makes attack 78's time budget count (live/attacks-display.live.mjs), and LIVE_WINDOW=1 fails the window pictures on a machine with no virtual screen (live/window.mjs).
/** @param {NodeJS.ProcessEnv} env @param {string} home @param {NodeJS.Platform} [platform] */
export const suiteRunEnv = (env, home, platform) => ({ ...suiteEnv(env, home, platform), LIVE_REFRESH: '1', LIVE_TIMING: '1', LIVE_WINDOW: '1' })

const RESULTS = fileURLToPath(new URL('../live-results', import.meta.url))

/** @typedef {{ skipped: import('./run-live.mjs').Skip[], failed: Map<string, Failure[]>, slipped: Slip[] }} Suite */

/** @param {string} dir @param {string} part `<k>/<n>` */
const resultFile = (dir, part) => join(dir, `${part.replace('/', '-of-')}.json`)

/** @param {string} dir @param {string} part `<k>/<n>` @param {typeof runPart} [run] @returns {Promise<boolean>} whether every file passed */
export async function writePart (dir, part, run = runPart) {
  const { first: { tests, skipped }, failed, slipped } = await run(filesOfPart(part), { again: loaded })
  await mkdir(dir, { recursive: true })
  await writeFile(resultFile(dir, part), JSON.stringify({ tests, skipped, failed: [...failed], slipped }))
  return failed.size === 0
}

// A part with no result (its machine was lost, or a step before the suite failed) or no test did not run: it stands beside what the other parts found.
/** @param {string} dir @param {number} count @returns {Promise<Suite>} */
export async function readParts (dir, count) {
  const suite = /** @type {Suite} */ ({ skipped: [], failed: new Map(), slipped: [] })
  for (let k = 1; k <= count; k++) {
    const path = `part ${k} of ${count}`
    const didNotRun = (error) => suite.failed.set(path, [{ kind: 'unrun', name: `${path}: ${error}`, path, error }])
    try {
      const { tests, skipped, failed, slipped } = JSON.parse(await readFile(resultFile(dir, `${k}/${count}`), 'utf8'))
      suite.skipped.push(...skipped)
      suite.slipped.push(...slipped)
      for (const [file, failures] of failed) suite.failed.set(file, failures)
      if (tests.length === 0 && failed.length === 0) didNotRun('it passed but ran no tests')
    } catch (e) { didNotRun(`its result could not be read: ${e.message}`) }
  }
  return suite
}

// GitHub starts a scheduled run late, sometimes by hours: 36 hours between two runs of a nightly schedule means one was skipped.
export const MISSED_NIGHT_MS = 36 * 60 * 60 * 1000

/** @typedef {import('./run-live.mjs').Failure} Failure */
/** @typedef {Failure & { file: string }} Slip a check that failed once and passed the second time */
/** @typedef {{ checks: string[], unrun: string[], other: string[] }} FailedNames */

// A file that did not load is reported, not tried again: its own failure is all there is of it.
/** @param {Failure[]} failures @param {string} file */
export const loaded = (failures, file) => failures.some((f) => f.path !== file)

/** @param {Iterable<Failure[]>} failures @returns {FailedNames} */
export const failedNames = (failures) => {
  const all = [...failures].flat()
  const named = (kind) => all.filter((f) => f.kind === kind).map((f) => f.name)
  return { checks: named('check'), unrun: named('unrun'), other: named('other') }
}

const BROWSER_NAMES = { chromium: 'Chrome', firefox: 'Firefox' }
/** @typedef {keyof typeof BROWSER_NAMES} BrowserName */

const list = (lines) => lines.length ? `\n\`\`\`text\n${lines.join('\n')}\n\`\`\`\n` : ''

// What the job summary says of the tests a run skipped (live/README.md § The daily watch). A suite skipped whole never registers its tests, so it is counted apart.
/** @param {import('./run-live.mjs').Skip[]} skipped @param {BrowserName} browser */
export const skipSummary = (skipped, browser) => {
  const suites = skipped.filter((s) => s.suite).length
  const count = skipped.length - suites
  const beside = suites ? `, and ${suites} whole suite${suites === 1 ? '' : 's'} (${suites === 1 ? 'its' : 'their'} tests are not in that count)` : ''
  const lines = skipped.map(({ name, suite, reason }) => `${name}${suite ? ' (whole suite)' : ''}${reason ? `: ${reason}` : ''}`)
  return `### Skipped in ${BROWSER_NAMES[browser]}\n\n${count} test${count === 1 ? '' : 's'} skipped${beside}.\n${list(lines)}`
}

/** @param {Slip[]} slipped @param {BrowserName} browser */
export const slipSummary = (slipped, browser) => slipped.length
  ? `\n### Passed the second time in ${BROWSER_NAMES[browser]}\n${list(slipped.map((s) => `${s.file}: ${s.name}`))}`
  : ''

// The commit too: a run by hand may test one that is not on dev.
const runLine = () => `The run: ${runUrlOf(process.env) ?? 'not on GitHub Actions, so it has no page'}${process.env.TESTED_COMMIT ? `, on commit ${process.env.TESTED_COMMIT}` : ''}`

const TRAILER = issueTrailer('npm run watch:live', 'live/watch.mjs')

/** @param {{ checks: string[], unrun: string[], other?: string[] }} failed */
const failingList = ({ checks, unrun, other = [] }) => [
  ...checks.map((c) => `- ${c}`),
  ...(other.length ? ['', `${other.length} failure${other.length === 1 ? '' : 's'} of a type the watch does not know:`, '', ...other.map((c) => `- ${c}`)] : []),
  ...(unrun.length ? ['', 'Did not run (a file that failed to load or ended non-zero, or a failed `before` hook):', '', ...unrun.map((c) => `- ${c}`)] : [])
]

const day = (now) => new Date(now).toISOString().slice(0, 10)

// One title a browser whatever the version, and `once`: a night that is red while the issue is open posts `comment` on it instead of filing another, so the one issue
// names the failing tests of every night it stayed open, and the SudokuPad version each ran against.
/** @param {string} version @param {{ checks: string[], unrun: string[], other?: string[] }} failed @param {{ now?: number, browser?: BrowserName }} [when] */
export const issueFor = (version, failed, { now = Date.now(), browser = 'chromium' } = {}) => ({
  title: `Live tests fail in ${BROWSER_NAMES[browser]}: the nightly full suite is red`,
  once: true,
  body: [
    `\`${browser === 'chromium' ? '' : `LIVE_BROWSER=${browser} `}npm run test:live\` is red against SudokuPad ${version}, recorded again for the run. Failing checks:`,
    '',
    ...failingList(failed),
    '',
    runLine(),
    '',
    TRAILER
  ].join('\n'),
  comment: [`Red again on ${day(now)}, on SudokuPad ${version}. Failing checks:`, '', ...failingList(failed), '', runLine()].join('\n')
})

// The checks that failed once and passed the second time: filed as `issueFor` files a red night, one open issue a browser, and the night stays green.
/** @param {string} version @param {Slip[]} slipped @param {{ now?: number, browser?: BrowserName }} [when] */
export const slippedIssue = (version, slipped, { now = Date.now(), browser = 'chromium' } = {}) => {
  // In code marks, so nothing in an error is read as Markdown or as a person's name.
  const lines = slipped.map((s) => `- ${s.name} (\`${s.file}\`)\n  First run: \`${s.error.replaceAll('`', "'")}\``)
  const run = runLine()
  return {
    title: `Live tests passed the second time in ${BROWSER_NAMES[browser]}: checks of the nightly full suite that failed once`,
    once: true,
    body: [
      `Against SudokuPad ${version}, these checks failed and then passed when their file ran once more, so they did not make the night red:`,
      '',
      ...lines,
      '',
      run,
      '',
      'The test may be shaky, but such a failure can also be a real bug in a script that shows only now and then (#2242 was one): find out which before changing the test.',
      '',
      TRAILER
    ].join('\n'),
    comment: [`Again on ${day(now)}, on SudokuPad ${version}. Passed the second time:`, '', ...lines, '', run].join('\n')
  }
}

// Deduped by title as in `issueFor`: a second cause on a night that already filed it (a skipped night, then a suite that would not start) is posted as
// a comment, not lost. watch.yml files the same title when a step before this fails.
/** @param {string} version @param {string} why @param {{ now?: number, browser?: BrowserName }} [when] */
export const didNotRunIssue = (version, why, { now = Date.now(), browser = 'chromium' } = {}) => ({
  title: `Watch did not run in ${BROWSER_NAMES[browser]}: the live suite could not be checked`,
  once: true,
  body: [
    `\`npm run watch:live\` could not check SudokuPad ${version} in ${BROWSER_NAMES[browser]}, so the next run tries again. The cause may be a machine of the run (no ${browser[0].toUpperCase()}${browser.slice(1)}, no network), a SudokuPad change that stopped the suite starting (the version tag gone, a control renamed) or GitHub not starting a scheduled run; what stopped it:`,
    '',
    why,
    '',
    runLine(),
    '',
    TRAILER
  ].join('\n'),
  comment: `Again on ${day(now)}: ${why}\n\n${runLine()}`
})

// A suite that never reached its checks, or a version that could not be read, files the did-not-run issue: a bug would blame SudokuPad, which may not be at
// fault. A part that passed having run no tests is the same, never a green night. A missed night files the same issue, and the suite is still reported.
/**
 * @param {{ browser?: BrowserName, liveVersion: () => Promise<string>, now: () => number, previousRunAt: () => Promise<number | null>, readSuite: () => Promise<Suite>, writeSummary?: (text: string) => Promise<unknown>, fileIssue: (issue: ReturnType<typeof issueFor>) => Promise<unknown> }} seams
 * @returns {Promise<string>} 'green', 'red', 'did-not-run' or 'missed-night'
 */
export async function watch ({ browser = 'chromium', liveVersion, now, previousRunAt, readSuite, writeSummary = async () => {}, fileIssue }) {
  let version = 'unknown'
  const didNotRun = async (why) => {
    await fileIssue(didNotRunIssue(version, why, { now: now(), browser }))
    return 'did-not-run'
  }
  // The suite is reported whatever these two find: it is the only full run, and a failed lookup must not cost the night its checks. Not green either way.
  let flagged = null
  try { version = await liveVersion() } catch (e) { flagged = await didNotRun(`the version could not be read: ${e.message}`) }
  try {
    const previous = await previousRunAt()
    if (previous !== null && now() - previous > MISSED_NIGHT_MS) {
      flagged = 'missed-night'
      await fileIssue(didNotRunIssue(version, `no run of the watch between ${new Date(previous).toISOString()} and ${new Date(now()).toISOString()}: GitHub skipped a night, or the workflow was off.`, { now: now(), browser }))
    }
  } catch (e) {
    flagged = await didNotRun(`the run before this one could not be read, so a skipped night cannot be ruled out: ${e.message}`)
  }
  const { skipped, failed, slipped } = await readSuite()
  // The summary is extra: failing to write it must not keep a red night from being filed.
  try { await writeSummary(skipSummary(skipped, browser) + slipSummary(slipped, browser)) } catch (e) { console.error(`watch:live: the job summary was not written: ${e.message}`) }
  const outcome = await (async () => {
    if (failed.size > 0) {
      const names = failedNames(failed.values())
      if (names.checks.length === 0 && names.other.length === 0) return didNotRun(`the suite failed with no failing check (${names.unrun.length} unrun): ${names.unrun.join(', ')}`)
      await fileIssue(issueFor(version, names, { now: now(), browser }))
      return 'red'
    }
    return flagged ?? 'green'
  })()
  if (slipped.length > 0) await fileIssue(slippedIssue(version, slipped, { now: now(), browser }))
  return outcome
}

/** @param {string} outcome */
export const exitCodeFor = (outcome) => outcome === 'green' ? 0 : 1

// When the previous watch run started; null when there is none or off GitHub Actions (a hand run has nothing to compare with). A run GitHub never started
// leaves no record, so the gap between two records is how a skipped night shows. gh failing is an error, not "no earlier run".
/** @param {Record<string, string | undefined>} env @param {typeof run} [runGh] */
export async function previousRunAt (env, runGh = run) {
  if (env.GITHUB_ACTIONS !== 'true') return null
  const list = await runGh('gh', ['run', 'list', '--repo', REPO, '--workflow', 'watch.yml', '--limit', '20', '--json', 'databaseId,createdAt', '--jq', '.[] | "\\(.databaseId)\t\\(.createdAt)"'])
  if (!list.ok) throw new Error('gh run list failed')
  const earlier = list.output.split('\n').filter(Boolean).map((l) => l.split('\t')).filter(([id]) => id !== env.GITHUB_RUN_ID)
  const times = earlier.map(([, at]) => Date.parse(at))
  // A NaN would make the gap check false and a skipped night would go unreported.
  if (times.some(Number.isNaN)) throw new Error(`gh run list gave a time that does not parse: ${earlier.map(([, at]) => at).join(', ')}`)
  return times.length === 0 ? null : Math.max(...times)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values: { part, parts } } = parseArgs({ options: { part: { type: 'string' }, parts: { type: 'string' } } })
  if (part !== undefined) {
    Object.assign(process.env, suiteRunEnv(process.env, homedir()))
    process.exitCode = await writePart(RESULTS, part) ? 0 : 1
  } else {
    if (!(Number(parts) >= 1)) throw new Error('watch:live takes --part <k>/<n> or --parts <n>')
    const outcome = await watch({
      browser: browserFrom(process.env),
      // Off Actions there is no summary file, and the run's output is on the screen.
      writeSummary: async (text) => { if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, text) },
      liveVersion,
      now: () => Date.now(),
      previousRunAt: () => previousRunAt(process.env),
      readSuite: () => readParts(RESULTS, Number(parts)),
      fileIssue
    })
    console.error(`watch:live: ${outcome}`)
    process.exitCode = exitCodeFor(outcome)
  }
}
