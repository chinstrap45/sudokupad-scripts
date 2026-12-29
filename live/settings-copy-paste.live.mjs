import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { actButton, closeDialogWith, dialogButton, editFirstControl, failNextWriteOf, hideUntilWarn, openScriptDialog, ownedSettings, paste, STATUS, closeDialogsAFailedCaseOpens } from './settings.mjs'
import { NOTHING_TO_PASTE } from './auto-color-cells/auto-color-cells-fixtures.mjs'
import { SETTINGS_SCRIPTS, settingsScript, labelOn } from './scripts.mjs'
import { openWith, useBrowser } from './session.mjs'

const browser = useBrowser()

for (const script of SETTINGS_SCRIPTS) {
  describe(`${script.file}: Copy settings and Paste settings`, { concurrency: false }, () => {
    let context, p, errors
    before(async () => {
      ({ context, p, errors } = await openWith(browser(), [script.file], { contextOptions: { permissions: ['clipboard-read', 'clipboard-write'] } }))
      await script.open(p)
    })
    after(async () => { await context?.close() })

    it('has the two buttons in the title row, each a picture with a word', async () => {
      const icons = await p.$$eval('.dialog [class$="title-row"] button[data-act]', (bs) => bs.map((b) => [b.dataset.act, b.textContent.trim()]))
      assert.deepEqual(icons, [['copy-settings', 'Copy'], ['paste-settings', 'Paste']])
      assert.equal(await actButton(p, 'copy-settings').count(), 1)
      assert.equal(await actButton(p, 'paste-settings').count(), 1)
    })

    it('copies the saved key to the clipboard', async () => {
      await p.evaluate(([key, value]) => Framework.setData(key, value), [script.key, script.saved])
      await actButton(p, 'copy-settings').click()
      await p.locator(STATUS).filter({ hasText: 'Settings copied.' }).waitFor()
      const copied = JSON.parse(await p.evaluate(() => navigator.clipboard.readText()))
      assert.deepEqual(copied[script.key], script.saved)
      assert.deepEqual(Object.keys(copied).filter((key) => !script.owns.test(key)), [])
    })

    it('pastes it back and ignores a foreign key', async () => {
      await p.evaluate((key) => Framework.removeData(key), script.key)
      assert.equal(await paste(p, JSON.stringify({ [script.key]: script.saved, Foreign_key: 1 })), 'Pasted 1 setting.')
      assert.deepEqual(await p.evaluate((key) => Framework.getData(key), script.key), script.enveloped ? { v: 0, data: script.saved } : script.saved)
      assert.equal(await p.evaluate(() => Framework.getData('Foreign_key')), null)
    })

    if ('asDefault' in script) {
      it('pastes a setting at its default over a saved value, which the script keeps as no key', async () => {
        await p.evaluate(([key, value]) => Framework.setData(key, value), [script.key, script.saved])
        assert.equal(await paste(p, JSON.stringify({ [script.key]: script.asDefault })), 'Pasted 1 setting.')
        assert.equal(await p.evaluate((key) => Framework.getData(key), script.key), null)
      })
    }

    it('skips and counts a value its reader refuses, and saves nothing for it', async () => {
      const before = await p.evaluate((key) => Framework.getData(key), script.badKey)
      assert.equal(await paste(p, JSON.stringify({ [script.badKey]: script.bad })), 'Pasted 0 settings; skipped 1 that did not check out.')
      assert.deepEqual(await p.evaluate((key) => Framework.getData(key), script.badKey), before)
    })

    it('reports text that is not settings, and saves nothing', async () => {
      await p.evaluate(([key, value]) => Framework.setData(key, value), [script.key, script.saved])
      const before = await ownedSettings(p, script)
      assert.equal(await paste(p, 'not json'), 'Could not paste: that is not a copy of these settings. Copy them again in the other browser.')
      assert.deepEqual(await ownedSettings(p, script), before)
    })

    it('puts a failed Paste\'s status on a full-width line under the title row, which stays as tall as it was (#1742)', async () => {
      const layout = () => p.locator(STATUS).evaluate((status) => {
        const box = (el) => { const { left, right, top, bottom, height } = el.getBoundingClientRect(); return { left, right, top, bottom, height } }
        return { status: box(status), margin: window.getComputedStyle(status).marginTop, row: box(status.closest('.dialog').querySelector('[class$="title-row"]')), align: window.getComputedStyle(status).textAlign }
      })
      await p.locator(STATUS).evaluate((status) => { status.textContent = '' })
      const before = await layout()
      assert.deepEqual([before.status.height, before.margin], [0, '0px'], 'an empty status takes no height and no margin')
      await paste(p, 'not json')
      const { status, row, align } = await layout()
      assert.equal(row.height, before.row.height, 'the title row is as tall as before')
      assert.equal(status.top >= row.bottom, true, `under the title row: ${JSON.stringify([row, status])}`)
      assert.deepEqual([Math.round(status.left), Math.round(status.right)], [Math.round(row.left), Math.round(row.right)], 'as wide as the row')
      assert.equal(align, 'left')
    })

    it('had no page error', () => assert.deepEqual(errors, []))
  })
}

