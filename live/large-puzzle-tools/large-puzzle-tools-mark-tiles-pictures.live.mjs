import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { pictures, STEPS, LOAD_STEPS, SAME_PIXELS } from './large-puzzle-tools-mark-tiles-helpers.mjs'

for (const [name, atLoad] of /** @type {[string, boolean][]} */ ([['plain', false], ['fog', false], ['plain', true], ['fog', true]])) {
  describe(`the ${name} large board with Speed fixes on and off${atLoad ? ', the script installed at the page load' : ''}`, { concurrency: false }, () => {
    it('looks the same through marks, digits, conflicts, given marks, undo, redo, zoom, pan and a resize', async () => {
      const results = await pictures(name, atLoad ? LOAD_STEPS : STEPS, { atLoad })
      for (const { label, count } of results) assert.ok(count <= SAME_PIXELS, `${name} after ${label}: ${count} pixels differ (Infinity: the pictures are two sizes)`)
    })
  })
}
