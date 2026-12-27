import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { fakeStore, quietly } from '../test/fake-store.js'
import { savedBoolean, oneOf, sameValue, tableKeys, tableDefaults, readTable, copiedTable, pasteReaders, changedRows, withPasted, saveRow, saveTable, saveChangedTable, settingsOf } from './settings-table.js'
import { loadEnveloped, saveEnveloped } from './store.js'

const scriptModule = createRequire(import.meta.url)

const readSize = (saved) => (Number.isInteger(saved) && saved > 0 ? saved : undefined)
const readSide = (saved) => (saved === 'left' ? 'left' : 'none')
const readFlags = (saved) => ({ a: saved?.a !== false, b: saved?.b !== false })
const SIZE = { name: 'size', key: 'T_size', read: readSize, fallback: 3 }
const SIDE = { name: 'side', key: 'T_side', read: readSide, fallback: 'none', dialog: true }
const FLAGS = { name: 'flags', key: 'T_flags', read: readFlags, fallback: { a: true, b: true }, dialog: true }
const ROWS = [SIZE, SIDE, FLAGS]

test('sameValue compares a primitive by value and a plain object by its entries', () => {
  assert.equal(sameValue(3, 3), true)
  assert.equal(sameValue(3, 4), false)
  assert.equal(sameValue({ a: true, b: false }, { a: true, b: false }), true)
  assert.equal(sameValue({ a: true, b: false }, { a: true, b: true }), false)
})

test('tableKeys lists each row\'s stored key in order', () => {
  assert.deepEqual(tableKeys(ROWS), ['T_size', 'T_side', 'T_flags'])
})

test('tableDefaults holds each row\'s default under its name', () => {
  assert.deepEqual(tableDefaults(ROWS), { size: 3, side: 'none', flags: { a: true, b: true } })
})

test('readTable reads what is saved under each key by name, and the default for what is not', () => {
  assert.deepEqual(readTable(ROWS, fakeStore({ T_size: 7, T_flags: { a: false } })), { size: 7, side: 'none', flags: { a: false, b: true } })
})

test('readTable adds the fallback where a row\'s reader refuses the saved value', () => {
  assert.equal(readTable(ROWS, fakeStore({ T_size: 'big' })).size, 3)
})

test('copiedTable reads the same values under each row\'s stored key, defaults included', () => {
  assert.deepEqual(copiedTable(ROWS, fakeStore({ T_side: 'left' })), { T_size: 3, T_side: 'left', T_flags: { a: true, b: true } })
})

test('pasteReaders gives each key its row\'s one reader, which refuses with undefined or never does', () => {
  const readers = pasteReaders(ROWS)
  assert.deepEqual(Object.keys(readers), ['T_size', 'T_side', 'T_flags'])
  assert.equal(readers.T_size(5), 5)
  assert.equal(readers.T_size('x'), undefined, 'a value its reader refuses is undefined')
  assert.equal(readers.T_side('sideways'), 'none', 'a reader that never refuses reads an invalid value as a setting')
})

test('changedRows lists the rows whose draft differs from the value in force, a flag set by its entries', () => {
  const now = readTable(ROWS, fakeStore({}))
  assert.deepEqual(changedRows(ROWS, { ...now }, now), [])
  assert.deepEqual(changedRows(ROWS, { ...now, flags: { a: true, b: true } }, now), [])
  assert.deepEqual(changedRows(ROWS, { ...now, size: 9, flags: { a: false, b: true } }, now).map((row) => row.name), ['size', 'flags'])
})

test('withPasted puts the pasted rows\' values into the draft and leaves every other row as drafted', () => {
  const draft = { size: 4, side: 'left', flags: { a: false, b: true } }
  assert.deepEqual(withPasted(ROWS, draft, { T_size: 9, T_side: 'none', Other_key: 1 }), { size: 9, side: 'none', flags: { a: false, b: true } })
  assert.deepEqual(withPasted(ROWS, draft, {}), draft)
})

