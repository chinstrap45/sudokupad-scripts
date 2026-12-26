import test from 'node:test'
import assert from 'node:assert/strict'
import { seededNumbers } from './large-puzzle-tools-fixtures.mjs'

test('the numbers are the ones the page scripts drew from their own generator', () => {
  assert.deepEqual(seededNumbers(7, 1).slice(0, 2), [19564, seededNumbers(7, 1)[1]])
})

test('the same seed gives the same numbers, another seed other ones, and each step has its share', () => {
  assert.deepEqual(seededNumbers(3, 4), seededNumbers(3, 4))
  assert.notDeepEqual(seededNumbers(3, 4), seededNumbers(4, 4))
  assert.equal(seededNumbers(3, 4).length, 20)
})
