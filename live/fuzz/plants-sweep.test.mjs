import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { seedList, shardPlants, sweep } from './plants-sweep.mjs'

const plantA = { id: 'a', expect: /rule-a/ }
const plantB = { id: 'b', expect: /rule-b/ }

function fakeFuzz (table) {
  const calls = []
  const fuzz = async (options) => {
    calls.push(options)
    if (options.path != null) return table.replay?.(options) ?? { failed: true, error: `rule broken: rule-${options.plant.id}` }
    return table[`${options.plant.id}/${options.config}/${options.seed}`] ?? { failed: false, runs: 3, huntMs: 60000 }
  }
  return { fuzz, calls }
}

describe('seedList', () => {
  it('is K consecutive seeds from the base', () => {
    assert.deepEqual(seedList({ base: 10, count: 3 }), [10, 11, 12])
  })
})

describe('sweep', () => {
  it('runs every plant on every seed under every configuration, the same seeds for each, with the budget as minutes', async () => {
    const { fuzz, calls } = fakeFuzz({})
    const runs = await sweep({ fuzz, plants: [plantA, plantB], configs: ['current', 'varied-wait'], seeds: [1, 2], budgetSeconds: 30, shrinkMinutes: 1, checkReplay: false })
    assert.deepEqual(calls.map((c) => `${c.plant.id}/${c.config}/${c.seed}`).sort(),
      ['a/current/1', 'a/current/2', 'a/varied-wait/1', 'a/varied-wait/2', 'b/current/1', 'b/current/2', 'b/varied-wait/1', 'b/varied-wait/2'])
    assert.deepEqual(Object.keys(runs), ['current', 'varied-wait'])
    assert.equal(runs.current.length, 4)
    assert.deepEqual(runs.current.map((r) => [r.plant, r.seed]), runs['varied-wait'].map((r) => [r.plant, r.seed]))
    assert.deepEqual([...new Set(calls.map((c) => `${c.minutes}/${c.shrinkMinutes}`))], ['0.5/1'])
  })

  it('a run that failed with the plant\'s error is a catch, at its hunt time; a miss costs the budget', async () => {
    const { fuzz } = fakeFuzz({ 'a/current/1': { failed: true, error: 'rule broken after "x": rule-a: y', huntMs: 12340, path: '1:0@C', replayCommand: 'replay 1', runs: 5 } })
    const runs = await sweep({ fuzz, plants: [plantA], configs: ['current'], seeds: [1, 2], budgetSeconds: 60, shrinkMinutes: 1, checkReplay: false })
    assert.deepEqual(runs.current.map(({ caught, seconds, other, replayCommand }) => ({ caught, seconds, other, replayCommand })), [
      { caught: true, seconds: 12.3, other: false, replayCommand: 'replay 1' },
      { caught: false, seconds: 60, other: false, replayCommand: undefined }
    ])
  })

  it('a failure that is not the plant\'s is a miss, marked other, and keeps its error and the command that replays it', async () => {
    const { fuzz } = fakeFuzz({ 'a/current/1': { failed: true, error: 'rule broken: rule-zzz', huntMs: 5000, path: 'p', replayCommand: 'replay p', runs: 1 } })
    const [run] = (await sweep({ fuzz, plants: [plantA], configs: ['current'], seeds: [1], budgetSeconds: 60, shrinkMinutes: 1, checkReplay: false })).current
    assert.deepEqual({ caught: run.caught, other: run.other, seconds: run.seconds, error: run.error, replayCommand: run.replayCommand }, { caught: false, other: true, seconds: 5, error: 'rule broken: rule-zzz', replayCommand: 'replay p' })
  })

  it('replays each catch from its path and records whether it failed again with the plant\'s error, not another', async () => {
    const found = { failed: true, error: 'rule-a', huntMs: 1000, path: '1:0@C', runs: 5 }
    const again = { 1: { failed: true, error: 'rule-a' }, 2: { failed: false }, 3: { failed: true, error: 'rule-zzz' } }
    const { fuzz, calls } = fakeFuzz({ 'a/current/1': found, 'a/current/2': found, 'a/current/3': found, replay: (o) => again[o.seed] })
    const runs = await sweep({ fuzz, plants: [plantA], configs: ['current'], seeds: [1, 2, 3], budgetSeconds: 60, shrinkMinutes: 1, checkReplay: true })
    assert.deepEqual(runs.current.map((r) => r.replayed), [true, false, false])
    const replay = calls.find((c) => c.path != null)
    assert.equal(replay.config, 'current')
    assert.equal(replay.path, '1:0@C')
    assert.equal(replay.minutes, undefined)
  })

  it('reports each run as it finishes', async () => {
    const { fuzz } = fakeFuzz({})
    const seen = []
    await sweep({ fuzz, plants: [plantA], configs: ['current'], seeds: [1, 2], budgetSeconds: 60, shrinkMinutes: 1, checkReplay: false, onRun: (r) => seen.push(`${r.plant}/${r.config}/${r.seed}`) })
    assert.deepEqual(seen, ['a/current/1', 'a/current/2'])
  })

  it('ends a run that never resolves at its limit, records it as timed out, and goes on to the next', async () => {
    const events = []
    const fuzz = async ({ seed }) => (seed === 1 ? new Promise(() => {}) : { failed: false, runs: 3, huntMs: 60000 })
    const runs = await sweep({ fuzz, plants: [plantA], configs: ['current'], seeds: [1, 2], budgetSeconds: 60, shrinkMinutes: 1, limitSeconds: 0.05, onTimeout: async () => events.push('timeout'), onStart: (r) => events.push(`start ${r.plant}/${r.seed}`), onRun: (r) => events.push(`end ${r.plant}/${r.seed}`) })
    assert.deepEqual(events, ['start a/1', 'timeout', 'end a/1', 'start a/2', 'end a/2'])
    assert.deepEqual(runs.current, [
      { plant: 'a', config: 'current', seed: 1, caught: false, other: false, seconds: 60, timedOut: true },
      { plant: 'a', config: 'current', seed: 2, caught: false, other: false, seconds: 60 }
    ])
  })

  it('a replay that never resolves leaves the catch, not replayed, and marks the run timed out', async () => {
    let timeouts = 0
    const fuzz = async ({ path }) => (path == null ? { failed: true, error: 'rule-a', huntMs: 1000, path: 'p' } : new Promise(() => {}))
    const [run] = (await sweep({ fuzz, plants: [plantA], configs: ['current'], seeds: [1], budgetSeconds: 60, shrinkMinutes: 1, limitSeconds: 0.05, onTimeout: async () => { timeouts++ } })).current
    assert.deepEqual({ caught: run.caught, replayed: run.replayed, timedOut: run.timedOut, timeouts }, { caught: true, replayed: false, timedOut: true, timeouts: 1 })
  })

  it('a failure on a disconnected browser is a timed-out run, not a catch, and the next run gets a live browser (#2121)', async () => {
    let connected = true
    let restarts = 0
    const seen = []
    const fuzz = async ({ seed }) => {
      seen.push([seed, connected])
      if (seed === 1) { connected = false; return { failed: true, error: 'rule-a: browser has been closed', huntMs: 0, path: 'p' } }
      return { failed: true, error: 'rule-a', huntMs: 1000, path: 'p' }
    }
    const runs = (await sweep({ fuzz, plants: [plantA], configs: ['current'], seeds: [1, 2], budgetSeconds: 60, shrinkMinutes: 1, checkReplay: false, isConnected: () => connected, onTimeout: async () => { restarts++; connected = true } })).current
    assert.deepEqual(runs.map(({ caught, timedOut }) => ({ caught, timedOut })), [{ caught: false, timedOut: true }, { caught: true, timedOut: undefined }])
    assert.deepEqual({ restarts, seen }, { restarts: 1, seen: [[1, true], [2, true]] })
  })
})

describe('the shards of the plants', () => {
  it('cover each plant once, and a shard that is not <part>/<parts> is refused', () => {
    const all = ['a', 'b', 'c', 'd', 'e']
    assert.deepEqual([...shardPlants(all, '1/2'), ...shardPlants(all, '2/2')].sort(), all)
    for (const bad of ['0/2', '3/2', '2', 'a/b']) assert.throws(() => shardPlants(all, bad), /--shard/)
  })

  it('--json with two configurations is refused before any hunt', () => {
    const script = fileURLToPath(new URL('plants-run.mjs', import.meta.url))
    const r = spawnSync(process.execPath, [script, '--json', 'unused.json', '--config', 'current', '--config', 'busy-start'], { encoding: 'utf8', timeout: 30000 })
    assert.notEqual(r.status, 0)
    assert.match(r.stderr, /--json takes one --config/)
  })
})
