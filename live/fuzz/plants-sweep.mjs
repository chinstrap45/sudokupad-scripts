// The planted-bug sweep (#727): every plant on every seed under every configuration, each hunt for a fixed budget, each catch replayed from its own path. Not a check itself.
import { TIMED_OUT, withinLimit } from './time-limit.mjs'

// Past its hunt and shrink, what one `fuzz` call may still take: the last list's overrun and the pages it opens, on a loaded box.
const MARGIN_SECONDS = 180

// `1/4` is the first of four parts: every fourth plant, so the parts together hold each plant once.
/** @template T @param {T[]} plants @param {string} shard @returns {T[]} */
export function shardPlants (plants, shard) {
  const [index, count] = /^(\d+)\/(\d+)$/.exec(shard)?.slice(1).map(Number) ?? []
  if (!(index >= 1 && index <= count)) throw new Error(`--shard must be <part>/<parts>, such as 1/4, not "${shard}"`)
  return plants.filter((_, i) => i % count === index - 1)
}

/** @type {(range: { base: number, count: number }) => number[]} */
export const seedList = ({ base, count }) => Array.from({ length: count }, (_, i) => base + i)

const round1 = (ms) => Math.round(ms / 100) / 10

// Resolves to `{ <configuration>: runs }`, a run being `{ plant, config, seed, caught, other, seconds, error?, replayCommand?, replayed?, timedOut? }` (`plants-stats.mjs`); a failed
// hunt keeps its error and the command that replays it, since a failure that is not the plant's is a bug of the shipped scripts. `onStart` hears each run as it starts and `onRun` as it finishes.
// A hunt that finds nothing in the budget is a miss costing the whole budget; a failure that is not the plant's ends the hunt and is a miss too (`other`).
// A `fuzz` call past `limitSeconds` is abandoned and `onTimeout` awaited, which must stop it: the run is marked `timedOut` and the sweep goes on.
/**
 * @param {{ fuzz: (options: any) => Promise<any>, plants: any[], configs: string[], seeds: number[], budgetSeconds: number, shrinkMinutes: number, checkReplay?: boolean, limitSeconds?: number, onTimeout?: () => unknown, onStart?: (run: { plant: string, config: string, seed: number }) => unknown, onRun?: (run: any) => unknown }} options
 */
export async function sweep ({ fuzz, plants, configs, seeds, budgetSeconds, shrinkMinutes, checkReplay = true, limitSeconds = budgetSeconds + shrinkMinutes * 60 + MARGIN_SECONDS, onTimeout = () => {}, onStart = () => {}, onRun = () => {} }) {
  const limited = async (options) => {
    const result = await withinLimit(fuzz(options), limitSeconds * 1000)
    if (result === TIMED_OUT) await onTimeout()
    return result
  }
  const byConfig = Object.fromEntries(configs.map((name) => [name, []]))
  for (const plant of plants) {
    for (const seed of seeds) {
      for (const config of configs) {
        onStart({ plant: plant.id, config, seed })
        const hunted = await limited({ seed, minutes: budgetSeconds / 60, shrinkMinutes, plant, config })
        const result = hunted === TIMED_OUT ? { failed: false } : hunted
        const caught = result.failed && plant.expect.test(result.error)
        /** @type {import('./plants-stats.mjs').Run & Record<string, any>} */
        const run = { plant: plant.id, config, seed, caught, other: result.failed && !caught, seconds: result.failed ? round1(result.huntMs) : budgetSeconds }
        if (hunted === TIMED_OUT) run.timedOut = true
        if (result.failed) Object.assign(run, { error: result.error, replayCommand: result.replayCommand })
        // The catch's own path, run alone: a failure that depends on timing may not fail again.
        if (caught && checkReplay) {
          const again = await limited({ seed, path: result.path, plant, config })
          if (again === TIMED_OUT) run.timedOut = true
          run.replayed = again !== TIMED_OUT && again.failed && plant.expect.test(again.error)
        }
        byConfig[config].push(run)
        onRun(run)
      }
    }
  }
  return byConfig
}
