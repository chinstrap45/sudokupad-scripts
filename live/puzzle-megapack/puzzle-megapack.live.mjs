// The Megapack on the recorded SudokuPad (#2005, #2006, spec #1933): a switch for each part. Tampermonkey's storage is stood in for as Puzzle History's live tests do, on the page's localStorage.
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { clickCell, pickTool } from '../board.mjs'
import { closeRouted } from '../cache.mjs'
import { captureConsoleErrors, newPage, openPage, PICTURE_CONTEXT, START, startPuzzle } from '../page.mjs'
import { answerTagManager, CLASSIC_SOLUTION, dialogWith, puzzleData, puzzleIdFor } from '../puzzles.mjs'
import { PUZZLE_HISTORY_DIALOG, SCRIPTS, seedAutoColorCellsOn, UI_TWEAKS_DIALOG } from '../scripts.mjs'
import { addPage, GM_PREFIX, installAtIdle, MEGAPACK, openFresh, openWith, publishedSource, reloadWith, scriptSource, useBrowser, withGmStorage, withOwnGmStorage } from '../session.mjs'
import { HOMEPAGE_URL } from '../../lib/settings-dialog.js'
import { IDLE_ATTRIBUTE, NOTE_KEY, PARTS_ATTRIBUTE, RUNNING_ATTRIBUTE } from '../../lib/separate-copy.js'
import { LOCAL_DATA_KEY as DARK_PAGE_COLOR_KEY } from '../../src/dark-page/page-color.js'
import { OLD_COPIES_KEY } from '../../src/puzzle-megapack/copies.js'
import { closeDialogWith, openScriptDialog, openSettings, dialogButton, paste, actButton, STATUS } from '../settings.mjs'
import { PARTS } from '../../src/puzzle-megapack/sites.js'
import { NUMBERS_ID as LABELS_NUMBERS_ID } from '../../src/adjustable-grid-labels/names.js'
import { headerVersion } from '../../userscript-header.js'
import { MENU_LABEL, SWITCHES_KEY } from '../../src/puzzle-megapack/switches.js'
import { ANSWERED_KEY, CHOSEN_KEY, HISTORY_STEPS_URL } from '../../src/puzzle-megapack/first-run.js'

const browser = useBrowser()
const MEGAPACK_NAME = "ChinStrap's Puzzle Megapack"
// Tampermonkey's menu, as the harness records it (`withGmStorage`).
const pressMenu = (p) => p.evaluate((label) => /** @type {any} */ (window).__gmMenu[label](), MENU_LABEL)
const DIALOG = '#megapack-dialog'
// The Megapack's own dialog: the link sits in one row with Cancel, and Tab from Cancel reaches it.
const checkPlainRow = async (p, box) => {
  const cancel = box.getByRole('button', { name: 'Cancel' })
  const link = box.getByRole('link', { name: 'Homepage' })
  const [a, b] = await Promise.all([cancel.boundingBox(), link.boundingBox()])
  assert.ok(a.y < b.y + b.height && b.y < a.y + a.height, 'in one row with the buttons')
  await cancel.focus()
  await p.keyboard.press('Tab')
  assert.equal(await link.evaluate((el) => el === document.activeElement), true, 'Tab reaches it')
}
// The link back to the homepage, which a click opens in a new tab and a key press does too (#2197); each caller checks the switches stay as ticked.
const checkHomepageLink = async (p, link) => {
  assert.equal(await link.getAttribute('href'), HOMEPAGE_URL)
  assert.equal(await link.getAttribute('target'), '_blank')
  assert.equal(await link.getAttribute('rel'), 'noopener')
  await p.context().route(HOMEPAGE_URL, (route) => route.fulfill({ contentType: 'text/html', body: '<title>stub page</title>' }))
  for (const open of [() => link.click(), async () => { await link.focus(); await p.keyboard.press('Enter') }]) {
    const opened = p.context().waitForEvent('page')
    await open()
    const tab = await opened
    await tab.waitForURL(HOMEPAGE_URL)
    await tab.close()
  }
}
// Auto Color Cells keeps the id it had before its rename.
const idOf = (script) => script.file === 'auto-color-cells.user.js' ? 'color-by-digit' : script.file.replace('.user.js', '')
const ALL = SCRIPTS.map(idOf)
// The parts that run on SudokuPad alone, which show no "Runs on" hint.
const SUDOKUPAD_ONLY = PARTS.filter(({ sites }) => sites.length === 1 && sites[0] === 'sudokupad').map(({ id }) => id)

// The switches as Tampermonkey's storage holds them, planted before the page loads (null plants none).
const seedSwitches = (switches) => async (p, errors) => {
  captureConsoleErrors(p, errors)
  // Auto Color Cells is seeded On only where its own representative action is not what the test runs.
  if (switches === ALL) await seedAutoColorCellsOn(p)
  if (switches !== null) await plant(p, GM_PREFIX + SWITCHES_KEY, JSON.stringify(Object.fromEntries(switches.map((id) => [id, true]))))
}
const openMegapack = (switches, code = MEGAPACK) => openWith(browser(), [code], { seed: seedSwitches(switches), contextOptions: { permissions: ['clipboard-read', 'clipboard-write'] } })
const entries = async (p) => (await (await openSettings(p)).locator('button').allTextContents()).map((text) => text.trim())
const savedSwitches = (p) => p.evaluate((key) => JSON.parse(window.localStorage.getItem(key)), GM_PREFIX + SWITCHES_KEY)
// Another tab's Save, made while this tab's switches are open.
const saveInAnotherTab = (p, ids) => p.evaluate(([key, value]) => window.localStorage.setItem(key, value), [GM_PREFIX + SWITCHES_KEY, JSON.stringify(Object.fromEntries(ids.map((id) => [id, true])))])
const withPage = async (switches, body, code) => {
  const { context, p, errors } = await openMegapack(switches, code)
  try {
    await body(p, errors)
  } finally {
    // The routes are dropped first (closeRouted); the plain close after it is what test/live-dialog-cleanup.test.mjs reads as the dialog being closed.
    await closeRouted(context)
    await context.close()
  }
}

