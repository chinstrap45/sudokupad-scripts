'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { loadLib } = require('../test/load-lib.js')
const { fakeStore, quietly } = require('../test/fake-store.js')

const { KEPT_PUZZLES, readIndex, touchIndex, loadIndexed, saveIndexed, forgetIndexed } =
  loadLib(['plain', 'store', 'puzzle-index'], ['KEPT_PUZZLES', 'readIndex', 'touchIndex', 'loadIndexed', 'saveIndexed', 'forgetIndexed'])

const puzzles = (n) => Array.from({ length: n }, (_, i) => `p${i + 1}`)
const INDEX_KEY = 'Test_index'
const dataKey = (key) => `Test_data_${key}`
const kept = { prefix: 'Test_data_', indexKey: INDEX_KEY, read: (data) => (Array.isArray(data) ? data : undefined) }

test('KEPT_PUZZLES is 50', () => assert.equal(KEPT_PUZZLES, 50))

test('readIndex: nothing saved is an empty list, a list of keys is itself, anything else throws', () => {
  assert.deepEqual(readIndex(null), [])
  assert.deepEqual(readIndex(['a', 'b']), ['a', 'b'])
  assert.throws(() => readIndex('oops'), /not a list of puzzle keys/)
  assert.throws(() => readIndex([1]), /not a list of puzzle keys/)
})

test('touchIndex: the 51st puzzle drops the oldest; an old puzzle moves to the newest end', () => {
  assert.deepEqual(touchIndex(puzzles(50), 'p51'), { index: puzzles(51).slice(1), dropped: ['p1'] })
  const moved = touchIndex(puzzles(50), 'p1')
  assert.deepEqual(moved.dropped, [])
  assert.equal(moved.index.at(-1), 'p1')
  assert.equal(moved.index.length, 50)
})

test('saveIndexed: writes the value, then the index, then removes the dropped puzzles\' data', () => {
  const saved = { [INDEX_KEY]: puzzles(50) }
  for (const key of puzzles(50)) saved[dataKey(key)] = [key]
  const order = []
  const base = fakeStore(saved)
  const store = { ...base, setData: (k, v) => { order.push(['set', k]); base.setData(k, v) }, removeData: (k) => { order.push(['remove', k]); base.removeData(k) } }
  saveIndexed(store, kept, 'p51', ['x'])
  assert.deepEqual(order, [['set', dataKey('p51')], ['set', INDEX_KEY], ['remove', dataKey('p1')]])
  assert.deepEqual(saved[INDEX_KEY], puzzles(51).slice(1))
  assert.equal(dataKey('p1') in saved, false)
  assert.deepEqual(saved[dataKey('p51')], { v: 0, data: ['x'] })
})

test('saveIndexed: a value the store dropped leaves the index and every other puzzle as they were', () => {
  const saved = { [INDEX_KEY]: puzzles(50) }
  for (const key of puzzles(50)) saved[dataKey(key)] = [key]
  const before = structuredClone(saved)
  const store = { ...fakeStore(saved), setData: () => {} }
  saveIndexed(store, kept, 'p51', ['x'])
  assert.deepEqual(saved, before)
})

test('saveIndexed: a value that landed but an index the store dropped removes no other puzzle\'s data', () => {
  const saved = { [INDEX_KEY]: puzzles(50) }
  for (const key of puzzles(50)) saved[dataKey(key)] = [key]
  const store = { ...fakeStore(saved), setData: (k, v) => { if (k !== INDEX_KEY) saved[k] = v } }
  saveIndexed(store, kept, 'p51', ['x'])
  assert.deepEqual(saved[INDEX_KEY], puzzles(50))
  assert.deepEqual(saved[dataKey('p1')], ['p1'])
})

test('saveIndexed: an index already in this order is not written again', () => {
  const saved = { [INDEX_KEY]: ['a', 'b'], [dataKey('b')]: ['b'] }
  const writes = []
  const store = { ...fakeStore(saved), setData: (k, v) => { writes.push(k); saved[k] = v } }
  saveIndexed(store, kept, 'b', ['b'])
  assert.deepEqual(writes, [dataKey('b')])
})

const quiet = (fn) => quietly(fn).warnings
const BAD_INDEXES = ['x', [1, 2], { v: 0, data: 'x' }]
test('a malformed index is kept aside, the save goes on and Reset still forgets', () => {
  for (const bad of BAD_INDEXES) {
    const store = fakeStore({ [INDEX_KEY]: bad })
    const warnings = quiet(() => saveIndexed(store, kept, 'a', ['v']))
    assert.deepEqual(loadIndexed(store, kept, 'a'), ['v'], JSON.stringify(bad))
    assert.deepEqual(store.data[INDEX_KEY], ['a'], JSON.stringify(bad))
    assert.deepEqual(store.data[`${INDEX_KEY}_unreadable`], bad, JSON.stringify(bad))
    assert.equal(warnings.length, 1, warnings.join('\n'))
    const reset = fakeStore({ [INDEX_KEY]: bad, [dataKey('a')]: { v: 0, data: ['v'] } })
    quiet(() => forgetIndexed(reset, kept, 'a'))
    assert.equal(dataKey('a') in reset.data, false, JSON.stringify(bad))
  }
})

test('a kind with its own forget clears every key it names, on Reset with a malformed index and for a puzzle dropped from the index', () => {
  const extraKey = (puzzle) => `Test_extra_${puzzle}`
  const twoKeys = { ...kept, forget: (store, puzzle) => { store.removeData(dataKey(puzzle)); store.removeData(extraKey(puzzle)) } }
  for (const bad of BAD_INDEXES) {
    const reset = fakeStore({ [INDEX_KEY]: bad, [dataKey('a')]: { v: 0, data: ['v'] }, [extraKey('a')]: 1 })
    quiet(() => forgetIndexed(reset, twoKeys, 'a'))
    assert.deepEqual([dataKey('a') in reset.data, extraKey('a') in reset.data], [false, false], JSON.stringify(bad))
  }
  const full = fakeStore({ [INDEX_KEY]: puzzles(50), [dataKey('p1')]: ['v'], [extraKey('p1')]: 1 })
  saveIndexed(full, twoKeys, 'p51', ['v'])
  assert.deepEqual([dataKey('p1') in full.data, extraKey('p1') in full.data], [false, false])
})

test('forgetIndexed: the value and its place go, the last place takes the index, and an absent value writes nothing', () => {
  const store = fakeStore({ [INDEX_KEY]: ['a', 'b'], [dataKey('a')]: { v: 0, data: ['a'] }, [dataKey('b')]: { v: 0, data: ['b'] } })
  forgetIndexed(store, kept, 'a')
  assert.deepEqual(store.data, { [INDEX_KEY]: ['b'], [dataKey('b')]: { v: 0, data: ['b'] } })
  forgetIndexed(store, kept, 'b')
  assert.deepEqual(store.data, {})
  const writes = []
  forgetIndexed({ ...store, setData: (k) => writes.push(k), removeData: (k) => writes.push(k) }, kept, 'never')
  assert.deepEqual(writes, [])
})
