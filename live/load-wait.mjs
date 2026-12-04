// Waits for the shared box to quiet before live files run (#1332). The merge gate's live waits (attack 78's #control-pen, the Clear all dialog) failed only at
// 1-minute load 16-33 on a 32-core box, and passed alone at head and base. Chris's ruling (2026-12-01): wait for load, never scale `--test-concurrency`
// (`node-test.js` keeps #1090's cap). Under LOAD_LIMIT the run starts at once; after MAX_WAIT_MS it runs anyway and says so.
import { loadavg } from 'node:os'
import { setTimeout as delay } from 'node:timers/promises'

export const LOAD_LIMIT = 8
export const MAX_WAIT_MS = 15 * 60 * 1000
export const POLL_MS = 15 * 1000

// `onBusy(load)` is called once, when the first reading is not under LOAD_LIMIT.
/** @param {{ load?: () => number, sleep?: (ms: number) => unknown, now?: () => number, onBusy?: (load: number) => unknown }} [deps] */
export async function waitForLoad ({
  load = () => loadavg()[0],
  sleep = delay,
  now = Date.now,
  onBusy = () => {}
} = {}) {
  const start = now()
  let current = load()
  if (current >= LOAD_LIMIT) onBusy(current)
  while (current >= LOAD_LIMIT) {
    const waitedMs = now() - start
    if (waitedMs >= MAX_WAIT_MS) return { waitedMs, load: current, ranAnyway: true }
    await sleep(POLL_MS)
    current = load()
  }
  return { waitedMs: now() - start, load: current, ranAnyway: false }
}

/** @type {(waited: { waitedMs: number, load: number, ranAnyway: boolean }) => string} */
export const loadNote = ({ waitedMs, load, ranAnyway }) => {
  const minutes = (waitedMs / 60000).toFixed(1)
  return ranAnyway
    ? `load wait: ran anyway after ${minutes} min, 1-minute load ${load.toFixed(1)} still not under ${LOAD_LIMIT}`
    : `load wait: 1-minute load ${load.toFixed(1)} under ${LOAD_LIMIT}${waitedMs > 0 ? ` after ${minutes} min` : ''}`
}

/** @param {number} load */
export const busyNote = (load) => `load wait: 1-minute load ${load.toFixed(1)} is not under ${LOAD_LIMIT}, waiting up to ${MAX_WAIT_MS / 60000} min`
