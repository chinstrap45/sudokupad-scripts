// The scripts' one section of SudokuPad's settings dialog, on the recorded SudokuPad: with every script and with each one alone, its
// collapsed state, and the Experimental group in its place when SudokuPad will not take the section.
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { SETTINGS_SCRIPTS } from './scripts.mjs'
import { addScripts, openWith, reloadWith, useBrowser } from './session.mjs'
import { openSettingsDialog, SECTION_LABEL } from './settings.mjs'

const browser = useBrowser()
const FILES = SETTINGS_SCRIPTS.map((script) => script.file)
const ENTRIES = SETTINGS_SCRIPTS.map((script) => script.entry).sort()

const onPage = async (scripts, body, options) => {
  const { context, p, errors } = await openWith(browser(), scripts, options)
  try {
    await body(p)
    assert.deepEqual(errors, [])
  } finally {
    await context.close()
  }
}

// Opens the settings dialog and reads its groups, top to bottom, waiting until the scripts' entries named `entries` are all there: a
// script adds its own a moment after the injection.
const groupsWith = async (p, entries) => {
  await p.waitForFunction((names) => names.every((name) => Framework.settingsOpts.some((o) => o.content === name)), entries)
  const dialog = await openSettingsDialog(p)
  return dialog.locator('.setting-group').evaluateAll((groups) => groups.map((group) => ({
    label: group.querySelector('label').textContent.trim(),
    closed: group.classList.contains('closed'),
    buttons: [...group.querySelectorAll('button')].map((b) => b.textContent.trim()).sort()
  })))
}
const closeSettings = async (p) => {
  await p.keyboard.press('Escape')
  await p.locator('.dialog').waitFor({ state: 'detached' })
}
const pressLabel = (p, label) => p.locator('.dialog .setting-group > label').filter({ hasText: label }).click()
const closedOf = (groups) => Object.fromEntries(groups.map(({ label, closed }) => [label, closed]))

describe('the scripts\' settings section', { concurrency: 4 }, () => {
  it('with every script there is one, open, last and below Experimental, with every script\'s entry', () => onPage(FILES, async (p) => {
    const groups = await groupsWith(p, ENTRIES)
    assert.deepEqual(groups.slice(-2).map(({ label }) => label), ['Experimental', SECTION_LABEL])
    assert.deepEqual(groups.filter(({ label }) => label === SECTION_LABEL), [{ label: SECTION_LABEL, closed: false, buttons: ENTRIES }])
  }))

  for (const { file, entry } of SETTINGS_SCRIPTS) {
    it(`with ${entry} alone it holds that one entry`, () => onPage([file], async (p) => {
      const groups = await groupsWith(p, [entry])
      assert.deepEqual(groups.filter(({ label }) => label === SECTION_LABEL), [{ label: SECTION_LABEL, closed: false, buttons: [entry] }])
    }))
  }

  // The scripts come after Start Puzzle, so with `openedFirst` SudokuPad has already appended its undrawn group when they add theirs.
  for (const openedFirst of [false, true]) {
    it(`collapsed, it alone is collapsed after a reload, and opened again it stays open${openedFirst ? ', when it was added after the settings dialog was opened once' : ''}`, () => onPage([], async (p) => {
      const load = async () => {
        if (openedFirst) {
          await openSettingsDialog(p)
          await closeSettings(p)
        }
        await addScripts(p, FILES)
      }
      await load()
      const before = closedOf(await groupsWith(p, ENTRIES))
      for (const closed of [true, false]) {
        await pressLabel(p, SECTION_LABEL)
        await reloadWith(p, [])
        await load()
        assert.deepEqual(closedOf(await groupsWith(p, ENTRIES)), { ...before, [SECTION_LABEL]: closed })
      }
    }))
  }

  it('when SudokuPad has no addGroup, every entry is in Experimental and still opens its dialog', () => onPage([{ code: 'Framework.addGroup = undefined' }, ...FILES], async (p) => {
    const groups = await groupsWith(p, ENTRIES)
    assert.deepEqual(groups.filter(({ label }) => label === SECTION_LABEL), [])
    const experimental = groups.find(({ label }) => label === 'Experimental')
    assert.deepEqual(experimental.buttons.filter((text) => ENTRIES.includes(text)), ENTRIES)
    await pressLabel(p, 'Experimental')
    for (const [index, { entry, editor }] of SETTINGS_SCRIPTS.entries()) {
      if (index > 0) await openSettingsDialog(p)
      await p.locator('.dialog button').filter({ hasText: entry }).click()
      await p.locator(editor).waitFor({ state: 'visible' })
      await closeSettings(p)
    }
  }))
})
