import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import { SETTINGS_SCRIPTS } from './scripts.mjs'
import { headerField } from '../userscript-header.js'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
// Frozen handovers (AGENTS.md) have no source folder and no live check, and are never edited.
const { HANDOVERS, COMBINED_SCRIPTS, savesSettings, libsOf } = createRequire(import.meta.url)('../script-registry.js')
const FROZEN = Object.keys(HANDOVERS)
const importsSettingsDialog = (file) => libsOf(file).includes('settings-dialog')
const installable = () => readdirSync(ROOT).filter((file) => file.endsWith('.user.js') && !FROZEN.includes(file))
// The Megapack's own dialog saves its switches in Tampermonkey's storage, not a script's settings, and live/puzzle-megapack/ tests it.
const withSettingsTable = () => installable().filter((file) => !COMBINED_SCRIPTS.includes(file))

describe('the live settings-dialog records', () => {
  it('every script that imports lib/settings-dialog.js has a record', () => {
    const importing = withSettingsTable().filter((file) => importsSettingsDialog(file) && savesSettings(file))
    assert.deepEqual(importing.filter((file) => !SETTINGS_SCRIPTS.some((record) => record.file === file)), [])
  })

  it('every record names a script that exists and imports the module', () => {
    assert.deepEqual(SETTINGS_SCRIPTS.map((record) => record.file).filter((file) => !installable().includes(file) || !importsSettingsDialog(file)), [])
  })

  it('every record has what the dialog checks read: its entry, editor, owned-key pattern and typed-out keys', () => {
    for (const record of SETTINGS_SCRIPTS) {
      assert.equal(typeof record.entry, 'string', record.file)
      assert.match(record.editor, /^#/, record.file)
      assert.equal(record.owns instanceof RegExp, true, record.file)
      assert.equal(record.owns.test(record.key) && record.owns.test(record.badKey), true, `${record.file}: its keys are in what it owns`)
      assert.equal(typeof record.open, 'function', record.file)
    }
  })

  it('each record is the script\'s own: its entry is the script\'s @name less SudokuPad', () => {
    const named = (file) => headerField(readFileSync(ROOT + file, 'utf8'), 'name').replace(/^SudokuPad /, '')
    assert.deepEqual(SETTINGS_SCRIPTS.map(({ file, entry }) => [file, entry]), SETTINGS_SCRIPTS.map(({ file }) => [file, named(file)]))
  })
})
