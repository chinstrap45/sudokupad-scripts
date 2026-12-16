import test from 'node:test'
import assert from 'node:assert/strict'
import { wrapIndex } from './wrap-index.js'

test('wrapIndex goes round a list of any length in either direction', () => {
  assert.equal(wrapIndex(0, 1, 2), 1)
  assert.equal(wrapIndex(1, 1, 2), 0)
  assert.equal(wrapIndex(0, -1, 2), 1)
  assert.equal(wrapIndex(1, -1, 3), 0)
  assert.equal(wrapIndex(2, 1, 3), 0)
})
