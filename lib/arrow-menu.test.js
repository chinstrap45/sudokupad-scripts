import test from 'node:test'
import assert from 'node:assert/strict'
import { arrowMenu, MENU_BOX_CSS, MENU_HOLD_MS, arrowBoxHtml, arrowMenuCss } from './arrow-menu.js'
import { MIN_TARGET_PX } from './basics.js'
import { SUDOKUPAD_PURPLE } from './sudokupad.js'

// A page just big enough for arrow-menu.js: a tree of nodes with capture and bubble phases, `closest` for the few selectors the module uses, and the box fields it places the menu by.
class Node {
  constructor (tag, attrs = {}) {
    this.tag = tag
    this.attrs = attrs
    this.id = attrs.id || ''
    this.parent = null
    this.children = []
    this.listeners = []
    this.classes = new Set()
    this.style = {}
    this.offsetWidth = 100
    this.offsetHeight = 60
    this.box = { right: 300, top: 400 }
    this.classList = { toggle: (name, on) => (on ? this.classes.add(name) : this.classes.delete(name)) }
  }

  appendChild (child) {
    child.parent = this
    this.children.push(child)
    return child
  }

  remove () {
    this.parent.children = this.parent.children.filter((child) => child !== this)
    this.parent = null
  }

  setAttribute (name, value) { this.attrs[name] = value }
  getBoundingClientRect () { return this.box }
  contains (other) { return other === this || this.children.some((child) => child.contains(other)) }
  addEventListener (type, fn, options) { this.listeners.push({ type, fn, capture: options === true || Boolean(options && options.capture) }) }
  removeEventListener (type, fn, options) {
    const capture = options === true || Boolean(options && options.capture)
    this.listeners = this.listeners.filter((l) => !(l.type === type && l.fn === fn && l.capture === capture))
  }

  matches (token) {
    if (token === 'button') return this.tag === 'button'
    if (token === 'input') return this.tag === 'input'
    if (token === 'input:not([type=checkbox])') return this.tag === 'input' && this.attrs.type !== 'checkbox'
    if (token.startsWith('#')) return this.id === token.slice(1)
    if (token === '[data-act]') return 'data-act' in this.attrs
    if (token === ':focus-visible') return Boolean(this.focusVisible)
    return token === '[data-role="menu"]' && this.attrs['data-role'] === 'menu'
  }

  closest (selector) {
    const tokens = selector.split(' ')
    for (let node = this; node; node = node.parent) {
      if (!node.matches(tokens[tokens.length - 1])) continue
      if (tokens.length === 1) return node
      for (let up = node.parent; up; up = up.parent) if (up.matches(tokens[0])) return node
    }
    return null
  }

  querySelectorAll (selector) {
    return this.children.flatMap((child) => [...(child.matches(selector) ? [child] : []), ...child.querySelectorAll(selector)])
  }

  descend (test) { return test(this) ? this : this.children.map((child) => child.descend(test)).find(Boolean) || null }
}

function page () {
  const window = new Node('window')
  const document = window.appendChild(new Node('document'))
  const html = document.appendChild(new Node('html'))
  const body = html.appendChild(new Node('body'))
  const attributes = new Map()
  html.getAttribute = (name) => (attributes.has(name) ? attributes.get(name) : null)
  html.setAttribute = (name, value) => attributes.set(name, String(value))
  html.removeAttribute = (name) => attributes.delete(name)
  document.documentElement = html
  document.body = body
  document.activeElement = null
  document.createElement = (tag) => new Node(tag)
  Node.prototype.focus = function () { document.activeElement = this }
  document.querySelector = (selector) => document.descend((node) => node.closest(selector) === node)
  window.innerWidth = 1000
  const button = body.appendChild(new Node('div', { id: 'btn' }))
  const arrow = button.appendChild(new Node('span', { 'data-role': 'menu' }))
  const outside = body.appendChild(new Node('div'))
  return { window, document, body, button, arrow, outside, claimed: () => attributes.get('data-sudokupad-scripts-press-claimed') }
}

