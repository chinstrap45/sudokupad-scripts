import test from 'node:test'
import assert from 'node:assert/strict'
import { fakeClaimDocument } from '../test/fake-press.js'

import * as copyA from './press-claim.js'
// A second script's copy of the module: a query on the address makes Node evaluate the file again.
const copyB = await import('./press-claim.js?another-copy')

// The module reads `document` from the page, so the test sets the page.
const load = (document) => { globalThis.document = document; return copyA }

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
  globalThis.document = document
  const a = copyA
  const b = copyB
  const release = a.claimPress()
  assert.equal(b.pressIsClaimed(), true)
  const other = b.claimPress()
  release()
  assert.equal(a.pressIsClaimed(), true)
  other()
  assert.equal(a.pressIsClaimed(), false)
})
