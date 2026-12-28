'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { fakeStore } = require('./fake-store.js')
const { createLooks } = require('../src/text-anywhere/looks.js')
const { LOOKS, dialogDefaults } = require('../src/text-anywhere/saved-looks.js')
const { shadedAgainst } = require('../src/text-anywhere/note-look.js')
const { BOX_PRESETS, boxFill } = require('../lib/note-render.js')

// Text Anywhere's looks over a page with a counted note redraw and slider-row draw.
function page () {
  Object.assign(globalThis, { Framework: { app: { puzzle: { currentPuzzle: {} }, grid: { rows: 9, cols: 9 } } } })
  const count = { redraw: 0, sliderRows: 0, order: [] }
  const state = { look: {}, selected: [], textBox: null, colorSet: { colors: [] }, freshInstall: false }
  const parts = { noteList: { redraw: () => { count.redraw++; count.order.push('redraw') } }, panel: { showSliderRows: () => { count.sliderRows++; count.order.push('rows') }, showPanelValues: () => {} } }
  const deps = /** @type {any} */ ({ boardNotes: { run: (fn) => fn() }, presets: { off: true }, savedData: fakeStore(), state, parts })
  return { looks: createLooks(deps), state, count }
}

test('a Save after Restore defaults draws the notes and the slider rows once', () => {
  const { looks, state, count } = page()
  looks.saveChoices(null, LOOKS, dialogDefaults())
  assert.equal(count.redraw, 1)
  assert.equal(count.sliderRows, 1)
  assert.equal(state.look.boxColor, dialogDefaults().boxColor)
})

test('the slider rows are drawn before the notes, whose redraw shows a slider a look has just shown', () => {
  const { looks, count } = page()
  looks.saveChoices(null, LOOKS, dialogDefaults())
  assert.deepEqual(count.order, ['rows', 'redraw'])
})

test('a Save of one look that draws nothing draws nothing', () => {
  const { looks, count } = page()
  looks.saveChoices(null, LOOKS.filter(({ name }) => name === 'opacity'), { opacity: 50 })
  assert.deepEqual([count.redraw, count.sliderRows], [0, 0])
})

test('each box preset has a fill and a ground, and a color that is no preset is its own', () => {
  const colors = { ink: '#112233', page: '#000000', light: '#ffffff' }
  for (const name of Object.keys(BOX_PRESETS)) {
    assert.match(boxFill(name, '#112233', '#abcdef'), /^(#|color-mix)/, name)
    assert.notEqual(boxFill(name, '#112233'), name)
    assert.notEqual(shadedAgainst({ bg: true }, name, colors), name, name)
  }
  assert.equal(shadedAgainst({ bg: true }, '#123456', colors), '#123456')
  assert.equal(shadedAgainst({ bg: false }, 'white', colors), '#000000')
  assert.equal(shadedAgainst({ bg: true }, 'white', colors), null)
  assert.equal(shadedAgainst({ bg: true }, 'yellow', colors), null)
  assert.equal(shadedAgainst({ bg: true }, 'page', colors), '#000000')
})