test('saveTable saves each row from its value by name, a value at its default removing the key', () => {
  const store = fakeStore({ T_side: 'left' })
  saveTable(store, ROWS, { size: 6, side: 'none', flags: { a: false, b: true } })
  assert.deepEqual([store.getData('T_size'), store.getData('T_side'), store.getData('T_flags')], [6, null, { a: false, b: true }])
  saveTable(store, [SIZE], { size: 3 })
  assert.equal(store.getData('T_size'), null)
})

test('saveChangedTable writes only the rows changed against what the tab holds, and those forced, so a row saved elsewhere since is left', () => {
  const store = fakeStore({ T_size: 8, T_side: 'left' })
  const held = { size: 3, side: 'none', flags: { a: true, b: true } }
  const written = saveChangedTable(store, ROWS, { size: 3, side: 'none', flags: { a: false, b: true } }, held)
  assert.deepEqual(written.map((row) => row.name), ['flags'])
  assert.deepEqual([store.getData('T_size'), store.getData('T_side'), store.getData('T_flags')], [8, 'left', { a: false, b: true }])
  saveChangedTable(store, ROWS, held, held, new Set(['side']))
  assert.equal(store.getData('T_side'), null, 'a forced row is written at its default')
  assert.equal(store.getData('T_size'), 8)
})

test('saveChangedTable lays the entries changed in this tab over the object saved now, so another tab\'s change to the same row is kept', () => {
  const store = fakeStore({ T_flags: { a: false, b: true } })
  const held = { size: 3, side: 'none', flags: { a: true, b: true } }
  saveChangedTable(store, [FLAGS], { ...held, flags: { a: true, b: false } }, held)
  assert.deepEqual(store.getData('T_flags'), { a: false, b: false })
  saveChangedTable(store, [FLAGS], { ...held, flags: { a: true, b: true } }, { ...held, flags: { a: false, b: false } })
  assert.equal(store.getData('T_flags'), null, 'back at its default the key goes')
})

test('saveChangedTable writes a forced object row whole, over what another tab saved', () => {
  const store = fakeStore({ T_flags: { a: false, b: true } })
  const held = { size: 3, side: 'none', flags: { a: true, b: true } }
  saveChangedTable(store, [FLAGS], { ...held, flags: { a: true, b: false } }, held, new Set(['flags']))
  assert.deepEqual(store.getData('T_flags'), { a: true, b: false })
})

test('saveRow writes a value off its default and removes the key for a value at it', () => {
  const store = fakeStore({})
  saveRow(store, SIZE, 6)
  assert.equal(store.getData('T_size'), 6)
  saveRow(store, SIZE, 3)
  assert.equal(store.getData('T_size'), null)
  saveRow(store, FLAGS, { a: false, b: true })
  assert.deepEqual(store.getData('T_flags'), { a: false, b: true })
  saveRow(store, FLAGS, { a: true, b: true })
  assert.equal(store.getData('T_flags'), null, 'a flag set at its defaults is removed')
})

const readLimit = (data) => (data === null || (Number.isInteger(data) && data > 0) ? data : undefined)
const LIMIT = { name: 'limit', key: 'T_limit', read: readLimit, fallback: null, envelope: { load: loadEnveloped, save: saveEnveloped } }

test('an enveloped row reads through the envelope, from before it too, and its fallback stands for none saved', () => {
  assert.equal(readTable([LIMIT], fakeStore({ T_limit: { v: 0, data: 700 } })).limit, 700)
  assert.equal(readTable([LIMIT], fakeStore({ T_limit: 500 })).limit, 500)
  assert.equal(readTable([LIMIT], fakeStore({})).limit, null)
  assert.equal(copiedTable([LIMIT], fakeStore({ T_limit: { v: 0, data: 700 } })).T_limit, 700)
})

test('an enveloped row whose saved value cannot be read reads as its fallback and the value is kept aside', () => {
  const store = fakeStore({ T_limit: 'tall' })
  const { result, warnings } = quietly(() => readTable([LIMIT], store))
  assert.equal(result.limit, null)
  assert.equal(store.getData('T_limit_unreadable'), 'tall')
  assert.equal(warnings.length, 1)
})

