import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { LOAD_LIMIT, MAX_WAIT_MS, POLL_MS, busyNote, loadNote, waitForLoad } from './load-wait.mjs'

// A fake clock: `sleep` advances it, `loads` is the 1-minute load average read at each call (the last one repeats).
const rig = (loads) => {
  let t = 0
  let i = 0
  const sleeps = []
  return {
    sleeps,
    deps: {
      load: () => loads[Math.min(i++, loads.length - 1)],
      now: () => t,
      sleep: async (ms) => { sleeps.push(ms); t += ms }
    }
  }
}

describe('waitForLoad (#1332)', () => {
  it('the limit is 8 on a 1-minute load average and the wait ends at 15 minutes, as Chris ruled', () => {
    assert.equal(LOAD_LIMIT, 8)
    assert.equal(MAX_WAIT_MS, 15 * 60 * 1000)
  })

  it('returns at once, sleeping never, when the load is already under 8', async () => {
    const { deps, sleeps } = rig([7.9])
    const r = await waitForLoad(deps)
    assert.deepEqual(sleeps, [])
    assert.equal(r.ranAnyway, false)
    assert.equal(r.waitedMs, 0)
  })

  it('a load of exactly 8 is not under 8 and waits', async () => {
    const { deps, sleeps } = rig([8, 3])
    const r = await waitForLoad(deps)
    assert.equal(sleeps.length, 1)
    assert.equal(r.ranAnyway, false)
  })

  it('waits until the load falls under 8, then reports the time it waited', async () => {
    const { deps, sleeps } = rig([30, 20, 9, 4])
    const r = await waitForLoad(deps)
    assert.equal(sleeps.length, 3)
    assert.equal(r.ranAnyway, false)
    assert.equal(r.waitedMs, sleeps.reduce((a, b) => a + b, 0))
    assert.equal(r.load, 4)
  })

  it('polls every 15 seconds and says once that it is waiting', async () => {
    const { deps, sleeps } = rig([30, 20, 9, 4])
    const busy = []
    await waitForLoad({ ...deps, onBusy: (l) => busy.push(l) })
    assert.deepEqual(sleeps, [15000, 15000, 15000])
    assert.equal(POLL_MS, 15000)
    assert.deepEqual(busy, [30])
    const none = []
    await waitForLoad({ ...rig([2]).deps, onBusy: (l) => none.push(l) })
    assert.deepEqual(none, [])
  })

  it('the busy note names the limit and the longest wait', () => {
    assert.equal(busyNote(21.34), 'load wait: 1-minute load 21.3 is not under 8, waiting up to 15 min')
  })

  it('after 15 minutes it stops waiting and says it ran anyway, with the load it saw', async () => {
    const { deps } = rig([25])
    const r = await waitForLoad(deps)
    assert.equal(r.ranAnyway, true)
    assert.equal(r.load, 25)
    assert.ok(r.waitedMs >= MAX_WAIT_MS && r.waitedMs < MAX_WAIT_MS + 60000, `waited ${r.waitedMs}`)
  })

  it('the note says it ran anyway, with the minutes and the load, or that the load was under 8', () => {
    assert.equal(loadNote({ waitedMs: 900000, load: 21.34, ranAnyway: true }), 'load wait: ran anyway after 15.0 min, 1-minute load 21.3 still not under 8')
    assert.equal(loadNote({ waitedMs: 0, load: 2, ranAnyway: false }), 'load wait: 1-minute load 2.0 under 8')
    assert.equal(loadNote({ waitedMs: 45000, load: 5, ranAnyway: false }), 'load wait: 1-minute load 5.0 under 8 after 0.8 min')
  })
})
