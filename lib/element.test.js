import test from 'node:test'
import assert from 'node:assert/strict'
import { element } from './element.js'

// A page element with the parts element() touches: properties, attributes, a style object and children.
const fake = (namespace, tag) => {
  const style = {}
  // A real element's style is read-only in the sense that matters: assigning an object to it does not set styles.
  const made = { namespace, tag, attributes: {}, get style () { return style }, children: [], append: (...nodes) => made.children.push(...nodes), setAttribute: (name, value) => { made.attributes[name] = value } }
  return made
}
globalThis.document = { createElement: (tag) => fake(null, tag), createElementNS: (namespace, tag) => fake(namespace, tag) }

test('properties go on the element, a style object into its style, and an undefined one is left out', () => {
  const button = element('button', { type: 'button', className: 'big', style: { color: 'red' }, id: undefined }, 'Go')
  assert.equal(button.tag, 'button')
  assert.equal(button.type, 'button')
  assert.equal(button.className, 'big')
  assert.deepEqual(button.style, { color: 'red' })
  assert.equal('id' in button, false)
  assert.deepEqual(button.children, ['Go'])
})

test('data-*, aria-* and role are attributes, not properties', () => {
  const box = element('div', { 'data-kind': 'rated', 'aria-label': 'Four of five', role: 'img', 'aria-hidden': true })
  assert.deepEqual(box.attributes, { 'data-kind': 'rated', 'aria-label': 'Four of five', role: 'img', 'aria-hidden': 'true' })
  assert.equal('role' in box, false)
})

test('text that holds < is a child string, so it is passed to append as given and never read as markup', () => {
  const inner = element('b')
  const box = element('span', {}, '<img src=x onerror=alert(1)>', inner)
  assert.deepEqual(box.children, ['<img src=x onerror=alert(1)>', inner])
  assert.equal('innerHTML' in box, false)
})

test('an SVG tag makes an SVG-namespace element whose keys are attributes', () => {
  const path = element('path', { d: 'M0 0h4', className: 'tick', 'stroke-width': 1.4 })
  const drawing = element('svg', { viewBox: '0 0 16 16', 'aria-hidden': 'true' }, path)
  assert.equal(drawing.namespace, 'http://www.w3.org/2000/svg')
  assert.deepEqual(path.attributes, { d: 'M0 0h4', class: 'tick', 'stroke-width': '1.4' })
  assert.deepEqual(drawing.attributes, { viewBox: '0 0 16 16', 'aria-hidden': 'true' })
  assert.deepEqual(drawing.children, [path])
})

test('a filter primitive and an svg:-prefixed tag are SVG too, and an SVG text keeps its textContent as a property', () => {
  assert.equal(element('feFlood').namespace, 'http://www.w3.org/2000/svg')
  const style = element('svg:style')
  assert.equal(style.namespace, 'http://www.w3.org/2000/svg')
  assert.equal(style.tag, 'style')
  const label = element('text', { x: 1, textContent: '7' })
  assert.equal(label.textContent, '7')
  assert.deepEqual(label.attributes, { x: '1' })
})