describe('the Puzzle Megapack on SudokuPad', () => {
  it('starts every part that is on together with no error and no skip line', () => withPage(ALL, async (p, errors) => {
    for (const script of SCRIPTS) await script.ready(p)
    await pickTool(p, 'textanywhere')
    await p.click('#control-normal')
    assert.deepEqual(errors, [])
    assert.equal(await p.locator('#sudokupad-scripts-notices [data-script]').count(), 0, 'a part put up its notice bar')
  }))

  for (const [name, switches] of [['with no switch saved', null], ['with switches that name no part', []]]) {
    it(`adds only its one settings button when every part is off, ${name}`, () => withPage(switches, async (p, errors) => {
      // The bar first: the settings dialog that lists the entries hides it. It is the one thing besides the button, and the Megapack's own.
      await p.locator('.megapack-welcome-bar').waitFor({ state: 'visible', timeout: 5000 })
      assert.deepEqual(await p.locator('#sudokupad-scripts-notices > *').evaluateAll((bars) => bars.map((bar) => bar.className)), ['megapack-welcome-bar'])
      assert.deepEqual(await entries(p), [MEGAPACK_NAME])
      for (const script of SCRIPTS.filter((s) => s.style)) assert.equal(await p.locator(script.style).count(), 0, `${script.name} left ${script.style}`)
      for (const script of SCRIPTS.filter((s) => s.button)) assert.equal(await p.locator(script.button).count(), 0, `${script.name} left ${script.button}`)
      assert.deepEqual(errors, [])
    }))
  }

  for (const script of SCRIPTS) {
    it(`${script.name} switched on alone works by its representative action, and no other part has started`, () => withPage([idOf(script)], async (p, errors) => {
      await script.ready(p)
      await script.act(p)
      const listed = await entries(p)
      assert.equal(listed.length, 2, `the section holds ${JSON.stringify(listed)}`)
      assert.equal(listed[0], MEGAPACK_NAME, 'the Megapack\'s button is at the top')
      for (const other of SCRIPTS.filter((s) => s !== script && s.style)) assert.equal(await p.locator(other.style).count(), 0, `${other.name} started`)
      assert.deepEqual(errors, [])
    }))
  }

  it('a part that throws while it starts leaves the other parts working', async () => {
    const planted = 'launch(SCRIPT_ID4, () => inBrowser(() => runPage3(scriptGuard4, { name: SCRIPT_NAME4, version: VERSION4 })));'
    assert.ok(MEGAPACK.code.includes(planted), 'Dark Page\'s start is not where this test breaks it')
    const code = MEGAPACK.code.replace(planted, "launch(SCRIPT_ID4, () => { throw new Error('planted') });")
    await withPage(ALL, async (p, errors) => {
      for (const script of SCRIPTS.filter((s) => s.name !== 'Dark Page')) await script.ready(p)
      assert.deepEqual(errors.filter((e) => !/dark-page did not start/.test(e)), [])
      assert.equal(errors.filter((e) => /dark-page did not start/.test(e)).length, 1)
    }, { code })
  })

  it('a part that fails inside the Megapack puts up one bar that leads to the Megapack and names the part', async () => {
    // Dark Page's settings need Framework.addSetting, which is put back once the app resolves, as dark-page.live.mjs does.
    const breaks = 'const original = Framework.addSetting; Framework.addSetting = undefined; Framework.getApp().then(() => { Framework.addSetting = original })'
    const code = `;{ ${breaks} }\n${MEGAPACK.code}`
    await withPage(['dark-page'], async (p) => {
      const bar = p.locator('#sudokupad-scripts-notices [data-script="puzzle-megapack"]')
      await bar.waitFor({ state: 'visible' })
      assert.match(await bar.innerText(), /Dark Page/)
      assert.match(await bar.getByText('Check for an update').getAttribute('href'), /\/puzzle-megapack\.user\.js$/)
      const report = new URL(await bar.getByText('Report').getAttribute('href'))
      const body = report.searchParams.get('body')
      assert.match(body, new RegExp(`^Script: ${MEGAPACK_NAME} \\d+\\.\\d+\\.\\d+$`, 'm'))
      assert.match(body, /^Part: Dark Page \d+\.\d+\.\d+$/m)
    }, { code })
  })

  describe('welcome bars', () => {
    const WELCOME_BAR = '.sudokupad-scripts-welcome-bar'
    const uiTweaks = SCRIPTS.find((script) => script.name === 'UI Tweaks')
    // `openFresh` is a first visit: no bar is answered.
    const fresh = async (scripts, seed, body) => {
      const { context, p } = await openFresh(browser(), scripts, { seed })
      try {
        await uiTweaks.ready(p)
        await body(p)
      } finally {
        await closeRouted(context)
      }
    }

    it('no part shows one of its own inside the Megapack', () => fresh([MEGAPACK], seedSwitches(ALL), async (p) => {
      await p.waitForTimeout(500) // nothing happens: a bar would be shown within this time
      assert.equal(await p.locator(WELCOME_BAR).count(), 0)
    }))

    it('a separate copy still shows its own', () => fresh(['ui-tweaks.user.js'], undefined, (p) => p.locator(WELCOME_BAR).waitFor({ state: 'visible' })))
  })

  describe('the switches', () => {
    it('a part keeps the settings its separate copy saved', async () => {
      const { context, p } = await openWith(browser(), [MEGAPACK], { seed: async (page, errors) => { await seedSwitches(['dark-page'])(page, errors); await plant(page, DARK_PAGE_COLOR_KEY, '#336699') } })
      try {
        await p.waitForFunction(() => window.getComputedStyle(document.body).backgroundColor === 'rgb(51, 102, 153)')
      } finally {
        await closeRouted(context)
      }
    })

    it('lists a switch for every part, the parts for other sites too, and says a change takes effect after a reload', () => withPage(ALL.slice(0, 1), async (p) => {
      await openScriptDialog(p, MEGAPACK_NAME, DIALOG)
      const rows = await p.locator(`${DIALOG} input[data-part]`).evaluateAll((inputs) => inputs.map((input) => [input.dataset.part, input.checked]))
      assert.deepEqual(rows.map(([id]) => id).sort(), [...ALL, 'logic-masters-list-tools', 'logic-masters-puzzle-preview', 'penpa-redirect'].sort())
      assert.deepEqual(rows.filter(([, on]) => on).map(([id]) => id), ALL.slice(0, 1))
      assert.match(await p.locator(DIALOG).innerText(), /takes effect after you reload/)
      assert.equal(await p.locator('.dialog [data-act="copy-settings"]').count(), 1)
      assert.equal(await p.locator('.dialog [data-act="paste-settings"]').count(), 1)
      const link = p.locator('.dialog a', { hasText: 'Homepage' })
      assert.equal(await link.count(), 1)
      assert.equal(await p.locator('.dialog a', { hasText: /^Help/ }).count(), 0)
      await p.locator(`${DIALOG} input[data-part="ui-tweaks"]`).check()
      await checkHomepageLink(p, link)
      assert.equal(await p.locator(`${DIALOG} input[data-part="ui-tweaks"]`).isChecked(), true, 'the switches stay as ticked')
    }))

    it('shows a one-line summary under each name, the "Runs on" hint staying, and the words are those the part table keeps', () => withPage(null, async (p) => {
      await openScriptDialog(p, MEGAPACK_NAME, DIALOG)
      const rows = await p.locator(`${DIALOG} label.megapack-option:not(.megapack-all)`).evaluateAll((labels) => labels.map((label) => {
        const [summary, hint] = [...label.querySelectorAll('small')]
        const line = (small) => small && Math.round(small.getBoundingClientRect().height) <= Math.ceil(parseFloat(window.getComputedStyle(small).lineHeight || '0') || small.getBoundingClientRect().height)
        return { id: label.querySelector('input').dataset.part, summary: summary.textContent, hint: hint?.textContent ?? null, oneLine: line(summary), fits: summary.scrollWidth <= summary.parentElement.clientWidth + 1 }
      }))
      assert.deepEqual(rows.map(({ id, summary }) => [id, summary]).sort(), PARTS.map(({ id, summary }) => [id, summary]).sort())
      for (const row of rows) {
        assert.ok(row.oneLine && row.fits, `${row.id}'s summary wraps`)
        assert.equal(row.hint !== null, !SUDOKUPAD_ONLY.includes(row.id), `${row.id}'s hint`)
      }
    }))

    it('"All scripts" turns every script on or off, shows a mixed state, follows a single switch, and Save keeps only the scripts\' own switches', () => withPage(['dark-page'], async (p) => {
      await openScriptDialog(p, MEGAPACK_NAME, DIALOG)
      const all = p.locator(`${DIALOG} input[data-all]`)
      const state = () => all.evaluate((box) => [box.checked, box.indeterminate])
      const count = () => p.locator(`${DIALOG} input[data-part]:checked`).count()
      assert.equal(await p.locator(`${DIALOG} label`).first().innerText().then((text) => text.trim()), 'All scripts', 'above the others')
      assert.deepEqual(await state(), [false, true], 'one on of twelve is mixed')
      await all.click()
      assert.equal(await count(), PARTS.length)
      assert.deepEqual(await state(), [true, false])
      await p.locator(`${DIALOG} input[data-part="ui-tweaks"]`).uncheck()
      assert.deepEqual(await state(), [false, true], 'follows a single switch at once')
      await all.click()
      assert.equal(await count(), PARTS.length, 'pressing it when mixed turns every script on')
      await all.click()
      assert.equal(await count(), 0)
      assert.deepEqual(await state(), [false, false])
      assert.deepEqual(await savedSwitches(p), { 'dark-page': true }, 'nothing is stored until Save')
      await all.click()
      await dialogButton(p, 'Save').click()
      assert.deepEqual(Object.keys(await savedSwitches(p)).sort(), PARTS.map(({ id }) => id).sort(), 'only the scripts\' own switches')
      assert.deepEqual([...new Set(Object.values(await savedSwitches(p)))], [true])
    }))

    it('Tampermonkey\'s "Choose scripts" opens the same dialog as the settings button, and where the menu is missing the Megapack starts as before', async () => {
      await withPage(['dark-page'], async (p, errors) => {
        assert.deepEqual(await p.evaluate(() => Object.keys(/** @type {any} */ (window).__gmMenu)), [MENU_LABEL])
        await pressMenu(p)
        await p.locator(DIALOG).waitFor({ state: 'visible' })
        assert.equal(await p.locator(`${DIALOG} input[data-part="dark-page"]`).isChecked(), true)
        assert.deepEqual(errors, [])
      })
      const withoutMenu = { ...MEGAPACK, code: MEGAPACK.code.replace('// @grant        GM_registerMenuCommand\n', '') }
      assert.notEqual(withoutMenu.code, MEGAPACK.code)
      await withPage(['dark-page'], async (p, errors) => {
        assert.equal(await p.evaluate(() => typeof window.GM_registerMenuCommand), 'undefined')
        await openScriptDialog(p, MEGAPACK_NAME, DIALOG)
        assert.deepEqual(errors, [])
      }, withoutMenu)
    })

    // SudokuPad shows no second dialog while one is open, as its Start Puzzle dialog is on every load (#2165).
    it('"Choose scripts" opens the switches over SudokuPad\'s Start Puzzle dialog, by mouse and by keys, and Save there is kept', async () => {
      const { context, p, errors } = await openPage(browser(), { seed: async (p, errors) => { await seedSwitches(['dark-page'])(p, errors); await installAtIdle(p, [MEGAPACK]) } })
      const box = p.locator(PLAIN_DIALOG)
      const redirect = box.locator('input[data-part="penpa-redirect"]')
      const start = p.locator('.dialog').getByRole('button', { name: START })
      try {
        await startPuzzle(p, {
          beforeStart: async () => {
            await p.waitForFunction((label) => /** @type {any} */ (window).__gmMenu?.[label] !== undefined, MENU_LABEL)
            await pressMenu(p)
            await checkPlainRow(p, box)
            await redirect.check()
            await box.getByRole('button', { name: 'Save' }).click()
            assert.deepEqual(await savedSwitches(p), { 'dark-page': true, 'penpa-redirect': true })
            // SudokuPad takes a Space, an Enter or an Escape on the page as a press of Start Puzzle.
            await pressMenu(p)
            await redirect.focus()
            for (const checked of [false, true]) {
              await p.keyboard.press('Space')
              assert.equal(await redirect.isChecked(), checked)
            }
            await p.keyboard.press('Escape')
            assert.equal(await box.count(), 0)
            await pressMenu(p)
            await redirect.uncheck()
            await box.getByRole('button', { name: 'Save' }).press('Enter')
            assert.equal(await box.count(), 0)
            assert.deepEqual(await savedSwitches(p), { 'dark-page': true })
            assert.equal(await start.isVisible(), true, 'no key started the puzzle')
          }
        })
        await pressMenu(p)
        await p.locator(`.dialog ${DIALOG}`).waitFor({ state: 'visible' })
        assert.equal(await p.locator(`${DIALOG} input[data-part="penpa-redirect"]`).isChecked(), false)
        assert.deepEqual(errors, [])
      } finally {
        await closeRouted(context)
        await context.close()
      }
    })

    it('"Choose scripts" chosen again with the switches open leaves them as ticked, and Save writes what they show (#2165)', () => withPage(['dark-page'], async (p) => {
      await pressMenu(p)
      await p.locator(`${DIALOG} input[data-part="penpa-redirect"]`).check()
      await pressMenu(p)
      assert.equal(await p.locator(`${DIALOG} input[data-part="penpa-redirect"]`).isChecked(), true, 'the tick stays')
      await p.locator(`${DIALOG} input[data-part="ui-tweaks"]`).check()
      await dialogButton(p, 'Save').click()
      assert.deepEqual(await savedSwitches(p), { 'dark-page': true, 'penpa-redirect': true, 'ui-tweaks': true })
      await pressMenu(p)
      await p.locator(DIALOG).waitFor({ state: 'visible' })
    }))

    it('Save writes only the switches changed here, so the ones another tab saved since the dialog opened stay', () => withPage(['dark-page'], async (p) => {
      await openScriptDialog(p, MEGAPACK_NAME, DIALOG)
      await saveInAnotherTab(p, ['pen-tool-extras', 'text-anywhere'])
      await dialogButton(p, 'Save').click()
      assert.deepEqual(await savedSwitches(p), { 'pen-tool-extras': true, 'text-anywhere': true }, 'a Save with nothing changed changes nothing')
      assert.equal(await p.evaluate((key) => window.localStorage.getItem(key), GM_PREFIX + CHOSEN_KEY), null, 'and is no choice of the solver\'s')
      await openScriptDialog(p, MEGAPACK_NAME, DIALOG)
      await saveInAnotherTab(p, ['pen-tool-extras'])
      await p.locator(`${DIALOG} input[data-part="ui-tweaks"]`).check()
      await dialogButton(p, 'Save').click()
      assert.deepEqual(await savedSwitches(p), { 'pen-tool-extras': true, 'ui-tweaks': true })
    }))

    it('Save keeps the switches, Cancel changes nothing, and the part that was switched on starts after a reload', () => withPage(null, async (p) => {
      await openScriptDialog(p, MEGAPACK_NAME, DIALOG)
      await p.locator(`${DIALOG} input[data-part="dark-page"]`).check()
      await dialogButton(p, 'Cancel').click()
      assert.equal(await savedSwitches(p), null)
      await openScriptDialog(p, MEGAPACK_NAME, DIALOG)
      assert.equal(await p.locator(`${DIALOG} input[data-part="dark-page"]`).isChecked(), false)
      await p.locator(`${DIALOG} input[data-part="dark-page"]`).check()
      await p.locator(`${DIALOG} input[data-part="penpa-redirect"]`).check()
      await dialogButton(p, 'Save').click()
      assert.deepEqual(await savedSwitches(p), { 'dark-page': true, 'penpa-redirect': true })
      await openScriptDialog(p, MEGAPACK_NAME, DIALOG)
      assert.equal(await p.locator(`${DIALOG} input[data-part="dark-page"]`).isChecked(), true, 'a dialog opened again shows the Save')
      await dialogButton(p, 'Cancel').click()
      // The Megapack is injected anew over what is saved.
      await reloadWith(p, [MEGAPACK])
      const dark = SCRIPTS.find((script) => script.name === 'Dark Page')
      await dark.ready(p)
      assert.equal(await p.locator(SCRIPTS.find((script) => script.name === 'UI Tweaks').style).count(), 0, 'a part that was never switched on started')
    }))
  })

  describe('Copy and Paste (#2131)', () => {
    const readCopy = async (p) => {
      await actButton(p, 'copy-settings').click()
      await p.locator(STATUS).filter({ hasText: /Settings copied/ }).waitFor()
      return p.evaluate(() => navigator.clipboard.readText())
    }

    it('Copy puts one line with the switches and the settings of every script, a script that is off included, and names what it leaves out', () => withPage(['dark-page'], async (p) => {
      await p.evaluate(() => { Framework.setData('UiTweaks_digitSize', 120); Framework.setData('DarkPage_color', '#336699') })
      await openScriptDialog(p, MEGAPACK_NAME, DIALOG)
      const text = await readCopy(p)
      assert.ok(!text.includes('\n'))
      const copy = JSON.parse(text)
      assert.deepEqual(Object.keys(copy.megapack_switches).sort(), PARTS.map(({ id }) => id).sort())
      assert.equal(copy.megapack_switches['dark-page'], true)
      assert.equal(copy.megapack_switches['ui-tweaks'], false)
      assert.equal(copy.DarkPage_color, '#336699')
      assert.equal(copy.UiTweaks_digitSize, 120, 'UI Tweaks is off and is copied')
      assert.match(await p.locator(STATUS).innerText(), /Logic Masters List Tools' saved lists/)
    }))

    it('Paste saves the switches and the settings at once, shows the switches, says what it did, and a text that is not Megapack settings changes nothing', () => withPage(['dark-page'], async (p) => {
      await p.evaluate(() => { Framework.setData('UiTweaks_digitSize', 120); Framework.setData('DarkPage_color', '#336699') })
      await openScriptDialog(p, MEGAPACK_NAME, DIALOG)
      const text = await readCopy(p)
      await p.evaluate(() => { Framework.setData('UiTweaks_digitSize', 140); Framework.setData('DarkPage_color', '#112233') })
      await p.locator(`${DIALOG} input[data-part="dark-page"]`).uncheck()
      await p.locator(`${DIALOG} input[data-part="ui-tweaks"]`).check()
      assert.equal(await paste(p, 'hello'), 'Could not paste: that is not a copy of these settings. Copy them again in the other browser.')
      assert.equal(await paste(p, '{"hello":1}'), 'Nothing to paste: the text is not Megapack settings.')
      assert.deepEqual([await p.evaluate(() => Framework.getData('DarkPage_color')), await savedSwitches(p)], ['#112233', { 'dark-page': true }])
      assert.equal(await paste(p, text), 'Pasted the switches and the settings of 8 scripts. Reload the page for them to take effect.')
      assert.deepEqual(await p.evaluate(() => [Framework.getData('DarkPage_color'), Framework.getData('UiTweaks_digitSize')]), ['#336699', 120])
      assert.deepEqual(await savedSwitches(p), { 'dark-page': true })
      assert.deepEqual(await p.locator(`${DIALOG} input[data-part]:checked`).evaluateAll((boxes) => boxes.map((box) => box.dataset.part)), ['dark-page'], 'the dialog shows the pasted switches')
      assert.equal(await p.locator(`${DIALOG} input[data-all]`).evaluate((box) => box.indeterminate), true)
      // The copy of one script pastes here too, and a value its script refuses is skipped and counted.
      assert.equal(await paste(p, '{"DarkPage_color":"nope","UiTweaks_digitSize":130}'), 'Pasted the settings of 1 script; skipped 1 value that did not check out. Reload the page for them to take effect.')
      assert.equal(await p.evaluate(() => Framework.getData('UiTweaks_digitSize')), 130)
    }))

    it('Copy and Paste carry UI Tweaks\' added color pages, into a browser where SudokuPad has saved no palette (#2232)', () => withPage(['ui-tweaks'], async (p) => {
      const pages = () => p.evaluate(() => Framework.app.tools.colour.palette.pages)
      await openScriptDialog(p, 'UI Tweaks', UI_TWEAKS_DIALOG)
      await p.locator(`${UI_TWEAKS_DIALOG} [data-color-page="add"]`).click()
      await closeDialogWith(p, 'Save', UI_TWEAKS_DIALOG)
      const before = await p.evaluate(() => Framework.getData('ToolColor_palette'))
      assert.equal(before.pages.length, 4)
      await openScriptDialog(p, MEGAPACK_NAME, DIALOG)
      const text = await readCopy(p)
      await p.evaluate(() => Framework.removeData('ToolColor_palette'))
      await reloadWith(p, [MEGAPACK])
      assert.equal((await pages()).length, 3)
      await openScriptDialog(p, MEGAPACK_NAME, DIALOG)
      await paste(p, text)
      assert.deepEqual(await p.evaluate(() => Framework.getData('ToolColor_palette')), before)
      await reloadWith(p, [MEGAPACK])
      assert.deepEqual(await pages(), before.pages)
    }))

    it('pasted switches are no change of this dialog\'s, so a Save after another tab\'s leaves the other tab\'s', () => withPage([], async (p) => {
      await openScriptDialog(p, MEGAPACK_NAME, DIALOG)
      await paste(p, JSON.stringify({ megapack_switches: { 'ui-tweaks': true } }))
      await saveInAnotherTab(p, ['dark-page'])
      await dialogButton(p, 'Save').click()
      assert.deepEqual(await savedSwitches(p), { 'dark-page': true })
    }))

    it('grid label settings pasted into a browser that never ran the labels keep their look after the reload', () => withPage([], async (p) => {
      await openScriptDialog(p, MEGAPACK_NAME, DIALOG)
      assert.match(await paste(p, JSON.stringify({ megapack_switches: { 'adjustable-grid-labels': true }, AdjustableGridLabels_fontSize: 90 })), /^Pasted the switches and the settings of 1 script\./)
      await dialogButton(p, 'Cancel').click()
      await reloadWith(p, [MEGAPACK])
      const label = p.locator(`#${LABELS_NUMBERS_ID} text`).first()
      await label.waitFor({ state: 'attached' })
      assert.equal(await label.evaluate((el) => window.getComputedStyle(el).fontWeight), '400', 'not the bold look of an older install')
      assert.deepEqual(await p.evaluate(() => [Framework.getData('AdjustableGridLabels_fontSize').data, Framework.getData('AdjustableGridLabels_bold')]), [90, null])
    }))

    it('a Paste whose write fails halfway puts back every setting and the switches', () => withPage(['dark-page'], async (p) => {
      await p.evaluate(() => { Framework.setData('DarkPage_color', '#112233') })
      await openScriptDialog(p, MEGAPACK_NAME, DIALOG)
      await p.evaluate(() => {
        const setData = Framework.setData
        Framework.setData = (key, value) => { if (key === 'UiTweaks_digitSize' && value === 130) throw new Error('refused'); return setData.call(Framework, key, value) }
      })
      const status = await paste(p, JSON.stringify({ megapack_switches: { 'dark-page': false, 'ui-tweaks': true }, DarkPage_color: '#336699', UiTweaks_digitSize: 130 }))
      assert.match(status, /^Could not paste: refused/)
      assert.equal(await p.evaluate(() => Framework.getData('DarkPage_color')), '#112233')
      assert.deepEqual(await savedSwitches(p), { 'dark-page': true })
    }))
  })

  it('keeps each part\'s own version, which a separate copy shows too', () => {
    for (const script of SCRIPTS) {
      const own = headerVersion(scriptSource(script.file))
      assert.ok(new RegExp(`var VERSION\\d* = "${own.replaceAll('.', '\\.')}"`).test(MEGAPACK.code), `${script.file} ${own} is in the Megapack`)
    }
  })
})

// A separate copy beside the Megapack (spec #1933, ADR 0016). The scripts are registered as init scripts, which run at the start of the page as Tampermonkey's `document-start` does:
// in the order given, and before DOMContentLoaded, where a copy that finds a note waits. Each load is a new page of one context, which keeps the page's storage.
const SEPARATE = (file) => ({ code: publishedSource(file) })
// What a copy was before it had the check: the same file with its start going straight through.
const OLD = (file) => {
  const source = publishedSource(file)
  assert.ok(source.includes('else startUnlessMegapack(id, start);'), `${file} has no check to take out`)
  return { code: source.replace('else startUnlessMegapack(id, start);', 'else start();') }
}
const DARK = SEPARATE('dark-page.user.js')
const DARK_PAGE = SCRIPTS.find((script) => script.name === 'Dark Page')
const plant = (p, key, value) => p.addInitScript(([k, v]) => { if (window.localStorage.getItem(k) === null) window.localStorage.setItem(k, v) }, [key, value])
const loadWith = async (context, scripts, { switches = null, note = null, late = [], plants = {} } = {}) => {
  const { p, errors } = await addPage(context, late, {
    seed: async (p, errors) => {
      captureConsoleErrors(p, errors)
      if (switches !== null) {
        await plant(p, GM_PREFIX + SWITCHES_KEY, JSON.stringify(Object.fromEntries(switches.map((id) => [id, true]))))
        await plant(p, GM_PREFIX + CHOSEN_KEY, 'true')
      }
      if (note !== null) await plant(p, NOTE_KEY, JSON.stringify(note))
      for (const [key, value] of Object.entries(plants)) await plant(p, key, value)
      for (const script of scripts) await p.addInitScript({ content: withGmStorage(script.code) })
    }
  })
  return { p, errors }
}
const whoRuns = (p) => p.evaluate(({ parts, running, idle }) => {
  const list = (name) => (document.documentElement.getAttribute(name) ?? '').split(' ').filter(Boolean)
  return { megapack: list(parts), copy: list(running), idle: list(idle) }
}, { parts: PARTS_ATTRIBUTE, running: RUNNING_ATTRIBUTE, idle: IDLE_ATTRIBUTE })
const storedNote = (p) => p.evaluate((key) => JSON.parse(window.localStorage.getItem(key)), NOTE_KEY)
const storedOld = (p) => p.evaluate((key) => JSON.parse(window.localStorage.getItem(key)), GM_PREFIX + OLD_COPIES_KEY)
const MEGAPACK_BAR = '.megapack-copies-bar'
const SETTLE_WAIT_MS = 2500
// Opens `loads` pages in turn, each with its own `scripts`, `switches` (saved as the solver's own choice), `note`, `late` and `plants`, and gives each to `check` while it is open.
const inLoads = async (loads, check) => {
  const context = await browser().newContext(PICTURE_CONTEXT)
  try {
    for (const [index, load] of loads.entries()) {
      const { p, errors } = await loadWith(context, load.scripts, load)
      try {
        await check(p, index, errors)
      } finally {
        await p.close()
      }
    }
  } finally {
    await closeRouted(context)
    await context.close()
  }
}

describe('a script installed both ways runs once, and the Megapack wins', () => {
  const darkEntries = async (p) => (await entries(p)).filter((text) => text === 'Dark Page').length
  /** @type {[string, { code: string }[], string[] | null, string[]][]} */
  const cases = [
    ['the Megapack first, on a first visit', [MEGAPACK, DARK], null, ['idle', 'idle']],
    ['the Megapack first, on a later load', [MEGAPACK, DARK], ['dark-page'], ['idle', 'idle']],
    ['the copy first, on a first visit: it starts at once, and the Megapack holds its part back for that load only', [DARK, MEGAPACK], null, ['copy', 'idle']],
    ['the copy first, on a later load: it waits for the Megapack', [DARK, MEGAPACK], ['dark-page'], ['idle', 'idle']]
  ]
  for (const [name, order, note, expected] of cases) {
    // A copy that starts first with no note is told nothing by a Megapack that has not started yet. Both start at the page's start, the copy is first, and the Megapack's start sees the copy's note;
    // so the Megapack comes in after the page is up, as a slow Tampermonkey start would.
    const lateFirst = order[0] === DARK && note === null
    const loads = expected.map((_, i) => ({ scripts: i === 0 && lateFirst ? [DARK] : order, late: i === 0 && lateFirst ? [MEGAPACK] : [], switches: ['dark-page'], note: i === 0 ? note : null }))
    it(`${name}`, () => inLoads(loads, async (p, index, errors) => {
      await DARK_PAGE.ready(p)
      await p.waitForFunction(([running, idle]) => document.documentElement.hasAttribute(running) || document.documentElement.hasAttribute(idle), [RUNNING_ATTRIBUTE, IDLE_ATTRIBUTE])
      assert.equal(await darkEntries(p), 1, 'Dark Page ran once')
      assert.equal(await p.locator(DARK_PAGE.style).count(), 1, 'the page was colored once')
      const who = await whoRuns(p)
      assert.deepEqual(expected[index] === 'idle' ? who.idle : who.copy, ['dark-page'], `load ${index + 1}: ${JSON.stringify(who)}`)
      assert.deepEqual(expected[index] === 'idle' ? who.megapack : who.megapack.filter((id) => id === 'dark-page'), expected[index] === 'idle' ? ['dark-page'] : [])
      assert.deepEqual(errors, [])
    }))
  }

  it('with the Megapack removed, a copy with a note starts after a wait and clears it, and starts with no wait on the next load', () => inLoads([
    { scripts: [DARK], note: ['dark-page', 'ui-tweaks'] },
    { scripts: [DARK] }
  ], async (p, index) => {
    await DARK_PAGE.ready(p)
    assert.deepEqual((await whoRuns(p)).copy, ['dark-page'])
    assert.deepEqual(await storedNote(p), ['ui-tweaks'], 'only its own part of the note is cleared')
  }))

  it('with no Megapack ever installed, a copy starts as it does now', () => inLoads([{ scripts: [DARK] }], async (p) => {
    await DARK_PAGE.ready(p)
    assert.deepEqual((await whoRuns(p)).copy, ['dark-page'])
    assert.equal(await storedNote(p), null)
  }))

  for (const order of [[MEGAPACK, DARK], [DARK, MEGAPACK]]) {
    it(`with the part switched off in the Megapack, its copy runs, ${order[0] === MEGAPACK ? 'the Megapack first' : 'the copy first'}`, () => inLoads([{ scripts: order, switches: ['ui-tweaks'], note: ['dark-page'] }], async (p) => {
      await DARK_PAGE.ready(p)
      const who = await whoRuns(p)
      assert.deepEqual(who.copy, ['dark-page'])
      assert.deepEqual(who.idle, [])
      assert.equal(await darkEntries(p), 1)
    }))
  }

  describe('the bar', () => {
    it('names exactly the copies found, with no word for any one of them', () => inLoads([{ scripts: [MEGAPACK, DARK, SEPARATE('text-anywhere.user.js')], switches: ['dark-page', 'text-anywhere', 'ui-tweaks'] }], async (p) => {
      await p.locator(MEGAPACK_BAR).waitFor({ state: 'visible', timeout: SETTLE_WAIT_MS * 2 })
      const text = await p.locator(MEGAPACK_BAR).innerText()
      assert.match(text, /Dark Page and Text Anywhere/)
      assert.doesNotMatch(text, /UI Tweaks/)
      assert.match(text, /can be removed in Tampermonkey/)
      assert.equal(await p.locator(MEGAPACK_BAR).count(), 1)
    }))

    it('goes with a press on the board, and is back on the next load', () => {
      const load = { scripts: [MEGAPACK, DARK], switches: ['dark-page'] }
      return inLoads([load, load], async (p) => {
        await p.locator(MEGAPACK_BAR).waitFor({ state: 'visible', timeout: SETTLE_WAIT_MS * 2 })
        await clickCell(p, 4, 4)
        assert.equal(await p.locator(MEGAPACK_BAR).count(), 0)
      })
    })

    it('stays away when there are no copies', () => inLoads([{ scripts: [MEGAPACK], switches: ['dark-page'] }], async (p) => {
      await DARK_PAGE.ready(p)
      await p.waitForTimeout(SETTLE_WAIT_MS) // nothing happens: the look is made within this time
      assert.equal(await p.locator(MEGAPACK_BAR).count(), 0)
    }))
  })

  describe('a copy older than the check', () => {
    const old = OLD('dark-page.user.js')
    for (const [name, order] of [['the Megapack first', [MEGAPACK, old]], ['the copy first', [old, MEGAPACK]]]) {
      it(`keeps running, and the Megapack's part stays off until the first load without the copy, ${name}`, () => inLoads([
        { scripts: order, switches: ['dark-page'] },
        { scripts: order, switches: ['dark-page'] },
        { scripts: [MEGAPACK], switches: ['dark-page'] },
        { scripts: [MEGAPACK], switches: ['dark-page'] }
      ], async (p, index) => {
        if (index === 0) {
          // The first load has both running: the copy cannot be seen before its entry is there.
          await p.locator(MEGAPACK_BAR).waitFor({ state: 'visible', timeout: SETTLE_WAIT_MS * 2 })
          assert.deepEqual(await storedOld(p), ['dark-page'])
        } else if (index === 1) {
          await p.locator(DARK_PAGE.style).first().waitFor({ state: 'attached' })
          // The bar first: the settings dialog the count of entries opens hides it.
          await p.locator(MEGAPACK_BAR).waitFor({ state: 'visible', timeout: SETTLE_WAIT_MS * 2 })
          assert.match(await p.locator(MEGAPACK_BAR).innerText(), /Dark Page/)
          assert.equal(await darkEntries(p), 1, 'the older copy runs alone')
          assert.deepEqual((await whoRuns(p)).megapack, [], 'the Megapack held its part back')
        } else if (index === 2) {
          // The copy is gone: the look at this load finds it so and starts the part that what the last load saved had held back (#2165).
          await p.locator(DARK_PAGE.style).first().waitFor({ state: 'attached', timeout: SETTLE_WAIT_MS * 2 })
          assert.deepEqual((await whoRuns(p)).megapack, ['dark-page'])
          assert.deepEqual(await storedOld(p), [])
          assert.equal(await darkEntries(p), 1, 'the part started once')
        } else {
          await p.locator(DARK_PAGE.style).first().waitFor({ state: 'attached' })
          assert.deepEqual((await whoRuns(p)).megapack, ['dark-page'])
          assert.equal(await p.locator(MEGAPACK_BAR).count(), 0)
        }
      }))
    }

    it('an updated copy ends the hold: the part starts on the load after it', () => inLoads([
      { scripts: [MEGAPACK, old], switches: ['dark-page'] },
      { scripts: [MEGAPACK, old], switches: ['dark-page'] },
      { scripts: [MEGAPACK, DARK], switches: ['dark-page'] },
      { scripts: [MEGAPACK, DARK], switches: ['dark-page'] }
    ], async (p, index) => {
      await p.locator(DARK_PAGE.style).first().waitFor({ state: 'attached' })
      if (index < 2) await p.locator(MEGAPACK_BAR).waitFor({ state: 'visible', timeout: SETTLE_WAIT_MS * 2 })
      if (index === 2) {
        await p.waitForFunction((key) => JSON.parse(window.localStorage.getItem(key)).length === 0, GM_PREFIX + OLD_COPIES_KEY, { timeout: SETTLE_WAIT_MS * 2 })
        assert.deepEqual(await whoRuns(p), { megapack: [], copy: ['dark-page'], idle: [] }, 'the updated copy started, so the part does not')
      }
      if (index === 3) assert.deepEqual((await whoRuns(p)).idle, ['dark-page'])
    }))
  })
})

const PORTAL = 'https://logic-masters.de/Raetselportal/'
const PENPA = 'https://swaroopg92.github.io/penpa-edit/'
const FORK = 'https://chinstrap45.github.io/penpa-edit/'
const BLANK = { contentType: 'text/html; charset=utf-8', body: '<!doctype html><meta charset="utf-8"><body>page</body>' }
const LIST_TOOLS_BUTTON = '#lm-list-tools-menu-button'

// A page of another site, every request answered here or aborted, the Megapack run at the start of the page as Tampermonkey runs it.
async function onOtherSite (t, switches, url, check, megapack = MEGAPACK) {
  const context = await browser().newContext(PICTURE_CONTEXT)
  t.after(() => context.close())
  await context.route('**/*', (route) => [PORTAL, PENPA, FORK].some((site) => route.request().url().startsWith(site)) ? route.fulfill(BLANK) : route.abort())
  await context.addInitScript(([key, value]) => window.localStorage.setItem(key, value), [GM_PREFIX + SWITCHES_KEY, JSON.stringify(Object.fromEntries(switches.map((id) => [id, true])))])
  await context.addInitScript({ content: withGmStorage(megapack.code) })
  const p = await context.newPage()
  await p.goto(url, { waitUntil: 'commit' })
  await check(p)
}

const PLAIN_DIALOG = '#megapack-plain'

describe('the Puzzle Megapack on the other sites', () => {
  it('Logic Masters has a "Choose scripts" menu item whose dialog has the same switches, summaries and "All scripts", and saves to the same storage', async (t) => {
    await onOtherSite(t, ['logic-masters-list-tools'], PORTAL, async (p) => {
      await p.locator(LIST_TOOLS_BUTTON).waitFor({ state: 'attached' })
      assert.deepEqual(await p.evaluate(() => Object.keys(/** @type {any} */ (window).__gmMenu)), [MENU_LABEL])
      await pressMenu(p)
      const box = p.locator(PLAIN_DIALOG)
      await box.waitFor({ state: 'visible' })
      const rows = await box.locator('input[data-part]').evaluateAll((inputs) => inputs.map((input) => [input.dataset.part, input.checked]))
      assert.deepEqual(rows.map(([id]) => id).sort(), PARTS.map(({ id }) => id).sort())
      assert.deepEqual(rows.filter(([, on]) => on).map(([id]) => id), ['logic-masters-list-tools'])
      assert.match(await box.innerText(), /takes effect after you reload/)
      assert.match(await box.innerText(), new RegExp(PARTS.find(({ id }) => id === 'dark-page').summary))
      assert.equal(await box.locator('[data-act="copy-settings"]').count(), 0, 'the settings are SudokuPad\'s')
      await box.locator('input[data-part="dark-page"]').check()
      await checkHomepageLink(p, box.getByRole('link', { name: 'Homepage' }))
      assert.equal(await box.locator('input[data-part="dark-page"]').isChecked(), true, 'the switches stay as ticked')
      await checkPlainRow(p, box)
      await box.locator('input[data-part="dark-page"]').uncheck()
      await box.locator('input[data-all]').click()
      await box.locator('input[data-all]').click()
      await box.locator('input[data-part="dark-page"]').check()
      await box.getByRole('button', { name: 'Cancel' }).click()
      assert.equal(await box.count(), 0)
      assert.deepEqual(await savedSwitches(p), { 'logic-masters-list-tools': true }, 'Cancel changes nothing')
      await pressMenu(p)
      await box.locator('input[data-part="dark-page"]').check()
      await box.getByRole('button', { name: 'Save' }).click()
      assert.equal(await box.count(), 0)
      assert.deepEqual(await savedSwitches(p), { 'dark-page': true, 'logic-masters-list-tools': true })
      assert.equal(await p.evaluate((key) => JSON.parse(window.localStorage.getItem(key)), GM_PREFIX + CHOSEN_KEY), true)
    })
  })

  it('Save in the Megapack\'s own dialog writes only the switches changed there, so the ones another tab saved since it opened stay', async (t) => {
    await onOtherSite(t, ['logic-masters-list-tools'], PORTAL, async (p) => {
      await p.locator(LIST_TOOLS_BUTTON).waitFor({ state: 'attached' })
      await pressMenu(p)
      const box = p.locator(PLAIN_DIALOG)
      await saveInAnotherTab(p, ['pen-tool-extras'])
      await box.locator('input[data-part="dark-page"]').check()
      await box.getByRole('button', { name: 'Save' }).click()
      assert.deepEqual(await savedSwitches(p), { 'dark-page': true, 'pen-tool-extras': true })
    })
  })

  it('without Tampermonkey\'s menu the parts still start on Logic Masters and Penpa+, with no error', async (t) => {
    const withoutMenu = { ...MEGAPACK, code: MEGAPACK.code.replace('// @grant        GM_registerMenuCommand\n', '') }
    assert.notEqual(withoutMenu.code, MEGAPACK.code)
    await onOtherSite(t, ['logic-masters-list-tools'], PORTAL, async (p) => {
      await p.locator(LIST_TOOLS_BUTTON).waitFor({ state: 'attached' })
      assert.equal(await p.evaluate(() => /** @type {any} */ (window).__gmMenu), undefined)
    }, withoutMenu)
    await onOtherSite(t, ['penpa-redirect'], `${PENPA}index.html#m=solve&p=abc%2Fdef`, (p) => p.waitForURL(`${FORK}solve.html#m=solve&p=abc%2Fdef`), withoutMenu)
  })

  it('a Save that fails in the Logic Masters dialog keeps the dialog open, says so, and leaves the switches as they were', async (t) => {
    await onOtherSite(t, ['logic-masters-list-tools'], PORTAL, async (p) => {
      await p.locator(LIST_TOOLS_BUTTON).waitFor({ state: 'attached' })
      await p.evaluate(() => {
        const set = window.GM_setValue
        window.GM_setValue = (key, value) => { if (key === 'megapack-chosen') throw new Error('refused'); return set(key, value) }
      })
      await pressMenu(p)
      const box = p.locator(PLAIN_DIALOG)
      await box.locator('input[data-part="dark-page"]').check()
      await box.getByRole('button', { name: 'Save' }).click()
      assert.match(await box.locator('[role="alert"]').innerText(), /^Not saved: refused/)
      assert.equal(await box.isVisible(), true)
      assert.deepEqual(await savedSwitches(p), { 'logic-masters-list-tools': true })
      await p.keyboard.press('Escape')
      assert.equal(await box.count(), 0)
      await pressMenu(p)
      await box.waitFor({ state: 'visible' })
    })
  })

  it('a Penpa+ page that stays open has the menu item, and it opens the switches there', async (t) => {
    await onOtherSite(t, [], `${PENPA}index.html`, async (p) => {
      await p.waitForLoadState('load')
      assert.deepEqual(await p.evaluate(() => Object.keys(/** @type {any} */ (window).__gmMenu)), [MENU_LABEL])
      await pressMenu(p)
      await p.locator(PLAIN_DIALOG).waitFor({ state: 'visible' })
    })
  })

  it('Logic Masters List Tools adds its button on a portal page when it is on, and nothing when it is off', async (t) => {
    await onOtherSite(t, ['logic-masters-list-tools'], PORTAL, (p) => p.locator(LIST_TOOLS_BUTTON).waitFor({ state: 'attached' }))
    await onOtherSite(t, [], PORTAL, async (p) => {
      await p.waitForLoadState('load')
      assert.equal(await p.locator(LIST_TOOLS_BUTTON).count(), 0)
    })
  })

  it('Penpa+ Redirect leaves a solve link for the fork when it is on, and the page stays where it is when it is off', async (t) => {
    const link = `${PENPA}index.html#m=solve&p=abc%2Fdef`
    await onOtherSite(t, ['penpa-redirect'], link, (p) => p.waitForURL(`${FORK}solve.html#m=solve&p=abc%2Fdef`))
    await onOtherSite(t, [], link, async (p) => {
      await p.waitForLoadState('load')
      assert.equal(p.url(), link)
    })
  })
})

// The scripts for Logic Masters, installed both ways on a stand-in for the portal (spec #1933).
describe('a Logic Masters script installed both ways runs once, and the Megapack wins', () => {
  const PAGE = { contentType: 'text/html; charset=utf-8', body: '<!doctype html><meta charset="utf-8"><body><div><a href="/Raetselportal/Raetsel/zeigen.php?id=1">One</a></div><div><a href="/Raetselportal/Raetsel/zeigen.php?id=2">Two</a></div></body>' }
  const LIST_TOOLS = SEPARATE('logic-masters-list-tools.user.js')
  const PREVIEW = SEPARATE('logic-masters-puzzle-preview.user.js')
  const HISTORY = SEPARATE('puzzle-history.user.js')
  const loadsOnPortal = async (loads, check) => {
    const context = await browser().newContext(PICTURE_CONTEXT)
    try {
      await context.route('**/*', (route) => route.request().url().startsWith(PORTAL) ? route.fulfill(PAGE) : route.abort())
      for (const [index, { scripts, switches }] of loads.entries()) {
        const p = await context.newPage()
        try {
          if (switches !== null) await plant(p, GM_PREFIX + SWITCHES_KEY, JSON.stringify(Object.fromEntries(switches.map((id) => [id, true]))))
          for (const script of scripts) await p.addInitScript({ content: withGmStorage(script.code) })
          await p.goto(PORTAL + 'index.php', { waitUntil: 'load' })
          await check(p, index)
        } finally {
          await p.close()
        }
      }
    } finally {
      await context.close()
    }
  }

  /** @type {[string, string, { code: string }, (p: import('playwright').Page) => Promise<number>][]} */
  const scripts = [
    ['Logic Masters List Tools', 'logic-masters-list-tools', LIST_TOOLS, (p) => p.locator('#lm-list-tools').count()],
    ['Logic Masters Puzzle Preview', 'logic-masters-puzzle-preview', PREVIEW, (p) => p.locator('.puzzle-preview').count()]
  ]
  for (const [name, part, copy, count] of scripts) {
    for (const order of [[MEGAPACK, copy], [copy, MEGAPACK]]) {
      it(`${name} runs once beside the Megapack, ${order[0] === MEGAPACK ? 'the Megapack first' : 'the copy first'}, on a first visit and after it`, () => loadsOnPortal([
        { scripts: order, switches: [part] },
        { scripts: order, switches: [part] }
      ], async (p, index) => {
        await p.waitForFunction((name) => document.documentElement.hasAttribute(name), PARTS_ATTRIBUTE)
        await p.waitForFunction(([running, idle]) => document.documentElement.hasAttribute(running) || document.documentElement.hasAttribute(idle), [RUNNING_ATTRIBUTE, IDLE_ATTRIBUTE])
        const who = await whoRuns(p)
        assert.equal(who.copy.length + who.megapack.length, 1, `load ${index + 1}: ${JSON.stringify(who)}`)
        assert.equal(await count(p), part === 'logic-masters-puzzle-preview' ? 2 : 1)
      }))
    }
  }

  it('a Logic Masters List Tools copy older than the check keeps running, and the Megapack\'s part is held back from the next load until the first one without the copy', () => loadsOnPortal([
    { scripts: [MEGAPACK, OLD('logic-masters-list-tools.user.js')], switches: ['logic-masters-list-tools'] },
    { scripts: [MEGAPACK, OLD('logic-masters-list-tools.user.js')], switches: ['logic-masters-list-tools'] },
    { scripts: [MEGAPACK], switches: ['logic-masters-list-tools'] }
  ], async (p, index) => {
    await p.waitForFunction((name) => document.documentElement.hasAttribute(name), PARTS_ATTRIBUTE)
    if (index === 0) {
      assert.equal(await p.locator('#lm-list-tools').count(), 2, 'both ran on the first load')
      await p.waitForFunction((key) => window.localStorage.getItem(key) !== null, GM_PREFIX + OLD_COPIES_KEY, { timeout: SETTLE_WAIT_MS * 2 })
    } else if (index === 1) {
      assert.deepEqual((await whoRuns(p)).megapack, [])
      assert.equal(await p.locator('#lm-list-tools').count(), 1)
    } else {
      await p.locator('#lm-list-tools').waitFor({ state: 'attached', timeout: SETTLE_WAIT_MS * 2 })
      assert.deepEqual((await whoRuns(p)).megapack, ['logic-masters-list-tools'])
      assert.equal(await p.locator('#lm-list-tools').count(), 1)
    }
  }))

  it('Puzzle History runs once beside the Megapack on Logic Masters', () => loadsOnPortal([{ scripts: [MEGAPACK, HISTORY], switches: ['puzzle-history'] }], async (p) => {
    await p.waitForFunction((name) => document.documentElement.hasAttribute(name), IDLE_ATTRIBUTE)
    assert.deepEqual(await whoRuns(p), { megapack: ['puzzle-history'], copy: [], idle: ['puzzle-history'] })
  }))
})

// The first run (#2009, spec #1933): the Megapack switches on the parts that have a separate copy running, once for each site.
describe('the first run', () => {
  const WELCOME = '.megapack-welcome-bar'
  const TEXT_ANYWHERE = SEPARATE('text-anywhere.user.js')
  const answered = (p) => p.evaluate((key) => JSON.parse(window.localStorage.getItem(key)), GM_PREFIX + ANSWERED_KEY)
  const bar = async (p) => {
    await p.locator(WELCOME).waitFor({ state: 'visible', timeout: SETTLE_WAIT_MS * 2 })
    return p.locator(WELCOME).innerText()
  }

  it('with no copy it changes nothing but the bar and the button, the bar opens the switches, and it stays on every load until it is answered', () => inLoads([
    { scripts: [MEGAPACK] },
    { scripts: [MEGAPACK] },
    { scripts: [MEGAPACK] }
  ], async (p, index) => {
    assert.match(await bar(p), /everything in it is off/)
    assert.deepEqual((await whoRuns(p)).megapack, [])
    assert.equal(await savedSwitches(p), null)
    if (index === 2) {
      await p.locator(`${WELCOME} [data-act="open-switches"]`).click()
      await p.locator(DIALOG).waitFor({ state: 'visible' })
      assert.equal(await p.locator(WELCOME).count(), 0, 'the button takes the bar away')
      assert.equal(await answered(p), true)
    }
  }))

  it('a press on the board takes the bar away without answering it, so it is back on the next load', () => inLoads([{ scripts: [MEGAPACK] }, { scripts: [MEGAPACK] }], async (p) => {
    await bar(p)
    await clickCell(p, 4, 4)
    assert.equal(await p.locator(WELCOME).count(), 0)
    assert.equal(await answered(p), null)
  }))

  it('a SudokuPad dialog hides the bar while it is open', () => inLoads([{ scripts: [MEGAPACK] }], async (p) => {
    await bar(p)
    await openSettings(p)
    assert.equal(await p.locator(WELCOME).isVisible(), false, 'under the settings dialog')
    await p.keyboard.press('Escape')
    await p.locator(WELCOME).waitFor({ state: 'visible' })
  }))

  it('answered by its × it stays away on the next load', () => inLoads([{ scripts: [MEGAPACK] }, { scripts: [MEGAPACK] }], async (p, index) => {
    if (index === 0) {
      await bar(p)
      await p.locator(`${WELCOME} [aria-label="Dismiss"]`).click()
      assert.equal(await answered(p), true)
    } else {
      await p.waitForTimeout(SETTLE_WAIT_MS) // nothing happens: the bar would be shown within this time
      assert.equal(await p.locator(WELCOME).count(), 0)
    }
  }))

  it('a removed script\'s leftover settings switch nothing on', () => inLoads([{ scripts: [MEGAPACK], plants: { [GM_PREFIX + 'dark-page']: '{"leftover":true}', darkpage: '{"leftover":true}' } }], async (p) => {
    assert.match(await bar(p), /everything in it is off/)
    assert.equal(await savedSwitches(p), null)
  }))

  it('with a copy of some parts, those parts are on after a reload and the copies go idle', () => inLoads([
    { scripts: [MEGAPACK, DARK, TEXT_ANYWHERE] },
    { scripts: [MEGAPACK, DARK, TEXT_ANYWHERE] }
  ], async (p, index) => {
    if (index === 0) {
      const text = await bar(p)
      assert.match(text, /switched on Dark Page and Text Anywhere/)
      assert.match(text, /can be removed in Tampermonkey/)
      assert.deepEqual(await savedSwitches(p), { 'dark-page': true, 'text-anywhere': true })
      assert.equal(await p.locator(`${WELCOME} [data-act="open-switches"]`).count(), 1)
      assert.deepEqual((await whoRuns(p)).megapack, [], 'every part is off for the load of the first run')
      await p.locator(`${WELCOME} [data-act="open-switches"]`).click()
      const rows = await p.locator(`${DIALOG} input[data-part]`).evaluateAll((inputs) => inputs.filter((input) => input.checked).map((input) => input.dataset.part))
      assert.deepEqual(rows.sort(), ['dark-page', 'text-anywhere'], 'the dialog the bar opens shows what the look switched on')
    } else {
      await DARK_PAGE.ready(p)
      await p.waitForFunction((name) => document.documentElement.getAttribute(name) === 'dark-page text-anywhere', IDLE_ATTRIBUTE)
      const who = await whoRuns(p)
      assert.deepEqual(who.megapack, ['dark-page', 'text-anywhere'])
      assert.deepEqual(who.idle, ['dark-page', 'text-anywhere'])
      assert.equal(await p.locator(SCRIPTS.find((script) => script.name === 'UI Tweaks').style).count(), 0)
    }
  }))

  it('with a copy of every part, every part is on', () => inLoads([{ scripts: [MEGAPACK, ...SCRIPTS.map((script) => SEPARATE(script.file))] }], async (p) => {
    await bar(p)
    assert.deepEqual(Object.keys(await savedSwitches(p)).sort(), [...ALL].sort())
  }))

  it('a part switched off after the first run stays off with its copy still installed', () => inLoads([
    { scripts: [MEGAPACK, DARK] },
    { scripts: [MEGAPACK, DARK] },
    { scripts: [MEGAPACK, DARK] }
  ], async (p, index) => {
    if (index === 0) {
      await bar(p)
    } else if (index === 1) {
      await DARK_PAGE.ready(p)
      await openScriptDialog(p, MEGAPACK_NAME, DIALOG)
      await p.locator(`${DIALOG} input[data-part="dark-page"]`).uncheck()
      await dialogButton(p, 'Save').click()
      assert.deepEqual(await savedSwitches(p), {})
    } else {
      await DARK_PAGE.ready(p)
      await p.waitForTimeout(SETTLE_WAIT_MS) // nothing happens: the look is made within this time
      assert.deepEqual(await savedSwitches(p), {}, 'the look did not switch it on again')
      assert.deepEqual((await whoRuns(p)).copy, ['dark-page'], 'its copy runs')
    }
  }))
})

describe('the first run on Logic Masters', () => {
  const PAGE = { contentType: 'text/html; charset=utf-8', body: '<!doctype html><meta charset="utf-8"><body><div><a href="/Raetselportal/Raetsel/zeigen.php?id=1">One</a></div></body>' }
  const LIST_TOOLS = SEPARATE('logic-masters-list-tools.user.js')
  const visit = async (scripts, seeded, check) => {
    const context = await browser().newContext(PICTURE_CONTEXT)
    try {
      await context.route('**/*', (route) => route.request().url().startsWith(PORTAL) ? route.fulfill(PAGE) : route.abort())
      const p = await context.newPage()
      if (seeded) await plant(p, GM_PREFIX + SWITCHES_KEY, JSON.stringify({ 'dark-page': true }))
      for (const script of scripts) await p.addInitScript({ content: withGmStorage(script.code) })
      await p.goto(PORTAL + 'index.php', { waitUntil: 'load' })
      await p.locator('.megapack-welcome-bar').waitFor({ state: 'visible', timeout: SETTLE_WAIT_MS * 2 })
      await check(p)
    } finally {
      await context.close()
    }
  }

  it('finds a copy there on the first visit though the switches are already saved, and the bar says where the switches are', () => visit([MEGAPACK, LIST_TOOLS], true, async (p) => {
    const text = await p.locator('.megapack-welcome-bar').innerText()
    assert.match(text, /switched on Logic Masters List Tools/)
    assert.match(text, /Tampermonkey's menu, under "Choose scripts"/)
    assert.deepEqual(await savedSwitches(p), { 'dark-page': true, 'logic-masters-list-tools': true })
  }))

  it('with Puzzle History among the copies the bar says to switch the part off first, since its list is on SudokuPad and stands aside there', () => visit([MEGAPACK, SEPARATE('puzzle-history.user.js')], false, async (p) => {
    assert.match(await p.locator('.megapack-welcome-bar').innerText(), /switch Puzzle History off under "Choose scripts".*reload SudokuPad, press Save all/)
  }))

  it('with no copy the bar opens the switches here and nothing is switched on', () => visit([MEGAPACK], false, async (p) => {
    assert.match(await p.locator('.megapack-welcome-bar').innerText(), /Tampermonkey's menu, under "Choose scripts"/)
    assert.equal(await savedSwitches(p), null)
    await p.locator('.megapack-welcome-bar [data-act="open-switches"]').click()
    await p.locator(PLAIN_DIALOG).waitFor({ state: 'visible' })
    assert.equal(await p.locator('.megapack-welcome-bar').count(), 0)
  }))
})

// The three pages Logic Masters List Tools' corner differs on: one button alone, the Unobserve button beside it, and the Ignore and Next row over it.
describe('the Megapack\'s bars and Logic Masters List Tools\' corner', () => {
  const BODY = { contentType: 'text/html; charset=utf-8', body: '<!doctype html><meta charset="utf-8"><body>page</body>' }
  const COPIES = ['logic-masters-list-tools.user.js', 'logic-masters-puzzle-preview.user.js', 'puzzle-history.user.js'].map(SEPARATE)
  const BARS = ['.megapack-welcome-bar', '.megapack-copies-bar']
  /** @type {[string, string, string][]} each page: its name, its address and a button of its corner that the others lack */
  const pages = [
    ['a plain page', 'index.php', '#lm-list-tools-button'],
    ['the observation list', 'Suche/erweitert.php?suchliste=beobachtung', '.lm-list-tools-unobserve'],
    ['a puzzle opened from a list', 'Raetsel/zeigen.php?id=000SYN', '#lm-list-tools-next']
  ]
  // The points of a button a press could land on that something else takes.
  const covered = (locator) => locator.evaluate((button) => {
    const box = button.getBoundingClientRect()
    const at = [0.1, 0.5, 0.9]
    return at.flatMap((x) => at.map((y) => document.elementFromPoint(box.left + x * box.width, box.top + y * box.height))).filter((hit) => !button.contains(hit)).map((hit) => hit?.id || hit?.className || hit?.tagName || 'outside the window')
  })
  for (const width of [1200, 1366, 1536, 1920]) {
    for (const [name, path, corner] of pages) {
      it(`${width} px, ${name}: every button on both bars takes its own press`, async () => {
        const context = await browser().newContext({ ...PICTURE_CONTEXT, viewport: { width, height: 768 } })
        try {
          await context.route('**/*', (route) => route.request().url().startsWith(PORTAL) ? route.fulfill(BODY) : route.abort())
          const p = await context.newPage()
          await p.addInitScript(() => window.sessionStorage.setItem('lm-list-tools:opened', JSON.stringify({ '000SYN': '/Raetselportal/Suche/erweitert.php?suchliste=beobachtung' })))
          for (const script of [MEGAPACK, ...COPIES]) await p.addInitScript({ content: withGmStorage(script.code) })
          for (const selector of BARS) {
            await p.goto(PORTAL + path, { waitUntil: 'load' })
            const bar = p.locator(selector)
            await bar.waitFor({ state: 'visible', timeout: SETTLE_WAIT_MS * 2 })
            await p.locator(corner).waitFor({ state: 'visible' })
            const buttons = await bar.locator('button').all()
            assert.equal(buttons.length, 2)
            for (const button of buttons) assert.deepEqual(await covered(button), [], `${await button.innerText()} on ${selector}`)
            await bar.locator('[aria-label="Dismiss"]').click()
            assert.equal(await bar.count(), 0)
          }
        } finally {
          await context.close()
        }
      })
    }
  }
})

// The warning on the bars, followed word for word, with each script's Tampermonkey storage its own, as in a real manager.
describe('moving Puzzle History\'s list to the Megapack', () => {
  const SEPARATE_GM = '__gm_separate__:'
  const HISTORY = withOwnGmStorage(publishedSource('puzzle-history.user.js'), SEPARATE_GM)
  const MEGA = withGmStorage(MEGAPACK.code)
  const EMPTY_PAGE = 'https://sudokupad.app/megapack-empty'
  const PUZZLES = {
    lost: { metadata: { title: 'Lost one', author: 'Ann' } },
    kept: { metadata: { title: 'Kept one', author: 'Bea' } },
    solved: { givens: [...CLASSIC_SOLUTION].flatMap((digit, i) => i === 2 ? [] : [[Math.floor(i / 9), i % 9, Number(digit)]]), metadata: { title: 'Solved one', author: 'Cy', solution: CLASSIC_SOLUTION } }
  }
  const HISTORY_SWITCH = 'input[data-part="puzzle-history"]'
  const row = (p) => p.locator(`${PUZZLE_HISTORY_DIALOG} .puzzle-history-search-row`)
  const openList = async (p) => {
    await p.locator('.puzzle-history-top-button').first().waitFor()
    assert.equal(await p.locator('.puzzle-history-top-button').count(), 1, 'one Puzzle History runs')
    await p.locator('.puzzle-history-top-button').click()
    await row(p).waitFor()
  }
  const listed = (p) => p.locator(`${PUZZLE_HISTORY_DIALOG} li a`).evaluateAll((links) => links.map((link) => ['title', 'setter', 'chip'].map((part) => link.querySelector(`.puzzle-history-${part}`).textContent).join(' | ')).sort())
  const ROWS = ['Kept one | by Bea | In progress', 'Lost one | by Ann | In progress', 'Solved one | by Cy | Solved']

  // Plays three puzzles with the separate script alone and drops SudokuPad's own save of one, then gives `visit`, which opens a puzzle with the scripts given.
  const withOldList = async (body) => {
    const context = await browser().newContext(PICTURE_CONTEXT)
    try {
      const ids = {}
      const visit = async (name, scripts, use, { start = true } = {}) => {
        const { p, errors } = await newPage(context, { firstRun: true })
        await answerTagManager(p)
        await p.route(EMPTY_PAGE, (route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }))
        if (scripts.includes(MEGA)) await p.addInitScript({ content: MEGA })
        // At `document-idle`, as its header asks.
        if (scripts.includes(HISTORY)) await installAtIdle(p, [{ code: HISTORY }])
        await p.goto(`https://sudokupad.app/${ids[name] ?? ''}`, { waitUntil: 'load' })
        if (start) await startPuzzle(p)
        await use(p)
        // SudokuPad saves and Puzzle History copies on the way out.
        await p.goto(EMPTY_PAGE)
        await p.close()
        assert.deepEqual(errors, [])
      }
      const { context: first, p } = await openPage(browser(), {})
      try {
        for (const [name, data] of Object.entries(PUZZLES)) ids[name] = await puzzleIdFor(p, puzzleData({ id: `megapack-${name}`, ...data }))
      } finally {
        await closeRouted(first)
        await first.close()
      }
      for (const name of ['lost', 'kept']) {
        await visit(name, [HISTORY], async (p) => {
          await clickCell(p, 1, 2)
          await p.keyboard.press('5')
        })
      }
      await visit('solved', [HISTORY], async (p) => {
        await clickCell(p, 0, 2)
        await p.keyboard.press(CLASSIC_SOLUTION[2])
        await dialogWith(p, 'You solved the puzzle!').waitFor()
        await dialogButton(p, 'OK').click()
      })
      await visit('kept', [HISTORY], async (p) => {
        await p.evaluate(() => window.localStorage.removeItem('progress_megapack-lost'))
        await openList(p)
        assert.deepEqual(await listed(p), ROWS)
      })
      await body(visit)
    } finally {
      await closeRouted(context)
      await context.close()
    }
  }
  const barText = async (p, selector) => {
    await p.locator(selector).waitFor({ state: 'visible', timeout: SETTLE_WAIT_MS * 2 })
    return p.locator(selector).innerText()
  }
  const saveAll = async (p) => {
    await openList(p)
    const [download] = await Promise.all([p.waitForEvent('download'), row(p).getByRole('button', { name: 'Save all' }).click()])
    return readFileSync(await download.path(), 'utf8')
  }
  const removeSeparate = (p) => p.evaluate((prefix) => Object.keys(window.localStorage).filter((key) => key.startsWith(prefix)).forEach((key) => window.localStorage.removeItem(key)), SEPARATE_GM)
  const loadFile = async (p, text) => {
    await openList(p)
    const [chooser] = await Promise.all([p.waitForEvent('filechooser'), row(p).getByRole('button', { name: 'Load a file' }).click()])
    await chooser.setFiles({ name: 'puzzle-history.json', mimeType: 'application/json', buffer: Buffer.from(text) })
    await p.locator('.puzzle-history-removed').filter({ hasText: /^Loaded/ }).waitFor()
    assert.deepEqual(await listed(p), ROWS)
  }
  const setHistory = async (p, on) => {
    await pressMenu(p)
    await p.locator(DIALOG).waitFor({ state: 'visible' })
    await p.locator(`${DIALOG} ${HISTORY_SWITCH}`).setChecked(on)
    await dialogButton(p, 'Save').click()
  }

  // The separate script and its storage gone, the list is whole and SudokuPad's lost save is offered back.
  const checkMoved = async (visit) => {
    await visit('kept', [MEGA], async (p) => {
      await removeSeparate(p)
      await openList(p)
      assert.deepEqual(await listed(p), ROWS)
    })
    // The restore dialog covers Start Puzzle.
    await visit('lost', [MEGA], (p) => p.locator('dialog.puzzle-history-restore').waitFor({ state: 'visible' }), { start: false })
  }

  it('the first bar\'s steps move every row', () => withOldList(async (visit) => {
    let file
    await visit('kept', [MEGA, HISTORY], async (p) => {
      assert.match(await barText(p, '.megapack-welcome-bar'), /move them first: press Save all in its list, reload, and press Load a file in the Megapack's list\./)
      file = await saveAll(p)
    })
    await visit('kept', [MEGA, HISTORY], (p) => loadFile(p, file))
    await checkMoved(visit)
  }))

  it('the second bar\'s steps move every row', () => withOldList(async (visit) => {
    let file
    await visit('kept', [MEGA, HISTORY], (p) => barText(p, '.megapack-welcome-bar'))
    await visit('kept', [MEGA, HISTORY], async (p) => {
      assert.match(await barText(p, '.megapack-copies-bar'), /move them first: if you have not saved them to a file yet, switch Puzzle History off under "Choose scripts" in Tampermonkey's menu, reload SudokuPad, press Save all in its list, switch Puzzle History on again and reload; then press Load a file in the Megapack's list\./)
      await p.context().route(HISTORY_STEPS_URL.split('#')[0], (route) => route.fulfill({ contentType: 'text/html', body: '<title>stub page</title>' }))
      const [steps] = await Promise.all([p.context().waitForEvent('page'), p.locator('.megapack-copies-bar').getByRole('button', { name: 'Show the steps' }).click()])
      await steps.waitForURL(HISTORY_STEPS_URL)
      await steps.close()
      await setHistory(p, false)
    })
    await visit('kept', [MEGA, HISTORY], async (p) => {
      file = await saveAll(p)
      await p.keyboard.press('Escape')
      await setHistory(p, true)
    })
    await visit('kept', [MEGA, HISTORY], (p) => loadFile(p, file))
    await checkMoved(visit)
  }))
})
