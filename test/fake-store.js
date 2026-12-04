'use strict'

// Framework's getData, setData and removeData over `saved` itself, so a test reads what was written there; getData reads null for a missing key, as Framework does.
/** @param {Record<string, any>} [saved] */
function fakeStore (saved = {}) {
  return {
    data: saved,
    getData: (key) => (key in saved ? saved[key] : null),
    setData: (key, value) => { saved[key] = value },
    removeData: (key) => { delete saved[key] }
  }
}

/** @template T @param {() => T} run */
function quietly (run) {
  const warn = console.warn
  /** @type {string[]} */
  const warnings = []
  console.warn = (...args) => warnings.push(args.join(' '))
  try {
    return { result: run(), warnings }
  } finally {
    console.warn = warn
  }
}

// What a browser throws when its storage is full.
const quotaError = () => Object.assign(new Error('The quota has been exceeded.'), { name: 'QuotaExceededError' })

module.exports = { quotaError, fakeStore, quietly }
