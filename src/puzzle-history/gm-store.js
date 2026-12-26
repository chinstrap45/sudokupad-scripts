// The one way in and out of Tampermonkey's storage: the byte budget and the writes it refused stay in here.
import { loadEnveloped, saveEnveloped, STORE_VERSION } from '../../lib/store.js'
import { createBudget, LIMIT_BYTES, WARN_BYTES } from './budget.js'

const budget = createBudget({
  get: (key) => GM_getValue(key, null),
  set: (key, value) => GM_setValue(key, value),
  remove: (key) => GM_deleteValue(key),
  keys: () => GM_listValues()
}, LIMIT_BYTES)
// The last refused write of each key, kept to be tried again.
/** @type {Map<string, any>} */
const refused = new Map()

export const gmStore = {
  keys: () => GM_listValues(),
  /** @param {string} key */
  getData: (key) => GM_getValue(key, null),
  // False, with nothing kept for later, for a write that would take the total past `cap`.
  /** @param {string} key @param {unknown} value @param {number} [cap] */
  write (key, value, cap) {
    const taken = budget.write(key, value, cap)
    if (taken) refused.delete(key)
    return taken
  },
  /** @param {string} key @param {unknown} value */
  setData (key, value) {
    if (!gmStore.write(key, value)) refused.set(key, value)
  },
  /** @param {string} key */
  remove (key) {
    budget.remove(key)
    refused.delete(key)
  },
  /** @param {string} key @param {Reader} read */
  load: (key, read) => loadEnveloped(gmStore, { key, read }).value,
  // What `key` holds once its refused write is taken: what a new value is merged into.
  /** @param {string} key @param {Reader} read */
  loadLatest: (key, read) => (refused.has(key) ? read(refused.get(key).data) : gmStore.load(key, read)),
  // A value equal to the stored one is still written while a refused one waits, which would replace it later.
  /** @param {string} key @param {unknown} data */
  save (key, data) {
    if (refused.has(key)) gmStore.setData(key, { v: STORE_VERSION, data })
    else saveEnveloped(gmStore, key, data)
  },
  /** @param {string} key */
  refusedOf: (key) => refused.get(key),
  hasRefused: () => refused.size > 0,
  // Tries every refused write again, dropping those of the keys in `gone`.
  /** @param {Set<string>} gone */
  retryRefused (gone) {
    for (const [key, value] of [...refused]) {
      if (gone.has(key)) refused.delete(key)
      else gmStore.setData(key, value)
    }
  },
  /** @param {[string, unknown][]} writes @param {number} cap */
  fits: (writes, cap) => budget.fits(writes, cap),
  /** @returns {{ bytes: number, warn: boolean, full: boolean }} how much the script holds, for the list to say */
  state () {
    const bytes = budget.total()
    return { bytes, warn: bytes > WARN_BYTES, full: refused.size > 0 || bytes >= LIMIT_BYTES }
  },
  forgetTotal: () => budget.forget()
}
