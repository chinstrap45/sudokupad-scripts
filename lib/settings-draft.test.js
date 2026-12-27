import test from 'node:test'
import assert from 'node:assert/strict'
import { fakeStore } from '../test/fake-store.js'
import { settingsDraft } from './settings-draft.js'
import { settingsOf } from './settings-table.js'

const flag = (name, fallback) => ({ name, key: `T_${name}`, read: (data) => (typeof data === 'boolean' ? data : undefined), fallback })
const ROWS = [flag('a', true), flag('b', false), flag('c', false)]
const table = settingsOf(ROWS)

function setup (saved = {}, extra = {}) {
  const store = fakeStore(saved)
  const state = { now: table.read(store) }
  const shown = []
  const draft = settingsDraft({ table, store, current: () => state.now, apply: (next) => { state.now = next }, show: (name) => shown.push(name), runInDialog: (read) => `in dialog: ${read()}`, ...extra })
  return { store, state, shown, ...draft }
}

test('the draft starts as the values in force and is changed only once a value differs or Restore defaults has run', () => {
  const one = setup()
  assert.deepEqual(one.draft, { a: true, b: false, c: false })
  assert.equal(one.changed(), false)
  one.draft.b = true
  assert.equal(one.changed(), true)
  const two = setup()
  two.restore()
  assert.equal(two.changed(), true, 'Restore defaults counts as a change even where every value already is its default')
})

test('Save writes the rows changed in this tab and the rows Restore defaults set, and puts the draft in force', () => {
  const { store, state, draft, restore, save } = setup({ T_c: true })
  state.now = { ...state.now, c: false }
  restore()
  draft.b = true
  save()
  assert.equal(store.getData('T_b'), true)
  assert.equal(store.getData('T_c'), null, 'a row Restore defaults set is written at its default though this tab showed it unchanged')
  assert.deepEqual(state.now, { a: true, b: true, c: false })
})

test('Save leaves a row that another tab saved and this tab did not change', () => {
  const { store, draft, save } = setup()
  store.setData('T_b', true)
  draft.a = false
  save()
  assert.equal(store.getData('T_b'), true)
  assert.equal(store.getData('T_a'), false)
})

test('Restore defaults sets every row the script lets it and shows each', () => {
  const { draft, state, shown, restore } = setup({ T_a: false, T_b: true }, { canRestore: (name) => name !== 'b' })
  state.now = table.read(fakeStore({ T_a: false, T_b: true }))
  Object.assign(draft, state.now)
  restore()
  assert.deepEqual(draft, { a: true, b: true, c: false })
  assert.deepEqual(shown, ['a', 'c'])
})

test('a paste saves and puts in force only the pasted rows, and shows them in the draft', () => {
  const { store, state, draft, shown, paste } = setup()
  draft.c = true
  paste({ T_b: true })
  assert.equal(store.getData('T_b'), true)
  assert.equal(store.getData('T_c'), null, 'an unsaved box is not saved by a paste')
  assert.deepEqual(state.now, { a: true, b: true, c: false })
  assert.deepEqual(draft, { a: true, b: true, c: true })
  assert.deepEqual(shown, ['b'])
})

test('a paste saves a row whose value this tab already holds, since another tab may have saved something else', () => {
  const { store, paste } = setup()
  store.setData('T_b', true)
  store.setData('T_c', true)
  paste({ T_b: false })
  assert.equal(store.getData('T_b'), null)
  assert.equal(store.getData('T_c'), true, 'a row the paste does not carry is left as the other tab saved it')
})

test('copyPaste hands the dialog Copy, the readers and the paste', () => {
  const { store, copyPaste, state } = setup({ T_b: true })
  const copied = copyPaste.copied()
  assert.ok(copied.startsWith('in dialog: '), 'Copy reads inside runInDialog')
  assert.deepEqual(JSON.parse(copied.replace('in dialog: ', '')), { T_a: true, T_b: true, T_c: false })
  assert.deepEqual(Object.keys(copyPaste.readers), ['T_a', 'T_b', 'T_c'])
  copyPaste.apply({ T_c: true })
  assert.equal(store.getData('T_c'), true)
  assert.equal(state.now.c, true)
})

test('snapshot puts the saved keys and the values in force back', () => {
  const { store, state, snapshot, draft, save } = setup({ T_b: true })
  const was = state.now
  const undo = snapshot()
  draft.b = false
  draft.a = false
  save()
  assert.equal(store.getData('T_b'), null)
  undo()
  assert.equal(store.getData('T_b'), true)
  assert.equal(store.getData('T_a'), null)
  assert.equal(state.now, was)
})
