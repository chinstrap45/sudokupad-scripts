'use strict'
require('./fake-page-storage.js')
const test = require('node:test')
const assert = require('node:assert/strict')
const { createNoteView } = require('../src/text-anywhere/note-view.js')

// #1926: every probe element readRootColor adds makes the browser work out the page's styles, so reading the pen colors on every zoom step and pan step was slow on a big board.
function pageWithProbes () {
  const page = { probes: 0, darkColor: '#000000' }
  const scope = /** @type {any} */ (globalThis)
  scope.window = {
    getComputedStyle: (el) => ({
      getPropertyValue: (name) => (name === '--dark-page-color' ? page.darkColor : '#f00'),
      color: 'rgb(255, 0, 0)'
    })
  }
  scope.document = {
    documentElement: {},
    body: { appendChild () {} },
    createElement: () => {
      page.probes++
      return { style: { set color (v) { this.c = v }, get color () { return this.c } }, remove () {} }
    }
  }
  return page
}

test('shadeKey reads the pen colors once until the page\'s styles change, not on every call', () => {
  const page = pageWithProbes()
  const view = createNoteView(/** @type {any} */ ({ state: {} }))
  const first = view.shadeKey()
  const probes = page.probes
  assert.ok(probes > 0, 'the first call reads the pen colors')
  assert.equal(view.shadeKey(), first)
  assert.equal(page.probes, probes, 'a second call adds no probe')
  view.forgetPenColors()
  view.shadeKey()
  assert.equal(page.probes, probes * 2, 'a change of the page\'s styles has them read again')
})

test('shadeKey is empty without Dark Page and reads no pen color then', () => {
  const page = pageWithProbes()
  page.darkColor = ''
  const view = createNoteView(/** @type {any} */ ({ state: {} }))
  assert.equal(view.shadeKey(), '')
  assert.equal(page.probes, 0)
})
