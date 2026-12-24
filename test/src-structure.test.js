'use strict'
// How the modules of src/ fit together, read off their syntax trees: how a script starts, who holds the guard, what an entry file exports, in which direction modules import and whether every test/live destructure of a built script names a real export.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { parse } = require('acorn')
const { SOURCE_FOLDERS, entryIn } = require('../script-registry.js')

const ROOT = path.join(__dirname, '..')
const modulesOf = (folder) => fs.readdirSync(path.join(ROOT, folder)).filter((f) => f.endsWith('.js')).map((f) => `${folder}/${f}`)
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8')
const folders = Object.values(SOURCE_FOLDERS)
const BOOT_WAITS = new Set(['onSudokuPad', 'onDocumentReady', 'inBrowser'])

/** @param {string} file @param {'module' | 'script'} [sourceType] */
const astOf = (file, sourceType = 'module') => parse(read(file), { ecmaVersion: 'latest', sourceType })
const resolved = (fromFile, specifier) => path.join(path.dirname(fromFile), specifier)
const isLibPath = (file) => file === 'lib' || file.startsWith('lib/')
/** @param {import('acorn').Identifier | import('acorn').Literal} node */
const idName = (node) => node.type === 'Identifier' ? node.name : String(node.value)

function importsOf (file) {
  const out = []
  for (const node of astOf(file).body) {
    if ((node.type === 'ImportDeclaration' || node.type === 'ExportNamedDeclaration' || node.type === 'ExportAllDeclaration') && node.source) {
      out.push(resolved(file, String(node.source.value)))
    }
  }
  return out
}

function filesUnder (dir, pattern) {
  const out = []
  const walk = (rel) => {
    for (const entry of fs.readdirSync(path.join(ROOT, rel), { withFileTypes: true })) {
      const next = `${rel}/${entry.name}`
      if (entry.isDirectory()) walk(next)
      else if (pattern.test(entry.name)) out.push(next)
    }
  }
  walk(dir)
  return out.sort()
}

// Local names in `file` that come from `lib/` directly or through re-exports in sibling `src/` modules.
function libBoundExports (file, cache = new Map(), visiting = new Set()) {
  if (cache.has(file)) return cache.get(file)
  if (visiting.has(file)) return new Set()
  visiting.add(file)
  const ast = astOf(file)
  const fromLib = new Set()
  for (const node of ast.body) {
    if (node.type !== 'ImportDeclaration') continue
    const target = resolved(file, String(node.source.value))
    if (isLibPath(target)) {
      for (const spec of node.specifiers) fromLib.add(spec.local.name)
    } else if (target.startsWith('src/')) {
      const targetLib = libBoundExports(target, cache, visiting)
      for (const spec of node.specifiers) {
        if (spec.type === 'ImportSpecifier' && targetLib.has(idName(spec.imported))) fromLib.add(spec.local.name)
        else if (spec.type === 'ImportNamespaceSpecifier' && targetLib.size > 0) fromLib.add(spec.local.name)
      }
    }
  }
  const exportedFromLib = new Set()
  for (const node of ast.body) {
    if (node.type === 'ExportNamedDeclaration') {
      if (node.source) {
        const target = resolved(file, String(node.source.value))
        const targetLib = isLibPath(target) ? null : (target.startsWith('src/') ? libBoundExports(target, cache, visiting) : new Set())
        for (const spec of node.specifiers) {
          if (targetLib === null || targetLib.has(idName(spec.local))) exportedFromLib.add(idName(spec.exported))
        }
      } else {
        for (const spec of node.specifiers) {
          if (fromLib.has(idName(spec.local))) exportedFromLib.add(idName(spec.exported))
        }
      }
    } else if (node.type === 'ExportAllDeclaration') {
      const target = resolved(file, String(node.source.value))
      if (isLibPath(target)) exportedFromLib.add(`*:${target}`)
      else if (target.startsWith('src/')) for (const name of libBoundExports(target, cache, visiting)) exportedFromLib.add(name)
    }
  }
  visiting.delete(file)
  cache.set(file, exportedFromLib)
  return exportedFromLib
}

test('every entry file starts its script through a wait imported from lib/boot.js, and writes no boot of its own', () => {
  for (const folder of folders) {
    const file = entryIn(folder)
    const source = read(file)
    const ast = astOf(file)
    const importedWaits = new Set()
    for (const node of ast.body) {
      if (node.type !== 'ImportDeclaration') continue
      if (resolved(file, String(node.source.value)) !== 'lib/boot.js') continue
      for (const spec of node.specifiers) {
        if (spec.type === 'ImportSpecifier' && BOOT_WAITS.has(idName(spec.imported))) importedWaits.add(spec.local.name)
      }
    }
    const callsWait = ast.body.some((node) => node.type === 'ExpressionStatement' && node.expression.type === 'CallExpression' && node.expression.callee.type === 'Identifier' && importedWaits.has(node.expression.callee.name))
    assert.equal(callsWait, true, `${file} imports and calls a wait of lib/boot.js`)
    assert.doesNotMatch(source, /DOMContentLoaded|readyState|typeof document/, file)
  }
})

