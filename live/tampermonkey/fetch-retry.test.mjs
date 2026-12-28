import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fetchRetrying, Outage, RETRY_PAUSES_MS } from './fetch-retry.mjs'

const ADDRESS = 'https://raw.githubusercontent.com/o/r/main/a.user.js'
// Answers in turn (a number is a status, an Error is thrown) and keeps the pauses asked for.
const stubs = (...answers) => {
  const pauses = []
  const calls = []
  return {
    pauses,
    calls,
    stubs: {
      sleep: async (ms) => { pauses.push(ms) },
      fetch: async (url) => {
        calls.push(url)
        const a = answers[Math.min(calls.length - 1, answers.length - 1)]
        if (a instanceof Error) throw a
        return { status: a, ok: a < 400, text: async () => '' }
      }
    }
  }
}

test('an answer that is not 429 or 5xx comes back at once, 404 included', async () => {
  for (const status of [200, 404, 403]) {
    const s = stubs(status)
    assert.equal((await fetchRetrying(ADDRESS, undefined, s.stubs)).status, status)
    assert.equal(s.calls.length, 1)
  }
})

test('a 503 then a 200 asks again after the first pause and returns the 200', async () => {
  const s = stubs(503, 200)
  assert.equal((await fetchRetrying(ADDRESS, undefined, s.stubs)).status, 200)
  assert.deepEqual(s.pauses, RETRY_PAUSES_MS.slice(0, 1))
})

test('a 429 and a dropped connection are asked for again, with a growing pause', async () => {
  const s = stubs(429, new Error('socket hang up'), 502, 200)
  assert.equal((await fetchRetrying(ADDRESS, undefined, s.stubs)).status, 200)
  assert.deepEqual(s.pauses, RETRY_PAUSES_MS.slice(0, 3))
})

test('past the last try it throws an Outage naming the host, the last answer and the tries', async () => {
  const s = stubs(503)
  await assert.rejects(fetchRetrying(ADDRESS, undefined, s.stubs), (e) => {
    assert.ok(e instanceof Outage)
    assert.equal(e.host, 'raw.githubusercontent.com')
    assert.match(e.message, /raw\.githubusercontent\.com is out: answered 503, after 6 tries/)
    return true
  })
  assert.equal(s.calls.length, RETRY_PAUSES_MS.length + 1)
  assert.deepEqual(s.pauses, RETRY_PAUSES_MS)
})
