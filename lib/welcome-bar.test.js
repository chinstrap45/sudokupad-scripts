'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { loadLib } = require('../test/load-lib.js')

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
      remove () { bars.splice(bars.indexOf(this), 1) }
    }
  }
  const { offerWelcomeBar } = loadLib(['welcome-bar'], ['offerWelcomeBar'], {
    document: { createElement: element },
    window: { addEventListener () {}, removeEventListener () {} },
    writeStyle () {},
    noticeHost: () => ({ append: (bar) => bars.push(bar) }),
    dismissButton: element,
    SETTINGS_SECTION: { label: 'Section' },
    NOTICE_BAR_CSS: '',
    SUDOKUPAD_PURPLE: '',
    CONTROL_HOVER: ''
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
  assert.equal(bars[0].children[0].textContent, 'Demo is on. Its options: Settings › Section › Demo')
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
