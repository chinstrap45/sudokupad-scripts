'use strict'
// UI Tweaks putting pasted rows into a draft, and the settings dialog's declared needs in every script's settings feature.
// Blind to real SudokuPad: the Framework calls, rendering and undo. The live suites cover them on sudokupad.app: settings-copy-paste and settings-shell (Copy, Paste and
// the dialog shell once per migrated script) and each script's own dialog suite.
const test = require('node:test')
const assert = require('node:assert/strict')
const { join } = require('node:path')

const ROOT = join(__dirname, '..')
const SCRIPTS = ['adjustable-grid-labels', 'auto-rules-resizer', 'color-by-digit', 'dark-page', 'pen-tool-extras', 'text-anywhere', 'ui-tweaks']
const scripts = Object.fromEntries(SCRIPTS.map((name) => [name, require(join(ROOT, `${name}.user.js`))]))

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
