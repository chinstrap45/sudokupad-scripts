// The Megapack in a real Tampermonkey (#2005, spec #1933): it installs, updates over an earlier copy, and every part works under its one header, with Puzzle History's
// four storage permissions and `document-start`. It is installed in a Tampermonkey of its own: beside the separate scripts of install.tampermonkey.mjs they would run twice.
import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { headerField, headerVersion } from '../../userscript-header.js'
import { RAW } from '../../site-pages.js'
import { newPage, gotoPuzzle, PUZZLE_URL, startPuzzle } from '../page.mjs'
import { SUDOKUPAD_ORIGIN } from '../cache.mjs'
import { IDLE_ATTRIBUTE, PARTS_ATTRIBUTE, RUNNING_ATTRIBUTE } from '../../lib/separate-copy.js'
import { DIALOG_ID } from '../../src/puzzle-megapack/dialog.js'
import { closeDialogWith, dialogButton, openScriptDialog, openSettings } from '../settings.mjs'
import { SCRIPTS, UI_TWEAKS_DIALOG } from '../scripts.mjs'
import { middleOf } from '../input.mjs'
import { settle } from '../settle.mjs'
import { lmdPage } from '../../test/lmd-page.js'
import { installedScripts, installScript, launchTampermonkey, serveFiles } from './tampermonkey.mjs'

const FILE = 'puzzle-megapack.user.js'
const MEGAPACK_BAR = '#sudokupad-scripts-notices [data-script="puzzle-megapack"]'
const SOURCE = readFileSync(new URL(`../../${FILE}`, import.meta.url), 'utf8')
const MEGAPACK_NAME = headerField(SOURCE, 'name')
const DIALOG = `#${DIALOG_ID}`
// An address the Megapack's header matches besides sudokupad.app itself (`@match https://*.sudokupad.app/*`).
const SUBDOMAIN = 'https://beta.sudokupad.app'
const RUN_MS = 10000
// The marker also records whether Tampermonkey gave the script `GM_registerMenuCommand` (#2125).
const MARKER = ';((page) => { (page.__ran ||= []).push("megapack"); page.__menuGrant = typeof GM_registerMenuCommand })(typeof unsafeWindow === \'undefined\' ? window : unsafeWindow);'
const HEADER_END = '// ==/UserScript=='
const marked = (text) => text.replace(HEADER_END, `${HEADER_END}\n${MARKER}`)
const MENU_GRANT = /^\/\/ @grant\s+GM_registerMenuCommand\n/m
// A version before the menu item: older, and without its grant.
const earlier = (text) => text.replace(/^(\/\/ @version\s+).*$/m, '$10.0.1').replace(MENU_GRANT, '')
const html = (body) => ({ contentType: 'text/html; charset=utf-8', body })
const PORTAL = 'https://logic-masters.de/Raetselportal/'
const PENPA = 'https://swaroopg92.github.io/penpa-edit/'
const FORK = 'https://chinstrap45.github.io/penpa-edit/'

const attributeOf = (p, name) => p.evaluate((attribute) => document.documentElement.getAttribute(attribute), name)

// Opens the puzzle in a new page of `context`, starts it, waits for Tampermonkey to have run the Megapack there, runs `check(p)` and asserts the page raised no error.
// An `origin` other than sudokupad.app opens the same puzzle there, every request of it answered as sudokupad.app's own.
const onPuzzlePageIn = async (context, check, { origin = SUDOKUPAD_ORIGIN } = {}) => {
  const { p, errors } = await newPage(context)
  try {
    if (origin !== SUDOKUPAD_ORIGIN) await p.route((url) => url.origin === origin, (route) => route.fallback({ url: route.request().url().replace(origin, SUDOKUPAD_ORIGIN) }))
    await gotoPuzzle(p, PUZZLE_URL.replace(SUDOKUPAD_ORIGIN, origin))
    await startPuzzle(p)
    await p.waitForFunction(() => window.__ran?.includes('megapack'), null, { timeout: RUN_MS })
      .catch((cause) => { throw new Error('Tampermonkey did not run the Megapack on the page', { cause }) })
    await check(p, errors)
    assert.deepEqual(errors, [], 'the page raised no error')
  } finally {
    await p.close()
  }
}

