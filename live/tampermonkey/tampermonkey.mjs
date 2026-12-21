// Shared by `npm run test:tampermonkey`: a real Tampermonkey in Playwright's Chromium, or in its Firefox under
// `LIVE_BROWSER=firefox`, the way a user installs a script (open its URL, click Install). Not a check itself.
// docs/research/tooling/tampermonkey-in-playwright.md and firefox-in-playwright.md have the recipes and their caveats.
// Playwright cannot reach Firefox's extension pages, so those are read and clicked over Firefox's remote debugging
// protocol (rdp.mjs, docs/adr/0014-firefox-tampermonkey-is-driven-over-remote-debugging.md).
//
// Tampermonkey is closed-source freeware with no redistribution grant, so its CRX (from Google's update endpoint) and
// its signed xpi (from addons.mozilla.org) are fetched at run time into the live cache, beside the SudokuPad recording,
// and never committed. A copy a day old is fetched again. live/README.md § The Tampermonkey test has what the test
// covers and needs.

import { chromium, errors } from 'playwright'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { createServer as createTcpServer } from 'node:net'
import { homedir, tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { closeRouted, harPath, MAX_AGE_MS } from '../cache.mjs'
import { IS_FIREFOX, launchPersistent } from '../session.mjs'
import { connectRdp } from './rdp.mjs'

// Tampermonkey's Chrome Web Store id (its FAQ Q406). An unpacked copy gets another id, derived from its path.
const STORE_ID = 'dhdgffkkebhmkfjojejmpbldmpobfkfo'
// `prodversion` must be at least the extension's `minimum_chrome_version` (120 for 5.5.1).
const CRX_URL = `https://clients2.google.com/service/update2/crx?response=redirect&prodversion=140.0.0.0&acceptformat=crx3&x=id%3D${STORE_ID}%26uc`
const FETCH_MS = 60000
// Tampermonkey's add-on id in Firefox, and addons.mozilla.org's record of it, which names the current signed xpi.
const ADDON_ID = 'firefox@tampermonkey.net'
const AMO_URL = 'https://addons.mozilla.org/api/v5/addons/addon/tampermonkey/'
// How often a Firefox tab is looked at again, having no event to wait for.
const POLL_MS = 200
// How long Tampermonkey gets to open its install page for a URL before the URL is opened again.
const ASK_MS = 5000
const ASK_TRIES = 6
const PAGE_MS = 30000

/** @typedef {Awaited<ReturnType<typeof connectRdp>>} Rdp */
/**
 * The browser with Tampermonkey in it, and the extension's id: in Firefox, the UUID of this profile, with the debugging
 * client that reaches the extension's pages.
 * @typedef {{ context: import('playwright').BrowserContext, id: string, rdp?: Rdp }} Tampermonkey
 */

/** @typedef {{ goto: (url: string) => Promise<unknown>, isClosed: () => boolean, close: () => Promise<unknown> }} OpenerTab a tab, as far as `installScript` uses the one it opens a URL in */
/** @typedef {{ waitForEvent: (event: 'page', options: { predicate: (page: import('playwright').Page) => boolean, timeout: number }) => Promise<import('playwright').Page>, newPage: () => Promise<OpenerTab> }} Opener a context, as far as `installScript` reads one: a test's stand-in has only this */

// The zip inside a CRX3 file: a CRX3 is `Cr24`, version 3 and a header length, all little-endian 32-bit, then
// that many bytes of signed header, then the zip. Throws on anything else, such as an error page.
/** @param {Buffer} bytes */
export function crxZip (bytes) {
  if (bytes.length < 12 || bytes.toString('latin1', 0, 4) !== 'Cr24') throw new Error('not a CRX file: no Cr24 magic')
  const version = bytes.readUInt32LE(4)
  if (version !== 3) throw new Error(`CRX version ${version}, expected 3`)
  const start = 12 + bytes.readUInt32LE(8)
  if (start >= bytes.length) throw new Error('CRX header runs past the end of the file')
  return bytes.subarray(start)
}

// The copy the stamp file `stamp` of `dir` names, while the stamp is under a day old and the copy holds `proof`; else null.
/** @param {string} dir @param {string} stamp @param {string} proof */
function freshCopy (dir, stamp, proof = '') {
  try {
    if (Date.now() - statSync(join(dir, stamp)).mtimeMs > MAX_AGE_MS) return null
    const copy = join(dir, readFileSync(join(dir, stamp), 'utf8').trim())
    statSync(join(copy, proof))
    return copy
  } catch (e) {
    if (e.code === 'ENOENT') return null
    throw e
  }
}

const cacheFolder = () => join(dirname(harPath(process.env, homedir())), 'tampermonkey')

/** @param {string} url */
async function download (url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(FETCH_MS) })
  if (!response.ok) throw new Error(`${url} answered ${response.status}`)
  return Buffer.from(await response.arrayBuffer())
}