const stored = (p, keys) => p.evaluate((names) => names.map((name) => Framework.getData(name)), keys)

const shown = (p, selectors) => p.evaluate((sels) => sels.map((sel) => {
  const el = document.querySelector(sel)
  if (!el) throw new Error(`no ${sel} in the dialog`)
  if (el.type === 'checkbox') return el.checked
  return el.matches('button') ? el.getAttribute('aria-pressed') : el.value
}), selectors)

// The snapshot must put back the script's in-memory copy too: the controls in `shows` are drawn from it when the dialog reopens.
const FAILED_PASTES = [
  { file: 'dark-page.user.js', pasted: { DarkPage_color: '#336699' }, failing: 'DarkPage_color', shows: ['#dark-page-input'] },
  {
    file: 'auto-rules-resizer.user.js',
    pasted: { AutoRulesResizer_maxWidth: 640, AutoRulesResizer_maxHeight: 480 },
    failing: 'AutoRulesResizer_maxHeight',
    shows: ['#auto-rules-resizer-max-width', '#auto-rules-resizer-max-height']
  },
  {
    file: 'ui-tweaks.user.js',
    pasted: { UiTweaks_hideSelect: true, UiTweaks_wrapButtons: true },
    failing: 'UiTweaks_wrapButtons',
    shows: ['input[data-option="hideSelect"]', 'input[data-option="wrapButtons"]']
  },
  {
    file: 'auto-color-cells.user.js',
    pasted: { ColorByDigit_addedPreloads: true, ColorByDigit_profiles: settingsScript('auto-color-cells.user.js').saved },
    failing: 'ColorByDigit_profiles',
    shows: ['input[data-role="profile-name"]']
  },
  {
    file: 'text-anywhere.user.js',
    pasted: { TextAnywhere_width: 3.5, TextAnywhere_opacity: 50, TextAnywhere_frame: true, TextAnywhere_font: 'fixed' },
    failing: 'TextAnywhere_font',
    shows: ['button[data-role="frame-pick"][data-value="on"]', 'select[data-role="font-choice"]']
  },
  {
    file: 'pen-tool-extras.user.js',
    pasted: { PenColor_thickness: 9, PenColor_colors: { 3: '#123456' } },
    failing: 'PenColor_colors',
    shows: ['#pen-tool-extras-setting-thickness']
  }
]

for (const failedPaste of FAILED_PASTES) {
  describe(`${failedPaste.file}: a paste whose last write throws leaves every key, and what the dialog shows, as before`, { concurrency: false }, () => {
    let context, p, errors
    after(async () => { await context?.close() })
    closeDialogsAFailedCaseOpens(() => p)

    it('says the paste failed, and the keys, the open dialog and the dialog opened again all show what they did before', async () => {
      ({ context, p, errors } = await openWith(browser(), [failedPaste.file], { contextOptions: { permissions: ['clipboard-read', 'clipboard-write'] } }))
      const { open, editor } = settingsScript(failedPaste.file)
      await open(p)
      const keys = Object.keys(failedPaste.pasted)
      const before = { stored: await stored(p, keys), shown: await shown(p, failedPaste.shows) }
      await failNextWriteOf(p, failedPaste.failing, 'planted write failure')
      assert.equal(await paste(p, JSON.stringify(failedPaste.pasted)), 'Could not paste: planted write failure')
      assert.deepEqual(await stored(p, keys), before.stored)
      assert.deepEqual(await shown(p, failedPaste.shows), before.shown, 'the open dialog took the paste that failed')
      await closeDialogWith(p, 'Cancel', editor)
      await open(p)
      assert.deepEqual(await shown(p, failedPaste.shows), before.shown, 'the script\'s in-memory settings kept the paste that failed')
      assert.deepEqual(errors, [])
    })
  })
}

