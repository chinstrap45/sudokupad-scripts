'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { loadLib } = require('../test/load-lib.js')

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
    if (token === 'input') return this.tag === 'input'
    if (token.startsWith('#')) return this.id === token.slice(1)
    if (token === '[data-act]') return 'data-act' in this.attrs
    return token === '[data-role="menu"]' && this.attrs['data-role'] === 'menu'
  }

  // `a b`: a node matching `b` with an ancestor matching `a`; a token with no space is the node or an ancestor.
  closest (selector) {
    const tokens = selector.split(' ')
    for (let node = this; node; node = node.parent) {
      if (!node.matches(tokens[tokens.length - 1])) continue
      if (tokens.length === 1) return node
      for (let up = node.parent; up; up = up.parent) if (up.matches(tokens[0])) return node
    }
    return null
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

// A tiny stand-in for the script's guard feature.
const guardFeature = () => ({ thrown: [], bind (fn) { return (...args) => { try { return fn(...args) } catch (error) { this.thrown.push(error) } } }, run (fn) { return this.bind(fn)() } })

function setup () {
  const dom = page()
  const { window, document, button } = dom
  const lib = loadLib(['plain', 'press-claim', 'press-end', 'pointer-session', 'arrow-menu'], ['arrowMenu', 'MENU_BOX_CSS', 'MENU_HOLD_MS'], { window, document })
  const calls = { press: 0, drawn: 0, acted: [] }
  const feature = guardFeature()
  const menus = lib.arrowMenu({
    feature,
    button: '#btn',
    arrow: '[data-role="menu"]',
    menu: '#the-menu',
    pressedClass: 'pressed',
    press: () => { calls.press += 1 },
    draw: (element) => {
      calls.drawn += 1
      if (!element.children.length) {
        element.appendChild(new Node('div', { 'data-act': 'go' }))
        element.appendChild(new Node('input'))
      }
    },
    act: (item) => calls.acted.push(item.attrs['data-act'])
  })
  menus.listen()
  const menu = () => dom.body.children.find((child) => child.id === 'the-menu') || null
  const pressButton = (extra = {}) => fire(button, 'pointerdown', { pointerType: 'mouse', button: 0, clientX: 5, clientY: 5, ...extra })
  const release = (target = button, type = 'pointerup') => fire(target, type, { clientX: 5, clientY: 5 })
  return { ...dom, ...lib, menus, menu, calls, feature, pressButton, release }
}

test('a click on the arrow opens the menu above the button, a second closes it, and the click is taken from the page', () => {
  const t = setup()
  const first = fire(t.arrow, 'click')
  assert.equal(first.defaultPrevented && first.stopped, true)
  assert.equal(t.menu() !== null, true)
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

test('a short press on the button proper does the script\'s own thing, once, on release, and opens no menu', () => {
  const t = setup()
  t.pressButton()
  assert.equal(t.button.classes.has('pressed'), true)
  assert.equal(t.calls.press, 0)
  t.release()
  assert.equal(t.button.classes.has('pressed'), false)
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
  assert.equal(t.menu() !== null, true)
  t.release()
  assert.equal(t.calls.press, 0)
  assert.equal(t.button.classes.has('pressed'), false)
})

test('a press that slides more than 10px off before the hold is over does neither', (context) => {
  context.mock.timers.enable({ apis: ['setTimeout'] })
  const t = setup()
  t.pressButton()
  fire(t.body, 'pointermove', { clientX: 5, clientY: 16 })
  assert.equal(t.button.classes.has('pressed'), false)
  context.mock.timers.tick(t.MENU_HOLD_MS)
  t.release()
  assert.deepEqual([t.menu(), t.calls.press], [null, 0])
})

test('a press that moves 10px or less is still a press', () => {
  const t = setup()
  t.pressButton()
  fire(t.body, 'pointermove', { clientX: 15, clientY: 5 })
  t.release()
  assert.equal(t.calls.press, 1)
})

test('a right click on the button opens the menu once and shows no browser menu; only the left button holds or presses', () => {
  const t = setup()
  t.pressButton({ button: 2 })
  assert.equal(t.button.classes.has('pressed'), false)
  t.release()
  assert.equal(t.calls.press, 0)
  const context = fire(t.button, 'contextmenu')
  assert.equal(context.defaultPrevented, true)
  assert.equal(t.menu() !== null, true)
  const drawn = t.calls.drawn
  fire(t.button, 'contextmenu')
  assert.equal(t.calls.drawn, drawn)
})

test('a right click elsewhere leaves the browser\'s menu alone', () => {
  const t = setup()
  assert.equal(fire(t.outside, 'contextmenu').defaultPrevented, false)
  assert.equal(t.menu(), null)
})

test('a press outside the open menu closes it and is taken from the page, and the click it ends with is dropped', () => {
  const t = setup()
  fire(t.arrow, 'click')
  const press = fire(t.outside, 'pointerdown', { pointerType: 'mouse', button: 0 })
  assert.equal(press.defaultPrevented && press.stopped, true)
  assert.equal(t.menu(), null)
  fire(t.outside, 'pointerup')
  const click = fire(t.outside, 'click')
  assert.equal(click.defaultPrevented, true)
  assert.equal(t.calls.press, 0)
})

test('a press on the button proper while the menu is open only closes it', () => {
  const t = setup()
  fire(t.arrow, 'click')
  t.pressButton()
  t.release()
  assert.deepEqual([t.menu(), t.calls.press], [null, 0])
})

test('a press inside the menu leaves it open, and a press on its input is not prevented while another place in it is', () => {
  const t = setup()
  fire(t.arrow, 'click')
  const [item, input] = t.menu().children
  assert.equal(fire(item, 'pointerdown', { pointerType: 'mouse', button: 0 }).stopped, true)
  assert.equal(t.menu() !== null, true)
  assert.equal(fire(item, 'mousedown').defaultPrevented, true)
  const onInput = fire(input, 'mousedown')
  assert.equal(onInput.defaultPrevented, false)
  assert.equal(onInput.stopped, true)
})

test('a click on a menu item goes to act and no further', () => {
  const t = setup()
  fire(t.arrow, 'click')
  const click = fire(t.menu().children[0], 'click')
  assert.deepEqual(t.calls.acted, ['go'])
  assert.equal(click.defaultPrevented && click.stopped, true)
})

test('Escape closes the menu and goes no further; with no menu it is left alone', () => {
  const t = setup()
  assert.equal(fire(t.body, 'keydown', { key: 'Escape' }).defaultPrevented, false)
  fire(t.arrow, 'click')
  const escape = fire(t.body, 'keydown', { key: 'Escape' })
  assert.equal(escape.defaultPrevented && escape.stopped, true)
  assert.equal(t.menu(), null)
})

test('a key in the menu goes no further than the menu, and a key outside it is left alone', () => {
  const t = setup()
  fire(t.arrow, 'click')
  assert.equal(fire(t.menu().children[1], 'keydown', { key: 'ArrowRight' }).stopped, true)
  assert.equal(fire(t.outside, 'keydown', { key: 'ArrowRight' }).stopped, false)
  assert.equal(t.menu() !== null, true)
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
  assert.equal(t.menu() !== null, true)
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
  assert.equal(t.menu() !== null, true)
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
  assert.equal(t.menu() !== null, true)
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
  t.menus.redraw()
  assert.deepEqual([t.calls.drawn, t.menus.isOpen()], [0, false])
  fire(t.arrow, 'click')
  t.menus.redraw()
  assert.deepEqual([t.calls.drawn, t.menus.isOpen()], [2, true])
})

test('release hands back the menu still on the page, leaves the claim, and a click on the arrow then opens a new one', () => {
  const t = setup()
  fire(t.arrow, 'click')
  const leaving = t.menus.release()
  assert.equal(t.menus.isOpen(), false)
  assert.equal(t.claimed(), undefined)
  assert.equal(leaving.parent !== null, true)
  fire(t.arrow, 'click')
  assert.equal(t.menus.isOpen(), true)
})

test('a handler that throws goes to the guard feature and leaves the page standing', () => {
  const t = setup()
  fire(t.arrow, 'click')
  t.calls.acted.push = () => { throw new Error('boom') }
  fire(t.menu().children[0], 'click')
  assert.equal(t.feature.thrown.length, 1)
})
