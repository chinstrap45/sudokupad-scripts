import test from 'node:test'
import assert from 'node:assert/strict'
import { restoreAnswered } from './restore-offer.js'

test('a restore is answered once Puzzle History has marked its dialog so', (t) => {
  const page = /** @type {any} */ (globalThis)
  t.after(() => { delete page.document })
  const there = new Set(['dialog.puzzle-history-restore'])
  page.document = { querySelector: (selector) => there.has(selector) ? {} : null }
  assert.equal(restoreAnswered(), false)
  there.add('dialog.puzzle-history-restore[data-answered]')
  assert.equal(restoreAnswered(), true)
})
