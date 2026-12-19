// Shared by the live checks: one browser per test file (Chromium, or Firefox under `LIVE_BROWSER`), and every script a check runs on SudokuPad put onto the page at one of the
// three times a userscript can load (live/README.md § Injection time). Only this module injects a script; live/README.md § Injection
// time names the checks that load one another way and why. Not a check itself, so `live/**/*.live.mjs` skips it.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { after, before } from 'node:test'
import { chromium, firefox } from 'playwright'
import { contextOptionsFor, gotoLivePuzzle, gotoPuzzle, plantPictureSettings, MODES, newPage, PICTURE_CONTEXT, startPuzzle, saveSettings } from './page.mjs'
import { publishedScriptFiles, scriptFiles, scriptSource } from '../script-registry.js'

/** @typedef {import('playwright').Page} Page */
/** @typedef {import('playwright').BrowserContext} BrowserContext */
/** @typedef {import('playwright').Browser} Browser */
// A script is a file name from SCRIPT_FILES, or `{ code }` for text of the test's own.
/** @typedef {string | { code: string }} Script */
/**
 * The options of `addPage`, which says what each does.
 * @typedef {object} PageOptions
 * @property {string} [mode]
 * @property {(p: Page, errors: string[]) => unknown} [seed]
 * @property {RegExp[]} [expectedSkips]
 * @property {(p: Page) => unknown} [afterStart]
 * @property {string} [url]
 * @property {boolean} [firstRun]
 */
/** @typedef {PageOptions & { contextOptions?: import('playwright').BrowserContextOptions }} OpenOptions */

const ROOT = new URL('../', import.meta.url)
// The scripts at the repo root, by file name; a handover (script-registry.js) is none.
export const SCRIPT_FILES = scriptFiles()
// Every published script, SudokuPad's and other sites' (SCRIPT_FILES is SudokuPad's alone).
export const PUBLISHED_FILES = publishedScriptFiles()

/** @param {string} file */
export function publishedSource (file) {
  assert.ok(PUBLISHED_FILES.includes(file), `no published script ${file}`)
  return readFileSync(new URL(file, ROOT), 'utf8')
}

export { scriptSource }

// Text to run ahead of a script: it hides SudokuPad's `owner.name` from the script's own startup check and puts it back after, so SudokuPad's own code still runs.
/** @type {(owner: string, name: string) => string} */
export const missingBefore = (owner, name) => `;Framework.getApp().then(() => {
  const owner = ${owner}
  const original = owner.${name}
  owner[${JSON.stringify(name)}] = undefined
  Framework.getApp().then(() => { owner[${JSON.stringify(name)}] = original })
});\n`

const BROWSER_TYPES = { chromium, firefox }

// The browser `LIVE_BROWSER` names, `chromium` when it is unset or empty; any other value throws.
/** @param {NodeJS.ProcessEnv} env @returns {keyof typeof BROWSER_TYPES} */
export function browserFrom (env) {
  const raw = env.LIVE_BROWSER
  if (raw === undefined || raw === '') return 'chromium'
  if (raw !== 'chromium' && raw !== 'firefox') throw new Error(`LIVE_BROWSER is ${Object.keys(BROWSER_TYPES).join(' or ')}, got "${raw}"`)
  return raw
}

// A bad value stops the run here, at load, with exit 2: node-test.js loads this module for that before it runs any file.
export const BROWSER = (() => {
  try { return browserFrom(process.env) } catch (e) {
    console.error(`live/session.mjs: ${e.message}`)
    return process.exit(2)
  }
})()

// The options of a test or suite that relies on Chromium's own behavior, which `reason` names: in Firefox it skips, and the reason is
// its skip line (live/README.md § Running in Firefox).
/** @type {(reason: string, browser?: string) => { skip: string | false }} */
export const chromiumOnly = (reason, browser = BROWSER) => ({ skip: browser === 'firefox' && `Chromium only: ${reason}` })

