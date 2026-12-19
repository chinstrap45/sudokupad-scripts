import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isFirefox } from './browser.js'

test('isFirefox: true where CSS knows a -moz- property, false elsewhere and with no CSS at all', () => {
  const held = globalThis.CSS
  try {
    delete globalThis.CSS
    assert.equal(isFirefox(), false)
    globalThis.CSS = { supports: (property, value) => property === '-moz-appearance' && value === 'none' }
    assert.equal(isFirefox(), true)
    globalThis.CSS = { supports: () => false }
    assert.equal(isFirefox(), false)
  } finally {
    globalThis.CSS = held
  }
})
