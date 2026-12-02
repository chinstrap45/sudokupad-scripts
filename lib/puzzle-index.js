/* eslint-disable no-unused-vars */
/* global readSaved, loadEnveloped, saveEnveloped */
const KEPT_PUZZLES = 50

// The index lists puzzle keys least recently used first: the one a script last wrote or opened is at the end.
function readIndex (saved) {
  if (saved === null || saved === undefined) return []
  if (!Array.isArray(saved) || !saved.every((key) => typeof key === 'string')) throw new Error(`the saved index is not a list of puzzle keys: ${JSON.stringify(saved).slice(0, 200)}`)
  return saved
}

function touchIndex (index, key) {
  const next = index.filter((k) => k !== key).concat(key)
  return { index: next.slice(-KEPT_PUZZLES), dropped: next.slice(0, Math.max(0, next.length - KEPT_PUZZLES)) }
}

// Whether `key` holds `value`, saved in an envelope or not: the guarded store drops a write the browser refuses (a full localStorage) instead of throwing.
const landed = (store, key, value) => {
  const saved = store.getData(key)
  return saved !== null && JSON.stringify(readSaved(saved, (data) => data)) === JSON.stringify(value)
}

// A record kind is `{ prefix, indexKey, read }`: puzzle `p`'s value is saved under `prefix + p`, `read` is its reader (`loadEnveloped`'s), and `indexKey` holds the list of puzzles
// kept. A kind may give its own `forget(store, puzzleKey)` for data under more than one key. `moveIndexed` and `writeAt` take the index already read, for a script that
// reads it strictly (`readIndex` throws); every other script goes through `loadIndexed`, `saveIndexed` and `forgetIndexed`, which set a malformed index aside (ADR 0008).
const dataKeyOf = (kind, puzzle) => kind.prefix + puzzle

// A malformed index reads as none and is kept aside with a warning: it costs the older puzzles their place in it, never the value being saved.
const readKeptIndex = (store, kind) => loadEnveloped(store, { key: kind.indexKey, read: readIndex }).value ?? []

const forgetData = (store, kind, puzzle) => (kind.forget ? kind.forget(store, puzzle) : store.removeData(dataKeyOf(kind, puzzle)))

// `store` has Framework's getData, setData and removeData. Makes puzzle `key` the newest in `index` and
// removes the dropped puzzles' data last, each step only once the one before it landed.
function moveIndexed (store, kind, index, key) {
  const touched = touchIndex(index, key)
  // An index already in this order writes nothing: a write is a storage round trip.
  if (JSON.stringify(touched.index) !== JSON.stringify(index)) store.setData(kind.indexKey, touched.index)
  if (!landed(store, kind.indexKey, touched.index)) return
  for (const dropped of touched.dropped) forgetData(store, kind, dropped)
}

// Writes `value` under `dataKey` through `write`, then moves puzzle `key` as `moveIndexed` does. The value is written before the index, so a write that throws or is
// dropped loses nothing already saved.
function writeAt (store, kind, index, key, dataKey, value, write) {
  write(dataKey, value)
  if (!landed(store, dataKey, value)) return
  moveIndexed(store, kind, index, key)
}

// Reads the kind's index itself and writes `value` as an envelope by default; a value already saved as it is writes nothing, so this then only moves the puzzle to the newest end.
function writeIndexed (store, kind, key, dataKey, value, write = (k, v) => saveEnveloped(store, k, v)) {
  writeAt(store, kind, readKeptIndex(store, kind), key, dataKey, value, write)
}

const loadIndexed = (store, kind, puzzle) => loadEnveloped(store, { key: dataKeyOf(kind, puzzle), read: kind.read }).value
const saveIndexed = (store, kind, puzzle, value) => writeIndexed(store, kind, puzzle, dataKeyOf(kind, puzzle), value)

// The puzzle's value and its place in the index both go, so a forgotten value does not take one of the 50 places, even when the value was gone already.
function forgetIndexed (store, kind, puzzle) {
  if (store.getData(dataKeyOf(kind, puzzle)) !== null) forgetData(store, kind, puzzle)
  const index = readKeptIndex(store, kind)
  const rest = index.filter((key) => key !== puzzle)
  if (rest.length === index.length) return
  if (rest.length > 0) store.setData(kind.indexKey, rest)
  else store.removeData(kind.indexKey)
}