describe('auto-color-cells.user.js: a Paste replaces only the pasted settings in the dialog\'s draft, and never turns coloring on or off', { concurrency: false }, () => {
  const dialog = settingsScript('auto-color-cells.user.js')
  const { editor, saved } = dialog
  const CELL_PROFILE = `${editor} select[data-role="cell-profile"]`
  let context, p, errors
  before(async () => {
    ({ context, p, errors } = await openWith(browser(), ['auto-color-cells.user.js'], { contextOptions: { permissions: ['clipboard-read', 'clipboard-write'] } }))
  })
  after(async () => { await context?.close() })
  closeDialogsAFailedCaseOpens(() => p)

  it('a pasted mode is ignored, and the draft\'s unsaved choice of profile stays', async () => {
    await dialog.open(p)
    const active = await p.locator(CELL_PROFILE).inputValue()
    const chosen = await p.locator(`${CELL_PROFILE} option`).evaluateAll((options, current) => options.find((o) => o.value !== current).value, active)
    await p.selectOption(CELL_PROFILE, chosen)
    assert.equal(await paste(p, JSON.stringify({ ColorByDigit_ticks: { on: true } })), NOTHING_TO_PASTE)
    assert.equal(await p.locator(CELL_PROFILE).inputValue(), chosen, 'the unsaved profile choice is still in the draft')
    await closeDialogWith(p, 'Cancel', editor)
    assert.equal(await labelOn(p), 'Off')
  })

  it('pasted profiles with a mode paste the profiles alone, and coloring stays off', async () => {
    await dialog.open(p)
    assert.equal(await paste(p, JSON.stringify({ ColorByDigit_profiles: saved, ColorByDigit_ticks: { on: true } })), 'Pasted 1 setting.')
    assert.equal(await p.locator(`${editor} .cbd-profile`).count(), 1, 'the pasted profiles are in the draft')
    assert.deepEqual(await p.evaluate(() => Framework.getData('ColorByDigit_ticks')), { on: false }, 'the pasted mode is not saved')
    await closeDialogWith(p, 'Cancel', editor)
    assert.equal(await labelOn(p), 'Off')
  })

  it('a pasted preload mark is saved, and the saved profiles and the unsaved edits stay', async () => {
    const stored = () => p.evaluate(() => Framework.getData('ColorByDigit_profiles'))
    const rows = p.locator(`${editor} .cbd-profile`)
    await dialog.open(p)
    const before = await stored()
    const other = { profiles: [{ name: 'Pasted', groups: [{ key: '7', digits: ['1'] }] }], active: 0 }
    assert.equal(await paste(p, JSON.stringify({ ColorByDigit_profiles: other })), 'Pasted 1 setting.')
    const pasted = await stored()
    assert.notDeepEqual(pasted, before)
    await p.click(`${editor} button[data-act="new-profile"]`)
    assert.equal(await rows.count(), 2)
    // The load marks every install, so the mark is taken off for the paste to put on.
    await p.evaluate(() => Framework.removeData('ColorByDigit_addedPreloads'))
    assert.equal(await paste(p, JSON.stringify({ ColorByDigit_addedPreloads: true })), 'Pasted 1 setting.')
    assert.equal(await p.evaluate(() => Framework.getData('ColorByDigit_addedPreloads')), true)
    assert.deepEqual(await stored(), pasted, 'the profiles pasted before stay saved')
    assert.equal(await rows.count(), 2, 'the new profile not saved yet is still in the draft')
    await closeDialogWith(p, 'Cancel', editor)
  })

  it('the page raised no error', () => {
    assert.deepEqual(errors, [])
  })
})

