// The verdicts and numbers of the mutant run (#723): per script and operator family, how many sampled mutants the fuzz caught, missed, could not reach, crashed at load or timed out, and
// how long a catch took, and the load check that gives a mutant the load-error or timed-out verdict or finds the harness itself broken. Not a check itself.
//
// A run is `{ caught, seconds, reached?, timedOut? }` as in `plants-stats.mjs`, `reached` whether the mutated code ran in a hunt that caught nothing. An outcome is
// `{ mutant: { file, family }, verdict, runs }`, the verdict being one of `VERDICTS`.
import { layout, medianSeconds, secondsText } from './plants-stats.mjs'
import { crashSignals } from './signals.mjs'
import { TIMED_OUT, withinLimit } from './time-limit.mjs'

/** @typedef {{ mutant: { file: string, family: string }, verdict: string, runs: import('./plants-stats.mjs').Run[] }} Outcome */

const VERDICTS = ['caught', 'missed', 'invisible', 'unreachable', 'load-error', 'timed-out']
// A page opens and answers in seconds; past this it is stuck.
const LOAD_LIMIT_MS = 120000
// How long a mutant's page gets to close, and what a close that failed (not timed out) is called inside `mutantLoadProblem`.
const CLOSE_LIMIT_MS = 10000
const CLOSE_FAILED = Symbol('close failed')

// `invisible`: no player could see the change (`invisible.mjs`), so a miss of it is no miss; a catch shows the marking wrong and counts as caught.
// `unreachable` is what the hunts showed, not a proof: no seed's hunt ran the mutated code, so the miss says nothing about the rules. `loadError`: the page crashed when it loaded, so no hunt ran.
// `timed-out`: no seed caught it, and the load check (`timedOut`) passed its time limit, or a run did and no other seed ran the mutated code, so there is no miss to read.
/** @param {{ caught: boolean, reached?: boolean, timedOut?: boolean }[]} runs @param {{ loadError?: boolean, invisible?: boolean, timedOut?: boolean }} [options] */
export function mutantVerdict (runs, { loadError = false, invisible = false, timedOut = false } = {}) {
  if (loadError) return 'load-error'
  if (runs.some((r) => r.caught)) return 'caught'
  const finished = runs.filter((r) => !r.timedOut)
  if (timedOut || (finished.length < runs.length && finished.every((r) => r.reached === false))) return 'timed-out'
  if (invisible) return 'invisible'
  return runs.every((r) => r.reached === false) ? 'unreachable' : 'missed'
}

// The seeds and the median count only the mutants fuzzed to a verdict (caught or missed), the median with a miss slower than every catch.
function row (label, outcomes, budget) {
  const count = (verdict) => outcomes.filter((o) => o.verdict === verdict).length
  const judged = outcomes.filter((o) => o.verdict === 'caught' || o.verdict === 'missed').flatMap((o) => o.runs)
  const seeds = judged.length === 0 ? '-' : `${judged.filter((r) => r.caught).length}/${judged.length}`
  return [label, String(outcomes.length), ...VERDICTS.map((v) => String(count(v))), seeds, judged.length === 0 ? '-' : secondsText(medianSeconds(judged), budget)]
}

/** @param {{ file: string, family: string, invisible?: string }} mutant @param {{ caught: boolean, seconds?: number, reached?: boolean }[]} runs */
export const outcomeOf = (mutant, runs) => ({ mutant, verdict: mutantVerdict(runs, { invisible: Boolean(mutant.invisible) }), runs })

// What to print when a catch that repeats shows a marking wrong, or null.
/** @param {{ id: string, invisible?: string }} mutant @param {{ caught: boolean, replayed?: boolean }[]} runs */
export const wrongMark = (mutant, runs) => mutant.invisible && runs.some((r) => r.caught && r.replayed !== false)
  ? `${mutant.id}: caught, so marking it invisible (${mutant.invisible}) is wrong: fix live/fuzz/invisible.mjs`
  : null

