// `npm run watch:live`: runs the full live suite every night (#1026), and files a `bug` and `needs-info` issue when it is red, naming the failing tests. The full
// suite is no merge gate: a worker runs only the live files a change touches (`live/changed.mjs`), and this run is the backstop for the rest. Meant for a daily schedule.
// SudokuPad is recorded again for every run (LIVE_REFRESH=1), since `?v=` may not move when its assets do (docs/research/sudokupad-version-signal.md).
//
// `watch.yml` runs it once per browser (`LIVE_BROWSER`), and every title here names the browser (#1795), so a red Firefox night files its own issue while a Chrome one
// is open. A run also writes the tests it skipped, with each skip line, into the job summary.
//
// A red night that finds its issue still open (one title a browser, whatever the SudokuPad version) comments on it instead of filing another. A night that cannot be called
// green files one "did not run" issue, which stays open until read and is filed once: the suite could not get as far as the checks (no Chromium, a failed
// recording, no version read), it exited 0 having run no tests, or the run before this one is over 36 hours old, which means GitHub skipped a night (the next
// night's run says so, since a run that never started cannot). Exit 1 for all of those, so the night is red in Actions too.

import { appendFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { cacheHome, liveVersion } from './cache.mjs'
import { fileIssue, issueTrailer, REPO, run } from './issues.mjs'
import { browserFrom } from './session.mjs'

// Playwright looks for its browsers in `<cache home>/ms-playwright` on Linux, so moving the harness cache with
// XDG_CACHE_HOME (live/cache.mjs) would move that lookup too. The pin is the folder it would use with XDG_CACHE_HOME unset.
/** @param {NodeJS.ProcessEnv} env @param {string} home @param {NodeJS.Platform} [platform] */
export const suiteEnv = (env, home, platform = process.platform) => platform === 'linux' && env.XDG_CACHE_HOME && !env.PLAYWRIGHT_BROWSERS_PATH && !env.npm_config_playwright_browsers_path
  ? { ...env, PLAYWRIGHT_BROWSERS_PATH: join(cacheHome({}, home), 'ms-playwright') }
  : env

// What `npm run test:live` runs with under the watch. LIVE_TIMING=1 makes attack 78's time budget count (live/attacks-display.live.mjs).
/** @param {NodeJS.ProcessEnv} env @param {string} home @param {NodeJS.Platform} [platform] */
export const suiteRunEnv = (env, home, platform) => ({ ...suiteEnv(env, home, platform), LIVE_REFRESH: '1', LIVE_TIMING: '1', NODE_OPTIONS: '--test-reporter=tap' })

// GitHub starts a scheduled run late, sometimes by hours: 36 hours between two runs of a nightly schedule means one was skipped.
export const MISSED_NIGHT_MS = 36 * 60 * 60 * 1000

// The summary line of `node --test --test-reporter=tap`, 0 when there is none: a run that crashed before any test, or was given no file, prints no summary.
/** @param {string} tap */
export const testsRan = (tap) => Number(/^# tests (\d+)$/m.exec(tap)?.[1] ?? 0)

// What failed in `node --test --test-reporter=tap` output. `checks` are tests that ran and failed or hit the test time limit. `unrun` are
// what never got to run: a file whose process ended non-zero (it failed to load, or exited so after its tests) and a suite whose `before`
// hook threw, which is how a missing Chromium or a failed recording shows. A parent suite fails only because something inside it did, and a
// test cancelled with its parent failed nothing itself, so neither is listed. A failing `# TODO` test does not fail the run. `other` names
// each failure of a type this does not know (`name (type)`), so a new Node's failure is read and not dropped (#1959).
// Node 24 writes `exitCode:` in the result block of a file's own entry and not of a test, so a top-level test that failed is a check like any other.
/** @param {string} tap @returns {{ checks: string[], unrun: string[], other: string[] }} */
export function failedChecks (tap) {
  const lines = tap.split('\n')
  const checks = []
  const unrun = []
  const other = []
  lines.forEach((line, i) => {
    const m = /^( *)not ok \d+ - (.*)$/.exec(line)
    if (!m || / # TODO\b/.test(m[2])) return
    const next = lines.slice(i + 1).findIndex((l) => /^ *(not )?ok \d+ /.test(l))
    const block = lines.slice(i + 1, next === -1 ? undefined : i + 1 + next).join('\n')
    const type = /failureType: '(\w+)'/.exec(block)?.[1]
    const name = m[2].replace(/\\([#\\])/g, '$1')
    if (type === 'hookFailed' || (type === 'testCodeFailure' && m[1] === '' && /^ {2}exitCode: /m.test(block))) unrun.push(name)
    else if (type === 'testCodeFailure' || type === 'testTimeoutFailure') checks.push(name)
    else if (type !== 'subtestsFailed' && type !== 'cancelledByParent') other.push(`${name} (${type ?? 'no failure type'})`)
  })
  return { checks, unrun, other }
}

// What an issue calls the browser `LIVE_BROWSER` names.
const BROWSER_NAMES = { chromium: 'Chrome', firefox: 'Firefox' }
/** @typedef {keyof typeof BROWSER_NAMES} BrowserName */

// The skip lines of `node --test --test-reporter=tap` output. `# skipped` counts tests only: a suite skipped whole never registers its tests, so it is
// counted apart. A `#` in a test's name is escaped, so the first bare ` # SKIP` starts the reason.
/** @param {string} tap */
const skipLines = (tap) => {
  const lines = tap.split('\n')
  const unescape = (text) => text.replace(/\\([#\\])/g, '$1')
  return lines.flatMap((line, i) => {
    const m = /^ *ok \d+ - (.*?) # SKIP(?: (.*))?$/.exec(line)
    if (!m) return []
    const end = lines.findIndex((l, j) => j > i && l.trim() === '...')
    const suite = lines[i + 1]?.trim() === '---' && lines.slice(i + 2, end).some((l) => l.trim() === "type: 'suite'")
    const reason = m[2] ? `: ${unescape(m[2])}` : ''
    return [{ suite, text: `${unescape(m[1])}${suite ? ' (whole suite)' : ''}${reason}` }]
  })
}

// What the job summary says of the tests a run skipped (live/README.md § The daily watch).
/** @param {string} tap @param {BrowserName} browser */
export const skipSummary = (tap, browser) => {
  const title = `### Skipped in ${BROWSER_NAMES[browser]}`
  const count = /^# skipped (\d+)$/m.exec(tap)?.[1]
  if (count === undefined) return `${title}\n\nThe run printed no test summary, so the skip count is unknown.\n`
  const skips = skipLines(tap)
  const suites = skips.filter((s) => s.suite).length
  const beside = suites ? `, and ${suites} whole suite${suites === 1 ? '' : 's'} (${suites === 1 ? 'its' : 'their'} tests are not in that count)` : ''
  const list = skips.length ? `\n\`\`\`text\n${skips.map((s) => s.text).join('\n')}\n\`\`\`\n` : ''
  return `${title}\n\n${count} test${count === '1' ? '' : 's'} skipped${beside}.\n${list}`
}

const TRAILER = issueTrailer('npm run watch:live', 'live/watch.mjs')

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
    TRAILER
  ].join('\n'),
  comment: [`Red again on ${day(now)}, on SudokuPad ${version}. Failing checks:`, '', ...failingList(failed)].join('\n')
})

// The title, one a browser, is the dedupe key: `fileIssue` files an `once` issue only when no open issue has its title, and posts `comment` on the open one, so a second
// cause on a night that already filed it (a skipped night, then a suite that would not start) is not lost. watch.yml files the same title when a step before this fails.
/** @param {string} version @param {string} why @param {{ now?: number, browser?: BrowserName }} [when] */
export const didNotRunIssue = (version, why, { now = Date.now(), browser = 'chromium' } = {}) => ({
  title: `Watch did not run in ${BROWSER_NAMES[browser]}: the live suite could not be checked`,
  once: true,
  body: [
    `\`npm run watch:live\` could not check SudokuPad ${version} in ${BROWSER_NAMES[browser]}, so the next run tries again. The cause may be this machine (no ${browser[0].toUpperCase()}${browser.slice(1)}, no network), a SudokuPad change that stopped the suite starting (the version tag gone, a control renamed) or GitHub not starting a scheduled run; what stopped it:`,
    '',
    why,
    '',
    TRAILER
  ].join('\n'),
  comment: `Again on ${day(now)}: ${why}`
})

// A suite that could not get to its checks (or a version that could not be read) files the did-not-run issue: a bug for it would blame SudokuPad, which may or may
// not be at fault. A suite that exited 0 having run no tests is the same, never a green night. A missed night files the same issue and still runs the suite.
/**
 * @param {{ browser?: BrowserName, liveVersion: () => Promise<string>, now: () => number, previousRunAt: () => Promise<number | null>, runSuite: () => Promise<{ ok: boolean, output: string }>, writeSummary?: (text: string) => Promise<unknown>, fileIssue: (issue: ReturnType<typeof issueFor>) => Promise<unknown> }} seams
 * @returns {Promise<string>} 'green', 'red', 'did-not-run' or 'missed-night'
 */
export async function watch ({ browser = 'chromium', liveVersion, now, previousRunAt, runSuite, writeSummary = async () => {}, fileIssue }) {
  let version = 'unknown'
  const didNotRun = async (why) => {
    await fileIssue(didNotRunIssue(version, why, { now: now(), browser }))
    return 'did-not-run'
  }
  try { version = await liveVersion() } catch (e) { return didNotRun(`the version could not be read: ${e.message}`) }
  // The suite runs whatever this finds: it is the only full run, and a failed lookup must not cost the night its checks. Not green either way.
  let flagged = null
  try {
    const previous = await previousRunAt()
    if (previous !== null && now() - previous > MISSED_NIGHT_MS) {
      flagged = 'missed-night'
      await fileIssue(didNotRunIssue(version, `no run of the watch between ${new Date(previous).toISOString()} and ${new Date(now()).toISOString()}: GitHub skipped a night, or the workflow was off.`, { now: now(), browser }))
    }
  } catch (e) {
    flagged = 'did-not-run'
    await fileIssue(didNotRunIssue(version, `the run before this one could not be read, so a skipped night cannot be ruled out: ${e.message}`, { now: now(), browser }))
  }
  let result
  try { result = await runSuite() } catch (e) { return didNotRun(`the suite could not be started: ${e.message}`) }
  const { ok, output } = result
  // The summary is extra: failing to write it must not keep a red night from being filed.
  try { await writeSummary(skipSummary(output, browser)) } catch (e) { console.error(`watch:live: the job summary was not written: ${e.message}`) }
  if (!ok) {
    const failed = failedChecks(output)
    if (failed.checks.length === 0 && failed.other.length === 0) return didNotRun(`the suite failed with no failing check (${failed.unrun.length} unrun): ${failed.unrun.join(', ') || 'see the workflow log'}`)
    await fileIssue(issueFor(version, failed, { now: now(), browser }))
    return 'red'
  }
  if (testsRan(output) === 0) return didNotRun('the suite exited 0 but ran no tests')
  return flagged ?? 'green'
}

/** @param {string} outcome */
export const exitCodeFor = (outcome) => outcome === 'green' ? 0 : 1

// When the run of the watch before this one started, or null when there is none or this is not a GitHub Actions run (a hand run has nothing to compare with).
// A run that GitHub never started leaves no record, so the gap between two records is how a skipped night shows. gh failing is an error, not "no earlier run".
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
  const outcome = await watch({
    browser: browserFrom(process.env),
    // Off Actions there is no summary file, and the run's output is on the screen.
    writeSummary: async (text) => { if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, text) },
    liveVersion,
    now: () => Date.now(),
    previousRunAt: () => previousRunAt(process.env),
    runSuite: () => run('npm', ['run', 'test:live'], { env: suiteRunEnv(process.env, homedir()) }),
    fileIssue
  })
  console.error(`watch:live: ${outcome}`)
  process.exitCode = exitCodeFor(outcome)
}
