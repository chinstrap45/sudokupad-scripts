// The fuzz's monthly score (#1749): `.github/workflows/fuzz-score.yml` runs the mutant sweep and the planted bugs in parts, each writing a JSON file with `--json`, and
// `node live/fuzz/score.mjs <folder of parts>` puts them together, prints the tables, compares the score with the last one and records it. The history is the comments
// of one closed issue titled `HISTORY_TITLE`, so the next run reads it with no local file; only comments the workflow's own account wrote are read, since anyone can
// comment on a public repo. A drop files one `bug` and `needs-info` issue, or comments on it while it is open (`fileIssue` of live/issues.mjs).
// Recorded only from a whole run: a missing script or plant throws. Not in `npm test` as a run; `score.test.mjs` tests the decision with a fake gh.
import { appendFileSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { scriptFiles } from '../../script-registry.js'
import { REPO, fileIssue, gh, issueTrailer, run, runUrlOf } from '../issues.mjs'
import { FAMILIES } from './mutants.mjs'
import { mutantTables } from './mutants-stats.mjs'
import { PLANTS } from './plants.mjs'
import { compareTable } from './plants-stats.mjs'

export const HISTORY_TITLE = 'Fuzz score history'
export const DROP_TITLE = 'Fuzz score dropped'
const MARKER = '<!-- fuzz-score -->'
const BOT = 'github-actions[bot]'
// "Below 30 of 60" (#1749), read as a share so that adding a plant does not change what it asks.
const PLANT_FLOOR = 0.5
const COUNTS = () => ({ caught: 0, missed: 0, invisible: 0, unreachable: 0, 'load-error': 0, 'timed-out': 0 })

/** @typedef {{ caught: number, missed: number, invisible: number, unreachable: number, 'load-error': number, 'timed-out': number }} Counts */
/** @typedef {{ scripts: Record<string, Record<string, Counts>>, plants: { caught: number, hunts: number } }} Score */

/** @param {{ outcomes: { mutant: { file: string, family: string }, verdict: string }[], plantRuns: { caught: boolean, timedOut?: boolean }[] }} run @returns {Score} */
export function scoreOf ({ outcomes, plantRuns }) {
  /** @type {Score['scripts']} */
  const scripts = {}
  for (const { mutant: { file, family }, verdict } of outcomes) {
    const counts = ((scripts[file] ??= {})[family] ??= COUNTS())
    counts[/** @type {keyof Counts} */ (verdict)]++
  }
  // A hunt that timed out with no catch is no hunt, as a timed-out mutant is not fuzzed.
  const hunted = plantRuns.filter((r) => r.caught || !r.timedOut)
  return { scripts, plants: { caught: hunted.filter((r) => r.caught).length, hunts: hunted.length } }
}

// The mutants fuzzed to a verdict: an invisible or unreachable one, a load error or a timeout says nothing about the rules.
/** @param {Score} score */
function share (score) {
  const all = Object.values(score.scripts).flatMap((families) => Object.values(families))
  const caught = all.reduce((n, c) => n + c.caught, 0)
  return { caught, fuzzed: caught + all.reduce((n, c) => n + c.missed, 0) }
}

// Why `current` is a drop, one line each; none when it is not.
/** @param {Score} current @param {Score | null} previous */
export function dropReasons (current, previous) {
  const now = share(current)
  const { caught, hunts } = current.plants
  if (now.fuzzed === 0) throw new Error('no mutant was fuzzed to a verdict, so this run has no score')
  if (hunts === 0) throw new Error('no planted bug was hunted, so this run has no score')
  const reasons = []
  if (previous) {
    const then = share(previous)
    // Cross-multiplied, so two equal shares never differ by a rounding.
    if (now.caught * then.fuzzed < then.caught * now.fuzzed) reasons.push(`The caught share of fuzzed mutants fell: ${now.caught} of ${now.fuzzed} now, ${then.caught} of ${then.fuzzed} last time.`)
  }
  if (caught < hunts * PLANT_FLOOR) reasons.push(`The planted-bug hunts caught ${caught} of ${hunts}, under the floor of ${PLANT_FLOOR * 100}% (${Math.ceil(hunts * PLANT_FLOOR)} of ${hunts}).`)
  return reasons
}

/** @param {any[]} parts @param {{ files: string[], plantIds: string[] }} want */
export function mergeParts (parts, { files, plantIds }) {
  const mutants = parts.filter((p) => p.kind === 'mutants')
  const plants = parts.filter((p) => p.kind === 'plants')
  const outcomes = mutants.flatMap((p) => p.outcomes)
  const plantRuns = plants.flatMap((p) => p.runs)
  const covered = new Set(mutants.flatMap((p) => p.files))
  const planted = new Set(plantRuns.map((r) => r.plant))
  const missing = [...files.filter((f) => !covered.has(f)), ...plantIds.filter((id) => !planted.has(id))]
  if (missing.length) throw new Error(`the run is not whole, nothing from: ${missing.join(', ')}`)
  return { outcomes, plantRuns }
}

// The bot's issues by REST's `creator`: `gh issue list --author app/github-actions` matches nothing.
/** @param {typeof run} runner @returns {Promise<number | undefined>} */
async function historyIssue (runner) {
  const pages = JSON.parse(await gh(['api', `repos/${REPO}/issues?creator=${encodeURIComponent(BOT)}&state=all&per_page=100`, '--paginate', '--slurp'], runner))
  return pages.flat().find((/** @type {{ title: string }} */ i) => i.title === HISTORY_TITLE)?.number
}

/** @param {number | undefined} number @param {typeof run} runner @returns {Promise<Score | null>} */
async function scoreOn (number, runner) {
  if (number === undefined) return null
  const pages = JSON.parse(await gh(['api', `repos/${REPO}/issues/${number}/comments?per_page=100`, '--paginate', '--slurp'], runner))
  const entry = pages.flat().findLast((/** @type {any} */ c) => c.user?.login === BOT && c.body.includes(MARKER))
  return entry ? JSON.parse(/```json\n([\s\S]*?)\n```/.exec(entry.body.split(MARKER)[1])[1]) : null
}

// The last score recorded, or null when there is none yet.
/** @param {typeof run} [runner] */
export const lastScore = async (runner = run) => scoreOn(await historyIssue(runner), runner)

// Compares, files, then records: a filing that fails leaves the last score in place, so the next run sees the same drop.
/** @param {Score} score @param {{ report: string, runUrl?: string, sha?: string }} about @param {typeof run} [runner] */
export async function publishScore (score, { report, runUrl, sha }, runner = run) {
  let number = await historyIssue(runner)
  const reasons = dropReasons(score, await scoreOn(number, runner))
  const where = [sha && `Commit ${sha}.`, runUrl && `Run: ${runUrl}`].filter(Boolean).join(' ')
  const tables = `\`\`\`\n${report}\n\`\`\``
  if (reasons.length) {
    const details = [...reasons, '', where, '', tables].join('\n')
    await fileIssue({
      title: DROP_TITLE,
      once: true,
      body: `The monthly fuzz score (\`.github/workflows/fuzz-score.yml\`) dropped.\n\n${details}\n\n${issueTrailer('node live/fuzz/score.mjs', 'live/fuzz/score.mjs')}`,
      comment: `Another drop.\n\n${details}`
    }, runner)
  }
  if (number === undefined) {
    const url = await gh(['issue', 'create', '--repo', REPO, '--title', HISTORY_TITLE, '--body-file', '-'], runner, {
      input: 'One comment per run of `.github/workflows/fuzz-score.yml`, which reads the last one (`live/fuzz/score.mjs`). Closed on purpose: it is a record, not work to do.'
    })
    number = Number(/\/issues\/(\d+)/.exec(url)?.[1])
    if (!number) throw new Error(`gh issue create printed no issue number: ${url}`)
    await gh(['issue', 'close', String(number), '--repo', REPO], runner)
  }
  await gh(['issue', 'comment', String(number), '--repo', REPO, '--body-file', '-'], runner,
    { input: [where, '', tables, '', MARKER, '```json', JSON.stringify(score), '```'].join('\n') })
  return reasons
}

/** @param {{ outcomes: any[], plantRuns: any[] }} merged @param {{ files: string[], mutantBudget: number, plantBudget: number, config: string }} options */
function reportOf ({ outcomes, plantRuns }, { files, mutantBudget, plantBudget, config }) {
  const kinds = Object.fromEntries(PLANTS.map((p) => [p.id, p.kind]))
  return [...mutantTables(outcomes, { files, families: FAMILIES, budget: mutantBudget }), compareTable({ [config]: plantRuns }, { kinds, budget: plantBudget })].join('\n')
}

// The whole of the workflow's last step: the parts in `folder`, put together, printed, compared and recorded.
/** @param {string} folder @param {{ env?: Record<string, string | undefined>, runner?: typeof run, print?: (line: string) => unknown }} [options] */
export async function scoreRun (folder, { env = process.env, runner = run, print = console.log } = {}) {
  const parts = readdirSync(folder).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(readFileSync(join(folder, f), 'utf8')))
  const files = scriptFiles()
  const merged = mergeParts(parts, { files, plantIds: PLANTS.map((p) => p.id) })
  const mutantPart = parts.find((p) => p.kind === 'mutants')
  const plantPart = parts.find((p) => p.kind === 'plants')
  const report = reportOf(merged, { files, mutantBudget: mutantPart.budget, plantBudget: plantPart.budget, config: plantPart.config })
  print(report)
  if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, `\`\`\`\n${report}\n\`\`\`\n`)
  const reasons = await publishScore(scoreOf(merged), { report, runUrl: runUrlOf(env), sha: env.GITHUB_SHA }, runner)
  print(reasons.length ? `drop:\n${reasons.join('\n')}` : 'no drop')
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const folder = process.argv[2]
  if (!folder) throw new Error('usage: node live/fuzz/score.mjs <folder of parts>')
  await scoreRun(folder)
}
