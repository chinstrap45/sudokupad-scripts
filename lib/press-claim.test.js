'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { loadLib } = require('../test/load-lib.js')
const { fakeClaimDocument } = require('../test/fake-press.js')

const load = (document) => loadLib(['press-claim'], ['claimPress', 'pressIsClaimed'], { document })

test('no layer is open: the press is not claimed and the page carries no marker', () => {
  const document = fakeClaimDocument()
  const { pressIsClaimed } = load(document)
  assert.equal(pressIsClaimed(), false)
  assert.deepEqual([...document.attributes], [])
})

test('an open layer claims the press until it is released', () => {
  const { claimPress, pressIsClaimed } = load(fakeClaimDocument())
  const release = claimPress()
  assert.equal(pressIsClaimed(), true)
  release()
  assert.equal(pressIsClaimed(), false)
})

test('two open layers: closing one leaves the press claimed by the other', () => {
  const { claimPress, pressIsClaimed } = load(fakeClaimDocument())
  const first = claimPress()
  const second = claimPress()
  first()
  assert.equal(pressIsClaimed(), true)
  second()
  assert.equal(pressIsClaimed(), false)
})

test('a release called twice gives back one claim only', () => {
  const { claimPress, pressIsClaimed } = load(fakeClaimDocument())
  const first = claimPress()
  claimPress()
  first()
  first()
  assert.equal(pressIsClaimed(), true)
})

test('a marker that holds no count still claims the press: its presence is what counts', () => {
  const document = fakeClaimDocument()
  const { pressIsClaimed } = load(document)
  document.documentElement.setAttribute('data-sudokupad-scripts-press-claimed', '')
  assert.equal(pressIsClaimed(), true)
})

test('two script copies share the claim through the page, so one copy sees the other\'s layer', () => {
  const document = fakeClaimDocument()
  const a = load(document)
  const b = load(document)
  const release = a.claimPress()
  assert.equal(b.pressIsClaimed(), true)
  const other = b.claimPress()
  release()
  assert.equal(a.pressIsClaimed(), true)
  other()
  assert.equal(a.pressIsClaimed(), false)
})
