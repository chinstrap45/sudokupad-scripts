import test from 'node:test'
import assert from 'node:assert/strict'
import { keepInOneLayer } from './one-layer.js'

// A stand-in for an SVG element: its attributes, and its children in order.
const element = (tagName) => ({
  tagName,
  attributes: new Map(),
  children: [],
  writes: 0,
  get firstElementChild () { return this.children[0] ?? null },
  prepend (child) { this.children.unshift(child) },
  getAttribute (name) { return this.attributes.get(name) ?? null },
  setAttribute (name, value) { this.writes++; this.attributes.set(name, value) }
})
globalThis.document = { createElementNS: (_, tagName) => element(tagName) }

const BOX = { x: -8, y: 0, width: 640, height: 320 }

test('keepInOneLayer puts one clear rect behind a group\'s parts and keeps it at the box', () => {
  const group = element('g')
  const text = element('text')
  group.children.push(text)
  keepInOneLayer(group, BOX, 64)
  const [rect] = group.children
  assert.deepEqual(group.children.map(({ tagName }) => tagName), ['rect', 'text'])
  assert.deepEqual(Object.fromEntries(rect.attributes), { fill: 'transparent', stroke: 'transparent', 'stroke-width': '128', x: '-8', y: '0', width: '640', height: '320' })
  keepInOneLayer(group, { ...BOX, width: 700 }, 64)
  assert.deepEqual(group.children, [rect, text])
  assert.equal(rect.getAttribute('width'), '700')
})

test('keepInOneLayer writes nothing for the same box, which would paint the group again', () => {
  const group = element('g')
  keepInOneLayer(group, BOX)
  const { writes } = group.children[0]
  keepInOneLayer(group, BOX)
  assert.equal(group.children[0].writes, writes)
})
