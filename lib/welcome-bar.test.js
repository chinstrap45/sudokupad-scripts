import test from 'node:test'
import assert from 'node:assert/strict'
import { offerWelcomeBar, showActionBar } from './welcome-bar.js'
import { NOTICE_HOST_ID } from './sudokupad.js'

function load () {
  const bars = []
  const element = () => {
    const listeners = {}
    return {
      setAttribute () {},
      children: [],
      append (...children) { this.children.push(...children) },
      addEventListener (type, fn) { listeners[type] = fn },
      click: () => listeners.click(),
      style: {},
      remove () { bars.splice(bars.indexOf(this), 1) }
    }
  }
  // The page holds the notice host the module finds by id and a head to take its style; every other name is the module's own.
  const host = element()
  host.append = (bar) => bars.push(bar)
  Object.assign(globalThis, {
    document: { createElement: element, getElementById: (id) => id === NOTICE_HOST_ID ? host : null, head: { appendChild () {} } },
    window: { addEventListener () {}, removeEventListener () {} }
  })
  return { offerWelcomeBar, bars }
}

const feature = (off = false) => ({ off, run: (fn) => { if (!off) fn() }, bind: (fn) => fn })

function offer ({ saved = new Map(), featureOff = false, settingsOff = false } = {}) {
  const { offerWelcomeBar, bars } = load()
  const opened = []
  const store = { getData: (key) => saved.get(key) ?? null, setData: (key, value) => saved.set(key, value) }
  offerWelcomeBar({ script: 'demo', name: 'Demo', store, feature: feature(featureOff), settings: feature(settingsOff), open: () => opened.push('dialog') })
  return { bars, saved, opened }
}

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
  assert.deepEqual([bars.length, [...saved], opened], [0, [['demo-welcome-bar', true]], ['dialog']])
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
