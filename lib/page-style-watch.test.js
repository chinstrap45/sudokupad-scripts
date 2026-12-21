import test from 'node:test'
import assert from 'node:assert/strict'
import { watchPageStyles, darkPageColor, DARK_PAGE_COLOR_VAR } from './page-style-watch.js'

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

test('darkPageColor reads Dark Page\'s variable off the body, trimmed, and is empty without it', () => {
  const body = {}
  const seen = []
  globalThis.document = { body }
  globalThis.window = { getComputedStyle: (el) => ({ getPropertyValue: (name) => { seen.push([el, name]); return globalThis.pageColor } }) }
  globalThis.pageColor = ' #112233 '
  assert.equal(darkPageColor(), '#112233')
  globalThis.pageColor = ''
  assert.equal(darkPageColor(), '')
  assert.deepEqual(seen[0], [body, DARK_PAGE_COLOR_VAR])
  assert.equal(DARK_PAGE_COLOR_VAR, '--dark-page-color')
  delete globalThis.pageColor
  delete globalThis.document
  delete globalThis.window
})
