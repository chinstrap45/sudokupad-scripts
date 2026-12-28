import test from 'node:test'
import assert from 'node:assert/strict'
import { BOARD_WHEEL_ATTRIBUTE, wheelClaimed } from './board-wheel.js'

// A page of two elements: `#board` and a button outside it. `scrolls` makes the board's child a box with text past its edge.
function pageOf (t, { signed = true, scrolls = false } = {}) {
  const attributes = new Set(signed ? [BOARD_WHEEL_ATTRIBUTE] : [])
  const board = { id: 'board', parentElement: null, scrollHeight: 10, clientHeight: 10 }
  const child = { parentElement: board, scrollHeight: scrolls ? 50 : 10, clientHeight: 10, overflowY: scrolls ? 'auto' : 'visible' }
  const button = { parentElement: null, scrollHeight: 10, clientHeight: 10 }
  board.overflowY = 'visible'
  const closest = (element) => (selector) => (selector === '#board' && (element === board || element === child) ? board : null)
  child.closest = closest(child)
  board.closest = closest(board)
  button.closest = closest(button)
  globalThis.window = { getComputedStyle: (element) => ({ overflowY: element.overflowY ?? 'visible' }) }
  t.after(() => { delete globalThis.window })
  const doc = { documentElement: { hasAttribute: (name) => attributes.has(name) } }
  return { doc, board, child, button }
}
const zoomed = { featureEnabled: true, zoomLevel: 1.5 }
const atOne = { featureEnabled: true, zoomLevel: 1 }

test('wheelClaimed: a plain wheel over a zoomed board is claimed', (t) => {
  const { doc, child } = pageOf(t)
  assert.equal(wheelClaimed({ target: child }, zoomed, doc), true)
})

test('wheelClaimed: a plain wheel at zoom 1 is not, so it does what it did before', (t) => {
  const { doc, child } = pageOf(t)
  assert.equal(wheelClaimed({ target: child }, atOne, doc), false)
})

test('wheelClaimed: Shift+wheel and Ctrl+wheel (a pinch) are claimed at zoom 1', (t) => {
  const { doc, child } = pageOf(t)
  assert.equal(wheelClaimed({ target: child, shiftKey: true }, atOne, doc), true)
  assert.equal(wheelClaimed({ target: child, ctrlKey: true }, atOne, doc), true)
})

test('wheelClaimed: Alt and Meta are never claimed', (t) => {
  const { doc, child } = pageOf(t)
  assert.equal(wheelClaimed({ target: child, altKey: true }, zoomed, doc), false)
  assert.equal(wheelClaimed({ target: child, metaKey: true, shiftKey: true }, zoomed, doc), false)
})

test('wheelClaimed: over the tool buttons nothing is claimed', (t) => {
  const { doc, button } = pageOf(t)
  assert.equal(wheelClaimed({ target: button }, zoomed, doc), false)
})

test('wheelClaimed: without the sign, or with Test Large Puzzle UI off, nothing is claimed', (t) => {
  const unsigned = pageOf(t, { signed: false })
  assert.equal(wheelClaimed({ target: unsigned.child }, zoomed, unsigned.doc), false)
  const signed = pageOf(t)
  assert.equal(wheelClaimed({ target: signed.child }, { featureEnabled: false, zoomLevel: 2 }, signed.doc), false)
  assert.equal(wheelClaimed({ target: signed.child }, undefined, signed.doc), false)
})

test('wheelClaimed: something that scrolls under the pointer keeps its wheel', (t) => {
  const { doc, child } = pageOf(t, { scrolls: true })
  assert.equal(wheelClaimed({ target: child }, zoomed, doc), false)
})
