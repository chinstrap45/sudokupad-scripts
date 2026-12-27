import test from 'node:test'
import assert from 'node:assert/strict'
import { createGuard } from './sudokupad.js'
import { boardIsLocked, limitRightDrag, lockBoard } from './right-drag.js'

// A guard whose features are named `a` and `b`, the two scripts that can limit one board.
function guardsOf (t, names = ['a', 'b']) {
  const warned = []
  t.mock.method(console, 'warn', (...args) => warned.push(args))
  const features = Object.fromEntries(names.map((name) => [name, { label: `limit ${name}`, needs: {} }]))
  return { guard: createGuard({ script: 'demo', name: 'Demo', version: '1', features }), warned }
}

function fakeLargePuzzle (zoomLevel, zoomsTo = zoomLevel) {
  const calls = []
  const feature = {
    zoomLevel,
    panPos: [30, -20],
    handleMousemove (event) { calls.push(['pan', event]) },
    handleZoomInOut (inOut) { feature.zoomLevel = zoomsTo; calls.push(['zoom', inOut]) },
    updateTransform () { calls.push(['transform', [...feature.panPos]]) }
  }
  return { feature, calls }
}

test('limitRightDrag: with the option on, a mousemove at zoom 1 never reaches the feature, so a right-drag does not pan', (t) => {
  const { guard } = guardsOf(t)
  const { feature, calls } = fakeLargePuzzle(1)
  limitRightDrag(guard.features.a, feature, () => true)
  feature.handleMousemove({ buttons: 2 })
  assert.deepEqual(calls, [])
})

test('limitRightDrag: with the option on, a mousemove zoomed in reaches the feature, which pans', (t) => {
  const { guard } = guardsOf(t)
  const { feature, calls } = fakeLargePuzzle(1.4)
  const event = { buttons: 2 }
  limitRightDrag(guard.features.a, feature, () => true)
  feature.handleMousemove(event)
  assert.deepEqual(calls, [['pan', event]])
})

test('limitRightDrag: with the option off, a mousemove at zoom 1 still reaches the feature, and the option is read at each move', (t) => {
  const { guard } = guardsOf(t)
  const { feature, calls } = fakeLargePuzzle(1)
  let on = false
  limitRightDrag(guard.features.a, feature, () => on)
  feature.handleMousemove({})
  on = true
  feature.handleMousemove({})
  assert.deepEqual(calls.map(([name]) => name), ['pan'])
})

test('limitRightDrag: a zoom that ends at 1 puts the board back to the centre, after the feature has zoomed', (t) => {
  const { guard } = guardsOf(t)
  const { feature, calls } = fakeLargePuzzle(1.4, 1)
  limitRightDrag(guard.features.a, feature, () => true)
  feature.handleZoomInOut(-1)
  assert.deepEqual(feature.panPos, [0, 0])
  assert.deepEqual(calls, [['zoom', -1], ['transform', [0, 0]]])
})

test('limitRightDrag: a zoom that stays above 1 leaves the pan, and with the option off a zoom to 1 leaves it too', (t) => {
  const { guard } = guardsOf(t)
  const zoomed = fakeLargePuzzle(1.4)
  limitRightDrag(guard.features.a, zoomed.feature, () => true)
  zoomed.feature.handleZoomInOut(1)
  assert.deepEqual(zoomed.feature.panPos, [30, -20])
  assert.deepEqual(zoomed.calls, [['zoom', 1]])
  const off = fakeLargePuzzle(1.4, 1)
  limitRightDrag(guard.features.b, off.feature, () => false)
  off.feature.handleZoomInOut(-1)
  assert.deepEqual(off.feature.panPos, [30, -20])
  assert.deepEqual(off.calls, [['zoom', -1]])
})