// Dispatches like a browser: capture from the window down, then bubble back up, each listener stopped by stopPropagation or stopImmediatePropagation.
function fire (target, type, fields = {}) {
  const event = { type, target, defaultPrevented: false, stopped: false, immediate: false, ...fields }
  event.preventDefault = () => { event.defaultPrevented = true }
  event.stopPropagation = () => { event.stopped = true }
  event.stopImmediatePropagation = () => { event.stopped = true; event.immediate = true }
  const path = []
  for (let node = target; node; node = node.parent) path.unshift(node)
  const run = (node, capture) => {
    for (const l of [...node.listeners]) {
      if (l.type !== type || l.capture !== capture) continue
      l.fn(event)
      if (event.immediate) return
    }
  }
  for (const node of path.slice(0, -1)) {
    run(node, true)
    if (event.stopped) return event
  }
  run(target, true)
  if (!event.stopped) run(target, false)
  for (const node of path.slice(0, -1).reverse()) {
    if (event.stopped) break
    run(node, false)
  }
  return event
}

const outcome = (event) => ({ prevented: event.defaultPrevented, stopped: event.stopped })

const guardFeature = () => ({ thrown: [], bind (fn) { return (...args) => { try { return fn(...args) } catch (error) { this.thrown.push(error) } } }, run (fn) { return this.bind(fn)() } })

function setup () {
  const dom = page()
  const { window, document, button } = dom
  Object.assign(globalThis, { window, document })
  const lib = { arrowMenu, MENU_BOX_CSS, MENU_HOLD_MS }
  const calls = { press: 0, drawn: 0, acted: [], redrawFresh: false, closed: 0 }
  const feature = guardFeature()
  const buttonMenu = lib.arrowMenu({
    feature,
    button: '#btn',
    arrow: '[data-role="menu"]',
    menu: '#the-menu',
    pressedClass: 'pressed',
    press: () => { calls.press += 1 },
    draw: (element) => {
      calls.drawn += 1
      if (calls.redrawFresh) element.children = []
      if (!element.children.length) {
        element.appendChild(new Node('div', { 'data-act': 'go' }))
        element.appendChild(new Node('input'))
      }
    },
    act: (item) => calls.acted.push(item.attrs['data-act']),
    closed: () => { calls.closed += 1 }
  })
  buttonMenu.listen()
  const menu = () => dom.body.children.find((child) => child.id === 'the-menu') || null
  const pressButton = (extra = {}) => fire(button, 'pointerdown', { pointerType: 'mouse', button: 0, clientX: 5, clientY: 5, ...extra })
  const letGo = (target = button, type = 'pointerup') => fire(target, type, { clientX: 5, clientY: 5 })
  const state = () => (menu() === null ? 'closed' : 'open')
  const look = () => (button.classes.has('pressed') ? 'pressed' : 'plain')
  return { ...dom, ...lib, buttonMenu, menu, state, look, calls, feature, pressButton, letGo }
}

test('a click on the arrow opens the menu above the button, a second closes it, and the click is taken from the page', () => {
  const t = setup()
  const first = fire(t.arrow, 'click')
  assert.deepEqual(outcome(first), { prevented: true, stopped: true })
  assert.equal(t.state(), 'open')
  assert.equal(t.menu().attrs.role, 'menu')
  assert.equal(t.menu().style.cssText, t.MENU_BOX_CSS)
  fire(t.arrow, 'click')
  assert.equal(t.menu(), null)
})

test('the menu sits above the button with its right edge 8px past the button\'s, and stays 4px inside the window', () => {
  const t = setup()
  fire(t.arrow, 'click')
  assert.deepEqual([t.menu().style.left, t.menu().style.top], ['208px', '328px'])
  fire(t.arrow, 'click')
  t.button.box = { right: 20, top: 30 }
  fire(t.arrow, 'click')
  assert.deepEqual([t.menu().style.left, t.menu().style.top], ['4px', '4px'])
  fire(t.arrow, 'click')
  t.button.box = { right: 2000, top: 400 }
  fire(t.arrow, 'click')
  assert.equal(t.menu().style.left, '896px')
})

