'use strict'
// Spec #1618's closing check: one pass over the spec's acceptance at the `npm test` seam.
// Blind to: real SudokuPad (the Framework calls, rendering, undo), which `live/auto-color-cells/` covers on the recording, and a real
// Tampermonkey's scheduled update, which only Chris's own install after the promotion to `main` shows.
require('./fake-page-storage.js')
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { fakeStore } = require('./fake-store.js')
const { startingMode, storedMode, pressedMode, buttonLabel, pastedSettings, READERS, withUpgradedMode } = require('../auto-color-cells.user.js')

const root = path.join(__dirname, '..')
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8')
const header = (file) => Object.fromEntries([...read(file).matchAll(/^\/\/ @(\w+)\s+(.*)$/gm)].map((m) => [m[1], m[2].trim()]))
const ticks = (on, cell, digit) => ({ on, cell, digit })
const ON = { on: true }
const OFF = { on: false }

test('stories 1-4: Cell and Both stay on, Digit and Off read as off, from ticks, the mode word and auto mode', () => {
  assert.deepEqual(startingMode(ticks(true, true, false), null, null), ON)
  assert.deepEqual(startingMode(ticks(true, true, true), null, null), ON)
  assert.deepEqual(startingMode(ticks(true, false, true), null, null), OFF)
  assert.deepEqual(startingMode(ticks(false, true, false), null, null), OFF)
  /** @type {[string, { on: boolean }][]} */
  const words = [['cell', ON], ['both', ON], ['digit', OFF], ['off', OFF]]
  for (const [word, mode] of words) assert.deepEqual(startingMode(null, word, null), mode, word)
  assert.deepEqual(startingMode(null, null, true), ON)
  assert.deepEqual(startingMode(null, null, false), OFF)
})

test('story 1: saved profiles with digitActive and useDigitColors: false still load on, with no mode saved', () => {
  const profiles = { profiles: [{ name: 'A', groups: [{ key: 'a', digits: ['1'] }] }], active: 0, digitActive: 0, useDigitColors: false }
  const store = fakeStore({ ColorByDigit_profiles: profiles })
  assert.deepEqual(storedMode(store), ON)
})

test('story 5: the press turns the mode on or off, and the tooltip says On or Off', () => {
  assert.deepEqual(pressedMode(OFF), ON)
  assert.deepEqual(pressedMode(ON), OFF)
  assert.equal(buttonLabel('on'), 'Auto Color Cells: On')
  assert.equal(buttonLabel('off'), 'Auto Color Cells: Off')
})

test('story 8: an old paste with ticks, a mode word, digitActive or useDigitColors is accepted and gives on/off', () => {
  const paste = (data) => pastedSettings(JSON.stringify(data), READERS, withUpgradedMode)
  const two = { profiles: [{ name: 'A', groups: [{ key: 'a', digits: ['1'] }] }, { name: 'B', groups: [{ key: 'b', digits: ['2'] }] }], active: 0 }
  assert.equal(paste({ ColorByDigit_ticks: ticks(true, true, true) }).skipped, 0)
  assert.deepEqual(paste({ ColorByDigit_profiles: two, ColorByDigit_mode: 'digit' }).values.ColorByDigit_ticks, OFF)
  assert.deepEqual(paste({ ColorByDigit_profiles: two, ColorByDigit_mode: 'both' }).values.ColorByDigit_ticks, ON)
  assert.equal(paste({ ColorByDigit_profiles: { ...two, digitActive: 1, useDigitColors: false } }).skipped, 0)
})

test('the digit coloring is gone: no conflict circle layer in the script or in Adjustable Grid Labels', () => {
  assert.doesNotMatch(read('auto-color-cells.user.js'), /color-by-digit-circles|digitActive =|useDigitColors: true/)
  assert.doesNotMatch(read('adjustable-grid-labels.user.js'), /color-by-digit-circles/)
})

test('story 9: the new file installs as Auto Color Cells, and the old address is a handover naming it', () => {
  const now = header('auto-color-cells.user.js')
  const old = header('color-by-digit.user.js')
  assert.equal(now.name, 'SudokuPad Auto Color Cells')
  assert.equal(old.name, ['SudokuPad', 'Color', 'by', 'Digit'].join(' '))
  assert.equal(old.namespace, now.namespace)
  for (const h of [now, old]) {
    assert.match(h.updateURL, /\/main\/auto-color-cells\.user\.js$/)
    assert.match(h.downloadURL, /\/main\/auto-color-cells\.user\.js$/)
  }
  assert.match(read('auto-color-cells.user.js'), /const SCRIPT_ID = 'color-by-digit'/)
})

test('stories 10-11: the site, the copy labels and other scripts name Auto Color Cells', () => {
  assert.match(read('site/index.html'), /Auto Color Cells/)
  assert.match(read('site/auto-color-cells.html'), /Auto Color Cells/)
  assert.ok(!fs.existsSync(path.join(root, 'site/color-by-digit.html')))
  assert.match(read('lib/settings-dialog.js'), /ColorByDigit_: 'Auto Color Cells'/)
  assert.match(read('ui-tweaks.user.js'), /ColorByDigit_: 'Auto Color Cells'|Auto Color Cells/)
})
