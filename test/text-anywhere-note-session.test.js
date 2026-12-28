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
const { textNote, notesTouched, noteScreenBox } = textAnywhere
const { noteBox, noteStyle, flagStyle } = require('../lib/note-render.js')
const { pieceKinds, parseMarkdown } = require('../lib/note-markdown.js')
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

test('a note is found by one padded box, on the board and on the screen, and its style and pieces are pure functions', () => {
  const same = { toBoard: (point) => point, toScreen: (point) => point }
  for (const boxed of [note, { ...note, bg: true }]) {
    assert.deepEqual(noteScreenBox(boxed, same, 'medium'), noteBox(boxed, 'medium'))
    const { right } = noteBox(boxed, 'medium')
    assert.deepEqual(notesTouched([boxed], [right, 60], [right + 5, 60], 'medium'), [0])
    assert.deepEqual(notesTouched([boxed], [right + 0.1, 60], [right + 5, 60], 'medium'), [])
  }
  assert.equal(noteStyle(note, [0, 0], 1, '#fff', { outline: 'none', boxColor: 'page', frame: false }).textShadow, 'none')
  assert.deepEqual(flagStyle(/** @type {any} */ ({ bold: true, underline: true })), { fontWeight: 'bold', textDecoration: 'underline' })
  assert.deepEqual(pieceKinds(parseMarkdown('- a\n```\nx\n```\nb')).map((piece) => piece.kind), ['bullet', 'code', 'plain'])
})
