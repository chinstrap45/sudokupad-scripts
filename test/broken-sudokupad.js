'use strict'
// A stand-in page for one script: SudokuPad first has every internal the script declares, then every call into it throws and every undeclared
// member is gone. A throw that leaves the script is counted.
// Blind to a path behind a state the stand-in page never takes (an open dialog, a drag under way, a menu row picked), and to the methods
// the script puts on SudokuPad's objects with `wrap`, whose throw from SudokuPad's own method the guard passes through as SudokuPad's.
const assert = require('node:assert/strict')
const vm = require('node:vm')
const { readFileSync } = require('node:fs')
const { sourceOf } = require('./script-from-src.js')

class SudokuPadChanged extends Error {}
class OwnCodeFailed extends Error {}

// Members run out a few levels down, so a walk up the page (`parentNode` after `parentNode`) ends.
const DEPTH = 8

function pageStandIn (record, depthLimit) {
  const make = (on, depth = 0) => {
    const stored = new Map()
    return new Proxy(function () {}, {
      get (target, key) {
        if (stored.has(key)) return stored.get(key)
        if (key === 'then') return undefined
        if (key === Symbol.toPrimitive) return () => ''
        if (key === Symbol.iterator) return function * () {}
        if (key === 'length') return 0
        if (key === 'addEventListener') return (type, fn) => { if (typeof fn === 'function') record.add({ where: `${on} ${type} listener`, on, fn, listener: true, at: record.placeOf() }) }
        if (depth >= depthLimit) return undefined
        const child = make('element', depth + 1)
        stored.set(key, child)
        return child
      },
      set (target, key, value) { stored.set(key, value); return true },
      apply: () => make('element', depth + 1),
      construct (target, args) {
        args.filter((arg) => typeof arg === 'function').forEach((fn) => record.add({ where: 'observer', on: 'observer', fn }))
        return make('element', depth + 1)
      }
    })
  }
  return make
}

const throwingEvent = () => new Proxy({}, { get (target, key) { throw new OwnCodeFailed(`the listener read event.${String(key)}`) } })

function sudokupadStandIn (features, record, broken) {
  // `app` is what `Framework.getApp` resolves to, which SudokuPad also keeps as `Framework.app`.
  const fromPage = (path) => (path.startsWith('app.') ? `Framework.${path}` : path)
  const declared = new Map()
  for (const { needs } of Object.values(features)) {
    for (const [path, kind] of Object.entries(needs)) declared.set(fromPage(path), kind)
  }
  const leadsToDeclared = (path) => [...declared.keys()].some((full) => full === path || full.startsWith(`${path}.`))
  const ownNodes = new Set()
  const handedOver = (where, value, depth = 0) => {
    if (ownNodes.has(value)) return // SudokuPad's own object, as the `this` of a stock method the script calls: no way into the script
    if (typeof value === 'function') record.add({ where, on: 'sudokupad', fn: value })
    else if (value && typeof value === 'object' && !Array.isArray(value) && depth < 2) {
      Object.entries(value).forEach(([key, inner]) => handedOver(`${where}.${key}`, inner, depth + 1))
    }
  }

  const nodes = new Map()
  function node (path) {
    if (nodes.has(path)) return nodes.get(path)
    const kind = declared.get(path)
    if (kind === 'integer' || kind === 'number') return 9
    const stored = new Map()
    const proxy = new Proxy(kind === 'array' ? [] : kind === 'object' ? {} : function () {}, {
      get (target, key) {
        if (typeof key === 'symbol') {
          if (broken.now) throw new SudokuPadChanged(`SudokuPad changed: ${path}[${String(key)}]`)
          if (key === Symbol.toPrimitive) return () => ''
          if (key === Symbol.iterator) return function * () {}
          return undefined
        }
        // A method the script put here (a `wrap`) stays, and is not taken as a callback.
        if (stored.has(key)) return stored.get(key)
        const child = `${path}.${key}`
        if (key === 'then' || child.split('.').length > DEPTH * 2) return undefined
        if (!leadsToDeclared(child) && (broken.now || kind === 'array')) return broken.now ? undefined : Reflect.get(target, key)
        return node(child)
      },
      set (target, key, value) { stored.set(key, value); return true },
      apply (target, self, args) {
        if (broken.now) throw new SudokuPadChanged(`SudokuPad changed: ${path}()`)
        if (path === 'Framework.getApp') return thenable(node('Framework.app'))
        args.forEach((arg) => handedOver(`${path}()`, arg))
        return node(`${path}()`)
      }
    })
    nodes.set(path, proxy)
    ownNodes.add(proxy)
    return proxy
  }
  // `Framework.getApp()` resolves on a later turn; the stand-in runs its callback itself, at startup, so a throw from it is counted.
  function thenable (value) {
    return {
      then (fn) {
        if (typeof fn === 'function') record.add({ where: 'Framework.getApp().then', on: 'startup', fn: () => fn(value) })
        return thenable(undefined)
      },
      catch () { return thenable(undefined) }
    }
  }
  const rootNames = new Set([...declared.keys()].map((path) => path.split('.')[0]))
  return Object.fromEntries([...rootNames].map((name) => [name, node(name)]))
}

