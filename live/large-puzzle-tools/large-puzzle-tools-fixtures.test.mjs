import test from 'node:test'
import assert from 'node:assert/strict'
import { seededNumbers } from './large-puzzle-tools-fixtures.mjs'

test('the numbers are the ones the page scripts drew from their own generator', () => {
  assert.deepEqual(seededNumbers(3, 4), [17747, 7107, 26237, 26621, 12068, 8431, 13675, 22479, 16400, 8785, 18398, 31351, 23470, 7953, 14057, 6615, 13087, 22618, 19554, 19455])
})

test('the same seed gives the same numbers, another seed other ones, and each step has its share', () => {
  assert.deepEqual(seededNumbers(3, 4), seededNumbers(3, 4))
  assert.notDeepEqual(seededNumbers(3, 4), seededNumbers(4, 4))
  assert.equal(seededNumbers(3, 4).length, 20)
})
