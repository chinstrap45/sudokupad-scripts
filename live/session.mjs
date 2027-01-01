// One browser per test file (Chromium, or Firefox under `LIVE_BROWSER`). Only this module injects a script, at one of the three times a userscript
// can load; live/README.md § Injection time names the checks that load one another way. Not a check itself, so `live/**/*.live.mjs` skips it.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { after, before } from 'node:test'
import { chromium, firefox } from 'playwright'
import { contextOptionsFor, gotoLivePuzzle, gotoPuzzle, plantPictureSettings, MODES, newPage, PICTURE_CONTEXT, startPuzzle, saveSettings } from './page.mjs'
import { closeRouted } from './cache.mjs'
import { BROWSER, browserFrom, IS_FIREFOX } from './run-browser.mjs'
import { SETTING_SCRIPTS, partFiles, scriptFiles, scriptSource } from '../script-registry.js'

/** @typedef {import('playwright').Page} Page */
/** @typedef {import('playwright').BrowserContext} BrowserContext */
/** @typedef {import('playwright').Browser} Browser */
// A script is a file name from SCRIPT_FILES, or `{ code }` for text of the test's own.
/** @typedef {string | { code: string }} Script */
/**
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
// SudokuPad's scripts by file name: no handover and no other site's script (script-registry.js).
export const SCRIPT_FILES = scriptFiles()
// Every script installed by itself, SudokuPad's and other sites': the parts of the Megapack, which is not one (live/tampermonkey/ installs it apart).
export const PUBLISHED_FILES = partFiles()

// A published script's file as it is on disk: one of PUBLISHED_FILES, or a script for setting puzzles, which the Megapack never holds.
/** @param {string} file */
export function publishedSource (file) {
  assert.ok(PUBLISHED_FILES.includes(file) || SETTING_SCRIPTS.includes(file), `no published script ${file}`)
  return readFileSync(new URL(file, ROOT), 'utf8')
}

export { scriptSource }

// The Megapack as built, for `openWith`: `scriptSource` reads its parts only.
export const MEGAPACK = { code: readFileSync(new URL('puzzle-megapack.user.js', ROOT), 'utf8') }

// Text to run ahead of a script: hides SudokuPad's `owner.name` from the script's startup check, then puts it back so SudokuPad's own code still runs.
/** @type {(owner: string, name: string) => string} */
export const missingBefore = (owner, name) => `;Framework.getApp().then(() => {
  const owner = ${owner}
  const original = owner.${name}
  owner[${JSON.stringify(name)}] = undefined
  Framework.getApp().then(() => { owner[${JSON.stringify(name)}] = original })
});\n`

const BROWSER_TYPES = { chromium, firefox }

export { browserFrom, IS_FIREFOX }

// Options for a test that relies on Chromium's own behavior: in Firefox it skips with `reason` as its skip line (live/README.md § Running in Firefox).
/** @type {(reason: string, browser?: string) => { skip: string | false }} */
export const chromiumOnly = (reason, browser = BROWSER) => ({ skip: browser === 'firefox' && `Chromium only: ${reason}` })

// The first two give a page of Playwright's Firefox the clipboard, which `contextOptionsFor` of page.mjs asks no permission for. The third keeps Ctrl+wheel
// from zooming: the zoom holds for every later page of the browser, and Playwright then presses beside each point it aims at. The page still gets the wheel event.
const FIREFOX_PREFS = { 'dom.events.asyncClipboard.readText': true, 'dom.events.testing.asyncClipboard': true, 'mousewheel.with_control.action': 0 }
/** @type {<T extends import('playwright').LaunchOptions>(options?: T) => T | undefined} */
const forLaunch = (options) => BROWSER === 'firefox' ? /** @type {any} */ ({ ...options, firefoxUserPrefs: { ...FIREFOX_PREFS, ...options?.firefoxUserPrefs } }) : options

// Call at the top of a test file. Returns a function that gives the browser, since it exists only once the tests start. A `launchOptions` function is
// called before the launch, for options that something must be started for first: Node runs a file's top-level `before` hooks side by side.
/**
 * @param {import('playwright').LaunchOptions | (() => Promise<import('playwright').LaunchOptions>)} [launchOptions]
 * @returns {() => Browser}
 */
export function useBrowser (launchOptions) {
  /** @type {Browser} */
  let browser
  /** @type {Promise<Browser>} */
  let launching
  const launch = async () => BROWSER_TYPES[BROWSER].launch(forLaunch(typeof launchOptions === 'function' ? await launchOptions() : launchOptions))
  before(async () => {
    launching = launch()
    browser = await launching
  })
  // Node waits for a `before` at the top of a file only ahead of a test it runs: with none (a name asked for in a suite skipped whole) this runs while the browser still opens.
  // A launch that failed has no browser to close: the `before` hook fails with it where a test waits for the browser, and where none does nothing needed it.
  after(async () => { await launching?.then((opened) => opened.close(), () => {}) })
  return () => browser
}

// A context that keeps its profile in `profileDir`, for a check of what a script keeps between browser sessions. Peeking Sven is off. The caller closes it.
/**
 * @param {string} profileDir
 * @param {Parameters<import('playwright').BrowserType['launchPersistentContext']>[1]} [options]
 */
