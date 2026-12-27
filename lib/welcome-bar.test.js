import test from 'node:test'
import assert from 'node:assert/strict'
import { offerWelcomeBar, showActionBar, welcomeBarFeature } from './welcome-bar.js'
import { NOTICE_HOST_ID } from './sudokupad.js'
import { holdStarts } from './boot.js'

function matches (el, selector) {
  const parts = selector.match(/\.[\w-]+|#[\w-]+|\[[\w-]+(="[^"]*")?\]/g)
  return parts.every((part) => {
    if (part[0] === '.') return el.className === part.slice(1)
    if (part[0] === '#') return el.id === part.slice(1)
    const [name, value] = part.slice(1, -1).split('=')
    return el.attributes.has(name) && (value === undefined || el.attributes.get(name) === value.slice(1, -1))
  })
}

function element () {
  const listeners = {}
  const el = {
    children: [],
    parent: null,
    attributes: new Map(),
    style: {},
    setAttribute: (name, value) => el.attributes.set(name, String(value)),
    getAttribute: (name) => el.attributes.get(name) ?? null,
    append (...children) { for (const child of children) el.insertBefore(child, null) },
    insertBefore (child, before) {
      child.parent = el
      el.children.splice(before ? el.children.indexOf(before) : el.children.length, 0, child)
    },
    remove () {
      if (el.parent) el.parent.children.splice(el.parent.children.indexOf(el), 1)
      el.parent = null
    },
    querySelectorAll: (selector) => el.children.flatMap((child) => [...(matches(child, selector) ? [child] : []), ...child.querySelectorAll(selector)]),
    querySelector: (selector) => el.querySelectorAll(selector)[0] ?? null,
    closest: (selector) => matches(el, selector) ? el : el.parent?.closest(selector) ?? null,
    addEventListener (type, fn) { (listeners[type] ??= []).push(fn) },
    // As the DOM does, a press runs every listener the element had, though one of them takes it off the page.
    click: () => [...listeners.click].forEach((fn) => fn())
  }
  return el
}

function load () {
  const host = element()
  host.id = NOTICE_HOST_ID
  const board = element()
  board.id = 'board'
  const body = element()
  body.append(host, board)
  const onWindow = new Set()
  Object.assign(globalThis, {
    document: {
      createElement: element,
      getElementById: (id) => id === NOTICE_HOST_ID ? host : null,
      querySelector: (selector) => body.querySelector(selector),
      querySelectorAll: (selector) => body.querySelectorAll(selector),
      head: { appendChild () {} }
    },
    window: {
      addEventListener: (type, fn) => onWindow.add({ type, fn }),
      removeEventListener: (type, fn) => onWindow.forEach((entry) => { if (entry.type === type && entry.fn === fn) onWindow.delete(entry) })
    }
  })
  const press = (target) => [...onWindow].filter(({ type }) => type === 'pointerdown').forEach(({ fn }) => fn({ target }))
  return { bars: host.children, board, body, press }
}

const feature = (off = false) => ({ off, run: (fn) => { if (!off) fn() }, bind: (fn) => fn })

const NAMES = { rules: 'Auto Rules Resizer', tweaks: 'UI Tweaks' }

function offer ({ scripts = ['demo'], saved = new Map(), featureOff = false, settingsOff = false } = {}) {
  const page = load()
  const opened = []
  const store = { getData: (key) => saved.get(key) ?? null, setData: (key, value) => saved.set(key, value) }
  for (const script of scripts) {
    offerWelcomeBar({ script, name: NAMES[script] ?? 'Demo', store, feature: feature(featureOff), settings: feature(settingsOff), open: () => opened.push(script) })
  }
  return { ...page, saved, opened }
}

const shown = (bar) => bar.children.map((child) => child.textContent)

test('with no answer saved the bar says the script is on and where its options are', () => {
  const { bars } = offer()
  assert.equal(bars.length, 1)
  assert.equal(bars[0].children[0].textContent, 'Demo is on. Its options: Settings › ChinStrap\'s Script Settings › Demo')
})

test('no bar once an answer is saved, or with the bar or the settings dialog off', () => {
  assert.equal(offer({ saved: new Map([['demo-welcome-bar', true]]) }).bars.length, 0)
  assert.equal(offer({ featureOff: true }).bars.length, 0)
  assert.equal(offer({ settingsOff: true }).bars.length, 0)
})

test('Open options saves the answer, takes the bar down and opens the dialog', () => {
  const { bars, saved, opened } = offer()
  bars[0].children[1].click()
  assert.deepEqual([bars.length, [...saved], opened], [0, [['demo-welcome-bar', true]], ['demo']])
})

test('Dismiss saves the answer and takes the bar down without opening the dialog', () => {
  const { bars, saved, opened } = offer()
  bars[0].children[2].click()
  assert.deepEqual([bars.length, [...saved], opened], [0, [['demo-welcome-bar', true]], []])
})

test('an action bar says its text, and each press takes it down and runs its own handler only', () => {
  for (const [index, expected] of [[1, ['action']], [2, ['dismiss']]]) {
    const { bars } = load()
    const pressed = []
    showActionBar({ feature: feature(), className: 'demo-bar', attribute: ['data-demo', 'x'], text: 'Restore it', action: { act: 'go', label: 'Go' }, onAction: () => pressed.push('action'), onDismiss: () => pressed.push('dismiss') })
    assert.deepEqual([bars[0].children[0].textContent, bars[0].children[1].textContent], ['Restore it', 'Go'])
    bars[0].children[index].click()
    assert.deepEqual([bars.length, pressed], [0, expected])
  }
})

test('an action bar that hides on a board press goes without its handlers, and one that does not ask for it stays', () => {
  for (const hideOnBoardPress of [true, false]) {
    const { bars, board, body, press } = load()
    const answered = []
    showActionBar({ feature: feature(), className: 'demo-bar', attribute: ['data-demo', 'x'], text: 'Installed', hideOnBoardPress, action: { act: 'go', label: 'Go' }, onAction: () => answered.push('action'), onDismiss: () => answered.push('dismiss') })
    press(body)
    assert.equal(bars.length, 1, 'a press elsewhere leaves it')
    press(board)
    assert.deepEqual([bars.length, answered], [hideOnBoardPress ? 0 : 1, []])
  }
})

test('an answered bar stops watching the board, so a later press there keeps no other bar away', () => {
  const { bars, board, press } = load()
  showActionBar({ feature: feature(), className: 'demo-bar', attribute: ['data-demo', 'x'], text: 'Installed', hideOnBoardPress: true, onDismiss () {} })
  bars[0].children[1].click()
  press(board)
  offerWelcomeBar({ script: 'tweaks', name: NAMES.tweaks, store: { getData: () => null }, feature: feature(), settings: feature(), open () {} })
  assert.equal(bars.length, 1)
})

const SINGLE_TWEAKS = ['UI Tweaks is on. Its options: Settings › ChinStrap\'s Script Settings › UI Tweaks', 'Open options', '×']

for (const scripts of [['rules', 'tweaks'], ['tweaks', 'rules']]) {
  test(`two scripts waiting share one bar, their names in one order when ${scripts[0]} starts first`, () => {
    const { bars } = offer({ scripts })
    assert.equal(bars.length, 1)
    assert.deepEqual(shown(bars[0]), ['Auto Rules Resizer and UI Tweaks are on.', 'Auto Rules Resizer options', 'UI Tweaks options', '×'])
  })
}

test('one × on the shared bar saves both answers and takes it down', () => {
  const { bars, saved, opened } = offer({ scripts: ['rules', 'tweaks'] })
  bars[0].children[3].click()
  assert.deepEqual([bars.length, [...saved.keys()].sort(), opened], [0, ['rules-welcome-bar', 'tweaks-welcome-bar'], []])
})

test('a script\'s button on the shared bar answers it alone, and the bar falls back to the other\'s own', () => {
  const { bars, saved, opened } = offer({ scripts: ['rules', 'tweaks'] })
  bars[0].children[1].click()
  assert.deepEqual([[...saved.keys()], opened], [['rules-welcome-bar'], ['rules']])
  assert.deepEqual(shown(bars[0]), SINGLE_TWEAKS)
})

test('a press on the board takes the bar down and saves nothing; a press elsewhere leaves it', () => {
  const { bars, board, body, press, saved } = offer({ scripts: ['rules', 'tweaks'] })
  press(body)
  assert.equal(bars.length, 1)
  const cell = element()
  board.append(cell)
  press(cell)
  assert.deepEqual([bars.length, saved.size], [0, 0])
})

test('a script that starts after a press on the board puts up no bar', () => {
  const { bars, board, press } = offer({ scripts: ['rules'] })
  press(board)
  offerWelcomeBar({ script: 'tweaks', name: NAMES.tweaks, store: { getData: () => null }, feature: feature(), settings: feature(), open () {} })
  assert.equal(bars.length, 0)
})

test('turning a script\'s bar off takes only its part of the shared bar', () => {
  const { bars } = offer({ scripts: ['rules', 'tweaks'] })
  welcomeBarFeature('rules').onSkip()
  assert.deepEqual(shown(bars[0]), SINGLE_TWEAKS)
  welcomeBarFeature('tweaks').onSkip()
  assert.equal(bars.length, 0)
})

const LINE = 'The Puzzle History button lists your puzzles.'
function offerOwn ({ with: others = [] } = {}) {
  const page = offer({ scripts: others })
  const opened = []
  offerWelcomeBar({ script: 'history', name: 'Puzzle History', about: { line: LINE, button: 'Open Puzzle History' }, store: { getData: () => null, setData () {} }, feature: feature(), settings: feature(), open: () => opened.push('history') })
  return { ...page, opened }
}

test('a script with words of its own says them, on a button of its own, which opens what it names', () => {
  const { bars, opened } = offerOwn()
  assert.deepEqual(shown(bars[0]), [`Puzzle History is on. ${LINE}`, 'Open Puzzle History', '×'])
  bars[0].children[1].click()
  assert.deepEqual(opened, ['history'])
})

test('a script with a line and no button of its own says it before where its options are, and on the shared bar after the names', () => {
  const add = () => offerWelcomeBar({ script: 'large', name: 'Large Puzzle Tools', about: { line: 'A setting is on.' }, store: { getData: () => null, setData () {} }, feature: feature(), settings: feature(), open () {} })
  const { bars } = offer({ scripts: [] })
  add()
  assert.deepEqual(shown(bars[0]), ["Large Puzzle Tools is on. A setting is on. Its options: Settings › ChinStrap's Script Settings › Large Puzzle Tools", 'Open options', '×'])
  const { bars: shared } = offer({ scripts: ['tweaks'] })
  add()
  assert.deepEqual(shown(shared[0]), ['Large Puzzle Tools and UI Tweaks are on. A setting is on.', 'Large Puzzle Tools options', 'UI Tweaks options', '×'])
})

test('on the shared bar its line follows the names and its button keeps its own words', () => {
  const { bars } = offerOwn({ with: ['tweaks'] })
  assert.deepEqual(shown(bars[0]), [`Puzzle History and UI Tweaks are on. ${LINE}`, 'Open Puzzle History', 'UI Tweaks options', '×'])
})

test('inside the Megapack no script puts up a bar of its own', () => {
  const { bars } = offer({ scripts: ['demo'] })
  assert.equal(bars.length, 1)
  holdStarts()
  assert.equal(offer({ scripts: ['demo', 'rules'] }).bars.length, 0)
})
