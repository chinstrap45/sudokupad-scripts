'use strict'
// Text Anywhere's note session over its guarded store, on a Framework the caller holds the saved data of.
require('./fake-page-storage.js')
const { join } = require('node:path')
const { loadLib } = require('./load-lib.js')

const { noteSession } = require(join(__dirname, '..', 'text-anywhere.user.js'))
const Framework = {}
const { createGuard } = loadLib(['sudokupad'], ['createGuard'], { Framework })

// The session over a Framework holding `saved`: `fail(call, key)` returns the error a setData or removeData of `key` throws, or nothing.
/**
 * @param {Record<string, any>} saved
 * @param {(call: string, key: string) => Error | null} [fail]
 */
function sessionOn (saved, fail = () => null) {
  const thrown = (call, key) => { const error = fail(call, key); if (error) throw error }
  Object.assign(Framework, {
    getData: (key) => (key in saved ? saved[key] : null),
    setData (key, value) { thrown('setData', key); saved[key] = value },
    removeData (key) { thrown('removeData', key); delete saved[key] }
  })
  const guard = createGuard({ script: 'text-anywhere', name: 'Text Anywhere', version: '1.0.0', features: { saved: { label: 'saved notes and settings', needs: {} } } })
  const reports = []
  const session = noteSession({ store: guard.storeFor(guard.features.saved), report: (message) => reports.push(message) })
  return { session, saved, reports, guard }
}

module.exports = { sessionOn }