// `families` is the order of the rows.
/** @param {Outcome[]} outcomes @param {{ files: string[], families: string[], budget: number }} options */
export function mutantTables (outcomes, { files, families, budget }) {
  return files.flatMap((file) => {
    const own = outcomes.filter((o) => o.mutant.file === file)
    if (own.length === 0) return [`${file}: no mutants sampled`, '']
    const rows = [...families.filter((f) => own.some((o) => o.mutant.family === f)).map((f) => row(f, own.filter((o) => o.mutant.family === f), budget)), row('total', own, budget)]
    const stuck = own.flatMap((o) => o.runs).filter((r) => r.timedOut && !r.caught).length
    return [file, ...layout(['family', 'mutants', ...VERDICTS, 'seeds caught', 'median'], rows), ...(stuck > 0 ? [`${stuck} sweep runs timed out`] : []), '']
  })
}

// A thrown value as a line that is never empty: the caller reads an empty or absent problem as a page that loads.
const reasonOf = (error) => String(error?.message || error || 'threw no value')

// Why a mutant's page does not load, `TIMED_OUT` when it opens or answers nothing within `limitMs` (the caller then stops it), or null when it does load: the first crash signal of its page, or the message of the error that stopped it opening or its page being read. `openPage(options)`
// opens the page with `openTarget`'s options, here `{ plant }` and then `{}`, so the unmutated control is opened here and not left to the caller. A failure the
// unmutated scripts share (an error opening or reading, or every one of the mutant's crash signals) is the harness's own, so it throws and the table never counts it as a mutant caught at load.
/**
 * @param {(options: { plant?: any }) => Promise<{ snapshot: () => Promise<{ errors: string[], notices: string[] }>, close: () => Promise<unknown> }>} openPage
 * @param {Partial<import('./plants.mjs').Plant>} plant
 * @param {{ limitMs?: number, closeLimitMs?: number, onTimeout?: () => unknown }} [options]
 */
export async function mutantLoadProblem (openPage, plant, { limitMs = LOAD_LIMIT_MS, closeLimitMs = Math.min(limitMs, CLOSE_LIMIT_MS), onTimeout = () => {} } = {}) {
  // The control is the unmutated scripts, so one past the limit is the harness's failure.
  const answered = async (promise) => {
    const value = await withinLimit(promise, limitMs)
    if (value === TIMED_OUT) throw new Error(`the unmutated scripts timed out after ${limitMs / 1000} s`)
    return value
  }
  const controlLoads = async (failed, { read = false } = {}) => {
    try {
      const control = await answered(openPage({}))
      if (read) await answered(control.snapshot())
      await answered(control.close())
    } catch (control) {
      throw new Error(`harness failure: the unmutated scripts do not load either (${control.message}); ${failed}`, { cause: control })
    }
  }
  let mutated
  try {
    mutated = await withinLimit(openPage({ plant }), limitMs)
  } catch (error) {
    const reason = reasonOf(error)
    await controlLoads(`the mutant's own error was: ${reason}`)
    return reason
  }
  /** @type {{ errors: string[], notices: string[] } | typeof TIMED_OUT} */
  let snapshot = TIMED_OUT
  if (mutated !== TIMED_OUT) {
    let unread
    try {
      snapshot = await withinLimit(mutated.snapshot(), limitMs)
    } catch (error) {
      unread = reasonOf(error)
    }
    // A page that does not close is stuck too, and the caller has to stop it. A close that fails (a crashed page) is the same when nothing was read,
    // and when the page could not be read either its own error is the load error.
    let closed
    try { closed = await withinLimit(mutated.close(), closeLimitMs) } catch { closed = CLOSE_FAILED }
    if (closed === TIMED_OUT || (closed === CLOSE_FAILED && !unread)) {
      snapshot = TIMED_OUT
    } else if (unread) {
      await controlLoads(`the mutant's own error was: ${unread}`, { read: true })
      return unread
    }
  }
  if (snapshot === TIMED_OUT) {
    await onTimeout() // the stuck browser is restarted before the control opens on it
    await controlLoads('the mutant timed out')
    return TIMED_OUT
  }
  const signals = crashSignals(snapshot)
  if (signals.length === 0) return null
  const control = await answered(openPage({}))
  let shared
  try {
    shared = new Set(crashSignals(await answered(control.snapshot())))
  } finally {
    await answered(control.close())
  }
  const own = signals.find((s) => !shared.has(s))
  if (own === undefined) throw new Error(`harness failure: the unmutated scripts show the same crash signals on load: ${signals.join('; ')}`)
  return own
}
