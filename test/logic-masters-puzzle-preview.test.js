'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { setImmediate: nextTurn } = require('node:timers/promises')
const { runQueue, currentAddress, imagesToDrop } = require('../src/logic-masters-puzzle-preview/logic-masters-puzzle-preview.js')

async function drain (jobs) {
  const asked = []
  const log = []
  const outcomes = {}
  const queue = { waiting: [], running: false, busyInARow: 0, stopped: false }
  for (const [name, rank, status, clicked, near] of jobs) {
    queue.waiting.push({
      rank,
      clicked,
      near,
      job: async () => {
        asked.push(name)
        log.push(`ask ${name}`)
        await nextTurn()
        log.push(`answer ${name}`)
        return { status }
      },
      resolve: (response) => { outcomes[name] = response.status },
      reject: (error) => { outcomes[name] = error.message }
    })
  }
  await runQueue(queue, async (ms) => { log.push(ms) })
  return { asked, log, outcomes, queue }
}

test('the queue asks one at a time, lowest rank first, with a 200 ms gap before each and after the last', async () => {
  const { log, queue } = await drain([['c', 20, 200], ['a', 0, 200], ['b', 10, 200]])
  assert.deepEqual(log, [200, 'ask a', 'answer a', 200, 'ask b', 'answer b', 200, 'ask c', 'answer c', 200])
  assert.equal(queue.running, false)
})

test('nearness is read when the next lookup is taken, not when the link was queued: what is near now goes first, a click before all', async () => {
  const onScreen = new Set(['a'])
  const near = (name) => () => onScreen.has(name)
  const queue = { waiting: [], running: false, busyInARow: 0, stopped: false }
  const asked = []
  for (const [name, rank, clicked] of [['a', 0, false], ['b', 1, false], ['c', 2, false], ['d', -1, true]]) {
    queue.waiting.push({ rank, clicked, near: clicked ? undefined : near(name), job: async () => { asked.push(name); if (name === 'd') { onScreen.clear(); onScreen.add('c') } return { status: 200 } }, resolve: () => {}, reject: () => {} })
  }
  await runQueue(queue, async () => {})
  assert.deepEqual(asked, ['d', 'c', 'a', 'b'])
})

test('a 429 fails its own lookup and pauses 30 s, and the next lookup is still made', async () => {
  const { log, outcomes } = await drain([['a', 0, 429], ['b', 1, 200]])
  assert.deepEqual(outcomes, { a: 'server busy', b: 200 })
  assert.deepEqual(log, [200, 'ask a', 'answer a', 30000, 'ask b', 'answer b', 200])
})

test('an answer that is not busy starts the busy count again', async () => {
  const { asked, outcomes, queue } = await drain([['a', 0, 503], ['b', 1, 503], ['c', 2, 200], ['d', 3, 503], ['e', 4, 503], ['f', 5, 200]])
  assert.deepEqual(asked, ['a', 'b', 'c', 'd', 'e', 'f'])
  assert.equal(outcomes.f, 200)
  assert.equal(queue.stopped, false)
})

test('three busy answers in a row stop the queue, and what is still waiting is never asked', async () => {
  const { asked, outcomes, queue } = await drain([['a', 0, 503], ['b', 1, 429], ['c', 2, 503], ['d', 3, 200], ['e', 4, 200]])
  assert.deepEqual(asked, ['a', 'b', 'c'])
  assert.deepEqual(outcomes, { a: 'server busy', b: 'server busy', c: 'server busy', d: 'server busy, stopped', e: 'server busy, stopped' })
  assert.equal(queue.stopped, true)
})

const DAY = 24 * 3600 * 1000
const SAVED = 'https://example.invalid/saved.png'
const NEW = 'https://example.invalid/new.png'

async function ask (saved, /** @type {string | Error} */ found = NEW) {
  let lookups = 0
  const writes = []
  const lookUp = async () => { lookups++; if (found instanceof Error) throw found; return found }
  const src = await currentAddress(saved, lookUp, async (entry) => { writes.push(entry) })
  return { src, lookups, writes }
}

test('a saved image address under a week old is used with no lookup', async () => {
  assert.deepEqual(await ask({ src: SAVED, checked: Date.now() - 6 * DAY }), { src: SAVED, lookups: 0, writes: [] })
})

test('a saved image address over a week old is looked up again and saved with the time of the lookup', async () => {
  const before = Date.now()
  const { src, lookups, writes } = await ask({ src: SAVED, checked: before - 8 * DAY })
  assert.equal(src, NEW)
  assert.equal(lookups, 1)
  assert.equal(writes.length, 1)
  assert.equal(writes[0].src, NEW)
  assert.equal(writes[0].checked >= before && writes[0].checked <= Date.now(), true)
})

test('a page with no image is not looked at again within a day, and is after one', async () => {
  assert.deepEqual(await ask({ src: null, checked: Date.now() - DAY / 2 }), { src: null, lookups: 0, writes: [] })
  const later = await ask({ src: null, checked: Date.now() - 2 * DAY })
  assert.equal(later.src, NEW)
  assert.equal(later.lookups, 1)
})

test('a lookup that throws falls back to the saved address, and saves nothing', async () => {
  assert.deepEqual(await ask({ src: SAVED, checked: Date.now() - 8 * DAY }, new Error('offline')), { src: SAVED, lookups: 1, writes: [] })
})

test('a lookup that throws over a saved miss passes the error on, so a Busy answer can offer its retry', async () => {
  await assert.rejects(ask({ src: null, checked: Date.now() - 2 * DAY }, new Error('busy')), { message: 'busy' })
})

test('a lookup that throws with nothing saved passes the error on', async () => {
  await assert.rejects(ask(undefined, new Error('offline')), { message: 'offline' })
})

