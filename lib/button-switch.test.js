import test from 'node:test'
import assert from 'node:assert/strict'
import { buttonSwitchHtml, showButtonSwitch } from './button-switch.js'

// The drawing itself is read off the page: live/button-switch.mjs.
test('the switch says its state, takes no press, is silent to a screen reader and is drawn in the button\'s own color', () => {
  for (const on of [true, false]) {
    const html = buttonSwitchHtml(on)
    assert.match(html, new RegExp(`^<span data-role="switch" data-on="${on}" aria-hidden="true" style="pointer-events:none;`))
    assert.match(html, /currentColor/)
    assert.doesNotMatch(html, /#[0-9a-f]{3}/i)
  }
})

test('showButtonSwitch redraws the switch a button holds, and does nothing to one without', () => {
  const drawn = { outerHTML: '' }
  showButtonSwitch({ querySelector: (selector) => selector === '[data-role="switch"]' ? drawn : null }, true)
  assert.equal(drawn.outerHTML, buttonSwitchHtml(true))
  assert.doesNotThrow(() => showButtonSwitch({ querySelector: () => null }, true))
})

test('showButtonSwitch also says the state on the element that holds the switch, for a stylesheet that darkens the icon without :has() (#1924)', () => {
  const attributes = {}
  const drawn = { outerHTML: '', parentElement: { setAttribute: (name, value) => { attributes[name] = value } } }
  const button = { querySelector: () => drawn }
  showButtonSwitch(button, false)
  assert.deepEqual(attributes, { 'data-on': 'false' })
  showButtonSwitch(button, true)
  assert.deepEqual(attributes, { 'data-on': 'true' })
})
