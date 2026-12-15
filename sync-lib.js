'use strict'
// Run after editing lib/: node sync-lib.js
// Each lib/<name>.js is copied into every *.user.js between `// <lib:name>` and `// </lib:name>`, because an installed script is one file.
const fs = require('node:fs')
const path = require('node:path')
const { VERSION_LINE } = require('./userscript-header.js')
const { unmovedScriptFiles } = require('./script-registry.js')
const { asScript } = require('./as-script.js')

const LIB_NAME = '[a-z][a-z0-9-]*'
const OPEN = new RegExp(`^(\\s*)\\/\\/ <lib:(${LIB_NAME})>\\s*$`)
const CLOSE = new RegExp(`^\\s*\\/\\/ <\\/lib:(${LIB_NAME})>\\s*$`)
// A whole block, from its opening marker to the closing one of the same name. Global: matchAll copies it and replace resets lastIndex, so sharing it is safe.
const BLOCK = new RegExp(`\\/\\/ <lib:(${LIB_NAME})>[\\s\\S]*?\\/\\/ <\\/lib:\\1>`, 'g')
const MARKER_WORD = /<\/?lib:/
const RUN = 'node sync-lib.js'
const CONST_VERSION = /^(\s*const VERSION = ')(\d+)\.(\d+)\.(\d+)(')$/m

// A lib file is an ES module and a script's copy is plain statements (as-script.js). The copy is silenced for the linter, scoped to the block, because a
// script that copies only part of a module leaves names of it unused.

const generatedLine = (name) => `// Generated from lib/${name}.js; edit that file and run ${RUN}.`

const blockLines = (name, module, indent) => [
  `${indent}// <lib:${name}>`,
  `${indent}${generatedLine(name)}`,
  `${indent}/* eslint-disable no-unused-vars */`,
  ...asScript(module).replace(/\n$/, '').split('\n').map((line) => line === '' ? '' : indent + line),
  `${indent}/* eslint-enable no-unused-vars */`,
  `${indent}// </lib:${name}>`
]

const ANY_CONST_VERSION = /^\s*const VERSION =/m

function bumpPatch (source) {
  if (!VERSION_LINE.test(source) || (ANY_CONST_VERSION.test(source) && !CONST_VERSION.test(source))) return null
  return [VERSION_LINE, CONST_VERSION].reduce(
    (text, pattern) => text.replace(pattern, (_, head, major, minor, patch, tail) => `${head}${major}.${minor}.${Number(patch) + 1}${tail}`),
    source)
}

const GLOBAL_COMMENT = /\/\*\s*globals?\s([^*]*)\*\//g
const ESCAPE = /[.*+?^${}()|[\]\\]/g

// Names a module reads from other modules, per its `/* global */` comments (ESLint's `name:writable` form included).
const globalNames = (module) => [...module.matchAll(GLOBAL_COMMENT)]
  .flatMap((comment) => comment[1].split(','))
  .map((name) => name.split(':')[0].trim())
  .filter(Boolean)

// Matches the one-declaration-per-line form every lib module uses for a top-level name.
const definesName = (module, name) => new RegExp(`^(?:const|let|var|function\\*?|async function|class) ${name.replace(ESCAPE, '\\$&')}(?![\\w$])`, 'm').test(module)