describe('the Megapack in Tampermonkey', { concurrency: false }, () => {
  let tm, served
  const files = {}

  before(async () => {
    tm = await launchTampermonkey()
    served = await serveFiles(files)
    files[FILE] = marked(earlier(SOURCE))
  })
  after(async () => {
    await served?.close()
    await tm?.close()
  })

  const onPuzzlePage = (check, options) => onPuzzlePageIn(tm.context, check, options)
  it('installs an earlier version, which has no menu item, and a switch saved there', async () => {
    assert.ok(MENU_GRANT.test(SOURCE), 'the checkout\'s copy asks for the menu')
    assert.equal(await installScript(tm, served.url + FILE), 'Install')
    await onPuzzlePage(async (p) => {
      assert.equal(await p.evaluate(() => /** @type {any} */ (window).__menuGrant), 'undefined')
      await openScriptDialog(p, MEGAPACK_NAME, DIALOG)
      await p.locator(`${DIALOG} input[data-part="dark-page"]`).check()
      await dialogButton(p, 'Save').click()
    })
  })

  it('the checkout\'s copy then installs over it as an update, Tampermonkey accepts its menu grant, and the switch saved before stays', async () => {
    files[FILE] = marked(SOURCE)
    assert.notEqual(await installScript(tm, served.url + FILE), 'Install', 'Tampermonkey offered the checkout\'s copy as a new script, not an update')
    await onPuzzlePage(async (p) => {
      assert.equal(await p.evaluate(() => /** @type {any} */ (window).__menuGrant), 'function', 'the updated script has GM_registerMenuCommand')
      await SCRIPTS.find((script) => script.name === 'Dark Page').ready(p)
      await openScriptDialog(p, MEGAPACK_NAME, DIALOG)
      assert.deepEqual(await p.locator(`${DIALOG} input[data-part]:checked`).evaluateAll((boxes) => boxes.map((box) => box.dataset.part)), ['dark-page'])
      // Back to no part on, as the tests after this one start from.
      await p.locator(`${DIALOG} input[data-part="dark-page"]`).uncheck()
      await dialogButton(p, 'Save').click()
    })
  })

  it('the dashboard lists it once, at the checkout\'s @version', async () => {
    assert.deepEqual(await installedScripts(tm), [{ name: headerField(SOURCE, 'name'), version: headerVersion(SOURCE) }])
  })

  const styled = SCRIPTS.filter((script) => script.style)

  it('with no switch saved, a new install changes nothing on the puzzle page but its one settings button', () => onPuzzlePage(async (p) => {
    const section = await openSettings(p)
    await section.locator('button').filter({ hasText: MEGAPACK_NAME }).waitFor({ state: 'visible', timeout: RUN_MS })
    assert.equal(await section.locator('button').count(), 1)
    for (const script of styled) assert.equal(await p.locator(script.style).count(), 0, `${script.name} started`)
  }))

  it('the dialog switches every part on, and Save keeps them in Tampermonkey\'s storage', () => onPuzzlePage(async (p) => {
    await openScriptDialog(p, MEGAPACK_NAME, DIALOG)
    for (const box of await p.locator(`${DIALOG} input[data-part]`).all()) await box.check()
    await dialogButton(p, 'Save').click()
  }))

  for (const script of SCRIPTS) {
    it(`${script.file}'s part works on the puzzle page`, () => onPuzzlePage(async (p, errors) => {
      await script.ready(p)
        .catch((cause) => { throw new Error(`${script.file}'s part ran but did not start; the page's errors and skip lines: ${JSON.stringify(errors)}`, { cause }) })
      await script.act(p)
    }))
  }

  // The switches are Tampermonkey's, one set for every address the header matches (#2006); in the page's own storage, each origin would have its own.
  it('the switches saved on sudokupad.app are in force on a subdomain of it', () => onPuzzlePage(async (p) => {
    assert.equal(new URL(p.url()).origin, SUBDOMAIN)
    for (const script of styled) await p.locator(script.style).waitFor({ state: 'attached', timeout: RUN_MS })
  }, { origin: SUBDOMAIN }))

  // Tampermonkey runs a script with grants in a sandbox whose `window` is not the page's, and an event takes no such window as its `view` (#2124).
  it('UI Tweaks\' part: the wheel over the board changes the tool, and Shift+wheel turns nothing off', () => onPuzzlePage(async (p) => {
    await openScriptDialog(p, 'UI Tweaks', UI_TWEAKS_DIALOG)
    await p.locator(`${UI_TWEAKS_DIALOG} input[data-option="wheelMode"]`).check()
    await closeDialogWith(p, 'Save', UI_TWEAKS_DIALOG)
    await p.click('#control-normal')
    await p.mouse.move(...middleOf(await p.locator('#board').boundingBox()))
    await p.keyboard.down('Shift')
    await p.mouse.wheel(0, -100)
    await p.keyboard.up('Shift')
    await p.mouse.wheel(0, 100)
    assert.equal(await settle(async () => (await p.evaluate(() => Framework.app.tool)) !== 'normal', true), true, 'the wheel changed the tool')
    assert.equal(await p.locator(MEGAPACK_BAR).count(), 0, 'no bar says the wheel is off')
  }))

  it('on a stand-in for Logic Masters, the list tools and the preview start, and Puzzle History\'s part raises no error', async () => {
    const p = await tm.context.newPage()
    const errors = []
    p.on('pageerror', (error) => errors.push(error.message))
    try {
      await p.route(`${PORTAL}**`, (route) => route.request().url().includes('/Raetsel/zeigen.php?id=1')
        ? route.fulfill(html('<!doctype html><meta charset="utf-8"><body><img src="bild.php?data=1"></body>'))
        : route.fulfill(html(`<!doctype html><meta charset="utf-8"><body><a href="Raetsel/zeigen.php?id=1">Puzzle 1</a>${lmdPage()}</body>`)))
      await p.route('https://logic-masters.de/**', (route) => route.request().url().startsWith(PORTAL) ? route.fallback() : route.abort())
      await p.goto(`${PORTAL}Suche/einfach.php`)
      await p.waitForFunction(() => window.__ran?.includes('megapack'), null, { timeout: RUN_MS })
        .catch((cause) => { throw new Error('Tampermonkey did not run the Megapack on the stand-in', { cause }) })
      await p.locator('.lm-lt-button').first().waitFor({ state: 'attached', timeout: RUN_MS })
      await p.locator('.puzzle-preview').first().waitFor({ state: 'attached', timeout: RUN_MS })
      assert.deepEqual(errors, [])
    } finally {
      await p.close()
    }
  })

  it('on a Penpa+ address, the redirect part opens the link on the fork', async () => {
    const p = await tm.context.newPage()
    try {
      await p.route('**/*', (route) => [PENPA, FORK].some((site) => route.request().url().startsWith(site)) ? route.fulfill(html('<!doctype html><title>blank</title>')) : route.abort())
      await p.goto(`${PENPA}index.html#m=edit&p=abc`, { waitUntil: 'commit' })
      await p.waitForURL(`${FORK}index.html#m=edit&p=abc`, { timeout: RUN_MS })
    } finally {
      await p.close()
    }
  })

  it('the switches hold over an update of the Megapack: the checkout\'s copy installs over a later one, and the parts that were on still start', async () => {
    files[FILE] = marked(SOURCE).replace(/^(\/\/ @version\s+\d+\.\d+\.)(\d+)/m, (_, head, patch) => `${head}${Number(patch) + 1000}`)
    assert.notEqual(await installScript(tm, served.url + FILE), 'Install', 'Tampermonkey offered the later copy as a new script, not an update')
    await onPuzzlePage(async (p) => {
      for (const script of styled) await p.locator(script.style).waitFor({ state: 'attached', timeout: RUN_MS })
    })
  })
})

