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
// The browser closes the connection when it evicts the site's storage, and another tab's upgrade asks this one to close it; `opened` is then dropped, so the next call opens it again.
let opened = null
let openDatabase = null // the connection `opened` holds, once it is open
const database = () => {
  if (opened) return opened
  const mine = opened = openDb().then((db) => {
    const drop = () => { if (opened === mine) opened = openDatabase = null }
    openDatabase = db
    if (db) {
      db.onclose = drop
      db.onversionchange = () => { db.close(); drop() } // an open connection would hold the other tab's upgrade up
    }
    return db
  })
  return mine
}

// A connection closed with no event throws InvalidStateError from transaction(); it is dropped and the call is made once more on a fresh one.
// Any other error is a bug and surfaces. Resolves undefined when there is no database.
async function withStore (store, mode, use, retry = true) {
  const db = await database()
  if (!db) return undefined
  try {
    return await new Promise((/** @type {(value?: any) => void} */ resolve) => {
      const tx = db.transaction(store, mode)
      use(tx.objectStore(store), tx, resolve)
    })
  } catch (error) {
    if (error.name !== 'InvalidStateError') throw error
    if (openDatabase === db) opened = openDatabase = null
    return retry ? withStore(store, mode, use, false) : undefined
  }
}

// A write that fails or aborts resolves too: it only means a later visit looks the entry up again.
const settles = (tx, resolve) => { tx.oncomplete = tx.onerror = tx.onabort = () => resolve() }

export const dbGet = (store, key) => withStore(store, 'readonly', (objects, tx, resolve) => {
  const req = objects.get(key)
  req.onsuccess = () => resolve(req.result)
  req.onerror = () => resolve(undefined) // a failed read counts as a miss: the lookup is made again and saved
})

// Resolves once the write is committed. A caller that shows something waits for this, so closing the tab right after it is shown loses no entry.
export const dbPut = (store, key, value) => withStore(store, 'readwrite', (objects, tx, resolve) => {
  settles(tx, resolve)
  objects.put(value, key)
})

export const pruneImages = () => withStore('images', 'readwrite', (objects, tx, resolve) => {
  settles(tx, resolve)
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