// The prefs that give a page of Playwright's Firefox the clipboard, which `contextOptionsFor` of page.mjs asks no permission for.
const FIREFOX_CLIPBOARD = { 'dom.events.asyncClipboard.readText': true, 'dom.events.testing.asyncClipboard': true }
/** @type {<T extends import('playwright').LaunchOptions>(options?: T) => T | undefined} */
const forLaunch = (options) => BROWSER === 'firefox' ? /** @type {any} */ ({ ...options, firefoxUserPrefs: { ...FIREFOX_CLIPBOARD, ...options?.firefoxUserPrefs } }) : options

// Launches one browser before the file's tests and closes it after them; call it at the top of a test file. Returns a
// function that gives the browser, since it exists only once the tests start. `launchOptions` go to Playwright's launch.
/**
 * @param {import('playwright').LaunchOptions} [launchOptions]
 * @returns {() => Browser}
 */
export function useBrowser (launchOptions) {
  /** @type {Browser} */
  let browser
  before(async () => { browser = await BROWSER_TYPES[BROWSER].launch(forLaunch(launchOptions)) })
  after(async () => { await browser?.close() })
  return () => browser
}

// Launches a browser context that keeps its profile in `profileDir` (the cache and storage a second launch finds again), for a check
// of what a script keeps between browser sessions. Every page of it has peeking Sven off. The caller closes it.
/**
 * @param {string} profileDir
 * @param {Parameters<import('playwright').BrowserType['launchPersistentContext']>[1]} [options]
 */
export async function launchPersistent (profileDir, options) {
  const context = await BROWSER_TYPES[BROWSER].launchPersistentContext(profileDir, contextOptionsFor(BROWSER, { ...PICTURE_CONTEXT, ...forLaunch(options) }))
  await plantPictureSettings(context)
  return context
}

// A script is a file name from SCRIPT_FILES, or `{ code }` for text of the test's own, such as a script with a break planted.
/** @param {Script} script */
const codeOf = (script) => withGmStorage(typeof script === 'string' ? scriptSource(script) : script.code)

// Where `withGmStorage` keeps Tampermonkey's storage: a suite that clears the site's data leaves these keys, as a browser leaves the extension's.
export const GM_PREFIX = '__gm__:'
// No userscript manager runs here, so a script that is granted Tampermonkey's storage gets the three calls ahead of it, on the page's
// localStorage under GM_PREFIX. `npm run test:tampermonkey` runs it on the real ones.
/** @param {string} code */
export const withGmStorage = (code) => {
  if (!/^\/\/ @grant\s+GM_/m.test(code)) return code
  return `;{
  window.GM_getValue = (key, fallback) => { const held = window.localStorage.getItem('${GM_PREFIX}' + key); return held === null ? fallback : JSON.parse(held) }
  window.GM_setValue = (key, value) => window.localStorage.setItem('${GM_PREFIX}' + key, JSON.stringify(value))
  window.GM_listValues = () => Object.keys(window.localStorage).filter((key) => key.startsWith('${GM_PREFIX}')).map((key) => key.slice(${GM_PREFIX.length}))
}
${code}`
}

const checkMode = (mode) => assert.ok(MODES.includes(mode), `no injection mode ${mode}`)

/** @param {Page} p @param {string[]} codes */
const injectNow = async (p, codes) => { for (const code of codes) await p.addScriptTag({ content: code }) }

// Runs each code at DOMContentLoaded of every later load of `p`, before the page's own scripts finish, and records in
// `window.__fwAtIdle` what `Framework` looked like at that moment.
/** @param {Page} p @param {string[]} codes */
async function injectAtIdle (p, codes) {
  for (const code of codes) {
    await p.addInitScript((src) => {
      document.addEventListener('DOMContentLoaded', () => {
        window.__fwAtIdle = typeof Framework + '/' + (typeof Framework !== 'undefined' && typeof Framework.getApp)
        const s = document.createElement('script')
        s.textContent = src
        document.documentElement.appendChild(s)
      })
    }, code)
  }
}

