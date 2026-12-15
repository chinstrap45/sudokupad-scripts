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

// Opened on first use, so a test that requires the built file in Node never reaches for IndexedDB.
let opened = null
const database = () => (opened ??= openDb())

export async function dbGet (store, key) {
  const db = await database()
  if (!db) return undefined
  return new Promise((resolve) => {
    const req = db.transaction(store).objectStore(store).get(key)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => resolve(undefined) // a failed read counts as a miss: the lookup is made again and saved
  })
}

// Resolves once the write is committed. A write that fails, or cannot start, also resolves: it only means a later visit looks the entry up again.
// A caller that shows something waits for this, so closing the tab right after it is shown loses no entry.
export async function dbPut (store, key, value) {
  const db = await database()
  if (!db) return
  await new Promise((/** @type {(value?: unknown) => void} */ resolve) => {
    try {
      const tx = db.transaction(store, 'readwrite')
      tx.oncomplete = tx.onerror = tx.onabort = resolve
      tx.objectStore(store).put(value, key)
    } catch (error) {
      resolve() // the connection was closed under us
    }
  })
}

export async function pruneImages () {
  const db = await database()
  if (!db) return
  const store = db.transaction('images', 'readwrite').objectStore('images')
  const entries = []
  store.openCursor().onsuccess = (e) => {
    const cursor = e.target.result
    if (cursor) {
      entries.push([cursor.key, cursor.value.used])
      cursor.continue()
      return
    }
    for (const key of imagesToDrop(entries, MAX_IMAGES)) store.delete(key)
  }
}
