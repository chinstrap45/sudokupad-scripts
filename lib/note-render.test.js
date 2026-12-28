import test from 'node:test'
import assert from 'node:assert/strict'
import { NOTE_TEXT_CSS, TEXT_CLASS, boxFill, flagStyle, haloShadow, noteBox, noteStyle, readNotes, textRect } from './note-render.js'

const note = (extra = {}) => ({ kind: 'text', color: 2, size: 20, text: 'sum', at: [64, 128], ...extra })

test('a saved list is split into the notes that can be drawn and the entries kept as they are', () => {
  const old = { kind: 'stroke', points: [] }
  const bad = [{ kind: 'text', color: 0, size: 20, text: 'x', at: [0, 0] }, { ...note(), text: '' }, { ...note(), at: undefined }, { ...note(), at: [1, 2], fixed: [3, 4] }]
  assert.deepEqual(readNotes([note(), old, ...bad, note({ fixed: [5, 6], at: undefined })]), { notes: [note(), note({ fixed: [5, 6], at: undefined })], kept: [old, ...bad] })
  assert.deepEqual(readNotes(null), { notes: [], kept: [] })
  assert.throws(() => readNotes({ not: 'a list' }), /not a list/)
})

test('a note takes the colors it is given for its text and its box, and its place in board units', () => {
  const look = { outline: 'medium', boxColor: 'tint', frame: true }
  const plain = noteStyle(note(), [64, 128], 1, '#fff', look, '#112233', '#445566')
  assert.deepEqual([plain.left, plain.top, plain.fontSize, plain.color, plain.backgroundColor, plain.textShadow.endsWith('#fff')], ['61.2px', '125.2px', '20px', '#112233', 'transparent', true])
  const boxed = noteStyle(note({ bg: true }), [64, 128], 1, '#fff', look, '#112233', '#445566')
  assert.deepEqual([boxed.backgroundColor, boxed.textShadow, boxed.boxShadow.includes('#c4c4c4')], [boxFill('tint', '#445566'), 'none', true])
  assert.ok(noteStyle(note(), [0, 0], 1, '#fff', look).color.startsWith('var(--text-anywhere-color-2'), 'with no colors given, the page\'s own variables')
})

test('a note without its own box is about as wide as its text, and its box holds it with its halo', () => {
  const [wide, narrow] = [note({ text: 'abcdefgh' }), note({ text: 'ab' })].map(textRect)
  assert.ok(wide.right - wide.left > narrow.right - narrow.left)
  const { left, top } = noteBox(note(), 'medium')
  assert.deepEqual([left < 64, top < 128, noteBox(note(), 'none').left], [true, true, 64])
  assert.equal(haloShadow('none', '#fff'), 'none')
})

test('the rules shared by every page a note is drawn on name the note\'s class, and a run\'s flags are inline styles', () => {
  assert.ok(NOTE_TEXT_CSS.some((rule) => rule.startsWith(`.${TEXT_CLASS} {`)))
  assert.deepEqual(flagStyle({ text: 'x', bold: true, italic: true }), { fontWeight: 'bold', fontStyle: 'italic' })
})