// The signed xpi's path, fetched first when there is no fresh copy: the version addons.mozilla.org calls current,
// checked against the hash it gives. Each version keeps its own file, for the CRX's reason below.
export async function ensureXpi (dir = cacheFolder()) {
  const cached = freshCopy(dir, 'fetched-firefox')
  if (cached) return cached
  console.error(`tampermonkey: fetching Tampermonkey for Firefox into ${dir}`)
  const { current_version: { file } } = JSON.parse((await download(AMO_URL)).toString('utf8'))
  const xpi = await download(file.url)
  const hash = `sha256:${createHash('sha256').update(xpi).digest('hex')}`
  if (hash !== file.hash) throw new Error(`${file.url} has ${hash}, and addons.mozilla.org says ${file.hash}`)
  mkdirSync(dir, { recursive: true })
  const work = mkdtempSync(join(dir, 'unpacking-'))
  try {
    const name = basename(new URL(file.url).pathname)
    writeFileSync(join(work, name), xpi)
    renameSync(join(work, name), join(dir, name))
    writeFileSync(join(work, 'fetched-firefox'), `${name}\n`)
    renameSync(join(work, 'fetched-firefox'), join(dir, 'fetched-firefox'))
    return join(dir, name)
  } finally {
    rmSync(work, { recursive: true, force: true })
  }
}

// The unpacked Tampermonkey's directory, fetched first when there is no fresh copy. Each version unpacks into its
// own `extension-<version>`, renamed into place whole and never deleted, because the cache is shared by every
// worktree and another run's browser may have a copy loaded.
async function ensureTampermonkey () {
  const dir = cacheFolder()
  const cached = freshCopy(dir, 'fetched', 'manifest.json')
  if (cached) return cached
  console.error(`tampermonkey: fetching Tampermonkey into ${dir}`)
  const zip = crxZip(await download(CRX_URL))
  mkdirSync(dir, { recursive: true })
  const work = mkdtempSync(join(dir, 'unpacking-'))
  try {
    const zipFile = join(work, 'tampermonkey.zip')
    const files = join(work, 'extension')
    writeFileSync(zipFile, zip)
    execFileSync('unzip', ['-q', zipFile, '-d', files])
    const name = `extension-${JSON.parse(readFileSync(join(files, 'manifest.json'), 'utf8')).version}`
    try { renameSync(files, join(dir, name)) } catch (e) {
      // Another run unpacked this version first; its copy is the same and stays.
      if (e.code !== 'ENOTEMPTY' && e.code !== 'EEXIST') throw e
    }
    writeFileSync(join(work, 'fetched'), `${name}\n`)
    renameSync(join(work, 'fetched'), join(dir, 'fetched'))
    return join(dir, name)
  } finally {
    rmSync(work, { recursive: true, force: true })
  }
}

// Serves `files` (a name -> text map) on 127.0.0.1 as text/plain, as raw.githubusercontent.com serves a script.
// Resolves to the base URL and a `close()`.
/** @param {Record<string, string>} files */
export async function serveFiles (files) {
  const server = createServer((req, res) => {
    const text = files[decodeURIComponent(new URL(req.url, 'http://x').pathname.slice(1))]
    res.writeHead(text === undefined ? 404 : 200, { 'content-type': 'text/plain; charset=utf-8' })
    res.end(text ?? 'not found')
  })
  await /** @type {Promise<void>} */ (new Promise((resolve) => server.listen(0, '127.0.0.1', resolve)))
  // Tampermonkey keeps its connection open, and `close()` alone waits for every open connection to end.
  const close = () => new Promise((resolve) => { server.close(resolve); server.closeAllConnections() })
  return { url: `http://127.0.0.1:${/** @type {import('node:net').AddressInfo} */ (server.address()).port}/`, close }
}

