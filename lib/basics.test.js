import test from 'node:test'
import assert from 'node:assert/strict'
import { isPlainObject, rem, typedIntoField, hasChord, escapeHtml, PRIMARY_BUTTON, SECONDARY_BUTTON, PRIMARY_HELD, SECONDARY_HELD, writeStyle, wrapIndex } from './basics.js'

test('isPlainObject accepts objects and refuses null, arrays and primitives', () => {
  assert.equal(isPlainObject({ a: 1 }), true)
  assert.equal(isPlainObject({}), true)
  assert.equal(isPlainObject(null), false)
  assert.equal(isPlainObject([]), false)
  assert.equal(isPlainObject('text'), false)
  assert.equal(isPlainObject(undefined), false)
})

test('rem rounds to two decimals', () => {
  assert.equal(rem(0.1 + 0.2), 0.3)
  assert.equal(rem(2.5), 2.5)
  assert.equal(rem(1.234), 1.23)
})

test('typedIntoField is true for a key typed in a field and false for the page or a target with no closest', () => {
  const inside = (selector) => ({ target: { closest: (wanted) => wanted.includes(selector) ? {} : null } })
  for (const field of ['input', 'textarea', 'select', '[contenteditable]']) assert.equal(typedIntoField(inside(field)), true, field)
  assert.equal(typedIntoField(inside('div')), false)
  assert.equal(typedIntoField({ target: {} }), false)
  assert.equal(typedIntoField({}), false)
})

test('hasChord is true with Ctrl, Alt or Meta held and false with none or Shift alone', () => {
  for (const key of ['ctrlKey', 'altKey', 'metaKey']) assert.equal(hasChord({ [key]: true }), true, key)
  assert.equal(hasChord({}), false)
  assert.equal(hasChord({ shiftKey: true }), false)
})

test('escapeHtml replaces the four markup characters and stringifies a non-string', () => {
  assert.equal(escapeHtml('<a href="x">&</a>'), '&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;')
  assert.equal(escapeHtml(7), '7')
})

test('the mouse-button constants are the DOM\'s: `button` numbers the button, `buttons` has one bit per button held', () => {
  assert.deepEqual({ PRIMARY_BUTTON, SECONDARY_BUTTON, PRIMARY_HELD, SECONDARY_HELD }, { PRIMARY_BUTTON: 0, SECONDARY_BUTTON: 2, PRIMARY_HELD: 1, SECONDARY_HELD: 2 })
})

test('writeStyle adds one style element under its id and rewrites that one when its text changes', () => {
  const head = []
  const doc = {
    getElementById: (id) => head.find((el) => el.id === id) ?? null,
    createElement: (tag) => ({ tag }),
    head: { appendChild: (el) => head.push(el) }
  }
  writeStyle('one', 'a {}', doc)
  writeStyle('one', 'b {}', doc)
  writeStyle('two', 'c {}', doc)
  assert.deepEqual(head, [{ tag: 'style', id: 'one', textContent: 'b {}' }, { tag: 'style', id: 'two', textContent: 'c {}' }])
})

test('writeStyle writes nothing when the style\'s text is unchanged', () => {
  const writes = []
  const style = { id: 'one', _text: '', get textContent () { return this._text }, set textContent (v) { writes.push(v); this._text = v } }
  const doc = { getElementById: () => style, head: {} }
  writeStyle('one', 'a {}', doc)
  writeStyle('one', 'a {}', doc)
  writeStyle('one', 'b {}', doc)
  assert.deepEqual(writes, ['a {}', 'b {}'])
})

test('wrapIndex goes round a list of any length in either direction', () => {
  assert.equal(wrapIndex(0, 1, 2), 1)
  assert.equal(wrapIndex(1, 1, 2), 0)
  assert.equal(wrapIndex(0, -1, 2), 1)
  assert.equal(wrapIndex(1, -1, 3), 0)
  assert.equal(wrapIndex(2, 1, 3), 0)
})
