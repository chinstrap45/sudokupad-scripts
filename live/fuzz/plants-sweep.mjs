// The planted-bug sweep (#727): every plant on every seed under every configuration, each hunt for a fixed budget, each catch replayed from its own path. Not a check itself.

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

// Resolves to `{ <configuration>: runs }`, a run being `{ plant, config, seed, caught, other, seconds, error?, replayCommand?, replayed? }` (`plants-stats.mjs`); a failed
// hunt keeps its error and the command that replays it, since a failure that is not the plant's is a bug of the shipped scripts. `onRun` hears each run as it finishes.
// A hunt that finds nothing in the budget is a miss costing the whole budget; a failure that is not the plant's ends the hunt and is a miss too (`other`).
/**
 * @param {{ fuzz: (options: any) => Promise<any>, plants: any[], configs: string[], seeds: number[], budgetSeconds: number, shrinkMinutes: number, checkReplay?: boolean, onRun?: (run: any) => unknown }} options
 */
export async function sweep ({ fuzz, plants, configs, seeds, budgetSeconds, shrinkMinutes, checkReplay = true, onRun = () => {} }) {
  const byConfig = Object.fromEntries(configs.map((name) => [name, []]))
  for (const plant of plants) {
    for (const seed of seeds) {
      for (const config of configs) {
        const result = await fuzz({ seed, minutes: budgetSeconds / 60, shrinkMinutes, plant, config })
        const caught = result.failed && plant.expect.test(result.error)
        const run = { plant: plant.id, config, seed, caught, other: result.failed && !caught, seconds: result.failed ? round1(result.huntMs) : budgetSeconds }
        if (result.failed) Object.assign(run, { error: result.error, replayCommand: result.replayCommand })
        // The catch's own path, run alone: a failure that depends on timing may not fail again.
        if (caught && checkReplay) {
          const again = await fuzz({ seed, path: result.path, plant, config })
          run.replayed = again.failed && plant.expect.test(again.error)
        }
        byConfig[config].push(run)
        onRun(run)
      }
    }
  }
  return byConfig
}
