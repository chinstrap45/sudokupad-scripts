'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { inkReader } = require('../src/adjustable-grid-labels/ink.js')

const WHOLE = { actualBoundingBoxLeft: -1, actualBoundingBoxRight: 5, actualBoundingBoxAscent: 7, actualBoundingBoxDescent: 0, fontBoundingBoxAscent: 10 }

function readerWith (metrics) {
  const context = { font: '', measureText: (text) => ({ ...metrics, text }) }
  const window = { getComputedStyle: () => ({ fontStyle: 'italic', fontWeight: '400', fontSize: '12px', fontFamily: 'Arial' }) }
  const document = { createElement: () => ({ getContext: () => context }) }
  Object.assign(globalThis, { window, document })
  return { inkReader, context, element: /** @type {any} */ ({}) }
}

test('inkReader measures a text in the element\'s computed font and names the canvas\'s ink measures', () => {
  const { inkReader, context, element } = readerWith(WHOLE)
  assert.deepEqual(inkReader(element)('7'), { left: -1, right: 5, ascent: 7, descent: 0, fontAscent: 10 })
  assert.equal(context.font, 'italic 400 12px Arial')
})

test('inkReader\'s weight replaces the element\'s own', () => {
  const { inkReader, context, element } = readerWith(WHOLE)
  inkReader(element, 'bold')
  assert.equal(context.font, 'italic bold 12px Arial')
})

test('inkReader throws when the browser lacks a measure, instead of giving NaN', () => {
  for (const [key, name] of [['left', 'actualBoundingBoxLeft'], ['right', 'actualBoundingBoxRight'], ['ascent', 'actualBoundingBoxAscent'], ['descent', 'actualBoundingBoxDescent']]) {
    const { inkReader, element } = readerWith({ ...WHOLE, [name]: undefined })
    assert.throws(() => inkReader(element)('7'), new RegExp(`no ${key} measure`), key)
  }
})
