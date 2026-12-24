'use strict'
// Blind to real SudokuPad: the panel's own DOM. `npm run test:live` covers it: live/pen-tool-extras/.
const test = require('node:test')
const { mock } = test
const assert = require('node:assert/strict')
const { entryOf } = require('../script-registry.js')
const { installPenPanel, watchControls, settingDefaults } = require(entryOf('pen-tool-extras.user.js'))

/** @type {any} */
const g = global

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

// A made-up board of many marks: each mark SudokuPad adds or takes away is a node with nothing of the panel in it.
const markNode = () => ({ nodeType: 1, matches: () => false, querySelector: () => null })
// A node of the panel as the page has it once taken away: it matches a selector that is its own class alone, never one that names an ancestor.
const panelNode = (cls) => ({ nodeType: 1, matches: (selector) => selector.split(', ').includes(`.${cls}`), querySelector: () => null })
const controlsChange = [{ addedNodes: [panelNode('penlinemode')], removedNodes: [] }]

function page ({ panel = false } = {}) {
  const listeners = []
  const observers = []
  const saved = { document: g.document, window: g.window, Framework: g.Framework }
  const doc = {
    body: {},
    querySelector: (selector) => panel && selector.includes('controls-input') ? {} : null,
    querySelectorAll: () => [],
    addEventListener: (type, fn) => listeners.push([type, fn])
  }
  g.document = doc
  g.window = {
    addEventListener: (type, fn) => listeners.push([type, fn]),
    MutationObserver: class {
      constructor (fn) { this.fn = fn; this.disconnected = false; observers.push(this) }
      observe () {}
      disconnect () { this.disconnected = true }
    }
  }
  g.Framework = { app: { tool: 'pen' } }
  const restore = () => { for (const [name, value] of Object.entries(saved)) { if (value === undefined) delete g[name]; else g[name] = value } }
  return { doc, listeners, observers, restore }
}

const runtimeOf = () => ({ inForce: settingDefaults(), steps: { penPanel: step(), settings: step(), pages: { off: true, run () {} } }, savedData: { getData: () => undefined, setData () {} } })

test('a throw in a panel listener turns the pen panel off and leaves the settings step on', () => {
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

test('a throw in the panel row check timer turns the pen panel off and leaves the settings step on, and no timer error escapes', () => {
  const p = page({ panel: true })
  mock.timers.enable({ apis: ['setTimeout'] })
  try {
    const runtime = runtimeOf()
    g.Framework = { get app () { throw new Error('boom') } }
    watchControls(runtime)
    assert.equal(runtime.steps.penPanel.off, false, 'the check waits for its timer')
    mock.timers.tick(60000)
    assert.equal(runtime.steps.penPanel.off, true)
    assert.match(String(runtime.steps.penPanel.skipped[0]), /boom/)
    assert.equal(runtime.steps.settings.off, false)
  } finally { mock.timers.reset(); p.restore() }
})

test('with the pen panel off, a page mutation reaches no panel code and the watcher disconnects', () => {
  const p = page()
  try {
    const runtime = runtimeOf()
    watchControls(runtime)
    const [observer] = p.observers
    runtime.steps.penPanel.skip('test')
    // An off step still runs its fallback, which takes the panel's parts off the page through querySelectorAll.
    let calls = 0
    p.doc.querySelectorAll = () => { calls++; return [] }
    observer.fn(controlsChange)
    assert.equal(calls, 0)
    assert.equal(observer.disconnected, true)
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
    for (let i = 0; i < 5; i++) observer.fn(controlsChange)
    assert.deepEqual(runtime.steps.penPanel.skipped, [])
    assert.equal(reads, 1)
  } finally { p.restore() }
})

test('a mark added or taken away runs no search of the page, and the pulldown, the panel or one of its parts added or taken away syncs it', () => {
  const p = page()
  try {
    const runtime = runtimeOf()
    watchControls(runtime)
    const [observer] = p.observers
    let searches = 0
    p.doc.querySelector = () => { searches++; return null }
    p.doc.querySelectorAll = () => { searches++; return [] }
    for (let i = 0; i < 50; i++) observer.fn([{ addedNodes: [markNode()], removedNodes: [markNode()] }])
    observer.fn([{ addedNodes: [], removedNodes: [] }])
    assert.equal(searches, 0)
    for (const [kind, record] of ['penlinemode', 'controls-input', 'pen-tool-extras-sliders'].flatMap((cls) => [[`${cls} added`, { addedNodes: [panelNode(cls)], removedNodes: [] }], [`${cls} removed`, { addedNodes: [], removedNodes: [panelNode(cls)] }]])) {
      searches = 0
      observer.fn([record])
      assert.ok(searches > 0, `${kind} syncs the panel`)
    }
  } finally { p.restore() }
})