// `count` cache entries as [key, used], in an order that is not their age: image0 is the oldest.
const entries = (count) => Array.from({ length: count }, (_, i) => /** @type {[string, number]} */ ([`image${i}`, 1000 + i])).reverse()

test('under the limit, or at it, no image is to drop', () => {
  assert.deepEqual(imagesToDrop(entries(599), 600), [])
  assert.deepEqual(imagesToDrop(entries(600), 600), [])
})

test('over the limit, the least recently used images are to drop', () => {
  assert.deepEqual(imagesToDrop(entries(603), 600), ['image0', 'image1', 'image2'])
})

test('a clicked lookup still waiting when the queue stops is asked all the same', async () => {
  const { asked, outcomes } = await drain([['a', 0, 503], ['b', 1, 503], ['c', 2, 503], ['d', 3, 200], ['e', 4, 200, true]])
  assert.deepEqual(asked, ['a', 'b', 'c', 'e'])
  assert.equal(outcomes.d, 'server busy, stopped')
  assert.equal(outcomes.e, 200)
})

test('the queue says it is paused for the length of a busy pause, and not for the gap', async () => {
  const seen = []
  const queue = /** @type {any} */ ({ waiting: [], running: false, busyInARow: 0, stopped: false, onPause: () => seen.push(`paused ${queue.paused}`) })
  for (const status of [503, 200]) queue.waiting.push({ rank: 0, job: async () => ({ status }), resolve: () => {}, reject: () => {} })
  await runQueue(queue, async (ms) => { seen.push(ms) })
  assert.deepEqual(seen, [200, 'paused true', 30000, 'paused false', 200])
})

// The browser can close an IndexedDB connection: `evict()` closes every open one, firing `onclose` unless `quiet`.
function fakeIndexedDb () {
  const data = { pages: new Map(), images: new Map() }
  const fake = { opens: 0, connections: [] }
  fake.open = () => {
    fake.opens++
    const req = {}
    const db = {
      closed: false,
      close () { db.closed = true },
      transaction (store) {
        if (db.closed) throw Object.assign(new Error('closed'), { name: 'InvalidStateError' })
        const tx = {}
        const map = data[store]
        if (!map) throw new TypeError('no such store')
        tx.objectStore = () => ({
          get: (key) => { const r = {}; queueMicrotask(() => { r.result = map.get(key); r.onsuccess() }); return r },
          put: (value, key) => { map.set(key, value); queueMicrotask(() => tx.oncomplete()) },
          delete: (key) => { map.delete(key) },
          openCursor: () => {
            const r = {}
            const keys = [...map.keys()]
            let i = 0
            const step = () => {
              const cursor = i < keys.length ? { key: keys[i], value: map.get(keys[i]), continue: () => { i++; queueMicrotask(step) } } : null
              r.onsuccess({ target: { result: cursor } })
              if (!cursor) tx.oncomplete()
            }
            queueMicrotask(step)
            return r
          }
        })
        return tx
      }
    }
    fake.connections.push(db)
    queueMicrotask(() => { req.result = db; req.onsuccess() })
    return req
  }
  fake.versionChange = () => { for (const db of fake.connections) db.onversionchange?.() }
  fake.evict = ({ quiet = false } = {}) => {
    for (const db of fake.connections) { db.closed = true; if (!quiet) db.onclose?.() }
  }
  return fake
}

let copies = 0
// storage.js keeps its connection in a module variable, so each test loads its own copy.
async function withFakeDb (fn) {
  const url = require('node:url').pathToFileURL(require.resolve('../src/logic-masters-puzzle-preview/storage.js'))
  const { dbGet, dbPut, pruneImages } = await import(`${url}?copy=${copies++}`)
  const fake = fakeIndexedDb()
  globalThis.indexedDB = /** @type {any} */ (fake)
  try { await fn({ dbGet, dbPut, pruneImages, fake }) } finally { delete globalThis.indexedDB }
}

test('after the connection closes, the next read and write open it again and succeed', async () => {
  await withFakeDb(async ({ dbGet, dbPut, fake }) => {
    await dbPut('pages', 'a', 1)
    assert.equal(await dbGet('pages', 'a'), 1)
    fake.evict()
    await dbPut('pages', 'b', 2)
    assert.equal(await dbGet('pages', 'b'), 2)
    assert.equal(fake.opens, 2)
  })
})

test('a connection closed with no event is dropped, and the read that finds it opens a new one and succeeds', async () => {
  await withFakeDb(async ({ dbGet, dbPut, fake }) => {
    await dbPut('pages', 'a', 1)
    fake.evict({ quiet: true })
    assert.equal(await dbGet('pages', 'a'), 1)
    await dbPut('pages', 'b', 2)
    assert.equal(await dbGet('pages', 'b'), 2)
  })
})

test('when another tab asks for an upgrade, the connection is closed and the next call opens a new one', async () => {
  await withFakeDb(async ({ dbGet, dbPut, fake }) => {
    await dbPut('pages', 'a', 1)
    fake.versionChange()
    assert.equal(fake.connections[0].closed, true)
    assert.equal(await dbGet('pages', 'a'), 1)
    assert.equal(fake.opens, 2)
  })
})

test('an error that is not a closed connection surfaces and keeps the connection', async () => {
  await withFakeDb(async ({ dbGet, fake }) => {
    await dbGet('pages', 'a')
    await assert.rejects(dbGet('nope', 'a'), TypeError)
    assert.equal(fake.opens, 1)
  })
})

test('a prune on a closed connection throws nothing, and the prune after it opens again', async () => {
  await withFakeDb(async ({ pruneImages, fake }) => {
    await pruneImages()
    fake.evict({ quiet: true })
    await pruneImages()
    await pruneImages()
    assert.equal(fake.opens, 2)
  })
})
