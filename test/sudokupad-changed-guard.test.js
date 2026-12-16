'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const { join } = require('node:path')
const { runOnBrokenSudokuPad, failEachDialogListener, openSettingsDialog, SudokuPadChanged } = require('./broken-sudokupad.js')
const { guardId, scriptFiles, savesSettings } = require('../script-registry.js')
const { startScript } = require('./unit-start.js')
const { fakeClaimDocument } = require('./fake-press.js')
const { lackingInternals } = require('../lib/sudokupad.js')
const ROOT = join(__dirname, '..')

const SCRIPTS = scriptFiles()

// The second test is run: each script starts on a stand-in page, SudokuPad then changes so that every call into it throws, and every
// way back into the script is taken (broken-sudokupad.js). Blind to what that file's head names (a path behind a state the stand-in never takes,
// and the methods a script wraps), and to real SudokuPad: the bar, the console and each script's other features after a missing internal are
// `npm run test:live`'s (`live/*/*-guard.live.mjs` and the rest).
test('every script names each of its features and holds back every feature that needs SudokuPad on a page with none', () => {
  for (const file of SCRIPTS) {
    const { FEATURES } = require(join(ROOT, file))
    for (const [name, { label }] of Object.entries(FEATURES)) assert.equal(typeof label, 'string', `${file} ${name}`)
    // A page with no SudokuPad holds back every feature that names an internal.
    const required = Object.keys(FEATURES).filter((name) => Object.keys(FEATURES[name].needs).length > 0).sort()
    assert.deepEqual([...lackingInternals(FEATURES, {}).values()].flat().sort(), required, file)
  }
})

test('no script calls SudokuPad outside a feature\'s guard: when SudokuPad changes, no throw from it reaches the page', () => {
  let taken = 0
  for (const file of SCRIPTS) {
    const { FEATURES } = require(join(ROOT, file))
    // The id the script hands its guard, which starts each of its warnings.
    const script = guardId(readFileSync(join(ROOT, file), 'utf8'))
    const run = runOnBrokenSudokuPad(join(ROOT, file), FEATURES)
    assert.deepEqual(run.startupEscaped.map(({ where, error }) => `${where}: ${error}`), [], `${file} on a working SudokuPad`)
    // The guard's startup catch turns a throw at startup into a warning, so one on the working page fails here as an escaped throw would.
    assert.deepEqual(run.startupWarnings.filter((warning) => warning.startsWith(`${script}: startup skipped`)), [], `${file} on a working SudokuPad`)
    // A SudokuPad call outside a guard throws SudokuPad's own error, or a TypeError on a member that is gone; a stand-in value no real
    // page would hand a listener (an empty color input) can make a script's own code throw, which is not what this counts.
    const fromSudokuPad = run.escaped.filter(({ error }) => error instanceof SudokuPadChanged || error.name === 'TypeError')
    assert.deepEqual(fromSudokuPad.map(({ where, error }) => `${where}: ${error}`), [], file)
    for (const warning of run.warnings) assert.ok(warning.startsWith(`${script}: `), warning)
    taken += run.taken
  }
  // The scripts were reached after the change: their listeners, timers and the callbacks they handed SudokuPad.
  assert.ok(taken >= 100, `${taken} ways back in`)
})

// Auto Color Cells reads its saved profiles while it builds the dialog, so it gets a SudokuPad with nothing saved.
const nothingSaved = { 'auto-color-cells.user.js': (roots) => { roots.Framework.getData = () => null } }

test('every listener a script adds to its settings dialog as it opens runs under the guard: a throw in one stays in the script and closes the dialog', () => {
  const reached = {}
  for (const file of SCRIPTS) {
    const runs = failEachDialogListener(join(ROOT, file), require(join(ROOT, file)).FEATURES, nothingSaved[file])
    for (const { where, escaped, closes } of runs) {
      assert.deepEqual(escaped.map(({ error }) => String(error)), [], `${file}: ${where}`)
      assert.equal(closes, 1, `${file}: ${where}`)
    }
    reached[file] = runs.length
  }
  // Auto Rules Resizer's and Progress Backup's dialogs add no listener of their own.
  assert.deepEqual(Object.keys(reached).filter((file) => reached[file] === 0), ['auto-rules-resizer.user.js', 'progress-backup.user.js'])
})

test('a throw in any script\'s Restore defaults stays in the script and closes the dialog', () => {
  // A dialog that saves no setting has no Restore defaults.
  for (const file of SCRIPTS.filter(savesSettings)) {
    const { buttons, take, escaped, closes, document } = openSettingsDialog(join(ROOT, file), require(join(ROOT, file)).FEATURES, nothingSaved[file])
    escaped.splice(0)
    // Once, for the shell's own read of the dialog: the guard's notice bar reads the page after it.
    const getElementById = document.getElementById
    document.getElementById = () => { document.getElementById = getElementById; throw new Error('the page changed') }
    const restore = buttons.find(({ content }) => content === 'Restore defaults')
    take({ where: 'Restore defaults', on: 'dialog', fn: restore.handler })
    assert.deepEqual(escaped.map(({ error }) => String(error)), [], file)
    assert.equal(closes(), 1, file)
  }
})

// The notice bar and the settings dialog's off-note both say a part is "off because SudokuPad changed", in the same words; each lib's own test pins its full line.
test('the notice bar and the dialog off-note use one wording for off because SudokuPad changed', () => {
  const texts = []
  const element = () => ({ style: {}, setAttribute () {}, addEventListener () {}, append () {}, remove () {}, get textContent () { return '' }, set textContent (text) { texts.push(text) } })
  const document = { createElement: element, head: { appendChild () {} }, body: { append () {} }, documentElement: { outerHTML: '' }, getElementById: () => null }
  startScript('../dark-page.user.js', { document, window: {}, Framework: { getData () { throw new Error('gone') } } })
  const bar = texts.map((text) => / (?:is|are) (off because .*)\.$/.exec(text)).find(Boolean)
  Object.assign(globalThis, { Framework: {}, document: fakeClaimDocument() })
  const { setOffNote } = /** @type {Record<string, any>} */ (require('../lib/settings-dialog.js'))
  const note = {}
  setOffNote({ querySelector: () => note }, ['marks'])
  assert.ok(bar, 'the bar is shown')
  assert.equal(note.textContent.toLowerCase(), `${bar[1].toLowerCase()}: marks`)
})
