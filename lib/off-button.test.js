import test from 'node:test'
import assert from 'node:assert/strict'
import { nameToolButton, OFF_BUTTON_CLASS } from './off-button.js'

// The styles the button's page was given, through write-style.js's own calls.
const styles = []
const fakeDocument = { getElementById: () => null, createElement: () => ({}), head: { appendChild: (style) => styles.push(style) } }

function fakeButton () {
  const classes = new Set()
  const attributes = {}
  return {
    title: '',
    attributes,
    classes,
    ownerDocument: fakeDocument,
    arrow: { attributes: {}, setAttribute (name, value) { this.attributes[name] = String(value) }, removeAttribute (name) { delete this.attributes[name] } },
    querySelector (selector) { return selector === '[data-role="menu"]' ? this.arrow : null },
    classList: { toggle: (name, on) => { if (on) classes.add(name); else classes.delete(name) } },
    setAttribute (name, value) { attributes[name] = String(value) },
    removeAttribute (name) { delete attributes[name] }
  }
}

test('a button whose feature is off is grayed, and its title and accessible name say the note', () => {
  const button = fakeButton()
  nameToolButton(button, 'Demo: Cell', 'Demo: cell coloring is off because SudokuPad changed.')
  assert.equal(button.title, 'Demo: cell coloring is off because SudokuPad changed.')
  assert.deepEqual(button.attributes, { 'aria-label': 'Demo: cell coloring is off because SudokuPad changed.', 'aria-disabled': 'true' })
  assert.deepEqual([...button.classes], [OFF_BUTTON_CLASS])
})

test('with no note the button takes its label again and is no longer grayed', () => {
  const button = fakeButton()
  nameToolButton(button, 'Demo: Cell', 'Demo: cell coloring is off because SudokuPad changed.')
  nameToolButton(button, 'Demo: Both', null)
  assert.equal(button.title, 'Demo: Both')
  assert.deepEqual(button.attributes, { 'aria-label': 'Demo: Both' })
  assert.deepEqual([...button.classes], [])
})

test('the corner arrow of a grayed button is not read as disabled with it', () => {
  const button = fakeButton()
  nameToolButton(button, 'a', 'b')
  assert.equal(button.arrow.attributes['aria-disabled'], 'false')
  nameToolButton(button, 'a', null)
  assert.deepEqual(button.arrow.attributes, {})
})

test('the gray leaves the corner arrow, which opens the menu, as it was', () => {
  styles.length = 0
  nameToolButton(fakeButton(), 'a', 'b')
  assert.match(styles[0].textContent, /\.icon > :not\(\[data-role="menu"\]\) \{[^}]*grayscale/)
})

test('the gray reaches a picture that is a direct child of a button with no .icon', () => {
  styles.length = 0
  nameToolButton(fakeButton(), 'a', 'b')
  assert.match(styles[0].textContent, /\[aria-disabled\]:not\(#sudokupad-scripts-none\) > svg \{[^}]*grayscale/)
})