test('the menu\'s left edge stays in the controls column, so it covers controls and never the board; the window\'s edge still comes first', () => {
  const t = setup()
  const controls = t.body.appendChild(new Node('div', { id: 'controls' }))
  controls.box = { left: 250 }
  fire(t.arrow, 'click')
  assert.equal(t.menu().style.left, '250px', 'the button alone would put it at 208')
  fire(t.arrow, 'click')
  controls.box = { left: 100 }
  fire(t.arrow, 'click')
  assert.equal(t.menu().style.left, '208px', 'a column that starts further left moves nothing')
  fire(t.arrow, 'click')
  controls.box = { left: 950 }
  fire(t.arrow, 'click')
  assert.equal(t.menu().style.left, '896px', 'a column too near the edge leaves the menu in the window')
})

test('a short press on the button proper does the script\'s own thing, once, on release, and opens no menu', () => {
  const t = setup()
  t.pressButton()
  assert.equal(t.look(), 'pressed')
  assert.equal(t.calls.press, 0)
  t.letGo()
  assert.equal(t.look(), 'plain')
  assert.equal(t.calls.press, 1)
  assert.equal(t.menu(), null)
})

test('a hold on the button proper opens the menu and the release does not also do the script\'s own thing', (context) => {
  context.mock.timers.enable({ apis: ['setTimeout'] })
  const t = setup()
  t.pressButton()
  context.mock.timers.tick(t.MENU_HOLD_MS - 1)
  assert.equal(t.menu(), null)
  context.mock.timers.tick(1)
  assert.equal(t.state(), 'open')
  t.letGo()
  assert.equal(t.calls.press, 0)
  assert.equal(t.look(), 'plain')
})

test('a press that slides more than 10px off before the hold is over does neither', (context) => {
  context.mock.timers.enable({ apis: ['setTimeout'] })
  const t = setup()
  t.pressButton()
  fire(t.body, 'pointermove', { clientX: 5, clientY: 16 })
  assert.equal(t.look(), 'plain')
  context.mock.timers.tick(t.MENU_HOLD_MS)
  t.letGo()
  assert.deepEqual([t.menu(), t.calls.press], [null, 0])
})

test('a press that moves 10px or less is still a press', () => {
  const t = setup()
  t.pressButton()
  fire(t.body, 'pointermove', { clientX: 15, clientY: 5 })
  t.letGo()
  assert.equal(t.calls.press, 1)
})

test('a right click on the button opens the menu once and shows no browser menu; only the left button holds or presses', (ctx) => {
  ctx.mock.timers.enable({ apis: ['setTimeout'] })
  const t = setup()
  t.pressButton({ button: 2 })
  assert.equal(t.look(), 'plain')
  ctx.mock.timers.tick(t.MENU_HOLD_MS)
  assert.equal(t.menu(), null, 'a right-button press held past the hold time opens nothing')
  t.letGo()
  assert.equal(t.calls.press, 0)
  const context = fire(t.button, 'contextmenu')
  assert.equal(outcome(context).prevented ? 'prevented' : 'left', 'prevented')
  assert.equal(t.state(), 'open')
  const drawn = t.calls.drawn
  fire(t.button, 'contextmenu')
  assert.equal(t.calls.drawn, drawn)
})

test('a right click elsewhere leaves the browser\'s menu alone', () => {
  const t = setup()
  assert.deepEqual(outcome(fire(t.outside, 'contextmenu')), { prevented: false, stopped: false })
  assert.equal(t.menu(), null)
})

