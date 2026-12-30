'use strict'
// Blind to real SudokuPad: the Framework calls (localStorage behind getData and setData), the guard's bar on the page, rendering, and
// SudokuPad's own Restart and Undo. `npm run test:live` covers them on sudokupad.app: attack 73 in live/attacks-storage.live.mjs (a full
// store told in the bar), attack 49 in live/attacks-sudokupad.live.mjs and live/text-anywhere/text-anywhere-note-undo.live.mjs (Restart
// then Undo with both scripts installed).
require('./fake-page-storage.js')
const test = require('node:test')
const assert = require('node:assert/strict')
const { quietly, quotaError } = require('./fake-store.js')
const { sessionOn } = require('./note-session.js')

const { entryOf } = require('../script-registry.js')
const textAnywhere = require(entryOf('text-anywhere.user.js'))
const { textNote } = textAnywhere
const { INDEX_KEY, NOTES_PREFIX } = require('../lib/note-keys.js')

const note = textNote([100, 50], '15', 3, 20)
const puzzles = (n) => Array.from({ length: n }, (_, i) => `p${i + 1}`)

test('a save the browser refuses (a full store) is told by the guard, loses no other puzzle\'s notes, and leaves saving on', () => {
  const saved = { [INDEX_KEY]: puzzles(50) }
  for (const key of puzzles(50)) saved[NOTES_PREFIX + key] = [note]
  const before = structuredClone(saved)
  const { session, guard } = sessionOn(saved, (call, key) => (call === 'setData' && key === NOTES_PREFIX + 'p51' ? quotaError() : null))
  const { warnings } = quietly(() => {
    session.load('p51')
    session.save([note])
  })
  assert.deepEqual(saved, before)
  assert.deepEqual(guard.off, [])
  assert.equal(warnings.some((warning) => /browser refused the write/.test(warning)), true, JSON.stringify(warnings))
})
