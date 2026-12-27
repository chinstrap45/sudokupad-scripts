import test from 'node:test'
import assert from 'node:assert/strict'
import { restoreOffered } from './restore-offer.js'

test('a restore is offered while Puzzle History\'s dialog is on the page', (t) => {
  const page = /** @type {any} */ (globalThis)
  t.after(() => { delete page.document })
  const up = new Set()
  page.document = { querySelector: (selector) => up.has(selector) ? {} : null }
  assert.equal(restoreOffered(), false)
  up.add('dialog.puzzle-history-restore')
  assert.equal(restoreOffered(), true)
})