test('limitRightDrag returns a recentre that puts a board panned at zoom 1 back at the centre, only while the option is on', (t) => {
  const { guard } = guardsOf(t)
  const on = fakeLargePuzzle(1)
  limitRightDrag(guard.features.a, on.feature, () => true)()
  assert.deepEqual(on.feature.panPos, [0, 0])
  assert.deepEqual(on.calls, [['transform', [0, 0]]])
  const off = fakeLargePuzzle(1)
  limitRightDrag(guard.features.a, off.feature, () => false)()
  assert.deepEqual(off.feature.panPos, [30, -20])
  const zoomed = fakeLargePuzzle(1.4)
  limitRightDrag(guard.features.a, zoomed.feature, () => true)()
  assert.deepEqual(zoomed.feature.panPos, [30, -20], 'a board zoomed in is left where it is')
})

test('limitRightDrag\'s recentre leaves a feature that was never turned on alone: it has no pan yet', (t) => {
  const { guard } = guardsOf(t)
  const { feature, calls } = fakeLargePuzzle(1)
  delete feature.panPos
  limitRightDrag(guard.features.a, feature, () => true)()
  assert.deepEqual(calls, [])
})

test('two scripts on one board: it is locked at zoom 1 when either is on, and free when both are off', (t) => {
  const { guard } = guardsOf(t)
  const { feature, calls } = fakeLargePuzzle(1)
  const on = { a: false, b: false }
  limitRightDrag(guard.features.a, feature, () => on.a)
  limitRightDrag(guard.features.b, feature, () => on.b)
  const pans = () => calls.splice(0).length
  feature.handleMousemove({})
  assert.equal(pans(), 1, 'both off: free')
  on.a = true
  feature.handleMousemove({})
  assert.equal(pans(), 0, 'the second wrapper\'s call is stopped by the first')
  on.a = false
  on.b = true
  feature.handleMousemove({})
  assert.equal(pans(), 0, 'the first wrapper\'s call is stopped by the second')
  on.a = true
  feature.handleMousemove({})
  assert.equal(pans(), 0, 'both on: locked')
})

test('a wrapper that throws leaves SudokuPad\'s own drag and zoom working, and its feature off', (t) => {
  const { guard, warned } = guardsOf(t)
  const { feature, calls } = fakeLargePuzzle(1.4, 1)
  const isOn = () => { throw new Error('own') }
  limitRightDrag(guard.features.a, feature, isOn)
  const event = { buttons: 2 }
  feature.handleMousemove(event)
  assert.deepEqual(calls, [['pan', event]], 'the original ran')
  feature.handleZoomInOut(-1)
  assert.deepEqual(calls.slice(1), [['zoom', -1]], 'the zoom ran once, and the recentre did not')
  assert.deepEqual(guard.off, ['limit a'])
  assert.equal(warned.filter(([message]) => /skipped/.test(String(message))).length, 1)
})

test('the recentre of a feature that failed does nothing, and a throw in it turns the feature off', (t) => {
  const { guard } = guardsOf(t)
  const { feature } = fakeLargePuzzle(1)
  feature.updateTransform = () => { throw new Error('gone') }
  const recentre = limitRightDrag(guard.features.a, feature, () => true)
  recentre()
  assert.deepEqual(guard.off, ['limit a'])
  recentre()
})

test('lockBoard locks at zoom 1 whatever is saved, and the page says so until the lock fails', (t) => {
  const { guard } = guardsOf(t)
  const { feature, calls } = fakeLargePuzzle(1)
  const attributes = new Map()
  const doc = /** @type {any} */ ({
    documentElement: {
      setAttribute: (name, value) => attributes.set(name, value),
      removeAttribute: (name) => attributes.delete(name),
      hasAttribute: (name) => attributes.has(name)
    }
  })
  assert.equal(boardIsLocked(doc), false)
  lockBoard(guard.features.a, feature, doc)
  feature.handleMousemove({})
  assert.deepEqual(calls, [])
  assert.equal(boardIsLocked(doc), true)
  guard.features.a.skip(new Error('gone'))
  assert.equal(boardIsLocked(doc), false)
})
