/* eslint-env browser */
import { imagesToDrop } from './freshness.js'

// What is kept between visits, in this site's IndexedDB.
const DB_NAME = 'lm-puzzle-preview'
const MAX_IMAGES = 600 // about 25 MB at the usual 40-50 KB a picture; the oldest go first

const openDb = () => new Promise((resolve) => {
  const open = indexedDB.open(DB_NAME, 1)
  open.onupgradeneeded = () => {
    open.result.createObjectStore('pages')
    open.result.createObjectStore('images')
  }
  open.onsuccess = () => resolve(open.result)
  open.onerror = () => resolve(null) // private window or storage blocked: work without a cache
})

// Opened on first use, so a test that imports the script in Node never reaches for IndexedDB.
// The browser closes the connection when it evicts the site's storage or another tab upgrades the database; `opened` is then dropped, so the next call opens it again.
let opened = null
const database = () => (opened ??= openDb().then((db) => {
  if (db) db.onclose = db.onversionchange = () => { opened = null }
  return db
}))

// Runs `use(objectStore, transaction, resolve)` on a fresh transaction, and resolves with `fallback` when there is no database or the connection was closed under us.
// A connection that is closed with no event is dropped here, so the next call reopens it.
async function withStore (store, mode, fallback, use) {
  const db = await database()
  if (!db) return fallback
  return new Promise((/** @type {(value?: any) => void} */ resolve) => {
    try {
      const tx = db.transaction(store, mode)
      use(tx.objectStore(store), tx, resolve)
    } catch (error) {
      opened = null
      resolve(fallback)
    }
  })
}

export const dbGet = (store, key) => withStore(store, 'readonly', undefined, (objects, tx, resolve) => {
  const req = objects.get(key)
  req.onsuccess = () => resolve(req.result)
  req.onerror = () => resolve(undefined) // a failed read counts as a miss: the lookup is made again and saved
})

// Resolves once the write is committed. A write that fails, or cannot start, also resolves: it only means a later visit looks the entry up again.
// A caller that shows something waits for this, so closing the tab right after it is shown loses no entry.
export const dbPut = (store, key, value) => withStore(store, 'readwrite', undefined, (objects, tx, resolve) => {
  tx.oncomplete = tx.onerror = tx.onabort = () => resolve()
  objects.put(value, key)
})

export const pruneImages = () => withStore('images', 'readwrite', undefined, (objects, tx, resolve) => {
  tx.oncomplete = tx.onerror = tx.onabort = () => resolve()
  const entries = []
  objects.openCursor().onsuccess = (e) => {
    const cursor = e.target.result
    if (cursor) {
      entries.push([cursor.key, cursor.value.used])
      cursor.continue()
      return
    }
    for (const key of imagesToDrop(entries, MAX_IMAGES)) objects.delete(key)
  }
})