test('saveRow saves an enveloped row in its envelope, and removes the key at its fallback', () => {
  const store = fakeStore({})
  saveRow(store, LIMIT, 640)
  assert.deepEqual(store.getData('T_limit'), { v: 0, data: 640 })
  saveRow(store, LIMIT, null)
  assert.equal(store.getData('T_limit'), null)
})

// The list is the registry's, so a script added later is checked without a line here (#1962).
const { settingsScriptFiles } = scriptModule('../script-registry.js')
const SCRIPTS = settingsScriptFiles().map((file) => file.replace(/\.user\.js$/, ''))

// Still copied for the versions that read it; a paste ignores it.
const COPIED_UNREAD = { 'auto-color-cells': ['ColorByDigit_ticks'] }

test('in each script with a settings dialog, every key its settings copy holds, bar the ones a paste ignores, has a paste reader, and the reader accepts the value the copy wrote', () => {
  assert.ok(SCRIPTS.length > 0, 'the registry lists a script that saves settings')
  for (const script of SCRIPTS) {
    const { READERS, copiedSettings } = scriptModule(`../src/${script}/${script}.js`)
    const copied = JSON.parse(copiedSettings(fakeStore({})))
    assert.ok(Object.keys(copied).length > 0, `${script} copies something`)
    const unread = COPIED_UNREAD[script] ?? []
    for (const key of unread) assert.deepEqual([Object.hasOwn(copied, key), Object.hasOwn(READERS, key)], [true, false], `${script}: ${key} is copied and not read`)
    for (const [key, value] of Object.entries(copied).filter(([key]) => !unread.includes(key))) {
      assert.equal(typeof READERS[key], 'function', `${script}: ${key} has a paste reader`)
      assert.notEqual(READERS[key](value), undefined, `${script}: ${key}'s reader refuses the value its own copy wrote`)
    }
  }
})

test('savedBoolean takes true and false and refuses everything else, a string or number that reads as one included', () => {
  assert.equal(savedBoolean(true), true)
  assert.equal(savedBoolean(false), false)
  for (const other of [undefined, null, 0, 1, 'true', 'false', [], {}]) assert.equal(savedBoolean(other), undefined, JSON.stringify(other))
})

test('oneOf gives the value when the list holds it and undefined for anything else, a look-alike of another type included', () => {
  const size = oneOf([100, 110])
  assert.equal(size(110), 110)
  for (const other of [undefined, null, 105, '100', [100], {}]) assert.equal(size(other), undefined, JSON.stringify(other))
})

test('settingsOf holds one table\'s defaults, read, save, saveChanged, readers, copied and pasted', () => {
  const table = settingsOf(ROWS)
  const store = fakeStore({ T_side: 'left' })
  assert.deepEqual(table.defaults, tableDefaults(ROWS))
  assert.deepEqual(table.read(store), { size: 3, side: 'left', flags: { a: true, b: true } })
  table.save(store, { size: 6, side: 'none', flags: { a: true, b: true } })
  assert.deepEqual([store.getData('T_size'), store.getData('T_side')], [6, null])
  const held = table.read(store)
  const written = table.saveChanged(store, { ...held, size: 3 }, held)
  assert.deepEqual(written.map((row) => row.name), ['size'])
  assert.equal(store.getData('T_size'), null)
  assert.deepEqual(Object.keys(table.readers), tableKeys(ROWS))
  assert.deepEqual(JSON.parse(table.copied(store)), { T_size: 3, T_side: 'none', T_flags: { a: true, b: true } })
  assert.deepEqual(table.pasted(held, { T_size: 9 }), { ...held, size: 9 })
})

test('settingsOf takes its paste readers from the rows it is given for them', () => {
  const strict = { ...SIZE, read: (data) => (data === 5 ? 5 : undefined) }
  const table = settingsOf(ROWS, [strict])
  assert.deepEqual(Object.keys(table.readers), ['T_size'])
  assert.equal(table.readers.T_size(4), undefined)
  assert.equal(settingsOf(ROWS).readers.T_size(4), 4)
})
