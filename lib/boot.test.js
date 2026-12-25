import test from 'node:test'
import assert from 'node:assert/strict'
import { onDocumentReady, inBrowser, onSudokuPad, launch, holdStarts, releaseStarts, insideMegapack } from './boot.js'

function page ({ readyState = 'interactive', framework = true } = {}) {
  const listeners = []
  const styles = []
  const document = { readyState, head: { appendChild: (style) => styles.push(style) }, getElementById: (id) => styles.find((style) => style.id === id), createElement: () => ({}), documentElement: { getAttribute: () => null, setAttribute () {} }, addEventListener: (type, fn, options) => listeners.push({ type, fn, options }) }
  Object.assign(globalThis, { document })
  if (framework) Object.assign(globalThis, { Framework: {} })
  else delete (/** @type {any} */ (globalThis)).Framework
  return { listeners, styles, loaded: () => listeners.splice(0).forEach(({ fn }) => fn()) }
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

test('onSudokuPad turns the snow off before each start, and starts where SudokuPad has no snow', () => {
  const { styles } = page()
  /** @type {string[]} */
  const order = []
  for (const features of [undefined, {}, { seasonal: {} }, { seasonal: { removeSnow: () => order.push('snow off') } }]) {
    Object.assign(globalThis, { Framework: { features } })
    onSudokuPad(() => order.push('start'))
  }
  assert.deepEqual(order, ['start', 'start', 'start', 'snow off', 'start'])
  assert.deepEqual(styles.map(({ textContent }) => textContent), ['#seasonal-snowtoggle { display: none !important; }'])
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

test('launch starts at once on its own, keeps the start while held, and hands every kept start over once released', () => {
  const { calls, start } = counter()
  launch('a', start)
  assert.equal(calls.count, 1)
  assert.equal(insideMegapack(), false, 'a script on its own is not inside the Megapack')
  holdStarts()
  launch('b', start)
  launch('c', start)
  assert.equal(calls.count, 1)
  const kept = releaseStarts()
  assert.equal(insideMegapack(), true, 'a part that starts after the release is still inside the Megapack')
  assert.deepEqual([...kept.keys()], ['b', 'c'])
  kept.get('b')?.()
  assert.equal(calls.count, 2)
  launch('d', start)
  assert.equal(calls.count, 3, 'after the release a start runs at once again')
  assert.equal(releaseStarts().size, 0)
})