test('a press outside the open menu closes it and is taken from the page, and the click it ends with is dropped', () => {
  const t = setup()
  fire(t.arrow, 'click')
  const press = fire(t.outside, 'pointerdown', { pointerType: 'mouse', button: 0 })
  assert.deepEqual(outcome(press), { prevented: true, stopped: true })
  assert.equal(t.menu(), null)
  fire(t.outside, 'pointerup')
  const click = fire(t.outside, 'click')
  assert.equal(outcome(click).prevented ? 'dropped' : 'let through', 'dropped')
  assert.equal(t.calls.press, 0)
})

test('a press on the button proper while the menu is open only closes it', () => {
  const t = setup()
  fire(t.arrow, 'click')
  t.pressButton()
  t.letGo()
  assert.deepEqual([t.menu(), t.calls.press], [null, 0])
})

test('a press inside the menu leaves it open, and a press on its input is not prevented while another place in it is', () => {
  const t = setup()
  fire(t.arrow, 'click')
  const [item, input] = t.menu().children
  assert.deepEqual(outcome(fire(item, 'pointerdown', { pointerType: 'mouse', button: 0 })), { prevented: false, stopped: true })
  assert.equal(t.state(), 'open')
  assert.deepEqual(outcome(fire(item, 'mousedown')), { prevented: true, stopped: true })
  const onInput = fire(input, 'mousedown')
  assert.deepEqual(outcome(onInput), { prevented: false, stopped: true })
})

test('a click on a menu item goes to act and no further', () => {
  const t = setup()
  fire(t.arrow, 'click')
  const click = fire(t.menu().children[0], 'click')
  assert.deepEqual(t.calls.acted, ['go'])
  assert.deepEqual(outcome(click), { prevented: true, stopped: true })
})

test('Escape closes the menu and goes no further; with no menu it is left alone', () => {
  const t = setup()
  assert.deepEqual(outcome(fire(t.body, 'keydown', { key: 'Escape' })), { prevented: false, stopped: false })
  fire(t.arrow, 'click')
  const escape = fire(t.body, 'keydown', { key: 'Escape' })
  assert.deepEqual(outcome(escape), { prevented: true, stopped: true })
  assert.equal(t.menu(), null)
})

test('a key in the menu goes no further than the menu, and a key outside it is left alone', () => {
  const t = setup()
  fire(t.arrow, 'click')
  assert.deepEqual(outcome(fire(t.menu().children[1], 'keydown', { key: 'ArrowRight' })), { prevented: false, stopped: true })
  assert.deepEqual(outcome(fire(t.outside, 'keydown', { key: 'ArrowRight' })), { prevented: false, stopped: false })
  assert.equal(t.state(), 'open')
})

// The menu redrawn with three items, the second one disabled and the last a native button, opened from the keyboard.
function setupKeyboard () {
  const t = setup()
  const fill = (element) => {
    element.children = []
    for (const [tag, act] of [['div', 'one'], ['div', 'off'], ['div', 'two'], ['button', 'native']]) element.appendChild(new Node(tag, { 'data-act': act })).disabled = act === 'off'
  }
  const press = (key, fields = {}) => outcome(fire(t.document.activeElement, 'keydown', { key, ...fields }))
  const open = () => {
    t.arrow.focus()
    press('Enter')
    fill(t.menu())
    t.menu().children[0].focus()
  }
  return { ...t, press, open, focused: () => t.document.activeElement.attrs['data-act'] }
}

test('Enter or Space on the focused arrow opens the menu and focuses its first item; a held key does not toggle it, and a click opens it without the focus', () => {
  for (const key of ['Enter', ' ']) {
    const t = setupKeyboard()
    t.arrow.focus()
    t.press(key, { repeat: true })
    assert.equal(t.state(), 'closed')
    assert.deepEqual(t.press(key), { prevented: true, stopped: true })
    assert.equal(t.state(), 'open')
    assert.equal(t.focused(), 'go')
  }
  const t = setupKeyboard()
  t.document.activeElement = t.outside
  fire(t.arrow, 'click')
  assert.equal(t.document.activeElement, t.outside)
})

