import test from 'node:test'
import assert from 'node:assert/strict'
import { quotaError } from '../test/fake-store.js'
import { memoryStorage } from '../test/fake-page-storage.js'
import { createGuard, noticeHost, lackingInternals, sudokupadVersion, reportUrl, installUrl, ERROR_LOG_KEY, ERROR_LOG_LIMIT, readErrorLog, clearErrorLog, formatErrorLog, SUDOKUPAD_PURPLE } from './sudokupad.js'

const Framework = {}
globalThis.Framework = Framework

test('the purple is SudokuPad\'s own button purple', () => {
  assert.equal(SUDOKUPAD_PURPLE, '#6a1b9a')
})

const blockedStorage = () => ({
  getItem () { throw new Error('storage blocked') },
  setItem () { throw new Error('storage blocked') }
})
const useStorage = (storage) => { globalThis.localStorage = storage; return storage }

function fakeDocument (html = '<script src="/script.js?v=0.611.0"></script><link href="/style.css?v=0.500.0">') {
  const element = (tag) => {
    const el = {
      tagName: tag.toUpperCase(),
      children: [],
      attributes: {},
      listeners: {},
      style: {},
      textContent: '',
      parent: null,
      append (...kids) {
        kids.forEach((kid) => {
          const child = typeof kid === 'string' ? { textContent: kid, children: [] } : kid
          child.parent = el
          el.children.push(child)
        })
      },
      remove () {
        if (el.parent) el.parent.children = el.parent.children.filter((c) => c !== el)
        el.parent = null
      },
      setAttribute (name, value) { el.attributes[name] = String(value) },
      addEventListener (type, fn) { (el.listeners[type] = el.listeners[type] || []).push(fn) },
      click () { (el.listeners.click || []).forEach((fn) => fn({ preventDefault () {}, stopPropagation () {} })) }
    }
    return el
  }
  const body = element('body')
  const all = (el) => [el, ...el.children.flatMap((c) => c.tagName ? all(c) : [])]
  return {
    body,
    documentElement: { outerHTML: `<html><head>${html}</head></html>` },
    createElement: element,
    getElementById: (id) => all(body).find((el) => el.id === id) || null,
    all: () => all(body)
  }
}

const textOf = (el) => el.textContent + el.children.map(textOf).join('')
const bars = (doc) => doc.all().filter((el) => el.attributes['data-script'])
const linkOf = (bar, text = 'Report') => bar.children.find((el) => el.tagName === 'A' && el.textContent === text)
const dismissOf = (bar) => bar.children.find((el) => el.tagName === 'BUTTON')

const fakeStore = (saved = {}) => ({
  data: { ...saved },
  getData (key) { return key in this.data ? JSON.parse(JSON.stringify(this.data[key])) : null },
  setData (key, value) { this.data[key] = JSON.parse(JSON.stringify(value)) }
})

const fakeRoots = () => ({
  Framework: { app: { xyToRCExact () {}, grid: { rows: 9 }, puzzle: { cells: [] } } },
  ToolPen: { tool: { actSend () {} } }
})

const FEATURES = {
  arrowLines: { label: 'arrow lines', needs: { 'ToolPen.tool.actSend': 'function', 'Framework.app.puzzle.cells': 'array' } },
  penErase: { label: 'pen erase', needs: { 'Framework.app.xyToRCExact': 'function', 'Framework.app.grid.rows': 'integer' } },
  colors: { label: 'colors', needs: { 'Framework.app.tools.colour': 'object' } }
}

function started ({ roots = fakeRoots(), store = fakeStore(), doc = fakeDocument(), features = FEATURES } = {}) {
  const warned = []
  const warn = console.warn
  console.warn = (...args) => warned.push(args)
  try {
    const guard = createGuard({ script: 'pen-tool-extras', name: 'Pen Tool Extras', version: '1.2.3', features })
    guard.probe({ roots, store, doc })
    return { guard, warned, store, doc, restore: () => { console.warn = warn } }
  } catch (error) {
    console.warn = warn
    throw error
  }
}

const withColors = () => {
  const roots = fakeRoots()
  roots.Framework.app.tools = { colour: {} }
  return roots
}

test('a page with every internal leaves every feature on, warns nothing and shows no bar', (t) => {
  const { guard, warned, doc, restore } = started({ roots: withColors() })
  t.after(restore)
  assert.deepEqual(Object.values(guard.features).map((f) => f.off), [false, false, false])
  assert.deepEqual(guard.off, [])
  assert.deepEqual(warned, [])
  assert.equal(bars(doc).length, 0)
})

test('a missing internal turns off only the feature that needs it, and one warning names the feature and the internal', (t) => {
  const roots = withColors()
  delete roots.Framework.app.xyToRCExact
  useStorage(memoryStorage())
  const { guard, warned, restore } = started({ roots })
  t.after(restore)
  assert.deepEqual(Object.fromEntries(Object.entries(guard.features).map(([k, f]) => [k, f.off])), { arrowLines: false, penErase: true, colors: false })
  assert.deepEqual(guard.off, ['pen erase'])
  assert.deepEqual(warned, [['pen-tool-extras: pen erase skipped because SudokuPad has no Framework.app.xyToRCExact']])
})

test('an internal of the wrong kind counts as missing', (t) => {
  const roots = withColors()
  roots.Framework.app.grid.rows = '9'
  const { guard, restore } = started({ roots })
  t.after(restore)
  assert.deepEqual(guard.off, ['pen erase'])
})

test('features lacking the same internal are warned together, each under the first internal it lacks', () => {
  const roots = fakeRoots()
  delete roots.Framework.app.puzzle
  delete roots.Framework.app.grid
  assert.deepEqual(lackingInternals({ ...FEATURES, alsoCells: { label: 'x', needs: { 'Framework.app.puzzle.cells': 'array' } } }, roots), new Map([
    ['Framework.app.puzzle.cells', ['arrowLines', 'alsoCells']],
    ['Framework.app.grid.rows', ['penErase']],
    ['Framework.app.tools.colour', ['colors']]
  ]))
})

test('a run of a feature switched off by the probe answers with its fallback and never runs', (t) => {
  const roots = withColors()
  delete roots.ToolPen.tool
  const { guard, restore } = started({ roots })
  t.after(restore)
  let ran = false
  assert.equal(guard.features.arrowLines.run(() => { ran = true }, () => 'stock'), 'stock')
  assert.equal(ran, false)
})