describe('auto-rules-resizer.user.js: a Save whose height write throws', { concurrency: false }, () => {
  let context, p, errors
  after(async () => { await context?.close() })
  closeDialogsAFailedCaseOpens(() => p)

  it('says it was not saved, the width key is still unsaved and the settings stay on', async () => {
    ({ context, p, errors } = await openWith(browser(), ['auto-rules-resizer.user.js']))
    await openScriptDialog(p, 'Auto Rules Resizer', '#auto-rules-resizer-max-width')
    await failNextWriteOf(p, 'AutoRulesResizer_maxHeight', 'planted height write failure')
    await p.fill('#auto-rules-resizer-max-width', '640')
    await p.fill('#auto-rules-resizer-max-height', '480')
    await dialogButton(p, 'Save').click()
    await p.locator(STATUS).filter({ hasText: 'Not saved: planted height write failure' }).waitFor()
    assert.equal(await p.evaluate((key) => Framework.getData(key), 'AutoRulesResizer_maxWidth'), null)
    assert.deepEqual(errors, [])
  })
})

// The feature each script saves its settings with, by its label. Auto Color Cells logs under its old id, and its settings entry needs `getData` too, so another member it saves with is hidden.
const SAVING = {
  'dark-page.user.js': { label: 'saved color' },
  'ui-tweaks.user.js': { label: 'saved options' },
  'auto-rules-resizer.user.js': { label: 'saved max size' },
  'pen-tool-extras.user.js': { label: 'saved settings' },
  'large-puzzle-tools.user.js': { label: 'saved options' },
  'text-anywhere.user.js': { label: 'saved notes and settings' },
  'adjustable-grid-labels.user.js': { label: 'saved settings' },
  'auto-color-cells.user.js': { label: 'saved settings', id: 'color-by-digit', member: 'removeData' }
}

for (const script of SETTINGS_SCRIPTS) {
  describe(`${script.file}: Save and Paste with the script's saving off`, { concurrency: false }, () => {
    const { label, id = script.file.replace('.user.js', ''), member = 'getData' } = SAVING[script.file]
    const skipLine = new RegExp(`^${id}: .*\\b${label}\\b.* skipped because SudokuPad has no Framework\\.${member}$`)
    const why = `${script.entry} turned off its ${label}`
    let context, p, errors, savedBefore
    before(async () => {
      ({ context, p, errors } = await openWith(browser(), [script.file], {
        afterStart: hideUntilWarn(member, skipLine),
        expectedSkips: [skipLine],
        contextOptions: { permissions: ['clipboard-read', 'clipboard-write'] }
      }))
      // Read once the dialog has opened, when the script is done starting.
      await script.open(p)
      savedBefore = await ownedSettings(p, script)
      await closeDialogWith(p, 'Cancel', script.editor)
    })
    after(async () => { await context?.close() })
    closeDialogsAFailedCaseOpens(() => p)

    it('Save keeps the dialog open, names what is off and saves nothing', async () => {
      await script.open(p)
      await editFirstControl(p, script.editor)
      await dialogButton(p, 'Save').click()
      const status = p.locator(STATUS).filter({ hasText: /\S/ })
      await status.waitFor()
      assert.equal(await status.textContent(), `Not saved: ${why}`)
      assert.equal(await p.locator(script.editor).count(), 1, 'the dialog is still open')
      assert.deepEqual(await ownedSettings(p, script), savedBefore)
      await closeDialogWith(p, 'Cancel', script.editor)
    })

    it('Paste keeps the dialog open, names what is off and saves nothing', async () => {
      await script.open(p)
      assert.equal(await paste(p, JSON.stringify({ [script.key]: script.saved })), `Could not paste: ${why}`)
      assert.equal(await p.locator(script.editor).count(), 1, 'the dialog is still open')
      assert.deepEqual(await ownedSettings(p, script), savedBefore)
      await closeDialogWith(p, 'Cancel', script.editor)
    })

    it('the page raised no error beyond the declared skip', () => assert.deepEqual(errors, []))
  })
}
