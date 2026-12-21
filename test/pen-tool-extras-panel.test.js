'use strict'
// Blind to real SudokuPad: the panel's own DOM. `npm run test:live` covers it: live/pen-tool-extras/.
const test = require('node:test')
const assert = require('node:assert/strict')
const { entryOf } = require('../script-registry.js')
const { installPenPanel, watchControls } = require(entryOf('pen-tool-extras.user.js'))

// A guard step as the real one behaves for this: a throw turns it off, and an off step runs nothing.
function step () {
  const feature = {
    off: false,
    skipped: [],
    skip (why) { feature.off = true; feature.skipped.push(why) },
    run (fn, fallback = () => {}) {
      if (feature.off) return fallback()
      try { return fn() } catch (error) { feature.skip(error); return fallback() }
    },
    bind (fn, fallback) { return (...args) => feature.run(() => fn(...args), fallback) }
  }
  return feature
}

function page ({ panel = false } = {}) {
  const listeners = []
  const observers = []
  const saved = { document: global.document, window: global.window, Framework: global.Framework }
  const doc = {
    body: {},
    querySelector: (selector) => panel && selector.includes('pen') ? {} : null,
    querySelectorAll: () => [],
    addEventListener: (type, fn) => listeners.push([type, fn])
  }
  global.document = doc
  global.window = {
    addEventListener: (type, fn) => listeners.push([type, fn]),
    MutationObserver: class {
      constructor (fn) { this.fn = fn; this.disconnected = false; observers.push(this) }
      observe () {}
      disconnect () { this.disconnected = true }
    }
  }
  global.Framework = { app: { tool: 'pen' } }
  const restore = () => { for (const [name, value] of Object.entries(saved)) { if (value === undefined) delete global[name]; else global[name] = value } }
  return { doc, listeners, observers, restore }
}

const runtimeOf = () => ({ steps: { penPanel: step(), settings: step() }, savedData: { getData: () => undefined, setData () {} } })

test('a throw in a panel listener turns the pen panel off and nothing else', () => {
  const p = page()
  try {
    const runtime = runtimeOf()
    installPenPanel(runtime, { onSave () {}, onOpenSettings () {} })
    const throwing = { target: { matches () { throw new Error('boom') }, closest () { throw new Error('boom') } } }
    for (const type of ['input', 'mousedown', 'touchstart', 'click']) {
      runtime.steps.penPanel.off = false
      const [, listener] = p.listeners.find(([name]) => name === type)
      assert.doesNotThrow(() => listener(throwing), type)
      assert.equal(runtime.steps.penPanel.off, true, type)
    }
    assert.equal(runtime.steps.settings.off, false)
  } finally { p.restore() }
})

test('the panel row check turns the pen panel off when its timer body throws, and no timer error escapes', async () => {
  const p = page({ panel: true })
  try {
    const runtime = runtimeOf()
    global.Framework = { get app () { throw new Error('boom') } }
    watchControls(runtime)
    await new Promise((resolve) => setTimeout(resolve, 1100))
    assert.equal(runtime.steps.penPanel.off, true)
  } finally { p.restore() }
})

test('with the pen panel off, a page mutation runs no panel code and the watcher disconnects', () => {
  const p = page()
  try {
    const runtime = runtimeOf()
    let reads = 0
    runtime.savedData.getData = () => { reads++ }
    watchControls(runtime)
    const [observer] = p.observers
    runtime.steps.penPanel.skip('test')
    const before = reads
    p.doc.querySelector = () => { throw new Error('panel code ran') }
    observer.fn()
    assert.equal(observer.disconnected, true)
    assert.equal(reads, before)
  } finally { p.restore() }
})

test('the saved line mode is read once, not on every page mutation', () => {
  const p = page()
  try {
    const runtime = runtimeOf()
    let reads = 0
    runtime.savedData.getData = () => { reads++ }
    watchControls(runtime)
    const [observer] = p.observers
    p.doc.querySelector = (selector) => selector.includes('penlinemode') ? { insertAdjacentHTML () {} } : null
    for (let i = 0; i < 5; i++) observer.fn()
    assert.ok(reads <= 1, `read ${reads} times`)
  } finally { p.restore() }
})
