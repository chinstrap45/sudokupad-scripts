// The one way in and out of Tampermonkey's storage: the byte budget and the waiting writes stay in here.
import { loadEnveloped, saveEnveloped, STORE_VERSION } from '../../lib/store.js'
import { createBudget, LIMIT_BYTES, WARN_BYTES } from './budget.js'

/** @type {import('./budget.js').Held} */
const tampermonkey = {
  get: (key) => GM_getValue(key, null),
  set: (key, value) => GM_setValue(key, value),
  remove: (key) => GM_deleteValue(key),
  keys: () => GM_listValues()
}
const budget = createBudget(tampermonkey, LIMIT_BYTES)
// The last write of each key that the limit did not take, kept to be tried again.
/** @type {Map<string, any>} */
const waitingWrites = new Map()

/** @typedef {{ key: string, stored: unknown, waiting?: unknown }} Taken what a removal took from one key */

export const gmStore = {
  keys: tampermonkey.keys,
  getData: tampermonkey.get,
  // False, with nothing kept for later, for a write that would take the total past `cap`.
  /** @param {string} key @param {unknown} value @param {number} [cap] */
  write (key, value, cap) {
    const taken = budget.write(key, value, cap)
    if (taken) waitingWrites.delete(key)
    return taken
  },
  /** @param {string} key @param {unknown} value */
  setData (key, value) {
    if (!gmStore.write(key, value)) waitingWrites.set(key, value)
  },
  /** @param {string} key @returns {Taken} what it held, for `putBack` */
  remove (key) {
    const taken = { key, stored: tampermonkey.get(key), waiting: waitingWrites.get(key) }
    budget.remove(key)
    waitingWrites.delete(key)
    return taken
  },
  // Puts back what `remove` took, except under a key saved again since. False, with nothing changed, when the limit will not take every stored
  // value; a waiting one goes back to waiting, unless a newer one does.
  /** @param {Taken[]} taken */
  putBack (taken) {
    const gone = taken.filter(({ key }) => tampermonkey.get(key) === null)
    /** @type {string[]} */
    const written = []
    for (const { key, stored } of gone) {
      if (stored === null) continue
      if (!budget.write(key, stored)) {
        written.forEach((each) => budget.remove(each))
        return false
      }
      written.push(key)
    }
    for (const { key, waiting } of gone) if (waiting !== undefined && !waitingWrites.has(key)) gmStore.setData(key, waiting)
    return true
  },
  /** @param {string} key @param {Reader} read */
  load: (key, read) => loadEnveloped(gmStore, { key, read }).value,
  // What `key` holds once its waiting write is taken: what a new value is merged into.
  /** @param {string} key @param {Reader} read */
  loadLatest: (key, read) => (waitingWrites.has(key) ? read(waitingWrites.get(key).data) : gmStore.load(key, read)),
  // A value equal to the stored one is still written over a waiting one, which would replace it later.
  /** @param {string} key @param {unknown} data */
  save (key, data) {
    if (waitingWrites.has(key)) gmStore.setData(key, { v: STORE_VERSION, data })
    else saveEnveloped(gmStore, key, data)
  },
  /** @param {string} key */
  isWaiting: (key) => waitingWrites.has(key),
  hasWaiting: () => waitingWrites.size > 0,
  // Tries every waiting write again, dropping those of the keys in `gone`.
  /** @param {Set<string>} gone */
  retryWaiting (gone) {
    for (const [key, value] of [...waitingWrites]) {
      if (gone.has(key)) waitingWrites.delete(key)
      else gmStore.setData(key, value)
    }
  },
  fits: budget.fits,
  /** @returns {{ bytes: number, warn: boolean, full: boolean }} how much the script holds, for the list to say */
  state () {
    const bytes = budget.total()
    return { bytes, warn: bytes > WARN_BYTES, full: waitingWrites.size > 0 || bytes >= LIMIT_BYTES }
  },
  forgetTotal: budget.forget
}
