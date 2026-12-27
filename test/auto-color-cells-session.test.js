'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { createSession } = require('../src/auto-color-cells/session.js')
const { STORE_VERSION } = require('../lib/store.js')
const { ADDED_PRELOADS, PROFILES_KEY } = require('../src/auto-color-cells/profiles.js')

// `refuse`: writes to the profiles are refused, as a full browser does.
function sessionOver (refuse) {
  // Saved profiles that lack the added preloads, so adding them is a write.
  /** @type {Map<string, any>} */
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

test('a puzzle opened takes the saved mode and the saved pick, and none of the colors an Undo brought back in the puzzle before it', () => {
  const { session, kept } = sessionOver(false)
  kept.set('ColorByDigit_ticks', { on: true })
  kept.set(PROFILES_KEY, { v: STORE_VERSION, data: { profiles: [{ name: 'Mine', groups: [] }, { name: 'Other', groups: [] }], active: 0 } })
  session.showModeOnPage({ on: false })
  session.holdProfile(1)
  session.restoredOn.set(0, new Set(['1']))
  session.openPuzzle()
  assert.deepEqual(session.mode, { on: true })
  assert.equal(session.loadState().active, 0)
  assert.deepEqual(session.restoredAt(0), [])
})
