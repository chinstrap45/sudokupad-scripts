import test from 'node:test'
import assert from 'node:assert/strict'
import { onDocumentReady, inBrowser, onSudokuPad } from './boot.js'

// A page as the three waits see it: `document` with a `readyState` and its DOMContentLoaded listeners, and whether `Framework` is there.
function page ({ readyState = 'interactive', framework = true } = {}) {
  const listeners = []
  const document = { readyState, addEventListener: (type, fn, options) => listeners.push({ type, fn, options }) }
  Object.assign(globalThis, { document })
  if (framework) Object.assign(globalThis, { Framework: {} })
  else delete (/** @type {any} */ (globalThis)).Framework
  return { listeners, loaded: () => listeners.splice(0).forEach(({ fn }) => fn()) }
}
const counter = () => { const calls = { count: 0 }; return { calls, start: () => { calls.count++ } } }

test('the three waits start nothing where there is no document, as in a test that requires a script', () => {
  delete (/** @type {any} */ (globalThis)).document
  Object.assign(globalThis, { Framework: {} })
  const { calls, start } = counter()
  inBrowser(start)
  onSudokuPad(start)
  onDocumentReady(start)
  assert.equal(calls.count, 0)
})

test('inBrowser starts at once', () => {
  page({ framework: false })
  const { calls, start } = counter()
  inBrowser(start)
  assert.equal(calls.count, 1)
})

test('onSudokuPad starts at once where Framework is there', () => {
  const { listeners } = page()
  const { calls, start } = counter()
  onSudokuPad(start)
  assert.equal(calls.count, 1)
  assert.equal(listeners.length, 0)
})

test('onSudokuPad with no Framework starts at DOMContentLoaded, once Framework is there, and never on a page without it', () => {
  for (const [late, expected] of [[true, 1], [false, 0]]) {
    const { listeners, loaded } = page({ framework: false })
    const { calls, start } = counter()
    onSudokuPad(start)
    assert.equal(calls.count, 0)
    assert.deepEqual(listeners.map(({ type, options }) => [type, options]), [['DOMContentLoaded', { once: true }]])
    if (late) Object.assign(globalThis, { Framework: {} })
    loaded()
    assert.equal(calls.count, expected)
  }
})

test('onDocumentReady waits for DOMContentLoaded only while the page is loading', () => {
  for (const readyState of ['interactive', 'complete']) {
    const { listeners } = page({ readyState })
    const { calls, start } = counter()
    onDocumentReady(start)
    assert.equal(calls.count, 1, readyState)
    assert.equal(listeners.length, 0, `${readyState} registers no listener`)
  }
  const { listeners, loaded } = page({ readyState: 'loading' })
  const { calls, start } = counter()
  onDocumentReady(start)
  assert.equal(calls.count, 0)
  assert.deepEqual(listeners.map(({ type, options }) => [type, options]), [['DOMContentLoaded', { once: true }]])
  loaded()
  assert.equal(calls.count, 1)
})