const newFeature = (onSkip) => {
  useStorage(memoryStorage())
  const { guard, warned, store, doc, restore } = started({ roots: withColors(), features: { marks: { label: 'marks', needs: {}, onSkip } } })
  return { step: guard.features.marks, guard, warned, store, doc, restore }
}

test('a bound handler passes its arguments and result through, and a throw in it turns the feature off and answers with the fallback', (t) => {
  const { step, guard, warned, restore } = newFeature()
  t.after(restore)
  assert.equal(step.bind((a, b) => a + b)(1, 2), 3)
  const boom = new TypeError('x is not a function')
  const bound = step.bind(() => { throw boom }, () => 'fallback')
  assert.equal(bound(), 'fallback')
  assert.equal(bound(), 'fallback')
  assert.deepEqual(warned, [['pen-tool-extras: marks skipped because SudokuPad changed:', boom]])
  assert.deepEqual(guard.off, ['marks'])
})

test('a bound handler of a feature that is off never runs and answers with its fallback', (t) => {
  const { step, restore } = newFeature()
  t.after(restore)
  step.skip(new Error('gone'), false)
  let ran = false
  assert.equal(step.bind(() => { ran = true }, () => 'fallback')(), 'fallback')
  assert.equal(ran, false)
})

test('a throw in a feature\'s own code turns it off, warns once naming it, and the fallback answers from then on', (t) => {
  const { step, guard, warned, restore } = newFeature()
  t.after(restore)
  const boom = new TypeError('x is not a function')
  let runs = 0
  const run = () => { runs++; throw boom }
  assert.equal(step.run(run, () => 'fallback'), 'fallback')
  assert.equal(step.run(run, () => 'again'), 'again')
  assert.equal(runs, 1, 'a feature turned off is not run again')
  assert.deepEqual(warned, [['pen-tool-extras: marks skipped because SudokuPad changed:', boom]])
  assert.deepEqual(guard.off, ['marks'])
})

test('a feature turned off puts back what it changed once, and a failure there is warned, not thrown', (t) => {
  let undone = 0
  const { step, warned, restore } = newFeature(() => { undone++; throw new Error('undo') })
  t.after(restore)
  step.run(() => { throw new Error('own') })
  step.skip(new Error('again'))
  assert.equal(undone, 1)
  assert.equal(warned.length, 2)
  assert.match(warned[1][0], /^pen-tool-extras: could not undo marks/)
})

test('an undo the page code hands to a feature runs, after the declared one, when the feature turns off', (t) => {
  const order = []
  const { step, restore } = newFeature(() => order.push('declared'))
  t.after(restore)
  step.onSkip(() => order.push('handed'))
  step.onSkip(() => { throw new Error('undo') })
  step.onSkip(() => order.push('last'))
  step.run(() => { throw new Error('own') })
  step.skip(new Error('again'))
  assert.deepEqual(order, ['declared', 'handed', 'last'])
})

test('a feature off for a missing internal puts nothing back, since nothing was installed', (t) => {
  const roots = withColors()
  delete roots.Framework.app.xyToRCExact
  let undone = 0
  const { guard, restore } = started({ roots, features: { penErase: { ...FEATURES.penErase, onSkip: () => { undone++ } } } })
  t.after(restore)
  assert.deepEqual([guard.off, undone], [['pen erase'], 0])
})

test('a feature that works runs, keeps its result and warns nothing', (t) => {
  const { step, warned, restore } = newFeature()
  t.after(restore)
  assert.equal(step.run(() => 42, () => 'fallback'), 42)
  assert.deepEqual(warned, [])
})

test('a feature run whose async function rejects turns the feature off once, answers with the fallback and leaves no unhandled rejection', async (t) => {
  const { step, guard, warned, restore } = newFeature()
  t.after(restore)
  const unhandled = []
  const listener = (error) => unhandled.push(error)
  process.on('unhandledRejection', listener)
  t.after(() => process.off('unhandledRejection', listener))
  const boom = new Error('async own')
  assert.equal(await step.run(async () => { throw boom }, () => 'fallback'), 'fallback')
  assert.equal(await step.run(async () => { throw boom }, () => 'again'), 'again')
  await new Promise((resolve) => setImmediate(resolve))
  assert.deepEqual(guard.off, ['marks'])
  assert.equal(warned.length, 1)
  assert.deepEqual(unhandled, [])
})

test('a feature run whose async function succeeds gives its caller the same value', async (t) => {
  const { step, warned, restore } = newFeature()
  t.after(restore)
  assert.equal(await step.run(async () => 42, () => 'fallback'), 42)
  assert.deepEqual(warned, [])
})

test('a wrapper whose own code throws after SudokuPad\'s call answers with that call\'s result, without calling it twice, and is stock from then on', (t) => {
  const { step, warned, restore } = newFeature()
  t.after(restore)
  const calls = []
  let ownRuns = 0
  const owner = { click (n) { calls.push(n); return n * 10 } }
  step.wrap(owner, 'click', (stock, n) => { ownRuns++; stock(n); throw new Error('own') })
  assert.equal(owner.click(1), 10)
  assert.deepEqual(calls, [1])
  assert.equal(owner.click(2), 20)
  assert.deepEqual(calls, [1, 2])
  assert.equal(ownRuns, 1, 'the wrapper\'s own code does not run once the feature is off')
  assert.equal(warned.length, 1)
})

test('a wrapper whose own code throws after another SudokuPad function ran for the event does not call the original', (t) => {
  const { step, warned, restore } = newFeature()
  t.after(restore)
  const sent = []
  const owner = { click () { sent.push('stock click') }, send (act) { sent.push(act) } }
  step.wrap(owner, 'click', function (stock) { stock.sudokupad(() => this.send('mark')); throw new Error('own') })
  assert.equal(owner.click(), undefined)
  assert.deepEqual(sent, ['mark'], 'the click is not sent a second time')
  assert.equal(warned.length, 1)
})

test('a wrapper whose own code throws after a SudokuPad call that sends nothing still calls the original', (t) => {
  const { step, restore } = newFeature()
  t.after(restore)
  const sent = []
  const owner = { click () { sent.push('stock click') }, peek () { return 'queued' } }
  step.wrap(owner, 'click', function (stock) { stock.sudokupad(() => this.peek(), false); throw new Error('own') })
  owner.click()
  assert.deepEqual(sent, ['stock click'])
})