// What the Megapack will use to tell an older separate copy from nothing: the entry its settings dialog adds to SudokuPad's settings. A copy installed
// the way a user has it, from main where main has the script and from the checkout where it does not yet, has no check of the Megapack's, as an old one has none.
describe('an older separate copy of each SudokuPad script, in Tampermonkey', { concurrency: false }, () => {
  let tm, served

  before(async () => {
    tm = await launchTampermonkey()
    const copies = {}
    for (const script of SCRIPTS) {
      const main = await fetch(RAW + script.file)
      copies[script.file] = main.ok ? await main.text() : readFileSync(new URL(`../../${script.file}`, import.meta.url), 'utf8')
    }
    served = await serveFiles(copies)
    for (const script of SCRIPTS) assert.equal(await installScript(tm, served.url + script.file), 'Install')
  })
  after(async () => {
    await served?.close()
    await tm?.close()
  })

  for (const script of SCRIPTS) {
    it(`${script.name}'s settings entry is on the page`, async () => {
      const { p, errors } = await newPage(tm.context)
      try {
        await gotoPuzzle(p)
        await startPuzzle(p)
        const menu = await openSettings(p)
        await menu.locator('button, [role=button]').filter({ hasText: new RegExp(`^\\s*${script.name}\\s*$`) }).first().waitFor({ state: 'visible', timeout: RUN_MS })
        assert.deepEqual(errors, [])
      } finally {
        await p.close()
      }
    })
  }
})