// Adds `scripts` to a page already past Start Puzzle, now, as `after-start` does: for a check that reads the page without them first.
/** @type {(p: Page, scripts: Script[]) => Promise<void>} */
export const addScripts = async (p, scripts) => injectNow(p, scripts.map(codeOf))

// Registers `scripts` at `document-idle` for every later load of `p`, as a userscript manager runs them: for a check that loads
// puzzles in the tab itself.
/** @type {(p: Page, scripts: Script[]) => Promise<void>} */
export const installAtIdle = async (p, scripts) => injectAtIdle(p, scripts.map(codeOf))

// Gets the loaded page past Start Puzzle with `codes` injected at `mode`; `afterStart(p)` runs once the controls exist, before an
// `after-start` injection.
/** @param {Page} p @param {string[]} codes @param {{ mode: string, afterStart?: (p: Page) => unknown }} options */
async function startWith (p, codes, { mode, afterStart }) {
  await startPuzzle(p, { beforeStart: mode === 'before-start' ? () => injectNow(p, codes) : undefined })
  if (afterStart) await afterStart(p)
  if (mode === 'after-start') await injectNow(p, codes)
}

// Opens a page of `context` on the puzzle, served from the recording, and gets it past Start Puzzle with `scripts` injected at
// `mode` (after Start Puzzle unless it says otherwise). `seed(p, errors)` runs before the page loads, for init scripts and listeners
// that must see the load; `expectedSkips` declares the skip lines the suite plants (`newPage`). `url` opens that puzzle on sudokupad.app
// itself instead of the recording: one page load for a one-off look, never a suite. Returns `{ p, errors }`.
/**
 * @param {BrowserContext} context
 * @param {Script[]} scripts
 * @param {PageOptions} [options]
 */
export async function addPage (context, scripts, { mode = 'after-start', seed, expectedSkips, afterStart, url, firstRun } = {}) {
  checkMode(mode)
  const codes = scripts.map(codeOf)
  const { p, errors } = await newPage(context, { expectedSkips, url, firstRun })
  if (seed) await seed(p, errors)
  if (mode === 'document-idle') await injectAtIdle(p, codes)
  await (url === undefined ? gotoPuzzle(p) : gotoLivePuzzle(p, url))
  await startWith(p, codes, { mode, afterStart })
  return { p, errors }
}

/**
 * @param {Browser} browser
 * @param {Script[]} scripts
 * @param {OpenOptions} [options]
 */
export async function openWith (browser, scripts, { contextOptions = {}, ...options } = {}) {
  checkMode(options.mode ?? 'after-start')
  const context = await browser.newContext(contextOptionsFor(BROWSER, { ...PICTURE_CONTEXT, ...contextOptions }))
  return { context, ...await addPage(context, scripts, options) }
}

// `openWith` as a new user meets SudokuPad right after install: `scripts` at `document-idle`, no script setting saved (the harness still
// plants SudokuPad's own picture settings, and a caller's `seed` plants what it says), no welcome bar answered, no `ready` step.
/**
 * @param {Browser} browser
 * @param {Script[]} scripts
 * @param {Omit<OpenOptions, 'mode'>} [options]
 */
export const openFresh = (browser, scripts, options = {}) => openWith(browser, scripts, { ...options, mode: 'document-idle', firstRun: true })

// Reloads the page and gets it past Start Puzzle with `scripts` injected at `mode` again. A script injected at `document-idle`
// stays registered for every later load of its page, so a page opened that way reloads with no scripts named.
// The settings are saved first (`saveSettings` of page.mjs): a player who reloads has paused that long. A check of SudokuPad settings across tabs
// changes them in the tab it reloads.
/** @param {Page} p @param {Script[]} scripts @param {{ mode?: string }} [options] */
export async function reloadWith (p, scripts, { mode = 'after-start' } = {}) {
  checkMode(mode)
  const codes = scripts.map(codeOf)
  if (mode === 'document-idle') await injectAtIdle(p, codes)
  await saveSettings(p)
  await p.reload({ waitUntil: 'load' })
  await startWith(p, codes, { mode })
}
