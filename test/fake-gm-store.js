'use strict'
// Puzzle History's two stores for a test: Tampermonkey's (`gm`, the GM_* functions) and the site's localStorage (`site`). Requiring this file installs both on
// the page globals, so a test file that uses it makes one module instance of backups.js and its tests run in order, each leaving the stores as it found them.
// `writes` lists the keys GM_setValue was given since `reset`.
require('./fake-page-storage.js')

const page = /** @type {any} */ (globalThis)
const gm = new Map()
const site = new Map()
/** @type {string[]} */
const writes = []
page.GM_getValue = (key, fallback) => (gm.has(key) ? gm.get(key) : fallback)
page.GM_setValue = (key, value) => { writes.push(key); gm.set(key, value) }
page.GM_deleteValue = (key) => gm.delete(key)
page.GM_listValues = () => [...gm.keys()]
page.window = {
  localStorage: {
    get length () { return site.size },
    key: (i) => [...site.keys()][i] ?? null,
    getItem: (key) => (site.has(key) ? site.get(key) : null),
    setItem: (key, value) => { site.set(key, String(value)) },
    removeItem: (key) => { site.delete(key) }
  }
}

// Fills the store with one value so that `left` bytes remain under `limit`.
const fill = (backups, left, limit) => {
  // Two passes: the size of the filler's own key and JSON escaping are only known once it is set.
  makeRoom(backups)
  gm.set('filler', 'x'.repeat(limit - backups.storageState().bytes - left))
  backups.forgetTotal()
  gm.set('filler', 'x'.repeat(limit - backups.storageState().bytes - left + gm.get('filler').length))
  backups.forgetTotal()
}
// Takes that value out again.
const makeRoom = (backups) => { gm.delete('filler'); backups.forgetTotal() }
const reset = (backups) => { gm.clear(); site.clear(); writes.length = 0; backups.forgetTotal() }

module.exports = { gm, site, writes, fill, makeRoom, reset }
