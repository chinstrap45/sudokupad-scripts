'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { scriptFiles, ownCode, libsOf } = require('../script-registry.js')

const LIST = path.join(__dirname, '..', 'docs', 'sudokupad-changes.md')
const KINDS = ['replaces', 'writes']

const WRITE_RECEIVER = String.raw`(?:Framework\.)?app(?:\.puzzle)?|puzzle|tool|ToolLetter\.tool|ToolPen\.tool|feature`
const WRITE = new RegExp(String.raw`\b(?:${WRITE_RECEIVER})\.(\w+)(?:\.length)? (?:\|\||&&|\?\?|[-+*/])?= `, 'g')
const REPLACE_CALLS = [
  { call: /\.wrap\(/g, named: /\.wrap\(\s*[^,]+?,\s*['"](\w+)['"]/g },
  { call: /(?<!function )\bwithOwnProperty\(/g, named: /\bwithOwnProperty\(\s*[^,]+?,\s*['"](\w+)['"]/g }
]

// A call whose member is not a quoted name throws, so a change the scan cannot read never passes as none.
function changesIn (source) {
  const body = source.split('\n').filter((line) => !/^\s*(?:\/\/|\*|\/\*)/.test(line)).join('\n')
  const found = new Set()
  for (const { call, named } of REPLACE_CALLS) {
    const members = [...body.matchAll(named)]
    if (members.length !== [...body.matchAll(call)].length) throw new Error(`a ${call.source} call names its member other than as a quoted name`)
    for (const [, member] of members) found.add(`replaces:${member}`)
  }
  for (const [, member] of body.matchAll(WRITE)) found.add(`writes:${member}`)
  return [...found].sort()
}

function listedChanges (markdown) {
  const rows = markdown.split('\n').filter((line) => line.startsWith('| `'))
  const keys = rows.map((row) => {
    const [script, owner, member, kind, reason] = row.split('|').slice(1, -1).map((cell) => cell.trim().replace(/^`|`$/g, ''))
    if (!KINDS.includes(kind) || !owner || !reason) throw new Error(`bad row in docs/sudokupad-changes.md: ${row}`)
    return `${script}|${kind}:${member}`
  })
  const twice = keys.filter((key, at) => keys.indexOf(key) !== at)
  if (twice.length) throw new Error(`docs/sudokupad-changes.md lists a change twice: ${twice.join(', ')}`)
  return keys.sort()
}

test('changesIn finds a wrapped method and a written member, and skips comments', () => {
  const source = [
    "  steps.pages.wrap(tool, 'handleToolExit', function () {})",
    "  coloring.wrap(app.puzzle, 'saveProgress', function () {})",
    '  app.puzzle.inGroup = true',
    '  puzzle.undoStack.length = 0',
    '  if (tool.letterMode === false) return',
    "  // letterKeys.wrap(tool, 'commented', f); tool.skipped = 1",
    '  const copy = other.thing = 3'
  ].join('\n')
  assert.deepEqual(changesIn(source), ['replaces:handleToolExit', 'replaces:saveProgress', 'writes:inGroup', 'writes:undoStack'])
})

test('changesIn finds a swap through withOwnProperty, a compound write and a write to the large puzzle feature', () => {
  const source = [
    "  withOwnProperty(tool, 'getInputRc', () => point, () => tool.clickCell())",
    '  feature.panPos = [0, 0]',
    '  app.puzzle.count += 1',
    '  tool.mode ??= 2',
    '  if (feature.zoomLevel <= 1 || tool.x >= 2) return',
    '  function withOwnProperty (owner, name, value, fn) {}'
  ].join('\n')
  assert.deepEqual(changesIn(source), ['replaces:getInputRc', 'writes:count', 'writes:mode', 'writes:panPos'])
})

test('changesIn throws for a wrap whose member is not a quoted name, rather than reading no change', () => {
  assert.throws(() => changesIn('  feature.wrap(app, name, body)'), /quoted name/)
  assert.throws(() => changesIn('  withOwnProperty(tool, member, 1, fn)'), /quoted name/)
})

test('listedChanges reads the table rows and refuses a row with no reason', () => {
  const row = '| `pen-tool-extras.user.js` | pen tool | `clickCell` | replaces | Marks a cell. |'
  assert.deepEqual(listedChanges(`| Script | Owner |\n|---|---|\n${row}\nprose`), ['pen-tool-extras.user.js|replaces:clickCell'])
  assert.throws(() => listedChanges('| `a.user.js` | pen tool | `x` | replaces |  |'), /bad row/)
  assert.throws(() => listedChanges('| `a.user.js` | pen tool | `x` | rewrites | Why. |'), /bad row/)
  assert.throws(() => listedChanges('| `a.user.js` |  | `x` | writes | Why. |'), /bad row/)
  assert.throws(() => listedChanges(`${row}\n${row}`), /twice/)
})

// A script's own modules and the shared modules it imports: a change a `lib/` module makes is made by each script that imports it. The guard (`sudokupad.js`)
// is left out: its `feature` is its own object, not SudokuPad's.
const codeOf = (file) => [ownCode(file), ...libsOf(file).filter((name) => name !== 'sudokupad').map((name) => fs.readFileSync(path.join(__dirname, '..', 'lib', `${name}.js`), 'utf8'))].join('\n')

test('docs/sudokupad-changes.md lists every SudokuPad member a script replaces or writes, and none a script does not', () => {
  const listed = new Set(listedChanges(fs.readFileSync(LIST, 'utf8')))
  const made = new Set(scriptFiles().flatMap((file) => changesIn(codeOf(file)).map((change) => `${file}|${change}`)))
  assert.deepEqual([...made].filter((change) => !listed.has(change)).sort(), [], 'a script changes SudokuPad where the list does not say so')
  assert.deepEqual([...listed].filter((change) => !made.has(change)).sort(), [], 'the list names a change no script makes')
})