test('a throw from a SudokuPad function called through stock.sudokupad passes through, is not retried and leaves the feature on', (t) => {
  const { step, guard, warned, restore } = newFeature()
  t.after(restore)
  const stockError = new TypeError('render failed')
  const sent = []
  const owner = { click () { sent.push('stock click') }, send (act) { sent.push(act); throw stockError } }
  step.wrap(owner, 'click', function (stock) { stock.sudokupad(() => this.send('mark')) })
  assert.throws(() => owner.click(), (error) => error === stockError)
  assert.deepEqual(sent, ['mark'])
  assert.deepEqual([warned, guard.off], [[], []])
})

test('a wrapper whose own code throws before SudokuPad\'s call makes that call with the arguments it was given', (t) => {
  const { step, restore } = newFeature()
  t.after(restore)
  const owner = { name: 'pen', click (n) { return `${this.name} ${n}` } }
  step.wrap(owner, 'click', () => { throw new Error('own') })
  assert.equal(owner.click(3), 'pen 3')
})

test('a throw in SudokuPad\'s own function passes through a wrapper and leaves the feature on', (t) => {
  const { step, guard, warned, restore } = newFeature()
  t.after(restore)
  const stockError = new TypeError('SudokuPad broke')
  let fail = true
  const owner = { click () { if (fail) throw stockError; return 'stock' } }
  step.wrap(owner, 'click', (stock) => `own ${stock()}`)
  assert.throws(() => owner.click(), (error) => error === stockError)
  fail = false
  assert.equal(owner.click(), 'own stock')
  assert.deepEqual([warned, guard.off], [[], []])
})

const missingErase = () => {
  const roots = withColors()
  delete roots.Framework.app.xyToRCExact
  return roots
}

test('SudokuPad\'s version is the first ?v= in the page, and null on a page with none', () => {
  assert.equal(sudokupadVersion(fakeDocument()), '0.611.0')
  assert.equal(sudokupadVersion(fakeDocument('<script src="/script.js"></script>')), null)
})

test('a feature off shows one bar naming the script and the feature, with a Report link', (t) => {
  const { doc, restore } = started({ roots: missingErase() })
  t.after(restore)
  const [bar] = bars(doc)
  assert.equal(bars(doc).length, 1)
  assert.match(textOf(bar), /^Pen Tool Extras: pen erase is off because SudokuPad changed\.Check for an updateReport/)
})

test('a press on the notice host stops at it, so SudokuPad\'s window listeners never see it', () => {
  const host = noticeHost(fakeDocument())
  let stopped = 0
  host.listeners.mousedown.forEach((fn) => fn({ stopPropagation () { stopped++ } }))
  assert.equal(stopped, 1)
  assert.equal(host.listeners.click, undefined, 'a click still goes on to the bar\'s buttons and the page')
})

test('the bar offers Check for an update, the script\'s install address, before Report', (t) => {
  const { doc, restore } = started({ roots: missingErase() })
  t.after(restore)
  const links = bars(doc)[0].children.filter((el) => el.tagName === 'A')
  assert.deepEqual(links.map((el) => el.textContent), ['Check for an update', 'Report'])
  assert.equal(links[0].href, 'https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/pen-tool-extras.user.js')
  assert.equal(links[0].target, '_blank')
  assert.equal(links[0].rel, 'noopener')
})

test('offNote is null while any feature a button runs is on, and the bar\'s sentence once all are off', (t) => {
  const { guard, restore } = started({ roots: missingErase() })
  t.after(restore)
  const { penErase, colors, arrowLines } = guard.features
  assert.equal(guard.offNote([]), null)
  assert.equal(guard.offNote([colors]), null)
  assert.equal(guard.offNote([penErase, colors]), null)
  assert.equal(guard.offNote([penErase]), 'Pen Tool Extras: pen erase is off because SudokuPad changed.')
  arrowLines.run(() => { throw new Error('own') })
  assert.equal(guard.offNote([penErase, arrowLines]), 'Pen Tool Extras: pen erase, arrow lines are off because SudokuPad changed.')
})

test('an onOff listener that throws turns its owner off, and the feature that was turning off stays off', (t) => {
  const { guard, restore } = started({ roots: withColors() })
  t.after(restore)
  guard.onOff(guard.features.arrowLines, () => { throw new Error('listener') })
  guard.features.colors.run(() => { throw new Error('own') })
  assert.deepEqual(guard.off, ['colors', 'arrow lines'])
})

test('onOff runs its listener after each feature that turns off, with the feature already off', (t) => {
  const { guard, restore } = started({ roots: withColors() })
  t.after(restore)
  const seen = []
  guard.onOff(guard.features.arrowLines, () => seen.push(guard.off.join()))
  guard.features.colors.run(() => { throw new Error('own') })
  guard.features.colors.run(() => { throw new Error('again') })
  guard.features.penErase.skip('Framework.app.xyToRCExact')
  assert.deepEqual(seen, ['colors', 'colors,pen erase'])
})

test('several features off share one bar', (t) => {
  const roots = missingErase()
  delete roots.ToolPen
  const { doc, restore } = started({ roots })
  t.after(restore)
  assert.equal(bars(doc).length, 1)
  assert.match(textOf(bars(doc)[0]), /^Pen Tool Extras: arrow lines, pen erase are off because SudokuPad changed\./)
})

test('a feature that throws later joins the bar', (t) => {
  const { guard, doc, restore } = started({ roots: missingErase() })
  t.after(restore)
  guard.features.colors.run(() => { throw new Error('own') })
  assert.equal(bars(doc).length, 1)
  assert.match(textOf(bars(doc)[0]), /^Pen Tool Extras: pen erase, colors are off/)
})

test('a dismissed bar goes, and is not shown again under the same SudokuPad version', (t) => {
  const first = started({ roots: missingErase() })
  t.after(first.restore)
  dismissOf(bars(first.doc)[0]).click()
  assert.equal(bars(first.doc).length, 0)
  const again = started({ roots: missingErase(), store: first.store })
  assert.equal(bars(again.doc).length, 0)
})

