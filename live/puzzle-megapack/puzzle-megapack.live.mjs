// The Megapack on the recorded SudokuPad (#2005, #2006, spec #1933): a switch for each part. Tampermonkey's storage is stood in for as Puzzle History's live tests do, on the page's localStorage.
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { pickTool } from '../board.mjs'
import { closeRouted } from '../cache.mjs'
import { captureConsoleErrors, PICTURE_CONTEXT } from '../page.mjs'
import { SCRIPTS, seedColorByDigitOn } from '../scripts.mjs'
import { readFileSync } from 'node:fs'
import { addPage, GM_PREFIX, openFresh, openWith, publishedSource, reloadWith, scriptSource, useBrowser, withGmStorage } from '../session.mjs'
import { NOTE_KEY } from '../../lib/separate-copy.js'
import { OLD_COPIES_KEY } from '../../src/puzzle-megapack/copies.js'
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
const loadWith = async (context, scripts, { switches = null, note = null, late = [] } = {}) => {
  const { p, errors } = await addPage(context, late, {
    seed: async (p, errors) => {
      captureConsoleErrors(p, errors)
      if (switches !== null) await plant(p, GM_PREFIX + SWITCHES_KEY, JSON.stringify(Object.fromEntries(switches.map((id) => [id, true]))))
      if (note !== null) await plant(p, NOTE_KEY, JSON.stringify(note))
      for (const script of scripts) await p.addInitScript({ content: withGmStorage(script.code) })
    }
  })
  return { p, errors }
}
const whoRuns = (p) => p.evaluate(() => {
  const list = (name) => (document.documentElement.getAttribute(name) ?? '').split(' ').filter(Boolean)
  return { megapack: list('data-megapack-parts'), copy: list('data-separate-running'), idle: list('data-separate-idle') }
})
const storedNote = (p) => p.evaluate((key) => JSON.parse(window.localStorage.getItem(key)), NOTE_KEY)
const storedOld = (p) => p.evaluate((key) => JSON.parse(window.localStorage.getItem(key)), GM_PREFIX + OLD_COPIES_KEY)
const MEGAPACK_BAR = '.megapack-copies-bar'
const SETTLE_WAIT_MS = 2500
// Opens `loads` pages in turn, each with what `forms` says for it, and gives each to `check` while it is open.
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
      await p.waitForTimeout(500)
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

    it('stays away when there are no copies', () => inLoads([{ scripts: [MEGAPACK], switches: ['dark-page'] }], async (p) => {
      await DARK_PAGE.ready(p)
      await p.waitForTimeout(SETTLE_WAIT_MS)
      assert.equal(await p.locator(MEGAPACK_BAR).count(), 0)
    }))
  })

  describe('a copy older than the check', () => {
    const old = OLD('dark-page.user.js')
    for (const [name, order] of [['the Megapack first', [MEGAPACK, old]], ['the copy first', [old, MEGAPACK]]]) {
      it(`keeps running, and the Megapack's part stays off on every load until the copy is gone, ${name}`, () => inLoads([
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
          // The copy is gone, and the look at this load finds it so; the part is still held back by what the last load saved.
          await p.waitForFunction((key) => JSON.parse(window.localStorage.getItem(key)).length === 0, GM_PREFIX + OLD_COPIES_KEY, { timeout: SETTLE_WAIT_MS * 2 })
          assert.equal(await p.locator(DARK_PAGE.style).count(), 0)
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
      if (index === 2) await p.waitForFunction((key) => JSON.parse(window.localStorage.getItem(key)).length === 0, GM_PREFIX + OLD_COPIES_KEY, { timeout: SETTLE_WAIT_MS * 2 })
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
          await plant(p, GM_PREFIX + SWITCHES_KEY, JSON.stringify(Object.fromEntries(switches.map((id) => [id, true]))))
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
        await p.waitForFunction(() => document.documentElement.hasAttribute('data-megapack-parts'))
        await p.waitForTimeout(300)
        const who = await whoRuns(p)
        assert.equal(who.copy.length + who.megapack.length, 1, `load ${index + 1}: ${JSON.stringify(who)}`)
        assert.equal(await count(p), part === 'logic-masters-puzzle-preview' ? 2 : 1)
      }))
    }
  }

  it('a Logic Masters List Tools copy older than the check keeps running, and the Megapack\'s part is held back from the next load', () => loadsOnPortal([
    { scripts: [MEGAPACK, OLD('logic-masters-list-tools.user.js')], switches: ['logic-masters-list-tools'] },
    { scripts: [MEGAPACK, OLD('logic-masters-list-tools.user.js')], switches: ['logic-masters-list-tools'] }
  ], async (p, index) => {
    await p.waitForFunction(() => document.documentElement.hasAttribute('data-megapack-parts'))
    if (index === 0) {
      assert.equal(await p.locator('#lm-list-tools').count(), 2, 'both ran on the first load')
      await p.waitForFunction((key) => window.localStorage.getItem(key) !== null, GM_PREFIX + OLD_COPIES_KEY, { timeout: SETTLE_WAIT_MS * 2 })
    } else {
      assert.deepEqual((await whoRuns(p)).megapack, [])
      assert.equal(await p.locator('#lm-list-tools').count(), 1)
    }
  }))

  it('Puzzle History runs once beside the Megapack on Logic Masters', () => loadsOnPortal([{ scripts: [MEGAPACK, HISTORY], switches: ['puzzle-history'] }], async (p) => {
    await p.waitForFunction(() => document.documentElement.hasAttribute('data-separate-idle'))
    assert.deepEqual(await whoRuns(p), { megapack: ['puzzle-history'], copy: [], idle: ['puzzle-history'] })
  }))
})
