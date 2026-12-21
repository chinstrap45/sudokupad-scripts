'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { createSession } = require('../src/auto-color-cells/session.js')
const { STORE_VERSION } = require('../lib/store.js')

// A session over a store that keeps what it is given, or refuses writes to the profiles as a full browser does (the guard swallows the refusal).
function sessionOver (refuse) {
  // Saved profiles that lack the added preloads, so adding them is a write.
  const kept = new Map([['ColorByDigit_profiles', { v: STORE_VERSION, data: { profiles: [{ name: 'Mine', groups: [] }], active: 0 } }]])
  const store = {
    getData: (key) => kept.get(key) ?? null,
    setData: (key, value) => { if (!(refuse && key === 'ColorByDigit_profiles')) kept.set(key, value) }
  }
  const feature = {}
  const guard = { features: { saved: feature, cells: feature, opening: feature, button: feature, editor: feature, palette: feature, loading: feature }, storeFor: () => store, dialogsFor: () => ({}) }
  return { session: createSession(/** @type {any} */ (guard), { version: '0' }), kept }
}

test('the preload marks are written once the profiles that hold the preloads are', () => {
  const { session, kept } = sessionOver(false)
  session.addPreloadsOnce()
  assert.equal(kept.get('ColorByDigit_addedPreloads'), true)
  assert.equal(kept.get('ColorByDigit_addedEachDigit'), true)
})

test('a refused profiles write leaves no preload mark, so the next load adds the preloads again', () => {
  const { session, kept } = sessionOver(true)
  session.addPreloadsOnce()
  assert.equal(kept.has('ColorByDigit_addedPreloads'), false)
  assert.equal(kept.has('ColorByDigit_addedEachDigit'), false)
})