test('a Framework with no getData or setData still shows the bar and warns, and a dismissal holds for the page load', (t) => {
  const first = started({ roots: missingErase(), store: {} })
  t.after(first.restore)
  assert.equal(bars(first.doc).length, 1)
  assert.equal(first.warned.length > 0, true)
  dismissOf(bars(first.doc)[0]).click()
  assert.equal(bars(first.doc).length, 0)
  first.guard.features.colors.run(() => { throw new Error('own') })
  assert.match(textOf(bars(first.doc)[0]), /^Pen Tool Extras: colors is off/)
})

test('a store that throws still shows the bar, warns once, keeps every feature\'s fallback, and a dismissal holds for the page load', (t) => {
  const blocked = new Error('storage blocked')
  const store = { getData () { throw blocked }, setData () { throw blocked } }
  const first = started({ roots: missingErase(), store })
  t.after(first.restore)
  assert.equal(bars(first.doc).length, 1)
  assert.equal(first.guard.features.colors.run(() => { throw new Error('own') }, () => 'fallback'), 'fallback')
  assert.match(textOf(bars(first.doc)[0]), /^Pen Tool Extras: pen erase, colors are off/)
  dismissOf(bars(first.doc)[0]).click()
  assert.equal(bars(first.doc).length, 0)
  assert.deepEqual(first.warned.filter(([text]) => /dismissal/.test(text)), [['pen-tool-extras: a dismissal of the notice bar cannot be saved, so it holds for this page load only:', blocked]])
})

test('a page with no SudokuPad version saves no dismissal, so the next page with none shows the bar again', (t) => {
  const noVersion = () => fakeDocument('<script src="/script.js"></script>')
  const first = started({ roots: missingErase(), doc: noVersion() })
  t.after(first.restore)
  dismissOf(bars(first.doc)[0]).click()
  assert.equal(bars(first.doc).length, 0)
  const next = started({ roots: missingErase(), store: first.store, doc: noVersion() })
  assert.equal(bars(next.doc).length, 1)
})

test('a dismissal covers only the features it was shown for', (t) => {
  const first = started({ roots: missingErase() })
  t.after(first.restore)
  dismissOf(bars(first.doc)[0]).click()
  first.guard.features.colors.run(() => { throw new Error('own') })
  assert.match(textOf(bars(first.doc)[0]), /^Pen Tool Extras: colors is off/)
})

test('a new SudokuPad version shows a dismissed feature again', (t) => {
  const first = started({ roots: missingErase() })
  t.after(first.restore)
  dismissOf(bars(first.doc)[0]).click()
  const next = started({ roots: missingErase(), store: first.store, doc: fakeDocument('<script src="/script.js?v=0.612.0"></script>') })
  assert.equal(bars(next.doc).length, 1)
})

test('the Report link opens a new issue filled in with the script, the feature, the internal and SudokuPad\'s version', (t) => {
  const { doc, restore } = started({ roots: missingErase() })
  t.after(restore)
  const url = new URL(linkOf(bars(doc)[0]).href)
  assert.equal(url.origin + url.pathname, 'https://github.com/chinstrap45/sudokupad-scripts/issues/new')
  assert.equal(url.searchParams.get('title'), 'Pen Tool Extras: pen erase off on SudokuPad 0.611.0')
  assert.equal(url.searchParams.get('body'), [
    'Script: Pen Tool Extras 1.2.3',
    'SudokuPad version: 0.611.0',
    '',
    '- pen erase: SudokuPad has no Framework.app.xyToRCExact'
  ].join('\n'))
})

test('a report names the error of a feature turned off by a throw, and "unknown" for a page with no version', () => {
  const url = new URL(reportUrl({ name: 'Pen Tool Extras', version: '1.2.3', sudokupad: null, off: [{ label: 'marks', why: new TypeError('x is not a function') }] }))
  assert.equal(url.searchParams.get('title'), 'Pen Tool Extras: marks off on SudokuPad unknown')
  assert.match(url.searchParams.get('body'), /\n- marks: TypeError: x is not a function\n/)
})

const loggedBy = (storage) => JSON.parse(storage.getItem(ERROR_LOG_KEY))

test('a throw in a guarded feature appends one record with the message and the stack', (t) => {
  const pageStorage = useStorage(memoryStorage())
  const { guard, restore } = started({ roots: withColors() })
  t.after(restore)
  const boom = new TypeError('x is not a function')
  guard.features.arrowLines.run(() => { throw boom })
  guard.features.arrowLines.run(() => { throw boom })
  const [record, ...rest] = loggedBy(pageStorage)
  assert.deepEqual(rest, [])
  assert.match(record.time, /^\d{4}-\d\d-\d\dT[\d:.]+Z$/)
  assert.deepEqual({ ...record, time: undefined }, {
    time: undefined,
    script: 'pen-tool-extras',
    version: '1.2.3',
    sudokupad: '0.611.0',
    feature: 'arrow lines',
    url: 'https://sudokupad.app/test',
    name: 'TypeError',
    message: 'x is not a function',
    stack: boom.stack
  })
})

test('a missing internal appends one record naming it, and a feature the bar no longer shows still logs', (t) => {
  const pageStorage = useStorage(memoryStorage())
  const roots = withColors()
  delete roots.Framework.app.xyToRCExact
  const doc = fakeDocument()
  const store = fakeStore({ 'pen-tool-extras-notice': { version: '0.611.0', features: ['penErase'] } })
  const { restore } = started({ roots, doc, store })
  t.after(restore)
  assert.equal(bars(doc).length, 0)
  const [record, ...rest] = loggedBy(pageStorage)
  assert.deepEqual(rest, [])
  assert.deepEqual({ feature: record.feature, missing: record.missing, sudokupad: record.sudokupad, message: record.message }, { feature: 'pen erase', missing: 'Framework.app.xyToRCExact', sudokupad: '0.611.0', message: undefined })
})

test('the log keeps the newest 50 records', (t) => {
  const pageStorage = useStorage(memoryStorage())
  const old = Array.from({ length: ERROR_LOG_LIMIT }, (_, n) => ({ feature: `old ${n}` }))
  pageStorage.setItem(ERROR_LOG_KEY, JSON.stringify(old))
  const { guard, restore } = started({ roots: withColors() })
  t.after(restore)
  guard.features.colors.run(() => { throw new Error('new') })
  const kept = loggedBy(pageStorage)
  assert.equal(kept.length, ERROR_LOG_LIMIT)
  assert.deepEqual([kept[0].feature, kept[ERROR_LOG_LIMIT - 2].feature, kept[ERROR_LOG_LIMIT - 1].feature], ['old 1', 'old 49', 'colors'])
})