// `read`'s first answer that is not null or false, looked for until `ms` are up; an error on the way is another look, since
// a Firefox tab that is loading answers with one. When the time runs out it throws the last look's error, or resolves to null when that look raised none.
/** @template T @param {number} ms @param {() => Promise<T>} read @returns {Promise<T | null>} */
async function look (ms, read) {
  const end = Date.now() + ms
  for (;;) {
    let failed
    try {
      const answer = await read()
      if (answer) return answer
    } catch (e) {
      failed = e
    }
    if (Date.now() >= end) {
      if (failed) throw failed
      return null
    }
    await sleep(POLL_MS)
  }
}

// The UUID Firefox gave `addon` in this profile, from the text of its `prefs.js`, where the pref's value is JSON inside a
// quoted string; null while it is not there.
/** @param {string} prefs @param {string} addon @returns {string | null} */
export function extensionUuid (prefs, addon) {
  const value = prefs.match(/^user_pref\("extensions\.webextensions\.uuids", (".*")\);$/m)?.[1]
  return value === undefined ? null : JSON.parse(JSON.parse(value))[addon] ?? null
}

const freePort = () => new Promise((resolve, reject) => {
  const server = createTcpServer().once('error', reject)
  server.listen(0, '127.0.0.1', () => {
    const { port } = /** @type {import('node:net').AddressInfo} */ (server.address())
    server.close(() => resolve(port))
  })
})

// A Firefox with the signed xpi in a fresh profile, and its own debugging server beside Playwright.
async function launchFirefox () {
  const xpi = await ensureXpi()
  const profile = mkdtempSync(join(tmpdir(), 'tampermonkey-profile-'))
  let context, rdp
  const close = async () => { rdp?.close(); if (context) await closeRouted(context); rmSync(profile, { recursive: true, force: true }) }
  try {
    mkdirSync(join(profile, 'extensions'))
    copyFileSync(xpi, join(profile, 'extensions', `${ADDON_ID}.xpi`))
    const port = await freePort()
    context = await launchPersistent(profile, {
      headless: true,
      args: ['-start-debugger-server', String(port)],
      firefoxUserPrefs: {
        // The two that let an xpi found in the profile run with no prompt.
        'extensions.autoDisableScopes': 0,
        'extensions.enabledScopes': 15,
        'devtools.debugger.remote-enabled': true,
        'devtools.chrome.enabled': true,
        'devtools.debugger.prompt-connection': false
      }
    })
    rdp = await look(PAGE_MS, () => connectRdp(port))
    const id = await look(PAGE_MS, async () => extensionUuid(readFileSync(join(profile, 'prefs.js'), 'utf8'), ADDON_ID))
    if (!rdp || !id) throw new Error(`Firefox did not start Tampermonkey: ${ADDON_ID} has no UUID in prefs.js`)
    return { context, id, rdp, close }
  } catch (e) {
    await close()
    throw e
  }
}

