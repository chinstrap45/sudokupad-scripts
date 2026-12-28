'use strict'
const { test } = require('node:test')
const assert = require('node:assert/strict')

const load = import('../src/ui-tweaks/halo-changes.js')
const facts = (over = {}) => ({ inLayer: false, layerNodeGone: false, ignored: false, noChange: false, groupId: null, inText: null, childList: false, nodes: [], boardArrival: false, restyling: false, ...over })
const planFrom = async (changes, restyled = () => false) => (await load).planOf(changes, restyled)
const plain = (plan) => Object.fromEntries([...plan].map(([id, only]) => [id, only === null ? null : [...only]]))

test('a change in the halo\'s own layer asks for nothing, unless a node that was there is gone', async () => {
  const { changesOf } = await load
  assert.deepEqual(changesOf(facts({ inLayer: true })), [])
  assert.deepEqual(changesOf(facts({ inLayer: true, layerNodeGone: true })), [{ kind: 'board' }])
})

test('this script\'s own styles, the press claim and a passing picture ask for nothing', async () => {
  const { changesOf } = await load
  assert.deepEqual(changesOf(facts({ ignored: true, groupId: 'cell-values' })), [])
  assert.deepEqual(changesOf(facts({ noChange: true, childList: true, groupId: 'cell-values' })), [])
})

test('a change inside a text asks after that text; a change to the group itself asks for the whole group', async () => {
  const { changesOf } = await load
  assert.deepEqual(changesOf(facts({ groupId: 'cell-values', inText: 't1', childList: true })), [{ kind: 'text', id: 'cell-values', text: 't1' }])
  assert.deepEqual(changesOf(facts({ groupId: 'cell-values' })), [{ kind: 'whole', ids: ['cell-values'] }])
  assert.deepEqual(changesOf(facts({ groupId: 'cages' })), [{ kind: 'whole', ids: ['underlay', 'cages', 'overlay'] }])
})

test('nodes added to a group ask after their texts, and a shape in a mixed group asks for every mixed group', async () => {
  const { changesOf } = await load
  const nodes = [{ isShape: false, texts: ['a', 'b'] }, { isShape: true, texts: [] }]
  assert.deepEqual(changesOf(facts({ groupId: 'cell-values', childList: true, nodes })), [
    { kind: 'text', id: 'cell-values', text: 'a' }, { kind: 'text', id: 'cell-values', text: 'b' }, { kind: 'group', id: 'cell-values' }
  ])
  assert.deepEqual(changesOf(facts({ groupId: 'overlay', childList: true, nodes })), [
    { kind: 'text', id: 'overlay', text: 'a' }, { kind: 'text', id: 'overlay', text: 'b' }, { kind: 'whole', ids: ['underlay', 'cages', 'overlay'] }, { kind: 'group', id: 'overlay' }
  ])
})

test('a new board asks for every group; a restyling is a style change; the rest asks for nothing', async () => {
  const { changesOf } = await load
  assert.deepEqual(changesOf(facts({ boardArrival: true, restyling: true })), [{ kind: 'board' }])
  assert.deepEqual(changesOf(facts({ restyling: true })), [{ kind: 'style' }])
  assert.deepEqual(changesOf(facts()), [])
})

test('planOf: texts of one group gather, a whole group swallows its texts, and a group touched alone is an empty set', async () => {
  const plan = await planFrom([
    { kind: 'text', id: 'cell-values', text: 'a' }, { kind: 'text', id: 'cell-values', text: 'b' },
    { kind: 'whole', ids: ['cages'] }, { kind: 'text', id: 'cages', text: 'c' }, { kind: 'group', id: 'cell-givens' }
  ])
  assert.deepEqual(plain(plan), { 'cell-values': ['a', 'b'], cages: null, 'cell-givens': [] })
  assert.deepEqual(plain(await planFrom([{ kind: 'text', id: 'cages', text: 'c' }, { kind: 'whole', ids: ['cages'] }])), { cages: null })
})

test('planOf: a board ends the reading with every group whole, and asks nothing of the page', async () => {
  const { HALO_GROUPS } = await import('../src/ui-tweaks/board-css.js')
  let read = 0
  function * changes () {
    yield { kind: 'style' }
    yield { kind: 'board' }
    read++
    yield { kind: 'text', id: 'cages', text: 'c' }
  }
  const plan = await planFrom(changes(), () => { throw new Error('asked') })
  assert.deepEqual([...plan.keys()], HALO_GROUPS)
  assert.deepEqual([...plan.values()], HALO_GROUPS.map(() => null))
  assert.equal(read, 0)
})

test('planOf: a style change redraws everything only when the page looks other than before, asked once', async () => {
  const { HALO_GROUPS } = await import('../src/ui-tweaks/board-css.js')
  let asked = 0
  const styles = [{ kind: 'style' }, { kind: 'text', id: 'cages', text: 'c' }, { kind: 'style' }]
  assert.equal((await planFrom(styles, () => { asked++; return true })).size, HALO_GROUPS.length)
  assert.equal(asked, 1)
  assert.deepEqual(plain(await planFrom(styles, () => false)), { cages: ['c'] })
  assert.equal((await planFrom([], () => { throw new Error('asked') })).size, 0)
})

test('onlyPrefixedClasses: a class change is the prefix\'s alone only when every class added or taken off starts with it', async () => {
  const { onlyPrefixedClasses } = await load
  assert.equal(onlyPrefixedClasses('a b', 'a b rr-x rr-y', 'rr-'), true)
  assert.equal(onlyPrefixedClasses('a rr-x', 'a', 'rr-'), true)
  assert.equal(onlyPrefixedClasses(null, 'rr-x', 'rr-'), true)
  assert.equal(onlyPrefixedClasses('a', 'a other', 'rr-'), false)
  assert.equal(onlyPrefixedClasses('a b', 'a rr-x', 'rr-'), false)
  assert.equal(onlyPrefixedClasses('a rr-x', 'a rr-x', 'rr-'), true)
})
