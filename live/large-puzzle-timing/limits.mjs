// What a run of the large puzzle timing does not pass, and what each row keeps to say why. Pure, and Node's own modules only: it also runs beside the browser.

// Opening the made-up board freezes the page for up to 1.7 s by SudokuPad's own work, with all scripts too (2026-12-27), so a lower limit would name every run.
export const FREEZE_LIMIT_MS = 2000
// Two times are apart when one is over this many times the other and over this much longer: under it, the machine's own noise.
const APART_TIMES = 2
const APART_MS = 2000
const EXTRA_ROUNDS = 3
// How many openings must agree before one that is apart counts as a stray.
const AGREEING = 3
const KEPT_FREEZES = 3
const KEPT_FUNCTIONS = 10

/** @typedef {import('./options.mjs').Run} Run */
/** @typedef {import('./summary.mjs').Row} Row */
/**
 * Milliseconds throughout. `Busy` is what the main thread did in some stretch: how long it was idle, and the functions with the most time of their own.
 * @typedef {{ idle: number, top: [string, number][] }} Busy
 * @typedef {{ part: string, at: number, ms: number, busy?: Busy }} Freeze `at` is from navigation; `busy` only when it is over the limit
 * @typedef {{ startTime: number, endTime: number, nodes: { id: number, callFrame: { functionName: string, url: string, lineNumber: number } }[], samples: number[], timeDeltas: number[] }} Profile Chrome's, in microseconds
 * @typedef {{ freezes: { at: number, ms: number }[], parts: { name: string, at: number }[], profile?: Profile, stoppedAt?: number }} Watched as the page was watched, all by the machine's clock; the first part starts at navigation
 */

// A script by its file's name. Never the page's own address, which holds the puzzle's link.
/** @param {Profile['nodes'][number]['callFrame']} frame */
function functionLabel ({ functionName, url, lineNumber }) {
  const name = functionName || '(anonymous)'
  if (url === '') return name
  const file = url.split(/[?#]/)[0].split('/').pop()
  return `${name} ${file.endsWith('.js') ? file : 'page'}:${lineNumber + 1}`
}

// What the main thread did between `from` and `to`, on the clock on which the profile ended at `endedAt`.
/** @param {Profile} profile @param {number} endedAt @param {number} from @param {number} to @returns {Busy} */
export function busyOf ({ startTime, endTime, nodes, samples, timeDeltas }, endedAt, from, to) {
  const labels = new Map(nodes.map(({ id, callFrame }) => [id, functionLabel(callFrame)]))
  /** @type {Map<string, number>} */
  const took = new Map()
  let sampled = startTime
  for (const [i, id] of samples.entries()) {
    sampled += timeDeltas[i]
    const next = i + 1 < samples.length ? sampled + timeDeltas[i + 1] : endTime
    const inside = Math.min(to, endedAt - (endTime - next) / 1000) - Math.max(from, endedAt - (endTime - sampled) / 1000)
    if (inside > 0) took.set(labels.get(id), (took.get(labels.get(id)) ?? 0) + inside)
  }
  const idle = Math.round(took.get('(idle)') ?? 0)
  took.delete('(idle)')
  return { idle, top: [...took].sort((a, b) => b[1] - a[1]).slice(0, KEPT_FUNCTIONS).map(([name, ms]) => [name, Math.round(ms)]) }
}

// What a row keeps of the page's freezes and profile. `longest` has each part's longest freeze, so a part compares with the same part of another set.
/** @param {Watched} watched @param {number} [playable] when the opening ended @returns {Pick<Row, 'freezes' | 'longest' | 'busy'>} */
export function watchedOf ({ freezes, parts, profile, stoppedAt }, playable) {
  if (parts.length === 0) return {}
  const start = parts[0].at
  const all = freezes.map(({ at, ms }) => ({ part: parts.findLast((part) => part.at <= at)?.name ?? parts[0].name, at: at - start, ms })).sort((a, b) => b.ms - a.ms)
  const busy = (/** @type {number} */ from, /** @type {number} */ to) => busyOf(profile, stoppedAt - start, from, to)
  return {
    freezes: all.slice(0, KEPT_FREEZES),
    longest: [...new Set(parts.map(({ name }) => name))].flatMap((name) => all.find(({ part }) => part === name) ?? [])
      .map((freeze) => profile && freeze.ms > FREEZE_LIMIT_MS ? { ...freeze, busy: busy(freeze.at, freeze.at + freeze.ms) } : freeze),
    ...(profile ? { busy: busy(0, playable ?? stoppedAt - start) } : {})
  }
}

/** @param {number[]} times */
const apart = (times) => Math.max(...times) > APART_TIMES * Math.min(...times) && Math.max(...times) - Math.min(...times) > APART_MS

// The freezes over the limit in a set with scripts. The set with no scripts has one too when its own in the same part is over the limit and the two are not apart:
// without Large Puzzle Tools the opening freezes for minutes, by some 20 s more or less each time.
/** @param {Row[]} rows */
export function freezesOver (rows) {
  /** @param {string} stage @param {string} name */
  const withNone = (stage, name) => Math.max(0, ...rows.filter((row) => row.set === 'none' && row.stage === stage).flatMap((row) => (row.longest ?? []).filter(({ part }) => part === name).map(({ ms }) => ms)))
  return rows.filter(({ set }) => set !== 'none').flatMap((row) => (row.longest ?? []).filter(({ part, ms }) => {
    const none = withNone(row.stage, part)
    return ms > FREEZE_LIMIT_MS && !(none > FREEZE_LIMIT_MS && (ms <= none || !apart([none, ms])))
  }).map((freeze) => ({ row, freeze })))
}

/** @param {Pick<Run, 'stage' | 'set' | 'compared'>} run */
const seriesOf = ({ stage, set, compared = false }) => [stage, set, compared].join()

// Each series of rounds (one stage, set and checkout) whose openings disagree. Extra rounds settle it when they leave one opening alone against three or more that agree.
/** @param {Row[]} rows @returns {Row[][]} */
export const disagreeing = (rows) => Object.values(Object.groupBy(rows, seriesOf)).filter((series) => {
  const openings = series.flatMap(({ playable }) => playable ?? [])
  const settled = series.some(({ extra }) => extra) && openings.length > AGREEING && openings.some((_, i) => !apart(openings.toSpliced(i, 1)))
  return openings.length > 1 && apart(openings) && !settled
})

// One more round for each series that disagrees and has extra rounds left. With no scripts an opening takes over 5 minutes, so that set gets none.
/** @template {Run} R @param {R[]} runs @param {Row[]} rows */
export const extraRuns = (runs, rows) => disagreeing(rows).filter((series) => series[0].set !== 'none' && series.filter(({ extra }) => extra).length < EXTRA_ROUNDS)
  .map((series) => ({ ...runs.find((run) => seriesOf(run) === seriesOf(series[0])), round: Math.max(...series.map(({ round }) => round)) + 1, extra: true }))