// Starts `file` (a `scriptFromSrc` bundle) on the working stand-in page. `added` is every way back into the script not yet taken (`at`: the `{ line, column }` of the
// script that added a listener); `startupWarnings` is where the guard's startup catch reports a throw that would have left the script; `broken.now` changes SudokuPad.
function startOnStandInPage (file, features, depthLimit = DEPTH) {
  const broken = { now: false }
  const added = []
  const placeOf = () => {
    const limit = Error.stackTraceLimit
    Error.stackTraceLimit = 40
    const { stack } = new Error()
    Error.stackTraceLimit = limit
    const hit = stack.split('\n').map((frame) => frame.split(file + ':')[1]).find(Boolean)
    if (!hit) return null
    const [line, column] = hit.split(':').map((part) => parseInt(part, 10))
    return { line, column }
  }
  const record = { add: (entry) => added.push(entry), placeOf }
  const page = pageStandIn(record, depthLimit)
  const warnings = []
  const escaped = []
  const roots = sudokupadStandIn(features, record, broken)
  const sandbox = {
    window: page('window'),
    document: page('document'),
    navigator: page('element'),
    localStorage: { getItem: () => null, setItem () {}, removeItem () {} },
    location: { href: 'https://sudokupad.app/test' },
    ...roots,
    console: { log () {}, info () {}, error () {}, warn: (...args) => warnings.push(args.map(String).join(' ')) },
    setTimeout: (fn) => { record.add({ where: 'setTimeout', on: 'timer', fn }); return 1 },
    clearTimeout () {},
    setInterval: (fn) => { record.add({ where: 'setInterval', on: 'timer', fn }); return 1 },
    clearInterval () {},
    requestAnimationFrame: (fn) => { record.add({ where: 'requestAnimationFrame', on: 'timer', fn }); return 1 },
    cancelAnimationFrame () {},
    URLSearchParams,
    URL,
    Event: class Event { constructor (type) { this.type = type } }
  }
  for (const name of ['setTimeout', 'clearTimeout', 'requestAnimationFrame', 'cancelAnimationFrame', 'localStorage']) sandbox.window[name] = sandbox[name]
  const take = ({ where, on, fn }, event = page('element')) => {
    try {
      fn(event, page('element'))
    } catch (error) {
      escaped.push({ where, on, error })
    }
  }
  vm.runInNewContext(readFileSync(file, 'utf8'), sandbox, { filename: file })
  const takeAll = (on) => {
    const now = added.filter((entry) => entry.on === on)
    added.splice(0, added.length, ...added.filter((entry) => entry.on !== on))
    now.forEach((entry) => take(entry))
  }
  takeAll('startup')
  takeAll('timer')
  const startupWarnings = warnings.splice(0)
  return { escaped, added, take, warnings, startupWarnings, broken, roots, document: sandbox.document }
}

