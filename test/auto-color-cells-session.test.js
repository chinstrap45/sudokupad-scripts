'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { createSession } = require('../src/auto-color-cells/session.js')
const { STORE_VERSION } = require('../lib/store.js')
const { ADDED_PRELOADS, PROFILES_KEY } = require('../src/auto-color-cells/profiles.js')

// A session over a store that keeps what it is given, or refuses writes to the profiles as a full browser does (the guard swallows the refusal).
function sessionOver (refuse) {
  // Saved profiles that lack the added preloads, so adding them is a write.
  const kept = new Map([[PROFILES_KEY, { v: STORE_VERSION, data: { profiles: [{ name: 'Mine', groups: [] }], active: 0 } }]])
  const store = {
    getData: (key) => kept.get(key) ?? null,
    setData: (key, value) => { if (!(refuse && key === PROFILES_KEY)) kept.set(key, value) }
  }
  const feature = {}
  const guard = { features: { saved: feature, cells: feature, opening: feature, button: feature, editor: feature, palette: feature, loading: feature }, storeFor: () => store, dialogsFor: () => ({}) }
  return { session: createSession(/** @type {any} */ (guard), { version: '0' }), kept }
}

test('the preload marks are written once the profiles that hold the preloads are', () => {
  const { session, kept } = sessionOver(false)
  session.addPreloadsOnce()
  for (const { key } of ADDED_PRELOADS) assert.equal(kept.get(key), true, key)
})

test('a refused profiles write leaves no preload mark, so the next load adds the preloads again', () => {
  const { session, kept } = sessionOver(true)
  session.addPreloadsOnce()
  for (const { key } of ADDED_PRELOADS) assert.equal(kept.has(key), false, key)
})