test('an unreadable log is left as it is, not written over', (t) => {
  const pageStorage = useStorage(memoryStorage())
  pageStorage.setItem(ERROR_LOG_KEY, '{not json')
  const { guard, restore } = started({ roots: withColors() })
  t.after(restore)
  guard.features.colors.run(() => { throw new Error('new') })
  assert.equal(pageStorage.getItem(ERROR_LOG_KEY), '{not json')
  assert.throws(() => readErrorLog(pageStorage), SyntaxError)
})

test('the log has one key for every script, and a storage with no log reads as an empty one', () => {
  assert.equal(ERROR_LOG_KEY, 'sudokupad-scripts-error-log')
  assert.deepEqual(readErrorLog(memoryStorage()), [])
})

test('a saved log that is valid JSON but not a list is refused, not read as empty', () => {
  for (const saved of ['{"a":1}', 'null', '"text"']) {
    const storage = memoryStorage()
    storage.setItem(ERROR_LOG_KEY, saved)
    assert.throws(() => readErrorLog(storage), /not a list/, saved)
  }
})

test('a missing internal already logged for this script version and SudokuPad version is not logged again on the next load', (t) => {
  const pageStorage = useStorage(memoryStorage())
  const roots = withColors()
  delete roots.Framework.app.xyToRCExact
  for (let load = 0; load < 3; load++) {
    const { restore } = started({ roots })
    restore()
  }
  assert.equal(loggedBy(pageStorage).length, 1)
  const { guard, restore } = started({ roots, doc: fakeDocument('<script src="/script.js?v=0.612.0"></script>') })
  t.after(restore)
  assert.equal(loggedBy(pageStorage).length, 2, 'a new SudokuPad version is a new record')
  guard.features.colors.run(() => { throw new Error('one') })
  assert.equal(loggedBy(pageStorage).length, 3)
})

test('a throw is logged every time it happens, since each is a new fact', () => {
  const pageStorage = useStorage(memoryStorage())
  for (let load = 0; load < 2; load++) {
    const { guard, restore } = started({ roots: withColors() })
    restore()
    guard.features.colors.run(() => { throw new Error('same') })
  }
  assert.equal(loggedBy(pageStorage).length, 2)
})

test('blocked storage is warned once, however many features go off after it', (t) => {
  useStorage(blockedStorage())
  const { guard, warned, restore } = started({ roots: withColors() })
  t.after(restore)
  guard.features.colors.run(() => { throw new Error('one') })
  guard.features.arrowLines.run(() => { throw new Error('two') })
  assert.deepEqual(guard.off, ['colors', 'arrow lines'])
  assert.equal(warned.filter(([text]) => /error log cannot be saved/.test(text)).length, 1)
})

test('a stack with only frames (Firefox) gets the error line above it, even when the message appears in a frame', () => {
  const text = formatErrorLog([{ time: 't', script: 's', version: '1', sudokupad: '2', feature: 'f', url: 'u', name: 'TypeError', message: 'draw', stack: 'draw@https://sudokupad.app/x.js:1:1' }])
  assert.match(text, /\n {2}TypeError: draw\n {2}draw@https:\/\/sudokupad\.app\/x\.js:1:1$/)
})

test('the formatted log lists the newest record first, with its stack, and says so when empty', () => {
  assert.equal(formatErrorLog([]), 'The error log is empty.')
  const text = formatErrorLog([
    { time: '2026-11-08T10:00:00.000Z', script: 'text-anywhere', version: '1.0.0', sudokupad: '0.37.2', feature: 'older', url: 'https://u/1', missing: 'Framework.app.x' },
    { time: '2026-11-08T11:00:00.000Z', script: 'dark-page', version: '2.0.1', sudokupad: null, feature: 'newer', url: 'https://u/2', name: 'Error', message: 'boom', stack: 'Error: boom\n    at f (x.js:1:1)' }
  ])
  assert.match(text, /dark-page@2\.0\.1 on SudokuPad unknown: newer[\s\S]*text-anywhere@1\.0\.0 on SudokuPad 0\.37\.2: older/)
  assert.match(text, /2026-11-08T11:00:00.000Z dark-page@2.0.1 on SudokuPad unknown: newer\n {2}https:\/\/u\/2\n {2}Error: boom\n {6}at f \(x.js:1:1\)/)
  assert.match(text, /text-anywhere@1.0.0 on SudokuPad 0.37.2: older\n {2}https:\/\/u\/1\n {2}SudokuPad has no Framework.app.x/)
})

test('the Report body carries the stack under the error', () => {
  const error = new TypeError('x is not a function')
  const body = new URL(reportUrl({ name: 'Pen Tool Extras', version: '1.2.3', sudokupad: '0.611.0', off: [{ label: 'marks', why: error }] })).searchParams.get('body')
  assert.match(body, /\n- marks: TypeError: x is not a function\n {4}at /)
  assert.equal(body.split('TypeError: x is not a function').length, 2, 'the message is not repeated by the stack')
})

test('a long stack is cut in the Report body, so the link stays short', () => {
  const error = new Error('deep')
  error.stack = `Error: deep\n${'    at frame (x.js:1:1)\n'.repeat(500)}`
  const body = new URL(reportUrl({ name: 'Pen Tool Extras', version: '1.2.3', sudokupad: '0.611.0', off: [{ label: 'marks', why: error }] })).searchParams.get('body')
  assert.match(body, /\n- marks: Error: deep\n {4}at frame/)
  assert.equal(body.length < 1400, true, `the body is ${body.length} characters`)
})

function useFramework ({ saved = {}, fail = () => null } = {}) {
  const data = { ...saved }
  for (const key of Object.keys(Framework)) delete Framework[key]
  Object.assign(Framework, {
    getData: (key) => (key in data ? data[key] : null),
    setData (key, value) {
      const error = fail(key)
      if (error) throw error
      data[key] = value
    },
    removeData (key) {
      const error = fail(key)
      if (error) throw error
      delete data[key]
    }
  })
  return data
}