// Starts `file`, changes SudokuPad, then takes every way back into the script, and what each one adds, a few rounds deep.
/** @param {string} file @param {string[]} features */
function runOnBrokenSudokuPad (file, features) {
  const { escaped, added, take, warnings, startupWarnings, broken } = startOnStandInPage(file, features)
  const startupEscaped = escaped.splice(0)
  broken.now = true
  let taken = 0
  for (let round = 0; round < 4 && added.length > 0; round++) {
    const now = added.splice(0)
    taken += now.length
    now.forEach((entry) => take(entry))
  }
  return { startupEscaped, startupWarnings, escaped, taken, warnings }
}

/** @typedef {(roots: Record<string, any>, document?: any) => void} SetUp */

// Starts `file` once per listener it added to `on` at startup and hands each an event that throws on any read, so the listener's own code fails.
function failEachListener (file, features, on, /** @type {SetUp} */ setUp = () => {}) {
  const count = startOnStandInPage(file, features).added.filter((entry) => entry.listener && entry.on === on).length
  return Array.from({ length: count }, (_, index) => {
    const { escaped, added, take, warnings, roots } = startOnStandInPage(file, features)
    setUp(roots)
    const listener = added.filter((entry) => entry.listener && entry.on === on)[index]
    escaped.splice(0)
    take(listener, throwingEvent())
    return { where: listener.where, escaped, warnings }
  })
}

// A dialog is built a few more levels down the page than a listener's walk goes, so its elements run out later.
const DIALOG_DEPTH = 24

// Starts `file`, presses its settings entry and lets the dialog open. `setUp` is handed SudokuPad's roots and the page's document first.
// Blind to a dialog the script opens some other way than through its settings entry, and to a listener that a press in the dialog adds.
function openSettingsDialog (file, features, /** @type {SetUp} */ setUp = () => {}) {
  const page = startOnStandInPage(file, features, DIALOG_DEPTH)
  let buttons = []
  let closes = 0
  page.roots.Framework.showDialog = ({ parts }) => { buttons = parts.find(({ tag }) => tag === 'options').options }
  page.roots.Framework.closeDialog = () => { closes++ }
  setUp(page.roots, page.document)
  const shared = ({ at }) => at !== null && /[\\/]lib[\\/]/.test(sourceOf(file, at.line, at.column))
  const before = page.added.length
  const entry = page.added.find(({ where }) => where === 'Framework.addSetting().handler')
  page.escaped.splice(0)
  if (entry) {
    page.take(entry)
    page.added.filter((added) => added.on === 'timer').forEach((timer) => page.take(timer))
  }
  const dialog = page.added.slice(before).filter((added) => added.listener && added.on === 'element' && !shared(added))
  closes = 0
  return { ...page, opened: Boolean(entry), dialog, buttons, closes: () => closes }
}

// As `failEachListener`, for each listener the script added to its settings dialog, with the dialog open.
function failEachDialogListener (file, features, /** @type {SetUp} */ setUp = () => {}) {
  const count = openSettingsDialog(file, features, setUp).dialog.length
  return Array.from({ length: count }, (_, index) => {
    const { escaped, take, warnings, dialog, closes } = openSettingsDialog(file, features, setUp)
    escaped.splice(0)
    warnings.splice(0)
    take(dialog[index], throwingEvent())
    return { where: dialog[index].where, escaped, warnings, closes: closes() }
  })
}

// Each of the `count` dialog listeners fails alone: the throw stays in the script, its one warning matches `warning`, and the dialog closes.
function assertDialogListenersGuarded (file, features, /** @type {{ count: number, warning: RegExp, setUp?: SetUp }} */ { count, warning, setUp }) {
  const runs = failEachDialogListener(file, features, setUp)
  assert.equal(runs.length, count, runs.map(({ where }) => where).join(', '))
  for (const { where, escaped, warnings, closes } of runs) {
    assert.deepEqual(escaped.map(({ error }) => String(error)), [], where)
    const skipped = warnings.filter((line) => line.includes('skipped because SudokuPad changed'))
    assert.equal(skipped.length, 1, `${where}: ${skipped}`)
    assert.match(skipped[0], warning, where)
    assert.equal(closes, 1, `${where}: the dialog closes`)
  }
}

module.exports = { runOnBrokenSudokuPad, failEachListener, failEachDialogListener, assertDialogListenersGuarded, openSettingsDialog, throwingEvent, SudokuPadChanged }
