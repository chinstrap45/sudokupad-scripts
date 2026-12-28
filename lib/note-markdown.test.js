import test from 'node:test'
import assert from 'node:assert/strict'
import { CHAR_WIDTH, parsedText, pieceKinds } from './note-markdown.js'

test('a line of markdown reads as runs with the markers left out, and a list line as a bullet piece', () => {
  assert.deepEqual(parsedText('a **b**')[0].map(({ text, bold }) => [text, Boolean(bold)]), [['a ', false], ['b', true]])
  assert.equal(pieceKinds(parsedText('- one\ntwo')).map((piece) => piece.kind).join(), 'bullet,plain')
  assert.equal(CHAR_WIDTH, 0.6)
})