export async function launchTampermonkey () {
  if (IS_FIREFOX) return launchFirefox()
  const extension = await ensureTampermonkey()
  const profile = mkdtempSync(join(tmpdir(), 'tampermonkey-profile-'))
  // `channel: 'chromium'` is the new headless: the old headless shell does not load extensions.
  const context = await chromium.launchPersistentContext(profile, {
    channel: 'chromium',
    headless: true,
    args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`]
  })
  const close = async () => { await closeRouted(context); rmSync(profile, { recursive: true, force: true }) }
  try {
    const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker', { timeout: PAGE_MS })
    const id = new URL(worker.url()).host
    // From Chrome 138 an extension runs user scripts only with its "Allow User Scripts" toggle on.
    const page = await context.newPage()
    await page.goto('chrome://extensions/')
    await page.evaluate((extensionId) => window.chrome.developerPrivate.updateExtensionConfiguration({ extensionId, userScriptsAccess: true }), id)
    await page.close()
    return { context, id, close }
  } catch (e) {
    await close()
    throw e
  }
}

// The last open's own failure goes with it: a URL that refused to load looks the same as a page Tampermonkey never showed.
const noInstallPage = (url, refused) => new Error(`Tampermonkey showed no install page for ${url} in ${ASK_TRIES} tries${refused ? `; the last open of it: ${String(refused.message).split('\n')[0]}` : ''}`, { cause: refused })

const isAsk = (id) => (p) => p.url().startsWith(`chrome-extension://${id}/ask.html`)

// Opens `url` the way a user does and clicks the install page's action, its first button. Resolves to that
// button's label: "Install" for a script Tampermonkey does not have, another ("Update", "Reinstall") for one it does.
// Tampermonkey shows no install page for a URL opened while it is still starting, and nothing marks when it is
// ready, so the URL is opened again until the page shows.
/** @param {{ context: Opener, id: string, rdp?: Rdp }} tampermonkey @param {string} url */
export async function installScript ({ context, id, rdp }, url) {
  if (rdp) return installInFirefox({ context, id, rdp }, url)
  let ask, refused
  for (let i = 0; i < ASK_TRIES && !ask; i++) {
    // Only the wait running out means no page showed (`page: null`); any other failure is thrown, after the opener is closed.
    /** @type {Promise<{ page?: import('playwright').Page | null, error?: unknown }>} */
    const shown = context.waitForEvent('page', { predicate: isAsk(id), timeout: ASK_MS })
      .then((page) => ({ page }), (error) => { if (error instanceof errors.TimeoutError) return { page: null }; return { error } })
    const opener = await context.newPage()
    // The goto fails when Tampermonkey takes the tab over, which is the expected outcome; the page that matters
    // is the install page, waited for above.
    await opener.goto(url).catch((error) => { refused = error })
    const outcome = await shown
    if (!opener.isClosed()) await opener.close()
    if (outcome.error) throw outcome.error
    ask = outcome.page
  }
  if (!ask) throw noInstallPage(url, refused)
  return clickAction(ask)
}

async function clickAction (ask) {
  const button = ask.locator('input[type=button].install').first()
  await button.waitFor({ state: 'visible', timeout: PAGE_MS })
  const label = await button.getAttribute('value')
  const closed = ask.waitForEvent('close', { timeout: PAGE_MS })
  closed.catch(() => {})
  // Tampermonkey closes the page as the click lands, so the click can reject with "Target page, context or browser
  // has been closed". The close event is the success signal: a click failure counts only when it never comes.
  await button.click().then(() => closed, (error) => closed.then(() => {}, () => { throw error }))
  return label
}

const extensionPage = (id, page) => `moz-extension://${id}/${page}`

// Evaluates `expression` in a Firefox tab, found afresh each time: a tab that moves to another page gets another console.
/** @param {Rdp} rdp @param {string} tab @param {string} expression */
const inTab = async (rdp, tab, expression) => rdp.evaluate(await rdp.consoleActor(tab), expression)

// Tampermonkey's install pages in Firefox, which are tabs only the debugging protocol lists.
const askTabs = async (rdp, id) => (await rdp.listTabs()).filter((tab) => tab.url?.startsWith(extensionPage(id, 'ask.html')))

// Waits up to `ms` for an install page that is not among `before`; resolves to its tab's actor, or null.
/** @param {Rdp} rdp @param {string} id @param {Set<string>} before @param {number} ms */
const newAsk = (rdp, id, before, ms) => look(ms, async () => (await askTabs(rdp, id)).find((tab) => !before.has(tab.actor))?.actor)

/** @param {Rdp} rdp @param {string} id @param {string} ask */
async function clickActionInFirefox (rdp, id, ask) {
  const button = "document.querySelector('input[type=button].install')"
  const label = await look(PAGE_MS, () => inTab(rdp, ask, `(${button}?.checkVisibility() && !${button}.disabled) ? ${button}.value : null`))
  if (!label) throw new Error('Tampermonkey\'s install page showed no button')
  // The page closes as the click lands, so the click waits for the evaluation to have answered, and the tab going
  // is the success signal.
  await inTab(rdp, ask, `(setTimeout(() => ${button}.click(), 100), true)`)
  if (!await look(PAGE_MS, async () => !(await askTabs(rdp, id)).some((tab) => tab.actor === ask))) {
    throw new Error(`Tampermonkey's install page did not close after ${label}`)
  }
  return label
}

/** @param {{ context: Opener, id: string, rdp: Rdp }} tampermonkey @param {string} url */
async function installInFirefox ({ context, id, rdp }, url) {
  const before = new Set((await askTabs(rdp, id)).map((tab) => tab.actor))
  let ask = null
  let refused
  for (let i = 0; i < ASK_TRIES && !ask; i++) {
    const opener = await context.newPage()
    await opener.goto(url).catch((error) => { refused = error })
    ask = await newAsk(rdp, id, before, ASK_MS)
    if (!opener.isClosed()) await opener.close()
  }
  if (!ask) throw noInstallPage(url, refused)
  return clickActionInFirefox(rdp, id, ask)
}

let dashboards = 0

// Runs `use` on the dashboard in Firefox: an ordinary tab, found in the protocol's list by a URL of its own, is moved to
// the dashboard over the protocol.
/** @template T @param {{ context: Opener, id: string, rdp: Rdp }} tampermonkey @param {(tab: string) => Promise<T>} use @returns {Promise<T>} */
async function withDashboard ({ context, id, rdp }, use) {
  const page = await context.newPage()
  try {
    const blank = `about:blank#dashboard-${++dashboards}`
    await page.goto(blank)
    const tab = await look(PAGE_MS, async () => (await rdp.listTabs()).find((t) => t.url === blank)?.actor)
    if (!tab) throw new Error(`Firefox debugging listed no tab at ${blank}`)
    await rdp.navigate(tab, extensionPage(id, 'options.html#nav=dashboard'))
    return await use(tab)
  } finally {
    await page.close()
  }
}

/** @param {{ context: Opener, id: string, rdp: Rdp }} tampermonkey */
const installedInFirefox = (tampermonkey) => withDashboard(tampermonkey, async (tab) => {
  const rows = await look(PAGE_MS, async () => {
    const found = await inTab(tampermonkey.rdp, tab, `[...document.querySelectorAll('${INSTALLED_VERSION}')].filter((td) => td.textContent.trim()).map((td) => ({ name: td.parentElement.querySelector('td.script_name').textContent.trim(), version: td.textContent.trim() }))`)
    return found?.length && found
  })
  if (!rows) throw new Error('Tampermonkey\'s dashboard listed no installed script')
  return /** @type {{ name: string, version: string }[]} */ (rows)
})

/** @param {{ context: Opener, id: string, rdp: Rdp }} tampermonkey */
const updateInFirefox = (tampermonkey) => withDashboard(tampermonkey, async (tab) => {
  const { rdp, id } = tampermonkey
  const before = new Set((await askTabs(rdp, id)).map((ask) => ask.actor))
  const check = `document.querySelector('${CHECK_FOR_UPDATE}')`
  const clicked = await look(PAGE_MS, () => inTab(rdp, tab, `${check}?.checkVisibility() ? (${check}.click(), true) : null`))
  if (!clicked) throw new Error('Tampermonkey\'s dashboard showed no "Check for updates"')
  const ask = await newAsk(rdp, id, before, ASK_MS)
  if (ask) await clickActionInFirefox(rdp, id, ask)
})

// The dashboard's row for an installed script. Its table also holds a header row and a "<New userscript>" row,
// which have no version.
const INSTALLED_VERSION = 'tr.scripttr td.script_version'
const DASHBOARD = (id) => `chrome-extension://${id}/options.html#nav=dashboard`
// A script's "last updated" time on the dashboard, which checks that script for an update when clicked.
const CHECK_FOR_UPDATE = 'tr.scripttr span.script_update .clickable[title="Check for updates"]'

// Clicks "Check for updates" on the dashboard's one installed script, as a user does, and clicks the action of the
// install page Tampermonkey opens for an update whose @updateURL changed. An update that keeps its address installs
// with no page, and so does none at all, so the caller reads the dashboard for the version it expects.
/** @param {Pick<Tampermonkey, 'context' | 'id' | 'rdp'>} tampermonkey */
export async function checkForUpdate ({ context, id, rdp }) {
  if (rdp) return updateInFirefox({ context, id, rdp })
  const page = await context.newPage()
  try {
    await page.goto(DASHBOARD(id))
    const check = page.locator(CHECK_FOR_UPDATE)
    await check.waitFor({ state: 'visible', timeout: PAGE_MS })
    // Only the wait running out means no page opened; any other failure is thrown.
    const shown = context.waitForEvent('page', { predicate: isAsk(id), timeout: ASK_MS })
      .catch((error) => { if (error instanceof errors.TimeoutError) return null; throw error })
    await check.click()
    const ask = await shown
    if (ask) await clickAction(ask)
  } finally {
    await page.close()
  }
}

/** @param {Pick<Tampermonkey, 'context' | 'id' | 'rdp'>} tampermonkey */
export async function installedScripts ({ context, id, rdp }) {
  if (rdp) return installedInFirefox({ context, id, rdp })
  const page = await context.newPage()
  try {
    await page.goto(DASHBOARD(id))
    await page.waitForFunction((sel) => [...document.querySelectorAll(sel)].some((td) => td.textContent.trim()), INSTALLED_VERSION, { timeout: PAGE_MS })
    return await page.locator(INSTALLED_VERSION).evaluateAll((cells) => cells
      .filter((td) => td.textContent.trim())
      .map((td) => ({ name: td.parentElement.querySelector('td.script_name').textContent.trim(), version: td.textContent.trim() })))
  } finally {
    await page.close()
  }
}
