'use strict'
// Auto Rules Resizer's refused limits and floors, at the `npm test` seam.
const test = require('node:test')
const assert = require('node:assert/strict')
const { join } = require('node:path')
const { fakeStore, quietly } = require('./fake-store.js')

const rulesResizer = require(join(__dirname, '..', 'auto-rules-resizer.user.js'))

test('Auto Rules Resizer refuses a limit under its floor or not whole pixels, and reads a saved one under the floor as the floor', () => {
  const { limitFromBox, readLimits, LIMITS } = rulesResizer
  const [maxWidth, maxHeight] = LIMITS
  assert.deepEqual([maxWidth.floor, maxHeight.floor], [240, 112])
  assert.equal(limitFromBox('', maxHeight), null)
  assert.equal(limitFromBox('112', maxHeight), 112)
  for (const [text, limit] of [['111', maxHeight], ['239', maxWidth], ['300.5', maxHeight], ['abc', maxWidth]]) {
    assert.throws(() => limitFromBox(text, limit), /must be a whole number of pixels/, `${limit.name} ${text}`)
  }
  const { result } = quietly(() => readLimits(fakeStore({ [maxHeight.key]: { v: 0, data: 50 }, [maxWidth.key]: { v: 0, data: 100 } })))
  assert.deepEqual(result, { maxWidth: 240, maxHeight: 112 })
})