export async function launchPersistent (profileDir, options) {
  const context = await BROWSER_TYPES[BROWSER].launchPersistentContext(profileDir, contextOptionsFor(BROWSER, { ...PICTURE_CONTEXT, ...forLaunch(options) }))
  await plantPictureSettings(context)
  return context
}

/** @param {Script} script */
const codeOf = (script) => withGmStorage(typeof script === 'string' ? scriptSource(script) : script.code)

// Where `withGmStorage` keeps Tampermonkey's storage: a suite that clears the site's data leaves these keys, as a browser leaves the extension's.
export const GM_PREFIX = '__gm__:'
// No userscript manager runs here, so a script that is granted Tampermonkey's storage gets the four calls ahead of it, on the page's
// localStorage under GM_PREFIX, and a script that is granted the menu gets its call, which records the items. `npm run test:tampermonkey` runs it on the real ones.
/** @param {string} prefix @param {string} declare what stands before each name */
const gmCalls = (prefix, declare) => `
  ${declare}GM_getValue = (key, fallback) => { const held = window.localStorage.getItem('${prefix}' + key); return held === null ? fallback : JSON.parse(held) };
  ${declare}GM_setValue = (key, value) => window.localStorage.setItem('${prefix}' + key, JSON.stringify(value));
  ${declare}GM_listValues = () => Object.keys(window.localStorage).filter((key) => key.startsWith('${prefix}')).map((key) => key.slice(${prefix.length}));
  ${declare}GM_deleteValue = (key) => window.localStorage.removeItem('${prefix}' + key);`

// The same for a script whose storage is its own beside another's on the page, as in a real manager.
/** @param {string} code @param {string} prefix */
export const withOwnGmStorage = (code, prefix) => `;{${gmCalls(prefix, 'const ')}\n${code}\n}`

/** @param {string} code */
export const withGmStorage = (code) => {
  if (!/^\/\/ @grant\s+GM_/m.test(code)) return code
  const menu = `
  // Tampermonkey's menu: the items a script added, which \`window.__gmMenu[name]()\` presses.
  window.__gmMenu = {}
  window.GM_registerMenuCommand = (name, handler) => { window.__gmMenu[name] = handler }`
  const grantsMenu = /^\/\/ @grant\s+GM_registerMenuCommand\s*$/m.test(code)
  return `;{${gmCalls(GM_PREFIX, 'window.')}${grantsMenu ? menu : ''}
}
${code}`
}

const checkMode = (mode) => assert.ok(MODES.includes(mode), `no injection mode ${mode}`)

/** @param {Page} p @param {string[]} codes */
const injectNow = async (p, codes) => { for (const code of codes) await p.addScriptTag({ content: code }) }

// At DOMContentLoaded of every later load, before the page's own scripts finish; `window.__fwAtIdle` records what `Framework` looked like then.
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

/** @param {Page} p @param {string[]} codes @param {{ mode: string, afterStart?: (p: Page) => unknown }} options */
async function startWith (p, codes, { mode, afterStart }) {
  await startPuzzle(p, { beforeStart: mode === 'before-start' ? () => injectNow(p, codes) : undefined })
  if (afterStart) await afterStart(p)
  if (mode === 'after-start') await injectNow(p, codes)
}

// `seed(p, errors)` runs before the page loads, for init scripts and listeners that must see the load; `expectedSkips` declares the skip lines the suite
// plants (`newPage`). `url` opens that puzzle on sudokupad.app itself instead of the recording: one page load for a one-off look, never a suite.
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
  const context = await browser.newContext(contextOptionsFor(browser.browserType().name(), { ...PICTURE_CONTEXT, ...contextOptions }))
  try {
    return { context, ...await addPage(context, scripts, options) }
  } catch (error) {
    // The caller never gets this context, so nothing else would close it.
    await closeRouted(context)
    throw error
  }
}

// `openWith` as a new user meets SudokuPad right after install: `scripts` at `document-idle`, no script setting saved (the harness still
// plants SudokuPad's own picture settings, and a caller's `seed` plants what it says), no welcome bar answered, no `ready` step.
/**
 * @param {Browser} browser
 * @param {Script[]} scripts
 * @param {Omit<OpenOptions, 'mode'>} [options]
 */
export const openFresh = (browser, scripts, options = {}) => openWith(browser, scripts, { ...options, mode: 'document-idle', firstRun: true })

// A script injected at `document-idle` stays registered, so a page opened that way reloads with no scripts named. The settings are saved first
// (`saveSettings` of page.mjs), as a player's pause would: a check of SudokuPad settings across tabs changes them in the tab it reloads.
/** @param {Page} p @param {Script[]} scripts @param {{ mode?: string }} [options] */
export async function reloadWith (p, scripts, { mode = 'after-start' } = {}) {
  checkMode(mode)
  const codes = scripts.map(codeOf)
  if (mode === 'document-idle') await injectAtIdle(p, codes)
  await saveSettings(p)
  await p.reload({ waitUntil: 'load' })
  await startWith(p, codes, { mode })
}
