// The size limit on Tampermonkey's storage, which gm-store.js puts every write under: Tampermonkey runs no script on a page once all scripts' values pass about 64 MB in Chrome (docs/research/tooling/, the storage limit notes). The storage is handed in.

// Past this many bytes the list warns and no picture is saved.
export const WARN_BYTES = 40 * 1000 * 1000
// No write ever takes the script's stored values past this.
export const LIMIT_BYTES = 50 * 1000 * 1000

// Made per call: the tests' stand-in page has no TextEncoder to build one with as the script loads.
/** @param {string} text */
const bytesOf = (text) => new TextEncoder().encode(text).length
// What Tampermonkey sends for one value: the UTF-8 bytes of the key, and of the value as JSON inside JSON.
/** @param {string} key @param {unknown} value */
export const storedSize = (key, value) => bytesOf(key) + bytesOf(JSON.stringify(JSON.stringify(value)))

/** @typedef {{ get: (key: string) => unknown, set: (key: string, value: unknown) => void, remove: (key: string) => void, keys: () => string[] }} Held a storage whose `get` is null for a key with no value */

/** @param {Held} held @param {number} limit */
export function createBudget (held, limit) {
  // Added up at the first need and then kept, until `forget` says another tab may have written.
  /** @type {number | null} */
  let total = null
  /** @param {string} key */
  const sizeOf = (key) => {
    const value = held.get(key)
    return value === null ? 0 : storedSize(key, value)
  }
  const sum = () => (total ??= held.keys().reduce((bytes, key) => bytes + sizeOf(key), 0))
  return {
    total: sum,
    forget () { total = null },
    // False, with nothing written, for a write that would take the total past `cap`. One that makes a value no bigger is always taken.
    /** @param {string} key @param {unknown} value */
    write (key, value, cap = limit) {
      const grows = storedSize(key, value) - sizeOf(key)
      if (grows > 0 && sum() + grows > cap) return false
      held.set(key, value)
      if (total !== null) total += grows
      return true
    },
    // Whether every write together fits under `cap`, which is what `write` asks of each one, for a set of writes that is taken whole or not at all.
    /** @param {[string, unknown][]} writes @param {number} cap */
    fits (writes, cap) {
      const grows = writes.reduce((bytes, [key, value]) => bytes + storedSize(key, value) - sizeOf(key), 0)
      return grows <= 0 || sum() + grows <= cap
    },
    /** @param {string} key */
    remove (key) {
      const bytes = sizeOf(key)
      held.remove(key)
      if (total !== null) total -= bytes
    }
  }
}
