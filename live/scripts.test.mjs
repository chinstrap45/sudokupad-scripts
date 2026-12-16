import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import { SETTINGS_SCRIPTS } from './scripts.mjs'
import { headerField } from '../userscript-header.js'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
// The frozen handovers (AGENTS.md): each still copies the module in, has no live check of its own, and is never edited.
const { HANDOVERS, NO_SETTINGS_SCRIPTS } = createRequire(import.meta.url)('../script-registry.js')
const FROZEN = Object.keys(HANDOVERS)
const copiesSettingsDialog = (file) => readFileSync(ROOT + file, 'utf8').includes('// <lib:settings-dialog>')
const installable = () => readdirSync(ROOT).filter((file) => file.endsWith('.user.js') && !FROZEN.includes(file))

describe('the live settings-dialog records', () => {
  it('every script that copies in lib:settings-dialog has a record', () => {
    const copying = installable().filter((file) => copiesSettingsDialog(file) && !NO_SETTINGS_SCRIPTS.includes(file))
    assert.deepEqual(copying.filter((file) => !SETTINGS_SCRIPTS.some((record) => record.file === file)), [])
  })

  it('every record names a script that exists and copies the module in', () => {
    assert.deepEqual(SETTINGS_SCRIPTS.map((record) => record.file).filter((file) => !installable().includes(file) || !copiesSettingsDialog(file)), [])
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