// A part installed both ways runs once, and the Megapack wins (#2008, spec #1933): the Megapack and the current Dark Page, installed in either order in a Tampermonkey of their own.
// Dark Page runs at `document-start` like the Megapack, so it is the one copy that has to wait for the Megapack's note, or hold the Megapack's part back.
describe('the Megapack beside a separate copy, in Tampermonkey', { concurrency: false }, () => {
  const COPY = 'dark-page.user.js'
  const COPY_SOURCE = readFileSync(new URL(`../../${COPY}`, import.meta.url), 'utf8')
  const dark = SCRIPTS.find((script) => script.name === 'Dark Page')

  for (const order of [[FILE, COPY], [COPY, FILE]]) {
    describe(`installed ${order[0] === FILE ? 'the Megapack first' : 'the copy first'}`, { concurrency: false }, () => {
      let tm, served

      before(async () => {
        tm = await launchTampermonkey()
        served = await serveFiles({ [FILE]: marked(SOURCE), [COPY]: COPY_SOURCE })
        for (const file of order) assert.equal(await installScript(tm, served.url + file), 'Install')
      })
      after(async () => {
        await served?.close()
        await tm?.close()
      })

      const onPage = (check) => onPuzzlePageIn(tm.context, check)
      const darkEntries = async (p) => (await (await openSettings(p)).locator('button').allTextContents()).filter((text) => text.trim() === 'Dark Page').length

      it('before the Megapack\'s part is on, the copy runs', () => onPage(async (p) => {
        await dark.ready(p)
        assert.equal(await attributeOf(p, RUNNING_ATTRIBUTE), 'dark-page')
      }))

      // The first run finds the copy on the load above and notes its part (#2009), so a copy that starts first already has a note to wait for: it stands aside on every load from here.
      it('the part switched on in the Megapack runs once on every load after, and the copy stands aside', async () => {
        await onPage(async (p) => {
          await openScriptDialog(p, MEGAPACK_NAME, DIALOG)
          await p.locator(`${DIALOG} input[data-part="dark-page"]`).check()
          await dialogButton(p, 'Save').click()
        })
        for (let load = 0; load < 3; load++) {
          await onPage(async (p) => {
            await dark.ready(p)
            const sign = await Promise.all([IDLE_ATTRIBUTE, RUNNING_ATTRIBUTE, PARTS_ATTRIBUTE].map((name) => attributeOf(p, name))).then(([idle, running, parts]) => ({ idle, running, parts }))
            assert.deepEqual(sign, { idle: 'dark-page', running: null, parts: 'dark-page' }, `load ${load + 1}`)
            assert.equal(await darkEntries(p), 1, 'Dark Page ran once')
          })
        }
      })
    })
  }
})

// The first run (#2009, spec #1933): the Megapack installed over a separate Dark Page switches that part on, and it holds over a reload. A Tampermonkey of its own, since the switches are saved.
describe('the Megapack\'s first run beside a separate copy, in Tampermonkey', { concurrency: false }, () => {
  const COPY = 'dark-page.user.js'
  const dark = SCRIPTS.find((script) => script.name === 'Dark Page')
  let tm, served

  before(async () => {
    tm = await launchTampermonkey()
    served = await serveFiles({ [FILE]: marked(SOURCE), [COPY]: readFileSync(new URL(`../../${COPY}`, import.meta.url), 'utf8') })
    for (const file of [COPY, FILE]) assert.equal(await installScript(tm, served.url + file), 'Install')
  })
  after(async () => {
    await served?.close()
    await tm?.close()
  })

  it('switches the part on, says so in its bar, and the copy goes idle on the next load', async () => {
    await onPuzzlePageIn(tm.context, async (p) => {
      const bar = p.locator('.megapack-welcome-bar')
      await bar.waitFor({ state: 'visible', timeout: RUN_MS })
      assert.match(await bar.innerText(), /switched on Dark Page/)
    })
    await onPuzzlePageIn(tm.context, async (p) => {
      await dark.ready(p)
      assert.equal(await attributeOf(p, PARTS_ATTRIBUTE), 'dark-page')
      assert.equal(await attributeOf(p, IDLE_ATTRIBUTE), 'dark-page')
    })
  })
})
