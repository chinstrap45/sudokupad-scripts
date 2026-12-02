'use strict'

// Framework's getData, setData and removeData over `saved` itself, so a test reads what was written there; getData reads null for a missing key, as Framework does.
function fakeStore (saved = {}) {
  return {
    data: saved,
    getData: (key) => (key in saved ? saved[key] : null),
    setData: (key, value) => { saved[key] = value },
    removeData: (key) => { delete saved[key] }
  }
}

function quietly (run) {
  const warn = console.warn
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