// The part of a module that runs when the script loads: its top-level statements, less comments, function and class declarations, and any
// statement holding an arrow or `function`, which only runs when called. A statement is a line at column 0 and what is indented after it.
// A load-time use inside such a callback is missed, never invented.
const loadTimeText = (module) => module
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/(^|\s)\/\/.*$/gm, '$1')
  .split(/\n(?=[^\s}\])`])/)
  .filter((statement) => !/^(?:async\s+)?function\b|^class\b|=>|\bfunction\b/.test(statement))
  .join('\n')

const readsAtLoad = (module, name) => new RegExp(`(?<![\\w$.])${name.replace(ESCAPE, '\\$&')}(?![\\w$])`).test(loadTimeText(module))

// A name no other lib module defines is a browser global or the script's own, and is allowed.
function dependencyProblems (copied, readModule, libNames) {
  const problems = []
  copied.forEach((name, at) => {
    for (const used of globalNames(readModule(name))) {
      const owner = libNames.find((other) => other !== name && definesName(readModule(other), used))
      if (owner === undefined) continue
      if (!copied.includes(owner)) problems.push(`lib:${name} reads ${used} from lib:${owner}, which this script does not copy in`)
      else if (copied.indexOf(owner) > at && readsAtLoad(readModule(name), used)) problems.push(`lib:${name} reads ${used} when it loads, from lib:${owner}, which this script copies after it`)
    }
  })
  return problems
}

function syncText (source, readRaw, libNames) {
  const readModule = (name) => { const text = readRaw(name); return text === undefined ? undefined : asScript(text) }
  const lines = source.split('\n')
  const out = []
  const changed = []
  const problems = []
  const copied = []
  for (let i = 0; i < lines.length; i++) {
    const open = OPEN.exec(lines[i])
    if (open === null) {
      if (MARKER_WORD.test(lines[i]) && !CLOSE.test(lines[i])) problems.push(`line ${i + 1}: malformed lib marker`)
      else if (CLOSE.test(lines[i])) problems.push(`line ${i + 1}: closing marker with no opening marker`)
      out.push(lines[i])
      continue
    }
    const [, indent, name] = open
    let end = i + 1
    while (end < lines.length && !CLOSE.test(lines[end]) && !OPEN.test(lines[end])) end++
    const close = end < lines.length ? CLOSE.exec(lines[end]) : null
    if (close === null || close[1] !== name) {
      problems.push(`line ${i + 1}: lib:${name} block is never closed`)
      out.push(lines[i])
      continue
    }
    const module = readModule(name)
    if (module === undefined) {
      problems.push(`line ${i + 1}: no module lib/${name}.js`)
      out.push(...lines.slice(i, end + 1))
    } else {
      const block = blockLines(name, readRaw(name), indent)
      if (block.join('\n') !== lines.slice(i, end + 1).join('\n')) changed.push(name)
      out.push(...block)
      copied.push(name)
    }
    i = end
  }
  problems.push(...dependencyProblems(copied, readModule, libNames))
  if (problems.length > 0) return { text: source, changed: [], problems }
  const text = out.join('\n')
  if (changed.length === 0) return { text, changed, problems }
  const raised = bumpPatch(text)
  if (raised === null) return { text: source, changed: [], problems: ['@version or const VERSION is not X.Y.Z, so the version cannot be raised'] }
  return { text: raised, changed, problems }
}

const LIB_DIR = path.join(__dirname, 'lib')
const readLib = (name) => {
  const file = path.join(LIB_DIR, `${name}.js`)
  return fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : undefined
}
const libNamesOnDisk = () => fs.readdirSync(LIB_DIR).filter((f) => f.endsWith('.js') && !f.endsWith('.test.js')).map((f) => f.slice(0, -3)).sort()
const libBlockNames = (source) => [...source.matchAll(BLOCK)].map((match) => match[1])
const withoutLibBlocks = (source) => source.replace(BLOCK, '')
// Every line of a block emptied, so a line number still names the same line.
const blankLibBlocks = (source) => source.replace(BLOCK, (block) => block.replace(/[^\n]/g, ''))

if (require.main === module) {
  let failed = false
  for (const file of unmovedScriptFiles()) {
    const page = path.join(__dirname, file)
    const { text, changed, problems } = syncText(fs.readFileSync(page, 'utf8'), readLib, libNamesOnDisk())
    for (const problem of problems) { console.error(`${file}: ${problem}`); failed = true }
    if (changed.length === 0) continue
    fs.writeFileSync(page, text)
    console.log(`${file}: rewrote ${changed.join(', ')} and raised the version`)
  }
  if (failed) process.exit(1)
}

module.exports = { syncText, readLib, libNamesOnDisk, generatedLine, RUN, libBlockNames, withoutLibBlocks, blankLibBlocks }
