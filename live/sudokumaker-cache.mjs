// SudokuMaker (https://sudokumaker.app/) served from a recording (a HAR), as `cache.mjs` serves SudokuPad (ADR 0007, docs/agents/sudokumaker.md). Not a check.
// It is SudokuMaker's own code, so it lives outside the repo, in a file beside SudokuPad's: `${XDG_CACHE_HOME:-~/.cache}/sudokupad-scripts/live/sudokumaker.har`.
//   LIVE_REFRESH=1  record again now, whatever the recording's age (the nightly watch does)
//   SUDOKUMAKER_HAR  the recording's path, instead of the cache folder's
//   LIVE_OFFLINE=1  never touch the network: fail with no recording; a request the recording lacks is aborted and the process exits 1 naming it (`misses` of cache.mjs)
// A recording older than 24 hours is checked against the app's main script (its file name carries a hash, so a new build is a new name) and recorded again only when that changed.
// A puzzle a test opens rides in the page's `?puzzle=` address and nowhere else: the document is asked of the network, and recorded, as `/`. Only GETs are kept.
import { chromium } from 'playwright'
import { mkdirSync, readFileSync, rmSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { answerMiss, cacheHome, cleanHar, closeRouted, ensureRecording, LOAD_MS, readHar, writeAtomic } from './cache.mjs'

export const SUDOKUMAKER_ORIGIN = 'https://sudokumaker.app'
const ROOT_URL = `${SUDOKUMAKER_ORIGIN}/`
const MAIN_SCRIPT = /\/assets\/(main-[\w-]+\.js)/

/** @param {Record<string, string | undefined>} env @param {string} home */
export const sudokuMakerHarPath = (env, home) => env.SUDOKUMAKER_HAR || join(cacheHome(env, home), 'sudokupad-scripts', 'live', 'sudokumaker.har')

/** @param {string} html @returns {string | null} the app's main script, whose hashed name is the build */
export const mainScriptOf = (html) => MAIN_SCRIPT.exec(html)?.[1] ?? null

/** @typedef {import('./cache.mjs').Har} Har */
/** @typedef {{ url: string, name: string }} Opening the made-up puzzle a recording is taken with: its link, and the name it reads back under */
/** @param {Har} har @returns {string | null} */
export const recordedMainScript = (har) => {
  const page = har.log.entries.find((e) => e.request.method === 'GET' && e.request.url === ROOT_URL && e.response.content.text)
  return page ? mainScriptOf(String(page.response.content.text)) : null
}

// A recording whose page names no build, or that cannot be read, counts as changed.
/** @param {string} file @param {() => Promise<string>} [fetchHtml] */
export async function checkVersion (file, fetchHtml = async () => (await fetch(ROOT_URL, { signal: AbortSignal.timeout(15000) })).text()) {
  const live = mainScriptOf(await fetchHtml())
  if (live === null) throw new Error('the live page names no main script')
  let held = null
  try { held = recordedMainScript(JSON.parse(readFileSync(file, 'utf8'))) } catch { /* unreadable: changed */ }
  return held === live ? 'same' : 'changed'
}

// What a recording keeps: GETs that answered, and none whose address carries a puzzle.
/** @param {Har} har @returns {Har} */
export const keepable = (har) => {
  const cleaned = cleanHar(har)
  return { ...cleaned, log: { ...cleaned.log, entries: cleaned.log.entries.filter((e) => e.request.method === 'GET' && !/[?&]puzzle=/.test(e.request.url)) } }
}

// A recording is whole when it holds the page and the build it names.
/** @param {string} file */
export const isComplete = (file) => {
  try {
    const har = JSON.parse(readFileSync(file, 'utf8'))
    const script = recordedMainScript(har)
    return script !== null && har.log.entries.some((e) => e.request.url === `${SUDOKUMAKER_ORIGIN}/assets/${script}`)
  } catch { return false }
}

// The app is one page: an address with `?puzzle=` is answered with the page at `/`.
const routeDocument = (/** @type {import('./cache.mjs').Routable} */ target) => target.route((u) => u.origin === SUDOKUMAKER_ORIGIN && u.searchParams.has('puzzle'),
  (route) => route.request().resourceType() === 'document' ? route.fallback({ url: ROOT_URL }) : route.fallback())

/** @param {string} file @param {Opening} opening */
async function record (file, { url, name }) {
  const tmp = `${file}.${process.pid}.recording`
  const browser = await chromium.launch()
  try {
    const context = await browser.newContext({ serviceWorkers: 'block' })
    await context.routeFromHAR(tmp, { update: true, updateContent: 'embed', notFound: 'fallback' })
    await routeDocument(context)
    const p = await context.newPage()
    await p.goto(url, { waitUntil: 'load', timeout: LOAD_MS })
    await p.waitForFunction((name) => globalThis.Api?.getPuzzle?.().name === name, name, { timeout: LOAD_MS })
    await p.waitForLoadState('networkidle')
    // The icons and the manifest the page names: Firefox asks for them at once and Chromium does not, and a replay that lacks one fails under LIVE_OFFLINE=1.
    await p.evaluate(() => Promise.all([...document.querySelectorAll('link[rel~=icon], link[rel=apple-touch-icon], link[rel=manifest]')].map((l) => fetch(/** @type {HTMLLinkElement} */ (l).href))))
    await context.close()
    const har = keepable(JSON.parse(readFileSync(tmp, 'utf8')))
    if (recordedMainScript(har) === null) throw new Error('the recording holds no page naming a main script; nothing was written')
    mkdirSync(dirname(file), { recursive: true })
    writeAtomic(file, JSON.stringify(har))
  } finally {
    await browser.close()
    rmSync(tmp, { force: true })
  }
}

/** @type {Map<string, Promise<string>>} */
const ready = new Map()

// What `ensureRecording` is given for this app: its file, what makes a recording whole, how to record one and how to tell whether the app changed.
/** @param {Opening} opening @param {Record<string, string | undefined>} env @param {string} home @param {number} ppid */
export const recordingOptions = (opening, env, home, ppid) => ({
  env,
  home,
  ppid,
  file: sudokuMakerHarPath(env, home),
  complete: isComplete,
  name: 'SudokuMaker',
  origin: SUDOKUMAKER_ORIGIN,
  record: (/** @type {string} */ f) => record(f, opening),
  checkVersion,
  warn: console.error
})

// The recording's path once it exists: made, or made again when the app changed, under the lock of `ensureRecording`.
/** @param {Opening} opening */
export function ensureSudokuMakerRecording (opening) {
  const options = recordingOptions(opening, process.env, homedir(), process.ppid)
  if (!ready.has(options.file)) ready.set(options.file, ensureRecording(options))
  return /** @type {Promise<string>} */ (ready.get(options.file))
}

// Serves `target` (a context) the recording. Playwright runs the last registered route first, so the order a request meets them is the reverse of this one:
// the document rewrite, then the recording, then the network (`answerMiss`, which aborts under LIVE_OFFLINE=1 and records the URL in `misses`).
/** @param {import('./cache.mjs').Routable} target @param {string} file */
export async function routeSudokuMaker (target, file) {
  await target.route('**/*', answerMiss(file, () => false))
  await target.routeFromHAR(file, { notFound: 'fallback' })
  await routeDocument(target)
}

export { closeRouted, readHar }