test('a store reads a key with nothing saved as null, and null for every key once its feature is off', (t) => {
  const { guard, restore } = started({ roots: withColors() })
  t.after(restore)
  useFramework({ saved: { kept: 3 } })
  const store = guard.storeFor(guard.features.colors)
  assert.equal(store.getData('missing'), null)
  assert.equal(store.getData('kept'), 3)
  Framework.getData = () => { throw new Error('getData changed') }
  assert.equal(store.getData('kept'), null)
  assert.equal(guard.features.colors.off, true)
  Framework.getData = () => 3
  assert.equal(store.getData('kept'), null)
})

test('a store write that throws outside a dialog action turns off the store\'s feature, and the code that called it goes on', (t) => {
  const { guard, warned, restore } = started({ roots: withColors(), features: { ...FEATURES, saved: { label: 'saved settings', needs: {} } } })
  t.after(restore)
  useStorage(memoryStorage())
  const boom = new Error('planted')
  useFramework({ fail: () => boom })
  const store = guard.storeFor(guard.features.saved)
  assert.equal(guard.features.colors.run(() => { store.setData('a', 1); return 'went on' }, () => 'fallback'), 'went on')
  assert.equal(guard.features.colors.off, false)
  assert.deepEqual(guard.off, ['saved settings'])
  assert.deepEqual(warned, [['pen-tool-extras: saved settings skipped because SudokuPad changed:', boom]])
  const reached = []
  Framework.setData = (key) => reached.push(['setData', key])
  Framework.removeData = (key) => reached.push(['removeData', key])
  store.setData('a', 1)
  store.removeData('a')
  assert.deepEqual(reached, [], 'a write with the store off reached SudokuPad')
})

test('a store write the browser refuses is told once in plain words, leaves every feature on and saves again once space frees', (t) => {
  const { guard, warned, doc, restore } = started({ roots: withColors() })
  t.after(restore)
  const { colors, penErase } = guard.features
  let full = true
  const data = useFramework({ fail: () => (full ? quotaError() : null) })
  const store = guard.storeFor(colors)
  const write = () => penErase.run(() => { store.setData('x', 1); return 'went on' })
  assert.equal(write(), 'went on')
  assert.equal(write(), 'went on')
  assert.deepEqual(data, {})
  assert.equal(colors.off, false, 'a refused write is the browser\'s, not a SudokuPad change')
  assert.deepEqual(guard.off, [])
  assert.deepEqual(bars(doc).map(textOf), ['Pen Tool Extras: the browser has no room left, so colors could not be saved.×'], 'one bar for two refusals, not the SudokuPad-changed bar')
  assert.equal(warned.some((args) => String(args[0]).includes('skipped because SudokuPad changed')), false)
  full = false
  write()
  assert.deepEqual(data, { x: 1 })
})

test('a store\'s keep of an unreadable value that throws turns its feature off, a refusal included, so nothing saves over the original', (t) => {
  const { guard, restore } = started({ roots: withColors() })
  t.after(restore)
  useFramework({ fail: () => quotaError() })
  const store = guard.storeFor(guard.features.colors)
  store.keep('x_unreadable', 1)
  assert.equal(guard.features.colors.off, true)
})

test('the dialog adapter hands SudokuPad\'s own calls through, and a close that throws turns off its feature and goes no further', (t) => {
  const { guard, restore } = started({ roots: withColors() })
  t.after(restore)
  const calls = []
  useFramework()
  Object.assign(Framework, {
    settingGroups: [{ name: 'experimental' }],
    addGroup: (group) => calls.push(['addGroup', group]),
    addSetting: (setting) => calls.push(['addSetting', setting]),
    showDialog: (options) => calls.push(['showDialog', options]),
    closeDialog: () => { throw new Error('closeDialog changed') }
  })
  const dialogs = guard.dialogsFor(guard.features.colors)
  dialogs.addGroup({ name: 'g' })
  dialogs.addSetting({ name: 's' })
  dialogs.showDialog({ parts: [] })
  assert.equal(dialogs.settingGroups, Framework.settingGroups)
  assert.deepEqual(calls, [['addGroup', { name: 'g' }], ['addSetting', { name: 's' }], ['showDialog', { parts: [] }]])
  assert.equal(dialogs.closeDialog(), undefined)
  assert.equal(guard.features.colors.off, true)
})

test('runInDialog passes its function\'s throw on and leaves the feature on, and a feature already off throws naming the script and the feature', (t) => {
  const { guard, restore } = started({ roots: withColors() })
  t.after(restore)
  const { colors } = guard.features
  assert.equal(colors.runInDialog(() => 'ran'), 'ran')
  const boom = new Error('planted')
  assert.throws(() => colors.runInDialog(() => { throw boom }), boom)
  assert.equal(colors.off, false, 'the action\'s own throw is not a SudokuPad change')
  assert.deepEqual(guard.off, [])
  colors.run(() => { throw new Error('a changed SudokuPad') })
  assert.throws(() => colors.runInDialog(() => 'ran'), { message: 'Pen Tool Extras turned off its colors' })
})

test('inside runInDialog a store write that throws goes on through every run to the caller, with every feature still on, so its restore can write', (t) => {
  const { guard, restore } = started({ roots: withColors(), features: { ...FEATURES, saved: { label: 'saved settings', needs: {} } } })
  t.after(restore)
  const boom = new Error('planted')
  const data = useFramework({ saved: { a: 1 }, fail: (key) => (key === 'b' ? boom : null) })
  const store = guard.storeFor(guard.features.saved)
  const write = () => { store.setData('a', 2); guard.features.penErase.run(() => store.setData('b', 2)) }
  assert.throws(() => guard.features.colors.runInDialog(write), boom)
  assert.deepEqual(guard.off, [])
  store.setData('a', 1)
  assert.deepEqual(data, { a: 1 })
})

test('inside runInDialog a store read that throws goes on to the caller with the feature still on, and outside one it turns the feature off and reads null', (t) => {
  const { guard, restore } = started({ roots: withColors(), features: { ...FEATURES, saved: { label: 'saved settings', needs: {} } } })
  t.after(restore)
  const boom = new Error('storage blocked')
  useFramework({ saved: { a: 1 } })
  Framework.getData = () => { throw boom }
  const store = guard.storeFor(guard.features.saved)
  assert.throws(() => guard.features.saved.runInDialog(() => store.getData('a')), boom)
  assert.deepEqual(guard.off, [], 'a blocked read in a dialog action leaves the feature on')
  Framework.getData = () => { throw new Error('blocked again') }
  assert.equal(store.getData('a'), null)
  assert.deepEqual(guard.off, ['saved settings'], 'the same read outside a dialog action still turns the feature off')
})

