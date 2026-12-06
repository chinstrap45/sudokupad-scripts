'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { scriptFiles, scriptSource } = require('../script-registry.js')

const LIST = path.join(__dirname, '..', 'docs', 'sudokupad-changes.md')
const KINDS = ['replaces', 'writes']

// The receivers a script writes SudokuPad members through: the app, its puzzle, and the pen and letter tools.
const WRITE_RECEIVER = String.raw`(?:Framework\.)?app(?:\.puzzle)?|puzzle|tool|ToolLetter\.tool|ToolPen\.tool|swapped\.tool`
const code = (source) => source.split('\n').filter((line) => !/^\s*(?:\/\/|\*|\/\*)/.test(line)).join('\n')

// Each SudokuPad member a script's code changes, as `<kind>:<member>`: a method put through `.wrap(owner, 'method'`, or a member
// assigned directly (`app.puzzle.inGroup = true`, or `puzzle.undoStack.length = 0` for a stack emptied in place).
function changesIn (source) {
  const found = new Set()
  for (const [, method] of code(source).matchAll(/\.wrap\(\s*[^,]+?,\s*'(\w+)'/g)) found.add(`replaces:${method}`)
  for (const [, member] of code(source).matchAll(new RegExp(String.raw`\b(?:${WRITE_RECEIVER})\.(\w+)(?:\.length)? = (?!=)`, 'g'))) found.add(`writes:${member}`)
  return [...found].sort()
}

// The checked-in list's rows, as `<script>|<kind>:<member>`; a row whose kind is neither of KINDS, or whose owner or reason is empty, throws.
function listedChanges (markdown) {
  const rows = markdown.split('\n').filter((line) => line.startsWith('| `'))
  return rows.map((row) => {
    const [script, owner, member, kind, reason] = row.split('|').slice(1, -1).map((cell) => cell.trim().replace(/^`|`$/g, ''))
    if (!KINDS.includes(kind) || !owner || !reason) throw new Error(`bad row in docs/sudokupad-changes.md: ${row}`)
    return `${script}|${kind}:${member}`
  }).sort()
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

test('listedChanges reads the table rows and refuses a row with no reason', () => {
  const row = '| `pen-tool-extras.user.js` | pen tool | `clickCell` | replaces | Marks a cell. |'
  assert.deepEqual(listedChanges(`| Script | Owner |\n|---|---|\n${row}\nprose`), ['pen-tool-extras.user.js|replaces:clickCell'])
  assert.throws(() => listedChanges('| `a.user.js` | pen tool | `x` | replaces |  |'), /bad row/)
})

test('docs/sudokupad-changes.md lists every SudokuPad member a script replaces or writes, and none a script does not', () => {
  const listed = new Set(listedChanges(fs.readFileSync(LIST, 'utf8')))
  const made = new Set(scriptFiles().flatMap((file) => changesIn(scriptSource(file)).map((change) => `${file}|${change}`)))
  assert.deepEqual([...made].filter((change) => !listed.has(change)).sort(), [], 'a script changes SudokuPad where the list does not say so')
  assert.deepEqual([...listed].filter((change) => !made.has(change)).sort(), [], 'the list names a change no script makes')
})