test('the Menu key on the focused button or its arrow opens the menu on its first item, and a right click never moves the focus', () => {
  for (const from of ['button', 'arrow']) {
    const t = setupKeyboard()
    t[from].focus()
    fire(t.button, 'contextmenu', { button: 0 })
    assert.equal(t.focused(), 'go', from)
  }
  for (const from of ['outside', 'button', 'arrow']) {
    const t = setupKeyboard()
    t[from].focus()
    fire(t.button, 'contextmenu', { button: 2 })
    assert.equal(t.state(), 'open')
    assert.equal(t.document.activeElement, t[from], from)
  }
})

test('the arrow keys step through the enabled items and wrap', () => {
  const t = setupKeyboard()
  t.open()
  const steps = ['ArrowDown', 'ArrowRight', 'ArrowDown', 'ArrowUp', 'ArrowLeft'].map((key) => {
    assert.deepEqual(t.press(key), { prevented: true, stopped: true })
    return t.focused()
  })
  assert.deepEqual(steps, ['two', 'native', 'one', 'native', 'two'])
})

test('Enter and Space on an item act on it once however long they are held; a native button is left to the browser\'s own click', () => {
  const t = setupKeyboard()
  t.open()
  for (const key of ['Enter', ' ']) {
    assert.deepEqual(t.press(key), { prevented: true, stopped: true })
    assert.deepEqual(t.press(key, { repeat: true }), { prevented: true, stopped: true })
  }
  assert.deepEqual(t.calls.acted, ['one', 'one'])
  t.menu().children[3].focus()
  for (const key of ['Enter', ' ']) {
    assert.deepEqual(t.press(key), { prevented: false, stopped: true })
    assert.deepEqual(t.press(key, { repeat: true }), { prevented: true, stopped: true }, 'a key held since it opened the menu does not click the button it landed on')
  }
  assert.deepEqual(t.calls.acted, ['one', 'one'])
})

test('a close gives the button the focus of a field the keyboard reached, and not that of a field a mouse press took', () => {
  for (const focusVisible of [true, false]) {
    const t = setupKeyboard()
    fire(t.arrow, 'click')
    const field = t.menu().children[1]
    field.focusVisible = focusVisible
    field.focus()
    t.press('Escape')
    assert.equal(t.document.activeElement, focusVisible ? t.button : field)
  }
})

test('a close gives an item\'s focus back to the button, and takes no focus that was elsewhere', () => {
  const t = setupKeyboard()
  t.open()
  t.press('Escape')
  assert.equal(t.document.activeElement, t.button)
  t.outside.focus()
  fire(t.arrow, 'click')
  t.press('Escape')
  assert.equal(t.document.activeElement, t.outside)
})

test('a redraw hands a focused item\'s focus to the item in its place, and takes none that was elsewhere', () => {
  const t = setup()
  t.calls.redrawFresh = true
  fire(t.arrow, 'click')
  t.outside.focus()
  t.buttonMenu.redraw()
  assert.equal(t.document.activeElement, t.outside)
  const replaced = t.menu().children[0]
  replaced.focus()
  t.buttonMenu.redraw()
  assert.notEqual(t.document.activeElement, replaced)
  assert.equal(t.document.activeElement, t.menu().children[0])
})

test('a window resize closes the menu', () => {
  const t = setup()
  fire(t.arrow, 'click')
  fire(t.window, 'resize')
  assert.equal(t.menu(), null)
})

test('a window blur closes the menu, unless a color input in the menu took the focus', () => {
  const t = setup()
  fire(t.arrow, 'click')
  const picker = t.menu().children[1]
  picker.type = 'color'
  t.document.activeElement = picker
  fire(t.window, 'blur')
  assert.equal(t.state(), 'open')
  t.document.activeElement = null
  fire(t.window, 'blur')
  assert.equal(t.menu(), null)
})