test('inside runInDialog a store read or write with the store\'s own feature off throws naming the script and the feature, and outside one the read is null and the write is dropped', (t) => {
  const { guard, restore } = started({ roots: withColors(), features: { ...FEATURES, saved: { label: 'saved settings', needs: {} } } })
  t.after(restore)
  const { colors, penErase, saved } = guard.features
  const data = useFramework({ saved: { a: 1 } })
  const store = guard.storeFor(saved)
  saved.run(() => { throw new Error('a changed SudokuPad') })
  const turnedOff = { message: 'Pen Tool Extras turned off its saved settings' }
  assert.throws(() => colors.runInDialog(() => store.getData('a')), turnedOff)
  assert.throws(() => colors.runInDialog(() => store.setData('a', 2)), turnedOff)
  assert.throws(() => colors.runInDialog(() => store.removeData('a')), turnedOff)
  assert.throws(() => colors.runInDialog(() => penErase.run(() => store.setData('a', 2))), turnedOff, 'a write through another feature\'s run')
  assert.throws(() => colors.runInDialog(() => penErase.run(() => store.getData('a'))), turnedOff, 'a read through another feature\'s run')
  assert.deepEqual(guard.off, ['saved settings'], 'the refusal turns nothing else off')
  store.setData('a', 2)
  store.removeData('a')
  assert.equal(store.getData('a'), null)
  assert.deepEqual(data, { a: 1 })
})

test('clearErrorLog removes the saved log, and throws when the storage refuses', () => {
  const storage = memoryStorage()
  storage.setItem(ERROR_LOG_KEY, '[]')
  clearErrorLog(storage)
  assert.equal(storage.getItem(ERROR_LOG_KEY), null)
  assert.throws(() => clearErrorLog({ removeItem () { throw new Error('blocked') } }), /blocked/)
})

function startingGuard (t, members, features = FEATURES) {
  for (const key of Object.keys(Framework)) delete Framework[key]
  Object.assign(Framework, members)
  const doc = fakeDocument()
  globalThis.document = doc
  const storage = useStorage(memoryStorage())
  const warned = []
  const warn = console.warn
  console.warn = (...args) => warned.push(args)
  t.after(() => { console.warn = warn; delete globalThis.document })
  const guard = createGuard({ script: 'pen-tool-extras', name: 'Pen Tool Extras', version: '1.2.3', features })
  return { guard, warned, doc, storage }
}

const STARTUP_FEATURES = {
  board: { label: 'board', needs: { 'Framework.getApp': 'function', 'app.puzzle.cells': 'array' } },
  pen: { label: 'pen', needs: { 'ToolPen.tool.actSend': 'function' } }
}
const appPage = (app) => ({ getApp: () => Promise.resolve(app) })
const settled = () => new Promise((resolve) => queueMicrotask(resolve))
const startupWarnings = (warned) => warned.filter(([line]) => line === 'pen-tool-extras: startup skipped because SudokuPad changed:')

test('a start that throws is reported once under the script\'s name, and the features that started stay on', async (t) => {
  const { guard, warned, doc, storage } = startingGuard(t, appPage({ puzzle: { cells: [] } }), STARTUP_FEATURES)
  const boom = new TypeError('planted')
  await guard.start(() => {
    guard.features.board.run(() => {})
    throw boom
  }, { roots: () => ({ ToolPen: { tool: { actSend () {} } } }) })
  assert.deepEqual(startupWarnings(warned).map(([, why]) => why), [boom])
  assert.deepEqual(Object.values(guard.features).map((feature) => feature.off), [false, false])
  assert.deepEqual(loggedBy(storage).map(({ script, feature, message }) => ({ script, feature, message })), [{ script: 'pen-tool-extras', feature: 'startup', message: 'planted' }])
  assert.match(textOf(bars(doc)[0]), /^Pen Tool Extras: startup is off because SudokuPad changed\./)
})

test('a start that rejects after its first step is reported once, as a throw is', async (t) => {
  const { guard, warned } = startingGuard(t, appPage({ puzzle: { cells: [] } }), STARTUP_FEATURES)
  const boom = new Error('later')
  await guard.start(async () => {
    await settled()
    throw boom
  })
  assert.deepEqual(startupWarnings(warned).map(([, why]) => why), [boom])
})

test('the start runs with the app getApp resolves to, after the probe has read the app\'s internals and the extra roots', async (t) => {
  const app = { puzzle: { cells: [] } }
  const { guard, warned } = startingGuard(t, appPage(app), STARTUP_FEATURES)
  let seen
  await guard.start((given) => { seen = given }, { roots: () => ({ ToolPen: { tool: { actSend () {} } } }) })
  assert.equal(seen, app)
  assert.deepEqual(guard.off, [])
  assert.deepEqual(warned, [])
})

test('without getApp the start runs at once with no app, and the features that need getApp are off', (t) => {
  const { guard } = startingGuard(t, {}, STARTUP_FEATURES)
  let seen = 'not run'
  guard.start((given) => { seen = given })
  assert.equal(seen, undefined)
  assert.deepEqual(guard.off, ['board', 'pen'])
})

const LATE_DRAG = { drag: { label: 'drag', late: true, needs: { 'Framework.features.largepuzzle.handleMousemove': 'function' } } }
const LATE_FEATURES = { ...LATE_DRAG, pen: STARTUP_FEATURES.pen }
const startPage = () => ({ ...appPage({}), features: {} })
const waitingTick = () => new Promise((resolve) => setImmediate(resolve))
async function tickUntil (settled, polls) {
  for (let i = 0; i < polls && !settled(); i++) {
    test.mock.timers.tick(50)
    await waitingTick()
  }
}

