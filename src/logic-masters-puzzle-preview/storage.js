/* eslint-env browser */
import { imagesToDrop } from './freshness.js'

const DB_NAME = 'lm-puzzle-preview'
const MAX_IMAGES = 600 // about 25 MB at the usual 40-50 KB a picture; the oldest go first

/** @returns {Promise<IDBDatabase | null>} */
const openDb = () => new Promise((resolve) => {
  /** @type {IDBOpenDBRequest} */
  let open
  try {
    open = indexedDB.open(DB_NAME, 1)
  } catch {
    return resolve(null) // Firefox with all cookies blocked throws here, with no error event: work without a cache
  }
  open.onupgradeneeded = () => {
    open.result.createObjectStore('pages')
    open.result.createObjectStore('images')
  }
  open.onsuccess = () => resolve(open.result)
  open.onerror = () => resolve(null) // private window or storage blocked: work without a cache
})

// Opened on first use, so a test that imports the script in Node never reaches for IndexedDB.
// The browser closes the connection when it evicts the site's storage, and another tab's upgrade asks this one to close it; `opened` is then dropped, so the next call opens it again.
/** @type {Promise<IDBDatabase | null> | null} */
let opened = null
/** @type {IDBDatabase | null} */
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
/**
 * @param {string} store
 * @param {IDBTransactionMode} mode
 * @param {(objects: IDBObjectStore, tx: IDBTransaction, resolve: (value?: any) => void) => void} use
 * @param {boolean} [retry]
 * @returns {Promise<any>} the value `use` resolves with: a cached entry of either store, or nothing
 */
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
/**
 * @param {IDBTransaction} tx
 * @param {() => void} resolve
 */
const settles = (tx, resolve) => { tx.oncomplete = tx.onerror = tx.onabort = () => resolve() }

/**
 * @param {string} store
 * @param {string} key
 */
export const dbGet = (store, key) => withStore(store, 'readonly', (objects, tx, resolve) => {
  const req = objects.get(key)
  req.onsuccess = () => resolve(req.result)
  req.onerror = () => resolve(undefined) // a failed read counts as a miss: the lookup is made again and saved
})

// Resolves once the write is committed. A caller that shows something waits for this, so closing the tab right after it is shown loses no entry.
/**
 * @param {string} store
 * @param {string} key
 * @param {unknown} value
 */
export const dbPut = (store, key, value) => withStore(store, 'readwrite', (objects, tx, resolve) => {
  settles(tx, resolve)
  objects.put(value, key)
})

export const pruneImages = () => withStore('images', 'readwrite', (objects, tx, resolve) => {
  settles(tx, resolve)
  /** @type {[IDBValidKey, number][]} */
  const entries = []
  const request = objects.openCursor()
  request.onsuccess = () => {
    const cursor = request.result
    if (cursor) {
      entries.push([cursor.key, cursor.value.used])
      cursor.continue()
      return
    }
    for (const key of imagesToDrop(entries, MAX_IMAGES)) objects.delete(key)
  }
})