test('a resize the menu\'s own click asks for places the menu again and leaves it open', (context) => {
  context.mock.timers.enable({ apis: ['setTimeout'] })
  const t = setup()
  fire(t.arrow, 'click')
  t.button.box = { right: 500, top: 400 }
  t.calls.acted.push = function (item) { fire(t.window, 'resize'); return Array.prototype.push.call(this, item) }
  fire(t.menu().children[0], 'click')
  assert.equal(t.state(), 'open')
  assert.equal(t.menu().style.left, '408px')
  context.mock.timers.tick(1)
  fire(t.window, 'resize')
  assert.equal(t.menu(), null)
})

test('a refit under a drag of an input in the menu waits for the release to place the menu, and does not close it', (context) => {
  context.mock.timers.enable({ apis: ['setTimeout'] })
  const t = setup()
  fire(t.arrow, 'click')
  const input = t.menu().children[1]
  fire(input, 'pointerdown', { pointerType: 'mouse', button: 0 })
  t.button.box = { right: 500, top: 400 }
  fire(input, 'input')
  fire(t.window, 'resize')
  assert.equal(t.state(), 'open')
  assert.equal(t.menu().style.left, '208px')
  fire(input, 'pointerup')
  assert.equal(t.menu().style.left, '408px')
})

test('the open menu claims the press and the claim goes when it closes', () => {
  const t = setup()
  assert.equal(t.claimed(), undefined)
  fire(t.arrow, 'click')
  assert.equal(t.claimed(), '1')
  fire(t.arrow, 'click')
  assert.equal(t.claimed(), undefined)
})

test('open draws the menu, redraw draws it again only while open, and isOpen says which', () => {
  const t = setup()
  t.buttonMenu.redraw()
  assert.deepEqual([t.calls.drawn, t.buttonMenu.isOpen()], [0, false])
  fire(t.arrow, 'click')
  t.buttonMenu.redraw()
  assert.deepEqual([t.calls.drawn, t.buttonMenu.isOpen()], [2, true])
})

test('release hands back the menu still on the page, leaves the claim, and a click on the arrow then opens a new one', () => {
  const t = setup()
  fire(t.arrow, 'click')
  const leaving = t.buttonMenu.release()
  assert.equal(t.buttonMenu.isOpen() ? 'open' : 'closed', 'closed')
  assert.equal(t.claimed(), undefined)
  assert.equal(leaving.parent === null ? 'gone' : 'on the page', 'on the page')
  fire(t.arrow, 'click')
  assert.equal(t.buttonMenu.isOpen() ? 'open' : 'closed', 'open')
})

test('a handler that throws goes to the guard feature and leaves the page standing', () => {
  const t = setup()
  fire(t.arrow, 'click')
  t.calls.acted.push = () => { throw new Error('boom') }
  fire(t.menu().children[0], 'click')
  assert.equal(t.feature.thrown.length, 1)
})

test('a click on a checkbox in the menu is prevented as the menu\'s own are, so it takes no focus; a field in it is not', () => {
  const t = setup()
  fire(t.arrow, 'click')
  const box = t.menu().appendChild(new Node('input', { type: 'checkbox' }))
  const color = t.menu().appendChild(new Node('input', { type: 'color' }))
  assert.equal(outcome(fire(box, 'mousedown')).prevented, true)
  assert.equal(outcome(fire(color, 'mousedown')).prevented, false)
})

test('a resize in the task of a menu\'s change or key event is its own refit too', (context) => {
  context.mock.timers.enable({ apis: ['setTimeout'] })
  for (const type of ['change', 'keydown']) {
    const t = setup()
    fire(t.arrow, 'click')
    const input = t.menu().children[1]
    fire(input, type, { key: 'ArrowRight' })
    fire(t.window, 'resize') // the same task: the mocked timer has not run
    assert.equal(t.state(), 'open', type)
  }
})

test('a cancelled press on the button proper does not do the script\'s own thing', () => {
  const t = setup()
  t.pressButton()
  t.letGo(t.button, 'pointercancel')
  assert.deepEqual([t.calls.press, t.look()], [0, 'plain'])
})