test('a late feature whose internals appear after getApp resolves runs once they do, with no skip line', async (t) => {
  test.mock.timers.enable({ apis: ['setTimeout'] })
  t.after(() => test.mock.timers.reset())
  const { guard, warned } = startingGuard(t, startPage(), LATE_DRAG)
  let ran = false
  await guard.start(() => {})
  const done = guard.features.drag.whenPresent(() => { ran = true })
  let finished = false
  done.then(() => { finished = true })
  Framework.features.largepuzzle = { handleMousemove () {} }
  await tickUntil(() => finished, 2)
  await done
  assert.equal(ran, true)
  assert.deepEqual(guard.off, [])
  assert.deepEqual(warned, [])
})

test('a late feature whose internals never appear is skipped with the skip line once the wait ends', async (t) => {
  test.mock.timers.enable({ apis: ['setTimeout'] })
  t.after(() => test.mock.timers.reset())
  const { guard, warned } = startingGuard(t, startPage(), LATE_DRAG)
  let ran = false
  await guard.start(() => {})
  const done = guard.features.drag.whenPresent(() => { ran = true })
  let finished = false
  done.then(() => { finished = true })
  await tickUntil(() => finished, 1000)
  await done
  assert.equal(ran, false)
  assert.deepEqual(guard.off, ['drag'])
  assert.deepEqual(warned.map(([line]) => line), ['pen-tool-extras: drag skipped because SudokuPad has no Framework.features.largepuzzle.handleMousemove'])
})

test('without getApp a late feature is skipped at once, with no wait', async (t) => {
  test.mock.timers.enable({ apis: ['setTimeout'] })
  t.after(() => test.mock.timers.reset())
  const { guard } = startingGuard(t, { features: {} }, LATE_DRAG)
  await guard.start(() => {})
  await guard.features.drag.whenPresent(() => {})
  assert.deepEqual(guard.off, ['drag'])
})

test('the probe leaves a late feature to its whenPresent, so the script\'s other features start without waiting for it', async (t) => {
  const { guard, warned } = startingGuard(t, startPage(), LATE_FEATURES)
  let began = false
  await guard.start(() => { began = true }, { roots: () => ({ ToolPen: { tool: { actSend () {} } } }) })
  assert.equal(began, true)
  assert.deepEqual(guard.off, [])
  assert.deepEqual(warned, [])
})

test('the probe saves a dismissal in SudokuPad\'s Framework when no store is given', (t) => {
  const saved = {}
  const { guard, doc } = startingGuard(t, { getData: (key) => saved[key] ?? null, setData: (key, value) => { saved[key] = value } }, STARTUP_FEATURES)
  guard.start(() => {})
  dismissOf(bars(doc)[0]).click()
  assert.deepEqual(saved['pen-tool-extras-notice'], { version: '0.611.0', features: ['board', 'pen'] })
})

test('a function under catchStartup reports its throw once as the startup\'s and throws nothing on', async (t) => {
  const { guard, warned } = startingGuard(t, {}, STARTUP_FEATURES)
  const boom = new Error('planted')
  await guard.catchStartup(() => { throw boom })()
  assert.deepEqual(startupWarnings(warned).map(([, why]) => why), [boom])
})

// Inside the Megapack (#2007): a part's notice links lead to the Megapack, and every part that failed shares one bar.
const MEGAPACK = { script: 'puzzle-megapack', name: "ChinStrap's Puzzle Megapack", version: '0.2.0' }
const failingPart = ({ script, name, version, doc, store = fakeStore() }) => {
  const guard = createGuard({ script, name, version, features: { marks: { label: 'marks', needs: { 'Framework.app.nope': 'function' } } } })
  guard.probe({ roots: fakeRoots(), store, doc })
  return guard
}

test('a part that fails alone gives the links it gives now', () => {
  const doc = fakeDocument()
  const warn = console.warn
  console.warn = () => {}
  try {
    failingPart({ script: 'pen-tool-extras', name: 'Pen Tool Extras', version: '1.2.3', doc })
  } finally { console.warn = warn }
  const [bar] = bars(doc)
  assert.equal(linkOf(bar, 'Check for an update').href, installUrl('pen-tool-extras'))
  assert.match(new URL(linkOf(bar).href).searchParams.get('body'), /^Script: Pen Tool Extras 1\.2\.3$/m)
})

test('inside the Megapack two failing parts give one bar naming each, an update link to the Megapack, and a report naming the Megapack, each part and every version', async (t) => {
  const { setMegapack } = await import('./boot.js')
  const { holdStarts } = await import('./boot.js')
  holdStarts()
  setMegapack(MEGAPACK)
  const doc = fakeDocument()
  const warn = console.warn
  console.warn = () => {}
  t.after(() => { console.warn = warn })
  failingPart({ script: 'pen-tool-extras', name: 'Pen Tool Extras', version: '1.2.3', doc })
  failingPart({ script: 'dark-page', name: 'Dark Page', version: '4.5.6', doc })
  const all = bars(doc)
  assert.equal(all.length, 1)
  const [bar] = all
  assert.match(textOf(bar), /Pen Tool Extras/)
  assert.match(textOf(bar), /Dark Page/)
  assert.equal(linkOf(bar, 'Check for an update').href, installUrl('puzzle-megapack'))
  const report = new URL(linkOf(bar).href)
  const body = report.searchParams.get('body')
  assert.match(report.searchParams.get('title'), /Puzzle Megapack/)
  for (const line of ["Script: ChinStrap's Puzzle Megapack 0.2.0", 'Part: Pen Tool Extras 1.2.3', 'Part: Dark Page 4.5.6']) assert.ok(body.includes(line), line)
  bar.children.find((el) => el.tagName === 'BUTTON').click()
  assert.equal(bars(doc).length, 0)
})

test('inside the Megapack the Megapack\'s own guard keeps its own bar and report, with no part line', async () => {
  const boot = await import('./boot.js')
  boot.holdStarts()
  boot.setMegapack(MEGAPACK)
  const doc = fakeDocument()
  const warn = console.warn
  console.warn = () => {}
  try {
    failingPart({ script: MEGAPACK.script, name: MEGAPACK.name, version: MEGAPACK.version, doc })
  } finally { console.warn = warn }
  const [bar] = bars(doc)
  assert.equal(linkOf(bar, 'Check for an update').href, installUrl('puzzle-megapack'))
  const body = new URL(linkOf(bar).href).searchParams.get('body')
  assert.match(body, /^Script: ChinStrap's Puzzle Megapack 0\.2\.0$/m)
  assert.ok(!body.includes('Part:'))
})
