'use strict'
// The guard records each feature it turns off in the page's localStorage, with the page's URL, so a test that starts a whole script needs both:
// requiring this file sets an empty storage and a URL.
const memoryStorage = () => {
  const held = new Map()
  return /** @type {Storage} */ ({
    getItem: (key) => (held.has(key) ? held.get(key) : null),
    setItem: (key, value) => { held.set(key, String(value)) },
    removeItem: (key) => { held.delete(key) }
  })
}
Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: memoryStorage() })
globalThis.location = /** @type {Location} */ ({ href: 'https://sudokupad.app/test' })

module.exports = { memoryStorage }
