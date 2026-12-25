// The Megapack on the recorded SudokuPad (#2005, #2006, spec #1933): a switch for each part. Tampermonkey's storage is stood in for as Puzzle History's live tests do, on the page's localStorage.
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { pickTool } from '../board.mjs'
import { closeRouted } from '../cache.mjs'
import { captureConsoleErrors, PICTURE_CONTEXT } from '../page.mjs'
import { SCRIPTS, seedColorByDigitOn } from '../scripts.mjs'
import { readFileSync } from 'node:fs'
import { GM_PREFIX, openFresh, openWith, reloadWith, scriptSource, useBrowser, withGmStorage } from '../session.mjs'
import { openScriptDialog, openSettings, dialogButton } from '../settings.mjs'
import { headerVersion } from '../../userscript-header.js'
import { SWITCHES_KEY } from '../../src/puzzle-megapack/switches.js'

const browser = useBrowser()
const MEGAPACK = { code: readFileSync(new URL('../../puzzle-megapack.user.js', import.meta.url), 'utf8') }
const MEGAPACK_NAME = "ChinStrap's Puzzle Megapack"
const DIALOG = '#megapack-dialog'
// Auto Color Cells keeps the id it had before its rename.
const idOf = (script) => script.file === 'auto-color-cells.user.js' ? 'color-by-digit' : script.file.replace('.user.js', '')
const ALL = SCRIPTS.map(idOf)

// The switches as Tampermonkey's storage holds them, planted before the page loads (null plants none).
const seedSwitches = (switches) => async (p, errors) => {
  captureConsoleErrors(p, errors)
  // Auto Color Cells is seeded On only where its own representative action is not what the test runs.
  if (switches === ALL) await seedColorByDigitOn(p)
  if (switches !== null) await p.addInitScript(([key, value]) => { if (window.localStorage.getItem(key) === null) window.localStorage.setItem(key, value) }, [GM_PREFIX + SWITCHES_KEY, JSON.stringify(Object.fromEntries(switches.map((id) => [id, true])))])
}
const openMegapack = (switches, code = MEGAPACK) => openWith(browser(), [code], { seed: seedSwitches(switches) })
const entries = async (p) => (await (await openSettings(p)).locator('button').allTextContents()).map((text) => text.trim())
const savedSwitches = (p) => p.evaluate((key) => JSON.parse(window.localStorage.getItem(key)), GM_PREFIX + SWITCHES_KEY)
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
      assert.deepEqual(await entries(p), [MEGAPACK_NAME])
      for (const script of SCRIPTS.filter((s) => s.style)) assert.equal(await p.locator(script.style).count(), 0, `${script.name} left ${script.style}`)
      for (const script of SCRIPTS.filter((s) => s.button)) assert.equal(await p.locator(script.button).count(), 0, `${script.name} left ${script.button}`)
      assert.equal(await p.locator('#sudokupad-scripts-notices > *').count(), 0, 'a bar is up')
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
      await p.waitForTimeout(500)
      assert.equal(await p.locator(WELCOME_BAR).count(), 0)
    }))

    it('a separate copy still shows its own', () => fresh(['ui-tweaks.user.js'], undefined, (p) => p.locator(WELCOME_BAR).waitFor({ state: 'visible' })))
  })

  describe('the switches', () => {
    it('lists a switch for every part, the parts for other sites too, and says a change takes effect after a reload', () => withPage(ALL.slice(0, 1), async (p) => {
      await openScriptDialog(p, MEGAPACK_NAME, DIALOG)
      const rows = await p.locator(`${DIALOG} input[data-part]`).evaluateAll((inputs) => inputs.map((input) => [input.dataset.part, input.checked]))
      assert.deepEqual(rows.map(([id]) => id).sort(), [...ALL, 'logic-masters-list-tools', 'logic-masters-puzzle-preview', 'penpa-redirect'].sort())
      assert.deepEqual(rows.filter(([, on]) => on).map(([id]) => id), ALL.slice(0, 1))
      assert.match(await p.locator(DIALOG).innerText(), /takes effect after you reload/)
      assert.equal(await p.locator('.dialog [data-act="copy-settings"]').count(), 0, 'Copy and Paste do not carry the switches')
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

  it('keeps each part\'s own version, which a separate copy shows too', () => {
    for (const script of SCRIPTS) {
      const own = headerVersion(scriptSource(script.file))
      assert.ok(new RegExp(`var VERSION\\d* = "${own.replaceAll('.', '\\.')}"`).test(MEGAPACK.code), `${script.file} ${own} is in the Megapack`)
    }
  })
})

const PORTAL = 'https://logic-masters.de/Raetselportal/'
const PENPA = 'https://swaroopg92.github.io/penpa-edit/'
const FORK = 'https://chinstrap45.github.io/penpa-edit/'
const BLANK = { contentType: 'text/html; charset=utf-8', body: '<!doctype html><meta charset="utf-8"><body>page</body>' }
const LIST_TOOLS_BUTTON = '#lm-list-tools-menu-button'

// A page of another site, every request answered here or aborted, the Megapack run at the start of the page as Tampermonkey runs it.
async function onOtherSite (t, switches, url, check) {
  const context = await browser().newContext(PICTURE_CONTEXT)
  t.after(() => context.close())
  await context.route('**/*', (route) => [PORTAL, PENPA, FORK].some((site) => route.request().url().startsWith(site)) ? route.fulfill(BLANK) : route.abort())
  await context.addInitScript(([key, value]) => window.localStorage.setItem(key, value), [GM_PREFIX + SWITCHES_KEY, JSON.stringify(Object.fromEntries(switches.map((id) => [id, true])))])
  await context.addInitScript({ content: withGmStorage(MEGAPACK.code) })
  const p = await context.newPage()
  await p.goto(url, { waitUntil: 'commit' })
  await check(p)
}

describe('the Puzzle Megapack on the other sites', () => {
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
