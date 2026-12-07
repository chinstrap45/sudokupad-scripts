'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { loadLib } = require('../test/load-lib.js')

const { PEN_CLAIMS } = loadLib(['pen-claims'], ['PEN_CLAIMS'])

test('no pen value is claimed twice, by two claims or by one', () => {
  const claimedBy = new Map()
  const twice = []
  for (const [claim, { values }] of Object.entries(PEN_CLAIMS)) {
    for (const value of values) {
      if (claimedBy.has(value)) twice.push(`${value}: ${claimedBy.get(value)} and ${claim}`)
      claimedBy.set(value, claim)
    }
  }
  assert.deepEqual(twice, [])
})
