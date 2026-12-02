'use strict'
// UI Tweaks saving an option at its default by removing its key, the settings dialog's declared
// needs in every script's settings feature, savedHex, the store's same-value skip, and the slider step rule and slider row.
// Blind to real SudokuPad: the Framework calls, rendering and undo. The live suites cover them on sudokupad.app: settings-copy-paste and settings-shell (Copy, Paste and
// the dialog shell once per migrated script) and each script's own dialog suite.
const test = require('node:test')
const assert = require('node:assert/strict')
const { join } = require('node:path')
const { loadLib } = require('./load-lib.js')
const { fakeStore } = require('./fake-store.js')

const ROOT = join(__dirname, '..')
const SCRIPTS = ['adjustable-grid-labels', 'auto-rules-resizer', 'color-by-digit', 'dark-page', 'pen-tool-extras', 'text-anywhere', 'ui-tweaks']
const scripts = Object.fromEntries(SCRIPTS.map((name) => [name, require(join(ROOT, `${name}.user.js`))]))
const lib = loadLib(
  ['plain', 'sudokupad', 'color-math', 'slider-keys', 'slider-row', 'write-style', 'store', 'settings-table'],
  ['savedHex', 'onSliderStep', 'sliderRowMarkup', 'saveEnveloped', 'sameValue']
)

test('UI Tweaks saves an option at its default by removing its key, so a later change of the default reaches it', () => {
  const { OPTIONS, DEFAULT_OPTIONS, saveOptions, readOptions } = scripts['ui-tweaks']
  const option = OPTIONS[0]
  const store = fakeStore({ [option.key]: !option.default })
  saveOptions(store, { ...DEFAULT_OPTIONS, [option.id]: !option.default })
  assert.equal(store.getData(option.key), !option.default, 'a value off its default is kept')
  saveOptions(store, DEFAULT_OPTIONS)
  assert.equal(store.getData(option.key), null, 'a value at its default leaves no key')
  assert.deepEqual(readOptions(store), DEFAULT_OPTIONS)
})

test('a paste puts only the pasted rows into a draft, from the pasted values themselves', () => {
  const { OPTIONS, DEFAULT_OPTIONS, pastedOptions } = scripts['ui-tweaks']
  const [first, second] = OPTIONS
  const draft = { ...DEFAULT_OPTIONS, [second.id]: !second.default }
  assert.deepEqual(pastedOptions(draft, { [first.key]: !first.default }), { ...draft, [first.id]: !first.default })
})

// A SudokuPad holding every internal `needs` names, but for `omit`; a leaf takes the least value its kind accepts.
const LEAVES = { function: () => () => {}, array: () => [], integer: () => 0, number: () => 0, object: () => ({}) }
const rootsFor = (needs, omit) => {
  const roots = {}
  for (const [path, kind] of Object.entries(needs)) {
    if (path === omit) continue
    const keys = path.split('.')
    const leaf = keys.pop()
    const owner = keys.reduce((node, key) => (node[key] ??= {}), roots)
    owner[leaf] ??= LEAVES[kind]()
  }
  return roots
}

test('every script\'s settings feature declares the three dialog calls, and a SudokuPad lacking one turns the feature off', () => {
  const NEEDED = ['Framework.addSetting', 'Framework.showDialog', 'Framework.closeDialog']
  for (const [name, { FEATURES, lackingInternals }] of Object.entries(scripts)) {
    const found = Object.entries(FEATURES).find(([, { needs }]) => NEEDED.every((path) => path in needs))
    assert.ok(found, `${name} has a feature declaring ${NEEDED.join(', ')}`)
    const [feature, { needs }] = found
    assert.deepEqual([...lackingInternals({ [feature]: found[1] }, rootsFor(needs))], [], `${name}: complete`)
    for (const path of NEEDED) assert.deepEqual([...lackingInternals({ [feature]: found[1] }, rootsFor(needs, path))], [[path, [feature]]], `${name} without ${path}`)
  }
})

test('savedHex reads a saved #rrggbb in any case, lowercased, and anything else as nothing saved', () => {
  assert.equal(lib.savedHex('#ABCDEF'), '#abcdef')
  assert.equal(lib.savedHex('#abc'), undefined)
  assert.equal(lib.savedHex(null), undefined)
})

test('the store writes nothing for a value already saved as it is', () => {
  const writes = []
  const base = fakeStore({})
  const store = { ...base, getData: (key) => base.getData(key), setData: (key, value) => { writes.push(key); base.setData(key, value) } }
  lib.saveEnveloped(store, 'K', { a: 1 })
  lib.saveEnveloped(store, 'K', { a: 1 })
  assert.deepEqual(writes, ['K'])
  lib.saveEnveloped(store, 'K', { a: 2 })
  assert.deepEqual(writes, ['K', 'K'])
})

test('the slider rule takes a value on the range\'s step grid, and the slider row is one range input, or an empty placeholder when hidden', () => {
  const range = { min: 20, max: 100, step: 5 }
  assert.equal(lib.onSliderStep(range, 35), true)
  assert.equal(lib.onSliderStep(range, 36), false)
  assert.equal(lib.onSliderStep(range, 105), false)
  assert.match(lib.sliderRowMarkup('row', true, { id: 'i', label: 'Opacity', range, value: 35 }), /<input type="range" id="i"[^>]* min="20" max="100" step="5" value="35">/)
  assert.equal(lib.sliderRowMarkup('row', false, { id: 'i', label: 'Opacity', range, value: 35 }), '<div class="row" data-empty></div>')
})