test('a blur closes the menu when the focused color input is outside it', () => {
  const t = setup()
  fire(t.arrow, 'click')
  const elsewhere = t.body.appendChild(new Node('input', { type: 'color' }))
  elsewhere.type = 'color'
  t.document.activeElement = elsewhere
  fire(t.window, 'blur')
  assert.equal(t.state(), 'closed')
})

test('once the press on an input ends, a later refit places the menu at once', (context) => {
  context.mock.timers.enable({ apis: ['setTimeout'] })
  const t = setup()
  fire(t.arrow, 'click')
  const input = t.menu().children[1]
  fire(input, 'pointerdown', { pointerType: 'mouse', button: 0 })
  fire(input, 'pointerup')
  t.button.box = { right: 500, top: 400 }
  fire(input, 'input')
  fire(t.window, 'resize')
  assert.equal(t.menu().style.left, '408px')
})

test('a menu released while a press is on its input does not carry that press to the next menu', (context) => {
  context.mock.timers.enable({ apis: ['setTimeout'] })
  const t = setup()
  fire(t.arrow, 'click')
  fire(t.menu().children[1], 'pointerdown', { pointerType: 'mouse', button: 0 })
  t.buttonMenu.release().remove()
  fire(t.arrow, 'click')
  t.button.box = { right: 500, top: 400 }
  fire(t.menu().children[1], 'input')
  fire(t.window, 'resize')
  assert.equal(t.menu().style.left, '408px')
})

// The corner arrow's box and its widened press target, which no script's unit test reached.
globalThis.Framework = {}
const arrowLib = { arrowBoxHtml, arrowMenuCss, MIN_TARGET_PX, SUDOKUPAD_PURPLE }

test('arrowBoxHtml: a menu button for a screen reader, labeled and titled as given, in SudokuPad\'s purple', () => {
  const html = arrowLib.arrowBoxHtml('Auto Color Cells profiles', 'Profiles')
  assert.match(html, /^<span data-role="menu" role="button" tabindex="0" aria-haspopup="menu" aria-label="Auto Color Cells profiles" title="Profiles" /)
  assert.equal(html.split(arrowLib.SUDOKUPAD_PURPLE).length - 1, 2, 'border and arrow glyph')
  assert.match(html, /&#9660;<\/span>$/)
})

test('arrowBoxHtml: the box is 14px and sits over the button\'s corner, where a press reaches it', () => {
  const html = arrowLib.arrowBoxHtml('l', 't')
  assert.match(html, /pointer-events:auto;position:absolute;right:-4px;bottom:-4px;/)
  assert.match(html, /width:14px;height:14px;/)
})

test('arrowMenuCss: the ::after grows the arrow outward to the minimum target size, the same on every side', () => {
  assert.equal(arrowLib.MIN_TARGET_PX, 24)
  const css = arrowLib.arrowMenuCss('.x [data-role="menu"]', '#m')
  assert.equal(css.split('\n')[0], '.x [data-role="menu"]::after { content: \'\'; position: absolute; inset: -5px; }')
})

test('the closed hook runs once on each way the menu closes, and not when no menu was open', () => {
  const t = setup()
  t.buttonMenu.close()
  assert.equal(t.calls.closed, 0)
  const closers = {
    Escape: () => fire(t.body, 'keydown', { key: 'Escape' }),
    resize: () => fire(t.window, 'resize'),
    'outside press': () => fire(t.outside, 'pointerdown', { pointerType: 'mouse', button: 0 }),
    'arrow toggle': () => fire(t.arrow, 'click'),
    close: () => t.buttonMenu.close(),
    // release hands the menu back still on the page; the script removes it
    release: () => t.buttonMenu.release().remove(),
    blur: () => fire(t.window, 'blur')
  }
  let expected = 0
  for (const [name, closeIt] of Object.entries(closers)) {
    fire(t.arrow, 'click')
    assert.equal(t.calls.closed, expected, `${name}: not before the close`)
    closeIt()
    expected += 1
    assert.equal(t.state(), 'closed', name)
    assert.equal(t.calls.closed, expected, name)
  }
})