test('no module keeps the guard, or anything made from it, or any page state, in an exported `let` for another to fill and read', () => {
  const slots = []
  for (const file of folders.flatMap(modulesOf)) {
    for (const node of astOf(file).body) {
      if (node.type !== 'ExportNamedDeclaration' || node.declaration?.type !== 'VariableDeclaration' || node.declaration.kind !== 'let') continue
      for (const decl of node.declaration.declarations) {
        if (decl.id.type === 'Identifier') slots.push(`${file}: ${decl.id.name}`)
      }
    }
  }
  assert.deepEqual(slots.sort(), [])
})

test('Pen Tool Extras keeps its settings in force on the runtime, so settings.js holds no instance of them', () => {
  assert.doesNotMatch(read('src/pen-tool-extras/settings.js'), /\binForce\b\s*=/)
  assert.match(read('src/pen-tool-extras/runtime.js'), /\binForce: settingDefaults\(\)/)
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

test('no entry file exports a lib/ name, directly or through another src/ module: a test reads lib/ itself', () => {
  for (const folder of folders) {
    const file = entryIn(folder)
    assert.deepEqual([...libBoundExports(file)].sort(), [], file)
  }
})

// The script file name a `require(...)` or `createRequire(...)(...)` call loads when it is in SOURCE_FOLDERS, or null.
function requiredScript (node) {
  if (!node || node.type !== 'CallExpression' || node.arguments.length !== 1) return null
  const arg = node.arguments[0]
  const { callee } = node
  const isRequire = callee.type === 'Identifier' && callee.name === 'require'
  const isCreateRequire = callee.type === 'CallExpression' && callee.callee.type === 'Identifier' && callee.callee.name === 'createRequire'
  if (!isRequire && !isCreateRequire) return null
  // A test reads a script as `require(entryOf('<name>.user.js'))`, or as `require('<name>.user.js')` naming the built file itself.
  const named = arg.type === 'CallExpression' && arg.callee.type === 'Identifier' && arg.callee.name === 'entryOf' && arg.arguments.length === 1 ? arg.arguments[0] : arg
  if (named.type !== 'Literal' || typeof named.value !== 'string') return null
  const base = path.basename(named.value)
  return base in SOURCE_FOLDERS ? base : null
}

test('every test and live file that destructures a built script reads only names that script exports', () => {
  const exportsByScript = Object.fromEntries(Object.keys(SOURCE_FOLDERS).map((file) => [file, new Set(Object.keys(require(path.join(ROOT, file))))]))
  const missing = []
  let checked = 0
  const files = [...filesUnder('test', /\.m?js$/), ...filesUnder('live', /\.m?js$/)]
  for (const file of files) {
    const sourceType = file.endsWith('.mjs') ? 'module' : 'script'
    let ast
    try { ast = astOf(file, sourceType) } catch { ast = astOf(file, 'module') }
    const aliases = new Map()
    const checkObjectPattern = (pattern, scriptFile) => {
      for (const prop of pattern.properties) {
        if (prop.type !== 'Property' || prop.computed || prop.key.type !== 'Identifier') continue
        checked++
        if (!exportsByScript[scriptFile].has(prop.key.name)) missing.push(`${file}: ${scriptFile} has no export ${prop.key.name}`)
      }
    }
    const visit = (node) => {
      if (!node || typeof node !== 'object') return
      if (node.type === 'VariableDeclarator' && node.init) {
        const direct = requiredScript(node.init)
        const aliased = !direct && node.init.type === 'Identifier' ? aliases.get(node.init.name) : null
        const scriptFile = direct ?? aliased
        if (scriptFile) {
          if (node.id.type === 'Identifier') aliases.set(node.id.name, scriptFile)
          else if (node.id.type === 'ObjectPattern') checkObjectPattern(node.id, scriptFile)
        }
      }
      for (const value of Object.values(node)) {
        if (Array.isArray(value)) value.forEach(visit)
        else if (value && typeof value.type === 'string') visit(value)
      }
    }
    visit(ast)
  }
  assert.deepEqual(missing, [])
  assert.ok(checked > 0, 'no name read from a built script was checked, so the test checks nothing')
})
