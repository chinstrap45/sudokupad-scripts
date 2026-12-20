import assert from 'node:assert/strict'
import { test } from 'node:test'
import { restartable, TIMED_OUT, withinLimit } from './time-limit.mjs'

const never = () => new Promise(() => {})

test('withinLimit gives what the promise gives, its rejection too, and TIMED_OUT for one that never settles', async () => {
  assert.equal(await withinLimit(Promise.resolve(7), 1000), 7)
  await assert.rejects(withinLimit(Promise.reject(new Error('boom')), 1000), /boom/)
  assert.equal(await withinLimit(never(), 20), TIMED_OUT)
})

test('a restart gives a new browser and drops the old one, routes first, even when its pages never answer', async () => {
  const events = []
  let launched = 0
  const launch = async () => {
    const n = ++launched
    // The first context closes as a healthy one does, the second never answers.
    const healthy = { setOffline: async () => {}, pages: () => [], unrouteAll: async () => { events.push('unroute') }, close: async () => { events.push('context close') } }
    const stuck = { setOffline: never, pages: () => [], unrouteAll: never, close: never }
    return { n, contexts: () => (n === 1 ? [healthy, stuck] : []), close: async () => { events.push(`close ${n}`) } }
  }
  const held = await restartable(/** @type {any} */ (launch), { limitMs: 20 })
  const current = () => /** @type {any} */ (held.browser).n
  assert.equal(current(), 1)
  await held.restart()
  assert.equal(current(), 2)
  assert.deepEqual(events, ['unroute', 'context close', 'close 1'])
})
