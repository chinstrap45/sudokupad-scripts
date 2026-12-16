'use strict'
// How the modules of src/ fit together, read off their text: how a script starts, who holds the guard, what an entry file exports and in which direction modules import.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { SOURCE_FOLDERS } = require('../script-registry.js')

const ROOT = path.join(__dirname, '..')
const modulesOf = (folder) => fs.readdirSync(path.join(ROOT, folder)).filter((f) => f.endsWith('.js')).map((f) => `${folder}/${f}`)
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8')
const entryOf = (folder) => `${folder}/${path.basename(folder)}.js`
const folders = Object.values(SOURCE_FOLDERS)

// What each `import` or `export ... from` statement names, a JSDoc type's `import()` not among them.
const importsOf = (file) => [...read(file).matchAll(/^import '([^']+)'|^(?:import|export)\b[^'\n]*(?:\n[^'\n]*)*?from '([^']+)'/gm)]
  .map((m) => path.join(path.dirname(file), m[1] ?? m[2]))

test('every entry file starts its script through a wait of lib/boot.js, and writes no boot of its own', () => {
  for (const folder of folders) {
    const source = read(entryOf(folder))
    assert.match(source, /^(?:onSudokuPad|onDocumentReady|inBrowser)\(/m, entryOf(folder))
    assert.doesNotMatch(source, /DOMContentLoaded'|readyState|typeof document/, entryOf(folder))
  }
})

test('no module keeps the guard, or anything made from it, in an exported `let` for another to fill and read', () => {
  const slots = folders.flatMap(modulesOf).flatMap((file) => [...read(file).matchAll(/^export let (\w+)/gm)].map((m) => `${file}: ${m[1]}`))
  // Pen Tool Extras' pen state: what the pointer and the pickers last did, which the module that sets it owns.
  assert.deepEqual(slots.sort(), [
    'src/pen-tool-extras/colors.js: active', 'src/pen-tool-extras/colors.js: endPenEditMode',
    'src/pen-tool-extras/pen-tool.js: lastButton', 'src/pen-tool-extras/pen-tool.js: lentPen'
  ])
})

test('no modules of one script import each other in a ring', () => {
  for (const folder of folders) {
    const files = modulesOf(folder)
    const done = new Set()
    const walk = (file, trail) => {
      assert.ok(!trail.includes(file), `an import ring: ${[...trail.slice(trail.indexOf(file)), file].join(' -> ')}`)
      if (done.has(file) || !files.includes(file)) return
      importsOf(file).forEach((next) => walk(next, [...trail, file]))
      done.add(file)
    }
    files.forEach((file) => walk(file, []))
  }
})

test('no entry file exports a lib/ name: a test reads lib/ itself', () => {
  for (const folder of folders) {
    const source = read(entryOf(folder))
    const fromLib = [...source.matchAll(/^import \{([^}]*)\} from '\.\.\/\.\.\/lib\//gm)].flatMap((m) => m[1].split(',').map((n) => n.trim()))
    const exported = [...source.matchAll(/^export \{([^}]*)\}(?! from)/gm)].flatMap((m) => m[1].split(',').map((n) => n.trim()))
    assert.deepEqual(exported.filter((name) => fromLib.includes(name)), [], entryOf(folder))
    assert.doesNotMatch(source, /^export [^\n]*from '\.\.\/\.\.\/lib\//m, entryOf(folder))
  }
})
