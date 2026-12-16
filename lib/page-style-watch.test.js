import test from 'node:test'
import assert from 'node:assert/strict'
import { watchPageStyles } from './page-style-watch.js'

test('watchPageStyles watches the head, the root\'s attributes when asked and every style beside the head, one added later included', () => {
  const early = { nodeName: 'STYLE' }
  const root = { nodeName: 'HTML', children: [{ nodeName: 'HEAD' }, early] }
  const head = { nodeName: 'HEAD' }
  const observed = []
  let deliver
  globalThis.document = { documentElement: root, head }
  globalThis.window = { MutationObserver: class { constructor (fn) { deliver = fn } observe (target, options) { observed.push([target, options]) } } }
  let changes = 0
  watchPageStyles(() => changes++, { attributes: true })
  assert.deepEqual(observed, [
    [head, { childList: true, subtree: true, characterData: true }],
    [root, { childList: true, attributes: true }],
    [early, { childList: true }]
  ])

  const late = { nodeName: 'STYLE', parentNode: root }
  observed.length = 0
  deliver([{ addedNodes: [late, { nodeName: 'STYLE', parentNode: head }, { nodeName: 'DIV', parentNode: root }] }])
  assert.deepEqual(observed, [[late, { childList: true }]])
  assert.equal(changes, 1)
  observed.length = 0
  watchPageStyles(() => {})
  assert.deepEqual(observed[1], [root, { childList: true, attributes: false }])
  delete globalThis.document
  delete globalThis.window
})
